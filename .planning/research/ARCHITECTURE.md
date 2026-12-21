# Architecture Research

**Domain:** Authenticated URL shortening / link-management workspace (single-admin, first-party redirects at social-campaign scale)
**Researched:** 2026-12-22
**Confidence:** MEDIUM — architecture shape cross-verified against production shorteners (Dub, Shlink); Next.js specifics from version-matched official docs via Context7; Postgres capacity from a published benchmark. Two design choices are flagged LOW where ecosystem sourcing was thin (see Sources).

## Standard Architecture

### System Overview

Production shorteners all converge on the same shape: a **public, latency-critical redirect hot path**, an **authenticated write/read path for link management**, an **async analytics ingestion step** that never blocks the redirect, and a **configuration store** for domain/settings. What differs is only how much infrastructure each product puts under those components. Dub (verified from its self-hosting docs) runs six-plus external services — Vercel edge middleware + Upstash Redis cache for the hot path, PlanetScale MySQL for metadata, Tinybird/ClickHouse for click events, QStash for background jobs — to handle 100M+ clicks. At this project's scale (100k–150k/day, ~1.16–1.74 visits/sec average), **all four roles fit inside one Next.js modular monolith over one PostgreSQL database**, which is the fixed stack.

```
┌──────────────────────────────────────────────────────────────────────────┐
│ PUBLIC REDIRECT HOT PATH  (unauthenticated, latency-critical)            │
│                                                                          │
│   Visitor ──GET /:code──► [ Redirect Handler  app/[code]/route.ts ]      │
│   (Facebook,    ◄──302/307─────────────┘   Node runtime, host-agnostic   │
│    browsers)   + Set visitor cookie                                      │
│                    │                                                     │
│                    │ 1 indexed unique-index lookup (code → link)         │
│                    ▼                                                     │
│              [ links table ]  ── status / expiry / soft-delete check     │
│                    │                                                     │
│                    └── after() ──► [ Analytics Task (post-response) ]    │
│                                     click_events INSERT +                │
│                                     link_visitors upsert                 │
├──────────────────────────────────────────────────────────────────────────┤
│ AUTHENTICATED DASHBOARD PATH  (Better Auth session; server actions/RSC)  │
│   [ Creation Service ]   Zod validate → code generator → links INSERT    │
│   [ Links Management ]   list / copy / duplicate / edit / activate /     │
│                          soft-delete (newest first, paginated)           │
│   [ Usage Summary ]      real stats: total links, active links           │
│   [ Settings Page ]      short domain + profile + theme                  │
├──────────────────────────────────────────────────────────────────────────┤
│ SERVICES / REPOSITORIES  (typed, server-only business logic)             │
│   linksService · redirectService · analyticsService · settingsService    │
├──────────────────────────────────────────────────────────────────────────┤
│ POSTGRESQL  (the only data store)                                        │
│   links · click_events (monthly partitions) · link_visitors ·            │
│   app_settings · Better Auth user/session tables                         │
└──────────────────────────────────────────────────────────────────────────┘
```

### Component Responsibilities

