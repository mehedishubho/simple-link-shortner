# Gshort — Link Management Workspace

## What This Is

A responsive, authenticated URL-shortening and link-management application built for a single client-admin. A signed-in admin submits a destination URL, gets a first-party short link on a configurable short domain, and manages all links from a single dashboard that closely follows the reference screenshot (`docs/reference/dashboard-reference.png`). Designed for a design target of 100,000–150,000 short-link visits per day with social/Facebook burst traffic.

## Core Value

A signed-in admin can create a short link from any valid HTTP/HTTPS destination, and that link redirects visitors to its destination dependably — fast, correct, and honest about its state — at social-campaign scale.

## Requirements

### Validated

(None yet — ship to validate)

### Active

- [ ] Admin sign-in (Better Auth email/password); protected dashboard routes; server-side ownership checks
- [ ] Create a link from a valid HTTP/HTTPS destination with collision-resistant short codes (crypto-secure generator + DB uniqueness constraint)
- [ ] Links table matching the reference layout: Original URL → Short link (configured domain, with Copy) → All Clicks → Unique → Actions
- [ ] Link management: list (newest first, paginated), copy full short URL, duplicate, edit destination, activate/deactivate, delete with confirmation (soft-delete)
- [ ] First-party redirect: resolves short code host-agnostically, honors status/expiry, temporary redirect (302/307), deliberate not-found/gone responses, no external calls on the redirect path
- [ ] Click analytics: total clicks + unique visitors (rolling 30-day window, first-party cookie ID stored as keyed hash, no raw IPs)
- [ ] Configurable main short domain via the Settings page; applies to newly created links; redirect resolution accepts any host routing to the app
- [ ] Dashboard usage summary shows real stats (total links, active links) in place of the screenshot's quota panel
- [ ] Settings page: basic profile, theme preference (light/dark/system), short domain setup
- [ ] Responsive, accessible UI: semantic markup, keyboard operation, announced copy/feedback, mobile layout preserving all table fields and actions
- [ ] Empty/loading/failure states: skeletons, empty state, retry on error, clipboard fallback, disabled/deleted/expired link states
- [ ] Load testing of the redirect path (p50/p95/p99 latency, error rate, connection usage) before production sizing is approved

### Out of Scope

- Subscription/billing, Affiliate Commission, Developer API portal, Support/help-center — explicitly excluded by PRD §3
- Adsterra (or any ad/monetization provider) integration — dropped during initialization questioning (2026-12-22); no interstitials, timers, popups, or forced redirects
- Google link and Search.app link provider columns — replaced by a single first-party Short link column on the configured domain
- Quota system and entitlement enforcement — user decision (2026-12-22): "no quota system or subscription type"; usage stats shown instead
- Advanced options (custom alias, expiry input, password protection, campaign metadata) — panel stays collapsed and inert in v1; basic creation flow only (redirect path still checks status/expiry fields defensively)
- Public registration, email verification, password-reset email delivery — single seeded admin account instead; no email infrastructure in v1
- Redis / BullMQ — deferred until an approved requirement or measured load result justifies them
- Rich analytics reporting (date ranges, referrers, devices, country) — P1 per PRD, deferred pending privacy decisions
- Per-user quota assignment / admin dashboard — single-admin product, no operational need identified

## Context

- **Origin:** Brownfield repo initialized from a Create Next App scaffold; a complete documentation pack (PRD.md, AGENTS.md, CLAUDE.md, docs/GSD-HANDOFF.md, architecture/data-model/ADR docs, reference screenshot) was authored before GSD initialization. A codebase map exists in `.planning/codebase/`.
- **Current implementation state:** Fresh Next.js 16.5.3 scaffold only (`app/layout.tsx`, `app/page.tsx`, Tailwind 4 via Turbopack, strict TS). Better Auth and Drizzle are installed as dependencies but not wired in; Zod 4, shadcn/ui, Vitest, and Playwright are planned but not installed. No `.env`, no `drizzle.config.ts`, no tests.
- **Dev infrastructure:** `docker-compose.yml` provisions PostgreSQL 19 (port 5433, db `linkshortner`) and Redis 8 (port 6380, provisioned but app-side usage deferred).
- **Users:** Exactly one admin — the client this is built for. Account seeded outside the UI (CLI/seed at deploy). Sign-in page only; no registration path.
- **Traffic shape:** Facebook/social campaign traffic arriving in bursts; peak concurrency and redirect latency matter more than the daily average (~1.16–1.74 visits/sec average). Burst factor to be defined during research and validated by load tests.
- **Analytics model (PRD §11, user-approved):** random first-party visitor cookie issued from the short domain, stored only as HMAC; unique = distinct browser identifier per link over a rolling 30-day window; not a claim about distinct humans.
- **Domain changeability:** the short domain is editable in Settings; existing links keep the domain they were created on; code lookup must remain host-agnostic.

## Constraints

- **Tech stack (fixed):** Next.js 16.5.3 App Router, TypeScript strict, PostgreSQL + Drizzle ORM/Kit, Zod 4, Better Auth, Tailwind CSS + shadcn/ui, pnpm, Vitest + Playwright — per PRD §10, AGENTS.md, and CLAUDE.md
- **Architecture:** Modular monolith; typed server-only services/repositories hold business logic; React components stay presentational; Server Components by default
- **Scale:** 100k–150k redirect visits/day is a design target to validate by load testing, not a server-sizing answer; redirect path must stay minimal (indexed lookup, status/expiry check, minimal click persistence, 302/307)
- **Security:** server-side ownership checks on every read/mutation; Zod validation server-side; HTTP/HTTPS-only destinations; crypto-secure codes; SSRF protections before any server-side fetch of destinations; no raw IP storage; secrets server-only
- **Honesty:** no fabricated provider URLs, no mocked success states, all dashboard figures from real data
- **Next.js 16 conventions:** `proxy.ts` (not `middleware.ts`); version-matched documentation
- **UI fidelity:** desktop column order follows the reference screenshot (adjusted for the single Short link column); tablet/mobile use horizontal scroll or card layout rather than compressing columns

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Drop Adsterra and Google link / Search.app link providers | User decision (2026-12-22): short link should be the configurable first-party domain URL; avoids fabricated provider behavior and the whole provider-output subsystem | — Pending |
| Single admin account, no public signup | Built for one client; eliminates email infrastructure, registration abuse controls, and multi-user complexity in v1 | — Pending |
| Short domain configured via Settings page (not env-only) | Operator control without redeploy; applies to newly created links; redirect stays host-agnostic | — Pending |
| No quota system | User decision (2026-12-22); usage stats (total/active links) replace the screenshot's quota panel | — Pending |
| Rolling 30-day unique-visitor window | User decision (2026-12-22) over PRD §11's lifetime-per-link default; needs last-counted timestamp on visitor rows | — Pending |
| Advanced options panel inert in v1 | User decision (2026-12-22); basic creation flow only | — Pending |
| Better Auth email/password as auth mechanism | PRD candidate baseline, reinforced by single-admin model (no social login, no email flows needed) | — Pending |
| Soft-delete links with confirmation | PRD §5.4: preserves code-reuse control and historical analytics | — Pending |
| Redis/BullMQ deferred | PRD §10 and handoff constraint; revisit only on measured need | — Pending |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd-complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-12-22 after initialization*
