# Project Research Summary

**Project:** Gshort — authenticated URL-shortening and link-management workspace
**Domain:** Single-admin, first-party link shortening at social-campaign scale (~100–150k redirect visits/day)
**Researched:** 2026-12-22
**Confidence:** HIGH (stack versions verified live against npm; architecture cross-verified against production shorteners; two design items flagged LOW inline)

## Executive Summary

Gshort is a single-admin, privacy-first link shortener: one seeded admin (no signup), a links table with a single Short link column on a **Settings-configurable short domain**, total clicks + rolling-30-day unique visitors (HMAC first-party cookie, no raw IPs), and a public redirect hot path. Research shows that at this scale (~1.7 visits/sec average, bursty to ~200–500 req/s), all of it fits in **one Next.js 16 modular monolith over one PostgreSQL database — no Redis, no queue, no cache layer**. Production shorteners (Dub) need Redis/ClickHouse/queues only because they run globally at 100M+ clicks; a single-region app sitting 1–2ms from Postgres does not (a pgbench point-lookup benchmark measured 1.5M TPS on one desktop CPU — three orders of magnitude of headroom).

The recommended build follows a dependency-driven order: foundation (schema, migrations, code generator, auth) → redirect hot path (302, host-agnostic resolution, deliberate 404/410 states) → click analytics via Next 16's `after()` (analytics never blocks the redirect) → dashboard table with real counts → Settings page → load-test gate. The stack from PRD §10 validates as current and correctly wired, with two disciplined spots: Drizzle 1.0.0-rc.6 (exact pin, ESM-only, v0 tutorials don't compile) and Better Auth 1.7.31 (must use `@better-auth/drizzle-adapter/relations-v2`, seed the admin via its API — never hand-written SQL).

The dominant risks are all on the redirect path and are well understood: open-redirect via weak destination validation (parse-allowlist at create AND emit time, never regex), 301/permanent caching silently killing tracking (302 + `Cache-Control: private, no-store` always), hot-row click counters collapsing under the exact Facebook-burst this product targets (insert-only events, never `clicks = clicks + 1`), bot/crawler inflation of uniques (tag `is_bot` in the schema from day one, exclude from Unique), and pool exhaustion under burst (single module-scope pool, sized and load-tested). None require exotic mitigations — they require discipline, tests written alongside the code, and the mandated load-test gate before production sizing.

## Key Findings

### Recommended Stack

The PRD-fixed stack is validated as current (all versions checked live against npm on 2026-12-22). See STACK.md for full wiring notes.

**Core technologies:**
- **Next.js 16.5.3 + React 19.3.1** (pinned) — App Router; redirect lives in `app/[code]/route.ts` (route handlers, not config redirects, because resolution needs Postgres); `proxy.ts` replaces `middleware.ts` and is **optional in v1** (no host routing needed)
- **PostgreSQL 19 + Drizzle ORM/Kit 1.0.0-rc.6** (exact pins, version-locked pair) — the only datastore; ESM-only, RQBv2, snapshot v10; `generate → review → migrate`, never `push` against real data
- **Better Auth 1.7.31** — `disableSignUp: true` + admin plugin natively encode the single-admin model; seed via `auth.api.createUser`, adapter from `@better-auth/drizzle-adapter/relations-v2`
- **Zod 4.6.7** — `z.httpUrl()` for destination validation; top-level factories, `error` param
- **nanoid 6.0.2** — crypto-secure base62 7-char codes (62^7 ≈ 3.5×10^12), DB unique constraint + bounded retry regardless
- **shadcn/ui (CLI) + Tailwind 4.3 + next-themes + sonner** — screenshot-fidelity dashboard; CSS-first config, no tailwind.config.js
- **Vitest 5 + Playwright 1.66 + k6** — component/node-service tests, E2E state matrix, and the mandatory redirect load-test gate

**Notable avoid-list:** `middleware.ts` (renamed), `better-auth/adapters/drizzle` (targets Drizzle v0 relations), `npx auth migrate` (unsupported with Drizzle), drizzle `$withCache` (removed in rc.6), Redis/BullMQ (deferred by decision), Zod v3 idioms, 301 redirects, edge runtime, react-hook-form, raw IPs / third-party analytics.