| Component | Responsibility | Typical Implementation (and this project's) |
|-----------|----------------|---------------------------------------------|
| Creation service | Validate destination URL, generate collision-resistant code, persist link, build the display short URL from the configured domain | Server Action → Zod 4 → crypto-secure base62 → INSERT with unique-constraint retry (Shlink does the same; slug conflicts surface as conflict errors, not silent retries) |
| Redirect handler | Resolve short code host-agnostically, enforce status/expiry/soft-delete, issue first-party visitor cookie, respond 302/307 (deliberate 404/410 otherwise) | `GET` Route Handler at `app/[code]/route.ts`; GET handlers are **dynamic by default in Next 15+/16** (verified) so every click re-hits the DB; zero external calls |
| Analytics task | One `click_events` row per accepted visit + rolling-30-day visitor identity (HMAC of first-party cookie, no raw IPs) | `after()` from `next/server` (stable in Next 16, runs even after `redirect()`/`notFound()`; drains on SIGTERM when self-hosted with `next start`) — one INSERT + one `ON CONFLICT DO UPDATE` per accepted click |
| Settings/domain config | `short_domain`, profile, theme. Domain changes apply to **newly created links only**; redirect resolution ignores Host | `app_settings` single-row table read through a service with a process-local cache invalidated on write |
| Dashboard read path | Links table (Original URL → Short link with Copy → All Clicks → Unique → Actions), usage summary | Server Components + indexed `COUNT` queries derived from `click_events`/`link_visitors` — no mutable counter columns |

## Recommended Project Structure

```
link-shortner/                 (repo root = project root; alias @/* → root)
├── app/
│   ├── login/page.tsx              # sign-in (no registration — seeded admin)
│   ├── (dashboard)/
│   │   ├── layout.tsx              # protected shell: header (My links, Settings, logout, theme)
│   │   ├── links/page.tsx          # links table + create + usage summary
│   │   └── settings/page.tsx       # profile, theme, short domain setup
│   ├── [code]/route.ts             # REDIRECT HOT PATH (public GET handler)
│   ├── layout.tsx                  # root layout
│   └── globals.css
├── lib/
│   ├── db/
│   │   ├── client.ts               # Drizzle client over a single pg Pool (server-only)
│   │   └── schema.ts               # links, click_events, link_visitors, app_settings
│   ├── repositories/               # SQL only — no business rules
│   │   ├── links.ts
│   │   ├── clicks.ts               # click_events insert; partition-aware
│   │   ├── visitors.ts             # upsert + rolling-window count
│   │   └── settings.ts
│   ├── services/                   # business logic, server-only ("server-only" import)
│   │   ├── links.ts                # create/edit/duplicate/activate/delete
│   │   ├── redirect.ts             # lookup + status semantics + cookie issuance
│   │   ├── analytics.ts            # the after() callback body
│   │   └── settings.ts             # cached read-through, invalidated on write
│   ├── codes.ts                    # crypto-random base62 generator + RESERVED_WORDS
│   ├── validation/                 # Zod schemas (destination URL, settings, actions)
│   └── auth/                       # Better Auth config + session helpers
├── components/                     # shadcn/ui + feature components (presentational)
├── drizzle/                        # generated migrations + custom SQL (partitions)
├── drizzle.config.ts
├── proxy.ts                        # OPTIONAL — not needed in v1 (see note)
└── tests/                          # Vitest unit/integration + Playwright UI specs
```

### Structure Rationale

- **`app/[code]/route.ts` as the hot path:** a Route Handler (not a page) returns a raw 302 with zero React rendering. Static app routes (`/login`, `/links`, `/settings`) take routing precedence over the dynamic `[code]` segment in App Router, so generated codes must be filtered against a reserved-word list at generation time (`codes.ts`) — a code like `settings` would otherwise be unreachable.
- **`lib/repositories/` vs `lib/services/`:** keeps SQL and business rules separable so the redirect service is a thin, testable unit (lookup + decision) — exactly what the load-test phase will exercise.
- **No `proxy.ts` in v1:** the redirect handler is host-agnostic by requirement, so Host-based routing/rewrites are unnecessary; middleware/proxy adds a hop to every request on the hot path. Introduce it only if a future requirement separates dashboard and short domains at the routing layer.
- **No `app/api/` surface in v1:** mutations go through Server Actions (auth-checked); the only public endpoint is the `[code]` handler. This keeps the auth/ownership review surface small.

## Architectural Patterns

### Pattern 1: Domain-at-write, host-agnostic resolution (configurable short domain)

**What:** The configured short domain is used **only when constructing display/copy URLs** (at creation time, stored on the link row as `created_domain` per PROJECT.md). Redirect resolution looks up the code with a unique index and ignores the Host header entirely — any host routing to the app resolves the same link.
**When to use:** Whenever the short domain is operator-configurable (Settings page, per this project) rather than a build-time constant.
**Trade-offs:** Costs one text column and means "which domain is canonical" is a display concern, not a routing concern. Avoids Shlink's reported failure mode where Host-header handling behind reverse proxies changes which links resolve.
**Example:**
```typescript
// lib/services/redirect.ts (server-only)
export async function resolveRedirect(code: string, cookie: string | undefined) {
  const link = await linksRepo.findByCode(code);          // unique index on lower(code)
  if (!link || link.deletedAt) return notFoundResponse();
  if (link.status === "inactive") return inactiveResponse();
  if (link.expiresAt && link.expiresAt < new Date()) return goneResponse();

  const visitorHash = await getOrCreateVisitorHash(cookie); // HMAC-SHA256, no raw IP
  after(() => analyticsService.recordClick(link.id, visitorHash)); // never awaited inline
  return new Response(null, {
    status: 302,
    headers: {
      Location: link.destinationUrl,
      "Cache-Control": "private, no-store",   // keeps click counts honest
      "Set-Cookie": visitorCookie(visitorHash), // first-party on short domain
    },
  });
}
```

### Pattern 2: Post-response analytics via `after()`

**What:** The redirect responds first; the click row is written after the response completes using `after()` from `next/server` (stable in Next 16; fully supported self-hosted with `next start`; the server drains pending callbacks on SIGINT/SIGTERM with a 10–30s drain period — verified from official docs).
**When to use:** Any hot path where persistence must not add latency and may be degraded under overload.
**Trade-offs:** Under extreme burst, `after()` callbacks still consume event-loop time and pool connections; on crash, the last in-flight clicks are lost (acceptable for analytics, unacceptable for redirects — which is the correct failure asymmetry). If load tests show callback pile-up, the degradation lever is sampling/dropping analytics writes, **never** failing the redirect.
**Example:** see `after(() => analyticsService.recordClick(...))` above; the callback is wrapped in try/catch so an analytics failure can never affect an already-sent 302.

### Pattern 3: Rolling-30-day uniques via a visitor table with `last_seen_at`

**What:** `link_visitors(link_id, visitor_hash, first_seen_at, last_seen_at)` with PK `(link_id, visitor_hash)`. Every accepted click upserts `last_seen_at = now()`. The Unique column = `COUNT(*) WHERE link_id = $1 AND last_seen_at >= now() - interval '30 days'` over an index on `(link_id, last_seen_at)`. Visitor identity = HMAC-SHA256 of a random first-party cookie issued from the short domain; raw IPs never stored (PRD §11).
**When to use:** Exact rolling-window semantics with a write cost of one upsert per click (both Dub-scale products and analytics literature prefer event-table `COUNT(DISTINCT)` or HLL sketches instead — this design trades read-time scans for write-time maintenance, which suits a redirect path that is write-dominated only by two small statements).
**Trade-offs (honest):** This exact pattern was **not found as a documented ecosystem standard** (LOW confidence on ecosystem adoption) — it is a plausible, simple design that must be validated in phase research/testing. The verified alternatives are (a) exact `COUNT(DISTINCT visitor_hash)` over `click_events` with window functions, and (b) daily-bucket aggregation summed over 30 buckets. This design stays exact, needs no extensions (HLL requires pg-hll), and answers a single link's count in one indexed scan — at 100k–150k clicks/day the other patterns' benefits (compression, approximate speed) are not yet needed.
**Example:**
```typescript
// lib/repositories/visitors.ts
await db.insert(linkVisitors)
  .values({ linkId, visitorHash, firstSeenAt: now, lastSeenAt: now })
  .onConflictDoUpdate({
    target: [linkVisitors.linkId, linkVisitors.visitorHash],
    set: { lastSeenAt: sql`now()` },
  });

export const rollingUniqueCount = (linkId: number) =>
  db.select({ n: count() }).from(linkVisitors)
    .where(and(eq(linkVisitors.linkId, linkId),
               gte(linkVisitors.lastSeenAt, sql`now() - interval '30 days'`)));
```

## Data Flow

### Request Flow — Redirect (the hot path)

```
Visitor (Facebook in-app browser / web)
    ↓ GET /:code (any host → app)
app/[code]/route.ts (Node runtime, dynamic by default — never force-static)
    ↓ resolveRedirect(code)
linksRepo.findByCode → PostgreSQL unique index on code   (~1 indexed read, sub-ms)
    ↓ active? not expired? not deleted?
302/307 + Location: destination + Set-Cookie visitor id + Cache-Control: private, no-store
    ↓ after()
analyticsService.recordClick → click_events INSERT (partition for current month)
                              → link_visitors upsert (last_seen refresh)
```

### Request Flow — Create / manage link (dashboard)

```
Admin browser → Server Action → Better Auth session check (server-side)
    → Zod validate (HTTP/HTTPS destination only)
    → codes.ts generator (crypto-random base62, reserved-word filtered)
    → linksRepo.insert (unique-constraint collision → regenerate, bounded retries)
    → revalidatePath("/links") → short URL built from settingsService.getShortDomain()
```

### Key Data Flows

1. **Short domain propagation:** `app_settings.short_domain` → read once per creation action → stored on the link (`created_domain`) → dashboard renders/copy uses the stored value. Domain edits in Settings never rewrite existing links (per PROJECT.md) and never touch the redirect path.
2. **Visitor identity:** random token set on first visit (cookie on the short domain, Secure/HttpOnly/SameSite=Lax) → HMAC-SHA256(token, server-only secret) stored as `visitor_hash` in `click_events` and `link_visitors`. Raw token and raw IPs are never persisted. Secret rotation resets visitor continuity — acceptable, documented.
3. **Counts for the dashboard:** All Clicks = indexed `COUNT` on `click_events(link_id, occurred_at)`; Unique = rolling-30-day count on `link_visitors(link_id, last_seen_at)`. No `UPDATE links SET clicks = clicks + 1` anywhere (see Anti-Pattern 1).

## How Far Postgres-Only Carries This Load (key research question)

**Verdict: comfortably — with correct patterns. The first bottlenecks are in the Node app, not Postgres.**

- **Load math:** 150k/day ≈ 1.74 visits/sec average. Social/Facebook bursts realistically spike 10–100× the daily average, i.e. ~20–200 req/s; design and load-test the hot path to survive ~500 req/s sustained spikes (~290× the average) before approving production sizing (PROJECT.md requires load testing anyway).
- **Verified capacity headroom:** a pgbench select-only (point-lookup) benchmark on PostgreSQL 19 measured **1.5M point-select TPS over localhost TCP** on a single desktop CPU (2M+ over unix sockets; getbent.io). Even at a fraction of that on a small cloud VM, one redirect costs ~1 indexed read + 2 tiny writes (~3 simple statements); at 500 req/s that is ~1,500 simple statements/sec — roughly three orders of magnitude inside Postgres's demonstrated point-lookup capacity on modest hardware.
- **Why Dub needs Redis and this project does not:** Dub's edge cache exists because its redirect functions run globally, far from the database. A single-region Next.js server is 1–2ms from its Postgres; an indexed code lookup already behaves like a cache hit. Redis would add a failure mode, not remove a bottleneck, at this scale.

### Breaking Points, In Order (and the pre-built answers)

1. **First: connection management.** A naive `pg` Pool (default 10) exhausts under burst and queues every redirect behind it; per-request connections are fatal (TLS + auth handshake dominates). **Fix at build time:** one server-wide pool with tuned `max`, short queries, `statement_timeout`; add PgBouncer (transaction mode) in front only if load tests show connection pressure.
2. **Second: hot-row counter updates.** `UPDATE links SET clicks = clicks + 1` serializes every concurrent click of a viral link on one row lock — the classic viral-link collapse. **Fix:** derive counts from `click_events`/`link_visitors` (indexed COUNT); never mutate a per-link counter inline.
3. **Third: `click_events` growth.** ~4.5M rows/month, ~55M rows/year degrades autovacuum and bloats indexes; plain `DELETE` retention is expensive. **Fix:** monthly range partitions via a **custom Drizzle migration** (`drizzle-kit generate --custom` emits raw SQL — verified), `DROP PARTITION` for retention; note Postgres requires the partition key inside PK/unique constraints.
4. **Fourth: `after()` callback pile-up under extreme burst.** Callbacks still share the event loop and pool. **Fix:** keep the callback to 2 statements; allow sampling under overload; monitor callback duration (Next drains these on SIGTERM — give deployments a 10–30s drain period, verified from the self-hosting guide).
5. **Fifth (rare): the link row itself exceeding memory.** Irrelevant at single-admin link volumes.

**Redis/BullMQ re-entry triggers** (when the deferral decision should be revisited): load tests showing p95 degradation from pool contention that PgBouncer cannot fix; a requirement for real-time aggregation of rich analytics; or multi-instance deploy where shared hot-link caching or a cross-process queue becomes necessary. None is expected at the stated scale.

## Scaling Considerations

| Scale | Architecture Adjustments |
|-------|--------------------------|
| 0–50k visits/day | Exactly the v1 design: one Postgres, monthly partitions, indexed counts, `after()` writes. No caching layer. |
| 50k–500k visits/day | PgBouncer if pool pressure appears; verify partition-drop runbook; consider short-TTL in-process LRU of hot link rows (process memory, not new infra) only if lookups show up in profiles. |
| 500k+ visits/day (beyond design target) | This is where Dub's shape applies: shared cache in front of lookups, queue-based analytics ingestion (BullMQ + Redis), or a columnar analytics store. Out of scope until measured need. |

### Scaling Priorities

1. **First bottleneck:** connection pool sizing under burst (app-side) — tune + PgBouncer.
2. **Second bottleneck:** analytics write path contention — the hot-row/counter and partition disciplines above prevent the two classic collapses (row-lock serialization and table bloat).

## Anti-Patterns

### Anti-Pattern 1: Per-click counter UPDATE on the links row

**What people do:** `UPDATE links SET clicks = clicks + 1 WHERE id = $1` on every redirect.
**Why it's wrong:** one row lock serializes all concurrent clicks of the same viral link; burst traffic turns a fast redirect into a lock queue and stalls the pool.
**Do this instead:** immutable `click_events` inserts + indexed `COUNT` (or aggregate jobs later). Writes append-only, never mutate hot rows.

### Anti-Pattern 2: Persisting analytics inline before responding

**What people do:** `await` the click INSERT before returning the 302.
**Why it's wrong:** doubles redirect latency with DB write time and couples redirect availability to analytics availability — a click-analytics failure would break redirects.
**Do this instead:** `after()` (Pattern 2); analytics failures are logged, never propagated to the response.

### Anti-Pattern 3: 301 Permanent for editable campaign links

**What people do:** serve 301s to be SEO-friendly, following Bitly's branding-link default.
**Why it's wrong:** browsers/intermediaries cache 301 aggressively (reported: even Bitly needs a short Cache-Control TTL to cope); repeat clicks stop reaching the server (counts go dark) and destination edits never reach clients. For campaign links whose destinations get edited, permanent caching defeats the product (cross-verified across multiple shortener write-ups; this matches the PRD's fixed 302/307 decision).
**Do this instead:** 302 with `Cache-Control: private, no-store` (307 also acceptable; GET traffic makes the method-preservation nuance moot).

