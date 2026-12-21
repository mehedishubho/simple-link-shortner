# Pitfalls Research

**Domain:** Authenticated URL-shortening / link-management (GShort-style link workspace) on Next.js 16 + Postgres-only stack
**Researched:** 2026-12-22
**Confidence:** MEDIUM (stack-behavior claims verified against official Next.js / Drizzle / Better Auth docs and source via Context7, MEDIUM per seam; community claims cross-checked across 2+ sources, MEDIUM; a few items are training-data reasoning flagged LOW inline)

**Phase labels used below** (map to roadmap numbering when it exists):
- **P-Foundation** — scaffold, Better Auth wiring, Drizzle schema + migrations, seeded admin
- **P-Redirect Core** — link creation/validation, short codes, redirect route
- **P-Analytics** — click_events, HMAC visitor cookie, rolling-30-day uniques
- **P-Settings** — configurable short domain, profile, theme
- **P-Dashboard** — links table, states, copy, pagination
- **P-Hardening** — load testing, bot policy, operational checks

---

## Critical Pitfalls

### Pitfall 1: Open redirect through destination validation gaps

**What goes wrong:**
The app accepts a "destination URL" that passes a weak check but redirects visitors into danger: `javascript:alert(1)`, `data:text/html,...`, protocol-relative `//evil.com`, `https:evil.com`, backslash tricks (`https:/\evil.com`), embedded credentials (`https://user:pass@host/`), or control characters that break out of the `Location` header (CRLF injection). CISA's vulnerability bulletin (SB21-123) documents a real URL shortener that "by not checking user input for open redirects" let attackers create short URLs to attacker-controlled destinations. Because *every* visitor of a shared link is affected, this is the single highest-consequence bug class in the domain.

**Why it happens:**
Developers validate with a regex or `startsWith('http')` instead of parsing. URL parsing differs between the validator, the database, and the browser: `https:/\evil.com` is rejected by `new URL()` in some forms but browsers normalize `\` to `/`; `//evil.com` inherits the short domain's scheme; whitespace and Unicode characters get stripped at different layers. Blocking `javascript:` as a blocklist approach always misses a new scheme.

**How to avoid:**
- One allowlist validator used at **create, edit, AND redirect-emit time**: `const u = new URL(input)` inside try/catch, then require `u.protocol === 'http:' || u.protocol === 'https:'`.
- Reject: any input containing `\`, whitespace, or control characters *before* parsing; `u.username !== ''` or `u.password !== ''` (credentials); `u.host === ''`; hosts that are IP literals pointing at loopback/private ranges (defense in depth); ports outside 80/443/8080/8443 (optional policy).
- Store the **canonical parsed form** (`u.toString()`), and have the redirect handler re-validate the stored value before emitting `Location`. Never build `Location` from a raw string with header concatenation.
- Zod 4: implement this as a `z.url()` refinement (or transform + check) so validation is a single typed server-side function, not scattered checks.

**Warning signs:**
- Any regex like `/^https?:\/\//` in the codebase; string concatenation into a `Location` header; tests only covering `https://example.com`.
- Reviewers asking "what happens with `//evil.com`?" — if there's no test for it, it's broken.