### Expected Features

See FEATURES.md. Scope already fixed by decisions: no provider columns (Adsterra/Google/Search.app dropped), no quota/billing, no advanced options in v1, one Short link column, configurable main short domain in Settings.

**Must have (v1):**
- Create link from valid HTTP/HTTPS destination, crypto codes, collision retry
- Links table: Original URL (favicon fallback) → Short link (configured domain + Copy) → All Clicks → Unique → Actions; newest-first pagination
- Manage: duplicate, edit destination, activate/deactivate, delete-with-confirmation (soft-delete)
- Honest redirect: 302/307, status/expiry checked defensively, deliberate 404/410, host-agnostic resolution, zero external calls
- Analytics: total clicks + rolling-30-day uniques (HMAC cookie), honest labeling
- Settings page: profile, theme, short domain; usage summary (total/active links) replacing the quota panel
- Empty/loading/error states, clipboard fallback, accessible keyboard operation
- Redirect load test before production sizing

**Should have (v1.x, cheap gaps flagged by research):**
- **Search by destination/short code + status filter — PRD gaps that every competitor ships; LOW cost, design the list API for them in v1**
- Per-link QR download; per-link clicks-over-time chart; CSV export; bulk actions; link title (needs sign-off — straddles the "no campaign metadata" decision)

**Defer (v2+, privacy-gated):** rich analytics breakdowns (referrers/devices/geo — PRD defers pending privacy review), trash/restore UI, branded 404 page, import.

**Anti-features (do not build):** provider output columns, quota/billing UI, advanced options panel (inert in v1), multi-user/teams/folders, public API, bot-aware OG interception, device/geo targeting, plugins.

### Architecture Approach

Four roles — public redirect hot path, authenticated dashboard, post-response analytics, settings store — all fit in one Next.js monolith over one Postgres (ARCHITECTURE.md). Counts are **derived** from `click_events` / `link_visitors` via indexed COUNTs; no mutable counter columns. The short domain is a **display concern**: stored at creation (`created_domain`), used to build/copy URLs; redirect resolution ignores Host entirely.

**Major components:**
1. **Redirect handler** (`app/[code]/route.ts`, Node runtime) — host-agnostic lookup, status/expiry/soft-delete branching (302/404/410), visitor cookie issuance, `Cache-Control: private, no-store`
2. **Analytics task** — `after()` from `next/server` (stable in Next 16, drains on SIGTERM): one `click_events` INSERT + one `link_visitors` upsert per accepted click, failure-isolated, never awaited inline
3. **Dashboard path** — Server Actions + RSC; services → repositories layering; usage summary and table counts from one shared code path
4. **Postgres schema** — `links`, monthly-partitioned `click_events` (custom Drizzle migration, `DROP PARTITION` retention), `link_visitors(link_id, visitor_hash, last_seen_at)` for rolling-30-day uniques, `app_settings`, auth tables

**Postgres-only verdict:** comfortably sufficient to ~500 req/s if the three disciplines hold — one tuned server-wide pool, insert-only events (never hot-row UPDATEs), monthly partitions.

### Critical Pitfalls