### Anti-Pattern 4: Raw IPs, per-click geolocation, or external enrichment on the hot path

**What people do:** parse client IP, call a geo/IP API per click.
**Why it's wrong:** privacy violation (PRD forbids raw IPs), adds an external call to the redirect path (forbidden by requirements), and adds latency + failure coupling.
**Do this instead:** HMAC cookie identity only; any future rich analytics (referrers, country) is deferred P1 work requiring its own privacy decisions.

### Anti-Pattern 5: Generated codes colliding with app routes

**What people do:** generate codes from the full base62 space with no reserved-word filtering.
**Why it's wrong:** static routes beat dynamic `[code]` in App Router, so a generated code `settings`, `login`, or `api` is silently unreachable — and no surveyed shortener handles this automatically (Shlink only rejects reserved URL *characters*).
**Do this instead:** `codes.ts` filters generated codes against a reserved-word list (app paths, `api`, `_next`, `favicon.ico`, health endpoints) and rejects pure-numeric/path-ambiguous shapes; the DB unique constraint remains the final guard.

### Anti-Pattern 6: Reaching for Redis/BullMQ (or the edge runtime) before measured need

**What people do:** replicate Dub's stack (cache + queue + analytics DB) at 1/1000th of its traffic; or deploy the redirect handler on the edge runtime.
**Why it's wrong:** Redis/BullMQ are deferred by explicit project decision; and the **edge runtime is deprecated in Next 16** (verified) — `nodejs` is the default and the only supported choice, and the `runtime` export is removed entirely under `cacheComponents` (which this scaffold enables in `next.config.ts`).
**Do this instead:** Postgres-only hot path with the disciplines above; revisit only on the documented re-entry triggers.