**Phase to address:** P-Redirect Core (validator built with link creation); re-checked again in P-Hardening with an adversarial test suite (`javascript:`, `data:`, `//`, `\`, CRLF, credential, IDN cases).

---

### Pitfall 2: Redirect path broken by wrong status codes and accidental caching

**What goes wrong:**
Three distinct failures: (a) using **301 Permanent** for a redirect whose destination is editable — browsers cache 301s aggressively and *ignore* later destination edits, sometimes for months; (b) missing `Cache-Control: no-store` on the redirect response, letting an intermediary (or the Next.js layer itself) cache a redirect for one code and serve it for another; (c) a redirect **route handler being statically prerendered** at build time because it doesn't read the request — every code then resolves to the same baked response.

**Why it happens:**
Tutorials default to 301 because it's "faster" (cached); correctness of an editable destination is forgotten. Next.js App Router route handlers can be statically optimized when they don't use dynamic APIs — an easy trap for a handler that only reads `params` (and in Next 16 `params` is a Promise you must await, which does force dynamic — but a refactor that "simplifies" the signature can silently make it static).

**How to avoid:**
- Emit **302** (or 307) only, per PROJECT.md; never 301 while destinations are editable.
- Redirect response headers: `Cache-Control: no-store, private` (and no ETag) so neither browsers nor intermediaries memoize mappings.
- Ensure the redirect handler is dynamic: await the `params` Promise and read what it needs from the request; add an integration test asserting two different codes return two different `Location` values.
- Deliberate, distinct responses: unknown code → 404 page; **soft-deleted** → 410 Gone; deactivated → the product's chosen state (e.g., 404 with a "link deactivated" page or 410) — never a silent redirect and never a fake success.

**Warning signs:**
- Changing a link's destination in staging and seeing the old page in a normal (non-incognito) browser.
- `next build` output listing the redirect route as static/prerendered.

**Phase to address:** P-Redirect Core; verified in P-Hardening (cache headers in load-test assertions).

---

### Pitfall 3: Hot-row click counters (`UPDATE links SET clicks = clicks + 1`)

**What goes wrong:**
Incrementing a counter column on the links row on every redirect serializes all click writes on that row's lock. A Facebook-burst link (the exact design target) queues every click behind the previous one; row-lock waits show up as p99 latency spikes, and Postgres MVCC means every increment also writes a new row version (bloat, autovacuum pressure). This is the canonical hot-row pattern described across system-design sources (DesignGurus "hot keys", DoorDash write-ups, Vetora's naive-single-row counter template, VLDB lock-contention literature).

**Why it happens:**
`clicks = clicks + 1` is simple, obviously correct-looking, and fine in dev. The failure only appears under concurrency on a *single popular row* — exactly the social-burst shape this product targets.

**How to avoid:**
- **INSERT-only click_events** is already the chosen architecture (PROJECT.md) — keep it insert-only on the hot path: one indexed SELECT (resolve code) + one INSERT (event) + redirect. Never `UPDATE` the links row per click.
- Derive dashboard totals from `COUNT(*)` grouped by link, or maintain an async **summary rollup** (batched UPDATE every N seconds/minutes) if the list query needs a stored number. If a stored counter is added later, batch it — never per-request.
- Rolling-30-day uniques likewise computed from events (`COUNT(DISTINCT visitor_hash)` within window) or an `INSERT ... ON CONFLICT (link_id, visitor_hash) DO UPDATE SET last_seen = EXCLUDED.last_seen` upsert — never read-modify-write.

**Warning signs:**
- pg_locks / `pg_stat_activity` showing many transactions waiting on the same links-row lock; p99 redirect latency >> p50 under load test; autovacuum constantly working on `links`.
- Click count in dashboard disagreeing with `COUNT(*)` of click_events (indicates a counter path exists).

**Phase to address:** P-Analytics (event-log design); P-Hardening load test must include a single hot link receiving the full burst, not uniform traffic.

---

### Pitfall 4: Unique-visitor races and bot/crawler inflation

**What goes wrong:**
(a) **Parallel first clicks:** a browser with two tabs (or a preflight + click) hitting the redirect simultaneously before any cookie exists generates two different random IDs → one browser counted as two uniques. (b) **Bot inflation, the bigger real-world error:** the Facebook crawler (`facebookexternalhit`) fetches every posted link for preview generation; email security scanners and chat previews (Slack, WhatsApp) do the same. None keep the visitor cookie → *every* crawler fetch is a "new unique visitor". On social traffic, crawler traffic is a large fraction of total, so raw "Unique" numbers can be inflated several-fold. Vendors document that raw counts "include bots, chat link previews, email security scanners" (Kortli; corroborated by audit guides on double counting).

**Why it happens:**
The redirect handler treats every request as a human click. Crawler traffic is invisible in dev; it only exists where links are shared at scale.

**How to avoid:**
- Classify bots by User-Agent prefix list (`facebookexternalhit`, `Twitterbot`, `WhatsApp`, `Slackbot`, `LinkedInBot`, `Googlebot`, `Applebot`, email-scanner signatures) and store `is_bot` on the click_event. Keep recording (honesty constraint: don't hide traffic) but **exclude bots from the Unique figure** and surface the split in the dashboard or at minimum in the data model so it can be reported honestly.
- Accept and document the parallel-tab double-unique as negligible noise (it cannot be fully fixed without JS or server-side sessions on the redirect path — both out of scope); PRD already frames uniques as "not a claim about distinct humans".
- Never dedupe uniques by IP (no raw IPs stored — PRD §11).

**Warning signs:**
- Unique ≈ Total on social links (every visitor unique → cookie logic broken or all traffic is cookieless crawlers).
- Clicks recorded with User-Agent = `facebookexternalhit` counted in uniques.

**Phase to address:** P-Analytics (bot tagging in schema from day one — retrofitting a column onto a growing event table is a migration on live data); P-Hardening (validate with a scripted crawler user-agent).

---

### Pitfall 5: Visitor cookie semantics (SameSite, domain, HMAC key rotation)

**What goes wrong:**
(a) Setting the visitor cookie with **SameSite=Strict** breaks the entire uniques model for this product: Strict cookies are *not sent* on cross-site top-level navigations, so a click from Facebook arrives with no cookie — every social visitor looks permanently unique and returning visitors never match. (Better Auth's own session cookies default to Lax precisely to survive navigation flows.) (b) **Key rotation nukes uniques:** the cookie stores HMAC(visitor_id); rotating the HMAC secret invalidates every stored hash → all visitors look new for 30 days and 30-day rolling numbers spike. (c) Cookie set on the wrong domain attribute (e.g., bound to the admin host) or `Path` restricted so subsequent redirects don't carry it. (d) HMAC truncated too little/little thought to index size; or hash computed with a non-timing-safe comparison anywhere the hash is compared.

**Why it happens:**
Cookie attributes are copy-pasted from auth boilerplate; HMAC key is treated like any other secret without a rotation policy.

**How to avoid:**
- Visitor cookie: `SameSite=Lax; HttpOnly; Secure; Path=/`, scoped to the short domain. Lax *is* sent on cross-site GET top-level navigations — that's what makes social clicks work.
- Version the cookie payload (e.g., `v1.<random-id>`) and document that rotating the HMAC key resets unique baselines; store the key in server-only env, never in the repo.
- Store HMAC-SHA256 truncated to 16 bytes hex (32 chars) for a compact indexable column; the raw cookie value never touches the DB.
- The cookie is issued in the redirect response itself (`Set-Cookie` on the 302) — no extra round trip, no external calls.

**Warning signs:**
- Uniques ≈ 0 repeat visitors ever (Strict); uniques spike after a deploy (rotation); cookie absent from requests logged on second click of same browser.

**Phase to address:** P-Analytics; key-rotation policy recorded in P-Settings/P-Hardening docs.

---

### Pitfall 6: Short-code collisions, confusable charsets, and route-name clashes

**What goes wrong:**
(a) Collision handling assumes "it won't happen" — birthday math says otherwise: collision probability grows **quadratically** with stored links (1M → 10M links is 100× the risk, per Chanh Le's analysis and Flyn's code-length math). A collision that throws a 500 to the admin is a bug; one that silently overwrites is a catastrophe. (b) **Confusable characters:** base62 codes containing `0/O` or `1/l/I` produce "the link doesn't work" support incidents when read aloud or retyped from print. (c) **Route-name clash:** a short code `login`, `settings`, `api`, `favicon.ico`, `robots.txt`, or `admin` collides with app routes and either breaks the dashboard or shadows the redirect route.

**Why it happens:**
Short codes feel like IDs, so people skip the unique-violation path; pretty alphabets are chosen without confusion analysis; the redirect catch-all route is registered without a reserved-word blocklist.

**How to avoid:**
- Crypto-secure generator (PROJECT.md requirement), **unique constraint** on `code`, and an insert-retry loop: catch unique violation (error code `23505`), regenerate, retry (cap at ~5 attempts; probability makes 5 effectively unreachable at 7+ chars).
- Consider a confusion-resistant alphabet (Crockford Base32 or base58 — drops `0,O,1,l,I`) over raw base62; keeps codes human-transcribable for a social campaign product.
- Reserved-code blocklist (all app route segments + `favicon.ico`, `robots.txt`, `sitemap.xml`, `apple-touch-icon.png`) enforced in Zod + DB CHECK, sized so the blocklist can't be exhausted.
- Decide **code reuse on soft-delete** explicitly: with soft-delete (PROJECT.md), either keep codes permanently taken (simple unique index) or use a partial unique index `WHERE deleted_at IS NULL` and accept reassigned codes create a *new* link whose history doesn't include the old link's events.

**Warning signs:**
- No test that inserts two links and forces a collision (mock generator to a fixed value).
- Any short code equal to an existing route string in `app/`.

**Phase to address:** P-Redirect Core (generator + constraint + reserved list); soft-delete semantics pinned in the same phase as deletion is built.

---

### Pitfall 7: Soft-delete leaking redirects (deleted links still work)

**What goes wrong:**
The redirect resolver looks up by code and forgets the delete filter → deleted/deactivated links keep redirecting (and keep counting clicks) after "deletion". Conversely, over-filtering breaks historical analytics joins. A related subtlety: `deleted_at IS NOT NULL` links must return **410 Gone** (or the product's deliberate "not available" state), and deactivated links a distinct state — the dashboard must show which state each link is in, and the redirect must honor it. PROJECT.md explicitly requires "honors status/expiry, deliberate not-found/gone responses" — including for the inert-in-v1 expiry field (defensive check).

**Why it happens:**
The resolver is written against the happy path; soft-delete is added later and the redirect query isn't revisited. Partial-index + filtered-query semantics in Drizzle are easy to get subtly wrong.

**How to avoid:**
- Resolver query: `WHERE code = $1 AND deleted_at IS NULL` explicitly, then branch on `status`/`expires_at` to choose 302 vs 410 vs the deactivated state.
- Integration tests per state: active → 302; deactivated → chosen state; deleted → 410; expired (seeded directly in DB since UI is inert) → chosen state; unknown → 404.
- If a partial unique index is used for code reuse, mirror the same predicate in *every* code lookup.

**Warning signs:**
- Click events arriving for links whose `deleted_at` is set.
- Dashboard "deleted" link reachable by pasting the short URL.

**Phase to address:** P-Redirect Core (deletion lands with link management) — write the state matrix tests at the same time as delete.

---

### Pitfall 8: Better Auth misconfiguration — especially the seeded admin

**What goes wrong:**
(a) **Seeding via hand-written SQL:** inserting a user/session row with an arbitrary password hash is not recognized by Better Auth (its hash format/params must match its verifier); the admin then can't sign in, or worse, a *compatible-looking* hash from an old tutorial creates a weak-credential account. (b) **baseURL/production mismatch:** cookies go Secure only when baseURL is https (or `useSecureCookies: true`) — deploying behind a proxy with a wrong baseURL yields cookies that never stick or CSRF/origin checks that reject sign-in. (c) **Rate limiter defaults:** enabled only in production, memory storage (fine for single instance — but it silently resets on restart). (d) **Session table stores IP/user-agent by default** (`ipAddress` tracking) — colliding with the "no raw IPs" posture if applied beyond visitor analytics; the admin's own session IP is a different case but the decision must be recorded, not accidental. (e) Disabling CSRF/origin checks "to make things work" during integration and shipping that config.

**Why it happens:** Better Auth is being wired for the first time in a greenfield scaffold; seeding is one-off, untested until deploy day.

**How to avoid:**
- Seed the admin **through Better Auth's own API** (server-side script calling its sign-up/user-creation path) so hashing and IDs match its expectations; verify sign-in immediately after seed as a deployment check.
- Set `baseURL` explicitly from env; keep CSRF/origin checks enabled; use `useSecureCookies` in production; leave rate limiting enabled (its in-memory store is acceptable for a single-instance, single-admin app).
- Explicitly decide `disableIpTracking` vs keeping admin-session IPs, and record it in the PRD/ADR as an analytics-privacy boundary decision.

**Warning signs:**
- Sign-in works in dev over http but not over https in staging (cookie flags/baseURL).
- `.env` mismatches between `BETTER_AUTH_URL` and the deployed origin.

**Phase to address:** P-Foundation (auth wiring + seed script + sign-in smoke test in CI); config re-verified at first deploy.

---

### Pitfall 9: Drizzle 1.0.0-rc pitfalls — v0 tutorials don't compile and old migration folders don't apply

**What goes wrong:**
Drizzle 1.0.0-rc.6 has **breaking changes vs the v0 docs almost every tutorial shows**: relational queries v2 (`defineRelations` with `r.one`/`r.many` replacing per-table `relations()`), the new casing API (`snakeCase.table(...)` helpers replacing `drizzle({ casing })`), and a **changed migration-folder layout** (per-migration folders with `migration.sql` + `snapshot.json`; legacy flat folders need `drizzle-kit up`). Mixing v0 snippets from blog posts with the RC produces subtle type errors or, worse, runtime behavior differences. Also: `drizzle-kit generate` only writes files (never touches the DB) — teams that assume "generate" applied the migration get schema drift; and RC versions move, so a loose `^1.0.0-rc` range can pull a different RC between CI and prod.

**Why it happens:** RC docs are new; muscle memory and tutorials are v0; `push` vs `generate`+`migrate` confusion is the most common Drizzle workflow error.

**How to avoid:**
- Pin the exact RC version (`1.0.0-rc.6`) — no ranges — and record the pin in the ADR; upgrade deliberately with changelog review.
- Authoritative workflow: `generate` → review SQL → `migrate` (versioned); treat `push` as a dev-only convenience, never against a database with real data.
- Keep migrations + snapshots in git (verified docs requirement); run `migrate` in the deployment step, not at app boot.
- Schema for this product: `uniqueIndex` on `code` (extra-config array form), index on `click_events(link_id, created_at)`, FK to links — validated by generating and eyeballing the SQL in the phase review.

**Warning signs:**
- TypeScript errors referencing `relations()` in schema files (v0 API); `meta/_journal.json` alongside flat SQL files (legacy layout); CI and prod showing different Drizzle versions in the lockfile diff.

**Phase to address:** P-Foundation (schema + first migration + pinned versions); every subsequent phase's migration review.

---

### Pitfall 10: Next.js 16 `proxy.ts` surprises — Node-only runtime, matcher overhead, static-route confusion

**What goes wrong:**
Teams reaching for middleware-era knowledge hit three verified Next.js 16 facts: (a) **`proxy.ts` always runs on the Node.js runtime — edge is not supported and `export const runtime` in a proxy file makes `next build` throw** (dev logs an error and falls back). Copying an edge-runtime pg-driver pattern from old middleware examples is dead-on-arrival; conversely, this is *good* news — the Node runtime can use standard `pg`. (b) **Proxy runs on every request by default** including static assets and prefetches; without a matcher it adds overhead to every asset request — wasteful on a redirect-heavy app. (c) Static-optimization confusion: dynamic-ness of route handlers/proxy is inferred; assuming "it's dynamic because it redirects" without reading the request can produce a prerendered (cached) response — pitfall 2's (c).

**Why it happens:** The middleware→proxy rename landed in v16; 18 months of blog posts show `middleware.ts` + edge examples; muscle memory fills the gap.

**How to avoid:**
- Put redirect resolution in a **route handler** (`app/r/[code]/route.ts` shape) on the Node runtime, not in proxy; use `proxy.ts` only for host normalization/redirect-to-canonical-host concerns, with a tight `config.matcher` excluding `_next/static`, `_next/image`, `favicon.ico`, and prefetch headers.
- Never add `export const runtime = 'edge'` to proxy.ts (build error, verified in Next source `get-page-static-info.ts` and the v16 upgrade guide).
- Confirm with `next build` output that the redirect route is dynamic; add the two-codes-two-locations test (pitfall 2).

**Warning signs:**
- Build error mentioning "Route segment config is not allowed in Proxy file".
- Proxy logs firing on `/_next/static/*` requests.

**Phase to address:** P-Redirect Core (route architecture decision); P-Foundation (proxy/matcher scaffolding if host normalization is built early).

---

### Pitfall 11: Connection-pool discipline on a Postgres-only stack

**What goes wrong:**
No Redis by design — every redirect hits Postgres. Under burst, an unbounded or per-request pg connection strategy exhausts `max_connections` (default 100) and the app starts failing *all* requests, not just redirects. Serverless-style deployments multiply this (each instance opens its own pool). Conversely, a pool sized too small serializes clicks behind pool waits, faking pitfall-3 symptoms.

**Why it happens:** Dev with Docker Postgres never shows pool exhaustion; the failure appears precisely during the social burst the product is built for.

**How to avoid:**
- One module-scope Drizzle + `pg.Pool` per process (standard node-postgres driver), `max` sized to load-test results (~10–20 to start), `statement_timeout` and `idle_timeout` set; never create clients per request.
- Keep the redirect path at exactly 2 statements (SELECT resolve + INSERT event) — no await chains, no transactions needed (single INSERT is atomic).
- Load test (P-Hardening requirement in PROJECT.md) must report connection usage explicitly — it's already called out there; treat pool saturation as a hard failure criterion.
- This is the layer where "defer Redis" is validated by measurement, not guesswork — if a measured wall exists (pool waits, WAL pressure), that's the evidence the PROJECT.md deferral clause asks for.

**Warning signs:**
- `FATAL: too many connections` in pg logs; p99 latency floor at pool-acquisition time; connection count growing with traffic in monitoring.

**Phase to address:** P-Foundation (pool setup correct from the first migration run); P-Hardening (burst load test with one hot link + connection metrics).

---

### Pitfall 12: SSRF if favicons/metadata are ever fetched

**What goes wrong:**
If the dashboard ever shows destination favicons or OG previews and fetches them server-side, user-supplied URLs become an SSRF vector hitting internal services. The 2026 CVE record is exactly this bug shape: Plane's `fetch_and_encode_favicon()` SSRF (CVE-2026-39843) via **default redirect-following**; Trilium's link-preview SSRF (GHSA-8h94-9q2r-jhqp) via **DNS rebinding** after hostname validation; AliasVault favicon-extraction SSRF. Validate-then-fetch without re-checking every hop is provably insufficient.

**Why it happens:** "We only fetch the favicon" sounds harmless; redirects and rebinding defeat single-check designs.

**How to avoid:**
- **Preferred for v1: never fetch server-side.** Render favicons via a first-party proxy route (or Google's public favicon service from the *browser*, which keeps the fetch off your server) or just show a letter-avatar; the redirect path stays fetch-free per PROJECT.md.
- If server-side fetching is ever approved (PRD/CLAUDE.md requires explicit approval): block private/reserved IP ranges **before the initial request and at every redirect hop**, pin resolved IPs, disable redirect auto-following, cap size/time, and re-resolve DNS per hop (fetch-by-IP with Host header). Cite the CVEs above in the ADR as the reason.
- Zod validation of destination URLs (pitfall 1) does **not** substitute for fetch-time controls — they are different attack surfaces.

**Warning signs:**
- Any `fetch()` on a value derived from link.destination in server code; a favicon column populated by a background fetcher; `followRedirect: true` (default) anywhere.

**Phase to address:** Decision recorded in P-Dashboard planning (what favicon display strategy); any fetch feature is P-Hardening-or-later with an ADR.

---

### Pitfall 13: Configurable short domain — stale caches, host mismatch, and validation gaps

**What goes wrong:**
The Settings-editable domain (PROJECT.md: "applies to newly created links; redirect stays host-agnostic") breaks in four mundane ways: (a) UI builds short URLs from an env var (`NEXT_PUBLIC_SHORT_DOMAIN`) that no longer matches the DB setting → dashboard shows wrong links after a Settings edit; (b) cached settings per server instance → two instances disagree; (c) **host-agnostic resolution regresses**: a lookup that filters by configured host 404s legitimate traffic arriving on an old/alternate host (apex vs www, previous domain) — PROJECT.md explicitly requires accepting *any* host routing to the app; (d) domain validation accepts a pasted `https://go.example.com/` with scheme+path, storing garbage used to build URLs.

**Why it happens:** The domain is easy ("just a string"), so it's read from config in some places and DB in others; validation is skipped because "it's the admin typing it".

**How to avoid:**
- Single source of truth: DB settings row, read server-side; short URL construction is one typed helper (`shortUrlFor(code)`) used by dashboard, copy button, QR (if ever), everywhere. No env fallback in UI code.
- Store domain as bare host (validated: one label-structure, no scheme/path/port, IDN normalized via `new URL('https://' + input)`); changing it does **not** rewrite existing links (decided) — show that consequence in Settings copy.
- Redirect resolver never filters by configured host — code lookup is host-agnostic by design; a test hits the redirect with a `Host: something-else` header and expects a correct redirect.
- Invalidation: read settings per request (cheap indexed single-row read) or cache with short TTL and explicit bust on save; document the choice.

**Warning signs:**
- Short URLs in dashboard differing from the domain in Settings; redirect 404s when accessed via the apex domain but works via www.

**Phase to address:** P-Settings (feature) with the helper introduced in P-Redirect Core so it's never env-bound.

---

### Pitfall 14: Dashboard honesty bugs — stale numbers, silent copy failure, missing state coverage

**What goes wrong:**
The dashboard is the product's face, and its failure modes are unglamorous but ship-breaking: (a) **copy silently fails** — `navigator.clipboard.writeText` needs a secure context and can be denied; on failure the button shows success anyway (fabricated success violates the honesty constraint), or shows nothing and the admin thinks it worked; (b) counts shown from the `links` counter column while the events table says otherwise (drift from a batch job that isn't running); (c) states invisible — deactivated/expired/deleted links render identically to active ones, or empty/error states missing so a failed fetch looks like "no links"; (d) optimistic updates that roll back invisibly when the server rejects (duplicate, invalid URL).

**Why it happens:** Clipboard, skeleton, and error paths are the last 20% that demos skip; counter-vs-events drift appears only after the rollup job exists and misfires.

**How to avoid:**
- Copy: try clipboard API → catch → fallback (legacy `execCommand` or textarea select) → final fallback "select and copy manually" dialog; announce result via aria-live (PROJECT.md a11y requirement); never optimistic success.
- Numbers: derive from `COUNT` over click_events (or the batch job's fresh output) with one code path shared by summary panel and table; a nightly consistency check comparing counter vs `COUNT(*)` if both exist.
- State coverage as acceptance criteria: loading (skeleton), empty (with CTA), error (with retry), deactivated, expired, deleted rows — each rendered distinctly and tested in Playwright.
- Pagination: newest-first with stable ordering (created_at + id tiebreak) so soft-deleted rows filtering doesn't shift pages mid-use.

**Warning signs:**
- Copy button with no catch handler; any state list missing from Playwright specs; summary total ≠ SUM of table rows.

**Phase to address:** P-Dashboard; copy fallback + states as explicit plan checklist items, not stretch goals.

---

## Technical Debt Patterns

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| Counter column updated on every click | Dashboard list needs no GROUP BY | Hot-row lock queue on burst links; MVCC bloat; counter drift | Never on the request path; only via batched rollup |
| Regex destination validation | 10 minutes of work | Open-redirect class bug on every shared link | Never — parse+allowlist from day one |
| `push` instead of `generate`+`migrate` for Drizzle | Faster dev loop on greenfield | No versioned migration history; prod schema drift; cannot review SQL | Dev-only against throwaway DBs, never post-first-deploy |
| `NEXT_PUBLIC_SHORT_DOMAIN` env fallback | Quick UI wiring | Two sources of truth once Settings lands; wrong URLs after domain change | Only pre-P-Settings, deleted before Settings ships |
| Storing raw User-Agent + IP "just in case" | Easier debugging | Violates no-raw-IP posture; data-protection exposure on a leak | Never for visitors; hash/persist only derived fields |
| Skipping bot tagging in click_events schema | Smaller v1 schema | Retrofit migration on the highest-volume table; unreconstructable history | Never — one boolean column at table creation |
| In-memory settings cache with no bust | One less query | Multi-instance disagreement after domain edit | Single instance + explicit save-bust, acceptable short-term |

## Integration Gotchas

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| Better Auth | Hand-written SQL seed for the admin account | Seed via Better Auth's server API; smoke-test sign-in post-deploy |
| Better Auth + reverse proxy | Missing `baseURL` / trust-proxy config → cookies insecure or CSRF rejects | Set `baseURL` explicitly; `useSecureCookies: true` in prod; verify Set-Cookie through the proxy |
| Drizzle Kit RC | Applying v0 `relations()` API and flat migration folders from tutorials | RC API: `defineRelations`, casing helpers, per-folder migrations; `drizzle-kit up` for legacy folders |
| Next.js 16 proxy | `export const runtime = 'edge'` in proxy.ts (build error) | Proxy is Node-only; keep redirect logic in route handlers |
| Postgres (docker:5433 → prod) | Different `max_connections`/locale/extensions between dev and prod | Mirror prod settings in compose; load test against prod-like config |
| Clipboard API | Assuming it always works | Secure-context requirement + permission denial handling with fallback chain |

## Performance Traps

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| Hot-row counter UPDATE (pitfall 3) | p99 ≫ p50 on redirect; lock waits on one row | INSERT-only events + async rollup | Tens of concurrent clicks on one link — exactly the social-burst shape |
| Unindexed click_events queries | Dashboard slows as events grow | Index `(link_id, created_at)`; uniques query written against the index | ~10⁵–10⁶ events (days, not months, at 100k+/day) |
| Per-request connection churn | `too many connections` under burst | Single module-scope pool, sized + `statement_timeout` | Burst onset; any concurrency > pool size |
| Proxy on all routes (no matcher) | Extra hop on every static asset | Tight `config.matcher` | Always, proportional to asset requests |
| Unbounded rolling-30-day computation per row | Links-table render recomputes uniques per row (N queries) | One grouped query for the page's link IDs; paginate | First page with 25+ links and heavy events |
| COUNT(*) over full history for totals | Slow dashboard as events accumulate | Rollup summary table maintained by batch job | ~10⁷+ events total |

## Security Mistakes

| Mistake | Risk | Prevention |
|---------|------|------------|
| Blocklist URL schemes (`!= 'javascript:'`) | Bypass via `data:`, `vbscript:`, whitespace tricks | Allowlist parse: `new URL()` + `http/https` only + credentials/control-char rejection |
| Trusting `X-Forwarded-For` for analytics | Header spoofing poisons any IP-derived logic | No IP-derived logic at all (no raw IPs stored) — design already avoids it; keep it that way |
| HMAC key in client-reachable code or `.env` committed | Visitor-ID forgery → uniques meaningless; secret leak | Server-only env, key rotation policy, payload versioning |
| Redirect emitting stored string raw into `Location` | CRLF/header injection if validation ever regresses | Emit `new URL(stored).toString()` from re-validated value; header set via framework API only |
| Disabling Better Auth CSRF/origin checks during debugging | Login CSRF / session fixation class bugs | Keep checks on; fix baseURL instead |
| Server-side favicon/metadata fetch of destinations | SSRF into internal network (CVE-2026-39843 shape) | No server-side fetch in v1; if ever approved, per-hop private-IP blocking + IP pinning (pitfall 12) |

## UX Pitfalls

| Pitfall | User Impact | Better Approach |
|---------|-------------|-----------------|
| Copy button that "succeeds" silently | Admin shares a URL that was never copied | Fallback chain + aria-live announcement; manual-select fallback |
| Deleted/expired/deactivated rows look identical to active | Admin wonders why a shared link 404s | Distinct row states + status badge; honest redirect states (404/410) |
| Domain change rewrote nothing but UI implies it did | Admin expects old links to move | Settings copy states "applies to newly created links"; per-link full URL always shown |
| Click counts that include crawlers, presented as human | Admin misjudges campaign performance | Tag bots in data; either exclude from Unique or footnote the split honestly |
| Optimistic delete with no rollback UI | Link "disappears" but server failed; admin confusion | Confirm dialog (already required) + server-confirmed row removal with error toast |

## "Looks Done But Isn't" Checklist

- [ ] **Redirect route:** two different codes give two different `Location`s — verify not statically prerendered; `Cache-Control: no-store` present
- [ ] **Destination validation:** tests exist for `javascript:`, `data:`, `//evil.com`, `https:/\evil.com`, `user:pass@`, CRLF, whitespace — all rejected at create AND emit
- [ ] **Short codes:** forced-collision test (stubbed generator) proves retry; reserved-word blocklist tested against every `app/` route segment
- [ ] **Soft delete:** deleted link returns 410 (not redirect, not 200); click_events stop accruing; dashboard shows deleted state
- [ ] **Uniques:** same browser's second click within 30 days does not increment Unique; bot UA does not increment Unique
- [ ] **Cookie:** visitor cookie `SameSite=Lax; Secure` in prod; second visit carries it (Playwright cross-navigation check)
- [ ] **Settings domain:** edit domain → new links use it, old links unchanged, redirect still works on arbitrary Host header
- [ ] **Copy:** success path, permission-denied path, and insecure-context fallback all exercised
- [ ] **Migrations:** `drizzle generate` SQL reviewed in PR; `migrate` runs on a fresh docker Postgres in CI; lockfile pins exact RC
- [ ] **Auth:** seeded admin can sign in on a fresh deploy (post-migrate smoke test); CSRF/origin checks verified on, not disabled
- [ ] **Load test:** hot-link burst scenario (not uniform load) with p50/p95/p99, error rate, and pg connection usage reported

## Recovery Strategies

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| 301-status redirects already cached by browsers | HIGH | Ship 302 going forward; can't purge browsers — communicate; worst case requires new codes |
| Counter drift (counter ≠ COUNT(events)) | LOW | Recompute counter from events once; then delete the per-request counter path |
| Bad destination URL stored (validation gap discovered later) | MEDIUM | Audit query for scheme/host violations; bulk-fix or deactivate affected links; add regression tests |
| HMAC key leaked/rotated | MEDIUM | Rotate key; accept 30-day uniques baseline reset; version payload to distinguish eras |
| Visitor cookie shipped as Strict | MEDIUM | Flip to Lax; uniques self-heal within the rolling window; no data repair needed |
| Colliding/reserved short code already live | MEDIUM | Deactivate the colliding link (soft-delete), reissue code; add reserved list |
| click_events schema missing bot flag | MEDIUM | Add column (nullable default), backfill via UA match where UAs were logged; if UAs weren't stored, accept unfixable history |
| Migration applied that shouldn't have (push drift) | HIGH | Restore from backup; re-derive migration history; never patch prod by hand going forward |

## Pitfall-to-Phase Mapping

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| 1. Open redirect gaps | P-Redirect Core | Adversarial scheme/URL test suite green at create + emit |
| 2. Status codes / caching / prerender | P-Redirect Core | Two-codes-two-locations test; build output shows dynamic route; no-store header asserted |
| 3. Hot-row counters | P-Analytics | No `UPDATE ... clicks` in codebase; hot-link burst load test passes |
| 4. Uniques races + bot inflation | P-Analytics | Bot-UA click does not change Unique; repeat-visit dedupe test |
| 5. Visitor cookie semantics | P-Analytics | Playwright cross-site click carries cookie; Lax verified; rotation documented |
| 6. Code collisions/reserved words | P-Redirect Core | Forced-collision test; reserved list generated from routes in CI |
| 7. Soft-delete leaking redirects | P-Redirect Core | State matrix tests (active/deactivated/deleted/expired/unknown) |
| 8. Better Auth misconfig/seed | P-Foundation | Fresh-deploy sign-in smoke test; CSRF/origin on; IP-tracking decision recorded |
| 9. Drizzle RC pitfalls | P-Foundation | Fresh-docker migrate in CI; exact version pinned; SQL reviewed per phase |
| 10. proxy.ts surprises | P-Redirect Core / P-Foundation | Build green without runtime exports; matcher excludes assets |
| 11. Connection pools | P-Foundation / P-Hardening | Load test reports connection usage within budget |
| 12. SSRF via favicon/metadata | Decision at P-Dashboard | No server-side fetch of destination values in codebase (grep gate) |
| 13. Configurable domain | P-Settings (+ helper in P-Redirect Core) | Host-header-agnostic redirect test; post-edit URL consistency test |
| 14. Dashboard honesty bugs | P-Dashboard | Playwright specs for every state; copy fallback tests; counter-consistency check |

## Sources

- **Official docs / source (Context7, MEDIUM per seam):**
  - Next.js v16 upgrade guide — https://github.com/vercel/next.js/blob/canary/docs/01-app/02-guides/upgrading/version-16.mdx
  - Next.js proxy file-convention reference — https://github.com/vercel/next.js/blob/canary/docs/01-app/03-api-reference/03-file-conventions/proxy.mdx
  - Next.js source, proxy runtime rejection — https://github.com/vercel/next.js/blob/canary/packages/next/src/build/analysis/get-page-static-info.ts
  - Drizzle v0-to-v1 (RC) changes — https://github.com/drizzle-team/drizzle-orm-docs/blob/main/src/content/docs/pg/v0-v1-changes.mdx
  - Drizzle FAQ (generate vs migrate vs push) — https://github.com/drizzle-team/drizzle-orm-docs/blob/main/src/content/docs/faq.mdx
  - Better Auth cookies — https://github.com/better-auth/better-auth/blob/main/docs/content/docs/concepts/cookies.mdx
  - Better Auth rate limiting — https://github.com/better-auth/better-auth/blob/main/docs/content/docs/concepts/rate-limit.mdx
  - Better Auth advanced options (CSRF/origin, IP tracking, cookie attributes) — https://github.com/better-auth/better-auth/blob/main/docs/content/docs/reference/options.mdx
- **Community / CVE sources (websearch, MEDIUM cross-checked):**
  - CISA Vulnerability Summary SB21-123 (open redirect in a shortener) — https://www.cisa.gov/news-events/bulletins/sb21-123
  - CVE-2026-39843, Plane favicon SSRF via redirect-following — https://www.sentinelone.com/vulnerability-database/cve-2026-39843
  - GHSA-8h94-9q2r-jhqp, Trilium link-preview SSRF via DNS rebinding — https://github.com/TriliumNext/Trilium/security/advisories/GHSA-8h94-9q2r-jhqp
  - Reference SSRF-safe favicon fetcher (block private IPs at every hop) — https://github.com/VeteranBoLuo/favicon-api
  - Hot keys / hot partitions — https://designgurus.substack.com/p/how-to-prevent-hot-keys-and-hot-partitions
  - Naive single-row Postgres counter template — https://www.vetoralabs.com/system-design/distributed-counter-v0-naive
  - VLDB vol.9, Leveraging Lock Contention (Yan et al. 2016) — https://www.vldb.org/pvldb/vol9/p444-yan.pdf
  - Postgres isolation anomalies (UPDATE row-lock serialization) — https://dansvetlov.me/postgres-anomalies
  - Short URL code length math — https://www.flyn.to/blog/short-url-code-length
  - Short code generation, quadratic collision growth — https://www.chanhle.dev/en/blog/url-shortener-short-code-generation
  - Identifier strategy guide (nanoid vs counter vs UUID) — https://medium.com/@izwrt/generating-unique-ids-a-practical-guide-to-counter-based-encoding-nanoid-uuid-and-more-1c15b0c3f860
  - Bot/preview/scanner click inflation — https://kortli.com/link-analytics
  - Fingerprint-hash uniques without cookies — https://www.shortlylink.com/faq
  - Analytics double-counting audit method — https://www.callix.io/blog/how-to-audit-your-analytics-setup-for-gaps-and-double-counting
- **Training-data reasoning (flagged, not doc-verified this run):** static-prerender inference details for App Router route handlers; parallel-tab double-unique magnitude; Playwright clipboard fallback specifics — treat as hypothesis, verify during phase planning.

---
*Pitfalls research for: authenticated URL-shortening / link-management on Next.js 16 + Postgres-only stack*
*Researched: 2026-12-22*