1. **Open redirect via weak validation** — parse-allowlist (`new URL()` + http/https only, reject credentials/`\`/control chars) enforced at create, edit, AND redirect-emit; adversarial test suite (`javascript:`, `data:`, `//evil.com`, `https:/\evil.com`, CRLF)
2. **301 / missing no-store / accidentally static redirect route** — 302 only; `Cache-Control: private, no-store`; assert handler is dynamic (two-codes-two-locations test)
3. **Hot-row counter collapse** — never `UPDATE links SET clicks = clicks + 1`; insert-only events + derived counts; load test must include a single hot link taking the full burst
4. **Bot/crawler unique inflation** — `is_bot` column on `click_events` from day one (retrofit is a migration on the highest-volume table); exclude bots from Unique
5. **Visitor cookie semantics** — `SameSite=Lax; HttpOnly; Secure` (Strict kills all social-click uniques); HMAC key rotation resets 30-day baselines — document it
6. **Better Auth + Drizzle RC wiring** — seed admin via Better Auth API (never SQL insert); relations-v2 adapter; exact RC pins; fresh-docker `migrate` in CI

## Implications for Roadmap

Suggested phase structure (dependency-driven, matches ARCHITECTURE.md build order and PITFALLS phase labels):

### Phase 1: Foundation — schema, migrations, code generator, auth
**Rationale:** Everything depends on it; the pool, pins, and auth wiring must be correct before any feature code.
**Delivers:** Drizzle schema (links, click_events partitioned via custom SQL, link_visitors, app_settings, auth tables), first reviewed migration, `codes.ts` (reserved-word blocklist + collision retry), DB client with tuned pool, Better Auth with seeded admin + sign-in smoke test.
**Avoids:** Pitfalls 6 (collision/reserved words), 8 (auth misconfig), 9 (Drizzle RC), 11 (pool setup).

### Phase 2: Redirect core + link creation/management
**Rationale:** The hot path is the product's core and is testable with seeded data before any UI; creation and redirect share the validator and code generator. (Parallelizable with auth polish; depends only on Phase 1.)
**Delivers:** `app/[code]/route.ts` with host-agnostic resolution, state matrix (302/404/410 + defensive expiry), visitor cookie issuance, `shortUrlFor()` helper (DB-backed domain — never env-bound), creation/edit/duplicate/activate/soft-delete services with Zod validation.
**Addresses:** Core loop, management actions, short-URL composition.
**Avoids:** Pitfalls 1, 2, 7 (soft-delete leaks), 10 (proxy surprises), 13-partial (domain helper).

### Phase 3: Click analytics pipeline
**Rationale:** Producer-side attachment to the hot path; must exist before the dashboard can show honest counts.
**Delivers:** `after()` task, `click_events` insert with `is_bot`, HMAC cookie consumption, `link_visitors` upsert, rolling-30-day count queries, bot-policy decision.
**Avoids:** Pitfalls 3, 4, 5 (hot-row, bot inflation, cookie semantics).
**Flag:** needs phase research — the `last_seen_at` upsert design is project-original (LOW ecosystem confidence); validate count math and Facebook-prefetch behavior with integration tests.

### Phase 4: Dashboard — links table + usage summary
**Rationale:** The screenshot-fidelity surface needs real data from Phases 2–3 (honesty constraint: no fake numbers).
**Delivers:** Full links table (single Short link column + copy with fallback chain, favicon fallback), pagination, usage summary replacing the quota panel, empty/loading/error/state coverage, accessibility.
**Avoids:** Pitfall 14 (dashboard honesty bugs); favicon fetch decision (SSRF) recorded here — no server-side fetch in v1.

### Phase 5: Settings page
**Rationale:** Its service exists from Phase 1; only the UI is left. Late placement is safe — nothing else needs the page.
**Delivers:** Short domain config (bare-host validation, applies-to-new-links-only copy), profile, theme.
**Avoids:** Pitfall 13 (stale env fallback, host-agnostic regression tests).

### Phase 6: Load test + hardening
**Rationale:** The PROJECT.md-mandated gate; only meaningful against the finished hot path; result feeds the production-sizing approval.
**Delivers:** k6 burst test with a single hot link (p50/p95/p99, error rate, connection usage), adversarial redirect test suite re-run, partition-drop runbook, graceful-shutdown drain verification, cache-header assertions.

### Phase Ordering Rationale
- Redirect before analytics (analytics attaches to the hot path); analytics before dashboard (counts must be real); settings UI late (only the value is needed early)
- Auth shell can run parallel with redirect core (dashboard needs it, redirect does not)
- The load-test phase doubles as the pitfall verification layer: nearly every critical pitfall has an assertion in it

### Research Flags

Phases likely needing deeper research during planning:
- **Phase 3 (Analytics):** rolling-uniques design is project-original; bot policy (count vs filter) undecided; Facebook prefetch behavior unverified
- **Phase 6 (Load test/hardening):** k6 version/config unverified this session; partitioned-table + Drizzle round-trip needs proving; `after()` drain on deploy needs verification
- **Phase 2 (Redirect core):** multi-host cookie semantics need live verification; Drizzle-rc + partitioned table CRUD round-trip

Phases with standard patterns (skip research-phase):
- **Phase 1 (Foundation):** wiring fully documented in STACK.md/PITFALLS.md — auth seed, migrations, pins are all specified
- **Phase 4 (Dashboard):** shadcn data-table patterns well documented; copy-fallback pattern specified
- **Phase 5 (Settings):** trivial surface over an existing service

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | Every version verified live against npm dist-tags; wiring verified against official docs/source via Context7; repo TypeScript alias quirk flagged for Phase 1 confirmation |
| Features | MEDIUM | Competitor tables from official product pages where fetched; complaint themes LOW; v1 scope already fixed by decisions so risk is low |
| Architecture | MEDIUM | Shape cross-verified against Dub/Shlink; Postgres capacity from published benchmark; rolling-uniques design LOW (project-original, needs validation); partition+Drizzle interaction untested |
| Pitfalls | MEDIUM | Stack-behavior claims doc-verified; community claims cross-checked 2+ sources; a few items flagged LOW inline (static-prerender inference, parallel-tab double-unique) |

**Overall confidence:** MEDIUM-HIGH — high on stack facts and redirect-path disciplines; medium on analytics design details that require phase-level validation.

### Gaps to Address

- **Rolling-30-day uniques via `last_seen_at` upsert:** validate correctness (re-entry after 30 days, count math) with integration tests in the analytics phase; fallback is exact `COUNT(DISTINCT)` over `click_events`
- **Bot policy (count vs exclude):** decide in the analytics phase; leave an `is_bot` hook in schema from day one regardless
- **Drizzle 1.0.0-rc + partitioned tables:** prove CRUD round-trip and migration generation in dev before committing to the pattern
- **Which TypeScript alias binary the toolchain resolves:** confirm in Phase 1; do not "fix" the aliases
- **Facebook crawler prefetch inflation:** community knowledge only; may need an accepted-visit definition
- **k6 availability/version:** verify at Phase 6 planning
- **Link title/label (v1.x candidate):** needs product-owner sign-off on whether it counts as "campaign metadata"
- **Cookie across multiple hosts (short domain vs dashboard origin):** live verification with Playwright

## Sources

### Primary (HIGH confidence)
- npm registry dist-tags, fetched live 2026-12-22 (all core package versions)
- Next.js 16 official docs (proxy convention, route handlers, `after()`, v16 upgrade guide, self-hosting drain guidance)
- Drizzle ORM official releases/FAQ (rc.5/rc.6 breaking changes, custom migrations, generate/migrate/push)
- CISA SB21-123; CVE-2026-39843; GHSA-8h94-9q2r-jhqp (open-redirect and SSRF precedents)
- Short.io / Dub / Shlink / YOURLS official product pages (feature landscape)

### Secondary (MEDIUM confidence)
- Better Auth source + docs via Context7 (disableSignUp, createUser seeding, cookies, rate limit, relations-v2 adapter)
- Zod, shadcn/ui, Tailwind 4, Vitest docs via Context7
- Dub self-hosting guide + Tinybird analysis (component stack at scale); getbent.io pgbench point-lookup benchmark
- 301-vs-302 redirect trade-offs (multiple agreeing sources + RFC 9110 grounding)
- Hot-row/lock-contention literature (VLDB, DesignGurus, DoorDash-pattern write-ups)
- Data-table UX best practices (Pencil & Paper, Tabulator, uxpatterns.dev)

### Tertiary (LOW confidence — validate during phases)
- Rolling-30-day uniques via `last_seen_at` upsert (project-original design, no ecosystem precedent found)
- Facebook crawler prefetch inflation behavior (community claims only)
- Complaint-theme competitor weaknesses (r/selfhosted megathreads — anecdotal)
- Static-prerender inference details, parallel-tab double-unique magnitude (training-data reasoning, flagged in PITFALLS.md)

---
*Research completed: 2026-12-22*
*Ready for roadmap: yes*