## Integration Points

### External Services

| Service | Integration Pattern | Notes |
|---------|---------------------|-------|
| PostgreSQL 19 (docker-compose in dev) | Drizzle ORM over one pooled pg client, server-only | The only external dependency of the hot path. Keep `statement_timeout` set; secrets in server-only env. |
| None (v1) | — | No email, no ad providers (dropped by decision), no external APIs inline on the redirect path, no server-side fetch of destinations in v1 — creation validates URL syntax with Zod only, so the SSRF surface stays at zero until a fetch requirement is approved. |

### Internal Boundaries

| Boundary | Communication | Notes |
|----------|---------------|-------|
| Route handler / Server Action → Service → Repository | Typed function calls, server-only modules | The only allowed layering; components never touch repositories. |
| Redirect handler → Analytics task | `after()` callback (in-process, post-response) | Failure-isolated; the seam where a queue would be introduced if BullMQ is ever approved. |
| Settings service ↔ everything | Cached read-through; write invalidates cache | Short domain changes affect only new links (`created_domain`), never resolution. |
| Better Auth ↔ same Postgres | Auth tables live in the same DB/schema | Single seeded admin; no registration path; server-side session checks on every dashboard read/mutation. |

## Build Order (dependency-driven, for roadmap phase structure)

```
DB schema + migrations ──► settings service ──► Better Auth + seeded admin
        │                                              │
        │                                              ▼
        │                                     creation service (needs settings
        │                                     for display URLs, auth for session)
        └──► redirect handler ◄──────────────────┘  (needs only links table; public)
                  │
                  ▼
        click analytics (after() task, cookie/HMAC, link_visitors)  (needs redirect producer)
                  │
                  ▼
        dashboard links table + usage summary  (needs links + counts)
                  │
                  ▼
        settings page UI ──► load tests + hardening (needs completed redirect path)
```

1. **Foundation — schema, migrations, code generator.** Everything depends on it: `links`, `click_events` (partitioned via custom SQL migration), `link_visitors`, `app_settings`, Better Auth tables, `codes.ts` with reserved words, DB client with tuned pool. *No dependencies.*
2. **Auth shell.** Better Auth email/password, seeded admin (no signup), protected layout, sign-in page. Dashboard features depend on it; redirect does not. *Depends: 1.*
3. **Redirect core.** `app/[code]/route.ts`, host-agnostic lookup, status/expiry/soft-delete semantics, deliberate 404/410, 302 + cookie issuance, `Cache-Control`. Testable with seeded links before any UI exists. *Depends: 1 only (parallelizable with 2).*
4. **Creation + link management services.** Zod validation, collision-retry insert, duplicate/edit/activate/soft-delete, short-URL display from settings. *Depends: 1, 2, settings from 1.*
5. **Click analytics pipeline.** `after()` task, `click_events` insert, visitor cookie consumption + HMAC, `link_visitors` upsert, count queries. *Depends: 3.*
6. **Dashboard links table + usage summary.** Full reference-screenshot UI: Original URL → Short link (copy) → All Clicks → Unique → Actions; real stats; empty/loading/error states. *Depends: 4, 5.*
7. **Settings page.** Short domain setup, profile, theme preference (operator convenience; its service already exists from 1). *Depends: 2.*
8. **Load test + hardening.** k6/autocannon against `/[code]` at burst targets (p50/p95/p99, error rate, pool usage — per PROJECT.md), partition-drop runbook, graceful-shutdown drain verification. *Depends: 3–5 complete.*

**Ordering rationale:** redirect before analytics (analytics is a producer-side attachment to the hot path); analytics before dashboard counts (dashboard must show real data — honesty constraint); settings *service* in the foundation but settings *UI* late (no other component needs the page, only the value); load testing last against the finished hot path, with its result feeding the production-sizing approval gate.

## Phase-Specific Research Flags

| Phase topic | Likely pitfall / open item | Mitigation |
|-------------|---------------------------|------------|
| Schema/migrations | Drizzle 1.0.0-rc + partition DDL interaction unverified (custom-migration path verified, but `drizzle-kit push` vs partitioned tables needs testing) | Phase research: prove partitioned table + Drizzle CRUD round-trip in dev before committing to the pattern |
| Rolling uniques | The `last_seen_at` upsert design is project-original (LOW ecosystem confidence) | Validate correctness (re-entry after 30 days, count math) with integration tests in the analytics phase |
| Redirect cookie | Multi-host cookie semantics (cookie issued on short domain, dashboard on another origin) need live verification | Playwright test asserting cookie domain/path and HMAC continuity |
| Facebook prefetch | Search could not verify `facebookexternalhit` prefetch inflation behavior directly (LOW confidence community knowledge); "accepted visit" definition may need a bot-filter rule | Decide policy (count vs filter) in the analytics phase; leave a `is_bot`/classification hook on the ingest path if needed |
| Deployment | `after()` drain period on deploy/restart (10–30s, verified doc guidance) | Add graceful-shutdown verification to the load-test/hardening phase |

## Sources

- [Dub self-hosting guide](https://dub.co/docs/self-hosting) (verified fetch: full component stack — Redis cache/redirects, Tinybird ClickHouse analytics, MySQL metadata, QStash jobs) — MEDIUM
- [Analyzing the Dub.co analytics playbook (Tinybird)](https://www.tinybird.co/blog/analyzing-dub-co-saas-analytics) — MEDIUM
- [getbent.io pgbench SELECT workload](https://getbent.io/workloads/select) (PG18/19 point-lookup TPS numbers, sockets vs TCP) — MEDIUM
- Next.js 16 official docs via Context7 (`/vercel/next.js`): route handlers dynamic-by-default + edge runtime deprecation; `after()` API + self-hosting drain guidance; `proxy.ts` convention — MEDIUM
- Drizzle ORM docs via Context7 (`/drizzle-team/drizzle-orm-docs`): custom migrations (`--custom`), `onConflictDoUpdate` — MEDIUM
- 301 vs 302 redirect trade-offs: [flyn.to/blog/301-vs-302-redirect](https://www.flyn.to/blog/301-vs-302-redirect), [intervu.dev URL shortener design](https://intervu.dev/blog/url-shortener-system-design), [locafy.com Google Reviews links](https://www.locafy.com/blog/google-reviews-link-generator) — MEDIUM (multiple agreeing sources)
- [Shlink documentation](https://shlink.io/documentation) + [shlinkio/shlink#1901](https://github.com/shlinkio/shlink/issues/1901) (Host-header handling, reserved characters in slugs, conflict errors) — MEDIUM
- Rolling distinct-count patterns: [r/PostgreSQL thread](https://www.reddit.com/r/PostgreSQL/comments/4q9qp2/need_help_counting_distinct_users_over_rolling), [Citus "Faster PostgreSQL Counting"](https://www.citusdata.com/blog/2018/12/04/faster-postgresql-counting/) ecosystem search — the **upsert-with-last_seen visitor design is project-original, LOW confidence on ecosystem adoption, flagged for phase validation**

---
*Architecture research for: URL shortening & link management (GShort-style link workspace)*
*Researched: 2026-12-22*
