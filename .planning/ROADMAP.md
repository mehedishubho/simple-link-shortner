# Roadmap: Gshort — Link Management Workspace

## Overview

Gshort is a single-admin link shortener whose entire value is one loop: the admin creates a link, and its short URL redirects visitors dependably at social-campaign scale. The roadmap follows a vertical-MVP order — prove that loop end to end first, then broaden and harden it. Phase 1 lays the foundation everything stands on: migrated schema (links, monthly-partitioned `click_events`, `link_visitors`, `app_settings`, auth tables), one tuned connection pool, Better Auth with a seeded admin, protected routes, and the themed app shell. Phase 2 delivers the thinnest working product: create a link, see it in the list, copy its short URL on the configured domain, and have that URL redirect honestly (302, status/expiry-aware, deliberate 404/410, zero external calls, host-agnostic). Phase 3 makes links manageable from the table and makes every redirect countable — insert-only click events with bot tagging and rolling-30-day uniques — so the All Clicks and Unique columns are real, never mocked. Phase 4 hands the admin control of the short domain and profile from the Settings page. Phase 5 completes the workspace: server-side search/filter/sort, the usage summary that replaces the screenshot's quota panel, loading/empty/error states, responsive layouts, and an accessibility pass across every page. Phase 6 is the mandated gate: load-test the finished redirect path at the social-burst profile and document results before production sizing is approved.

The research build order (`research/SUMMARY.md`) is honored with one deliberate change: Settings precedes the dashboard breadth phase so the app-wide accessibility and responsive requirements (UI-03, UI-04) are verified against the final set of pages rather than re-opened later.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [ ] **Phase 1: Foundation & Authenticated Shell** - Migrated schema, tuned pool, Better Auth with a seeded admin, protected routes, and the themed app shell
- [ ] **Phase 2: Core Loop - Create & Redirect** - Admin creates a link, sees it in the list with a copyable short URL on the configured domain, and that URL redirects honestly on any host
- [ ] **Phase 3: Link Management & Click Analytics** - Row actions (duplicate, edit, activate/deactivate, soft-delete) and real All Clicks / rolling-30-day Unique counts from insert-only events
- [ ] **Phase 4: Settings - Short Domain & Profile** - Admin configures the main short domain (applies to new links only) and edits their profile
- [ ] **Phase 5: Dashboard Search, States & Accessibility** - Server-side search/filter/sort, usage summary, loading/empty/error states, responsive layouts, app-wide accessibility
- [ ] **Phase 6: Load Test Gate & Hardening** - k6 burst test of the redirect path with documented p50/p95/p99, error rate, and connection usage before production sizing

## Phase Details

### Phase 1: Foundation & Authenticated Shell
**Goal**: The admin can sign in to a protected, themed app shell backed by a fully migrated database and a single tuned connection pool — every later phase builds on this.
**Mode:** mvp
**Depends on**: Nothing (first phase)
**Requirements**: AUTH-01, AUTH-02, AUTH-03, AUTH-04, SET-02
**Success Criteria** (what must be TRUE):
  1. Admin can sign in with the seeded email/password against a database provisioned from empty by the documented migrate command, and lands on the dashboard; wrong credentials get a generic rejection and no sign-up route exists
  2. Signed-out visits to /dashboard or /settings redirect to sign-in, and the admin returns to the requested page after signing in
  3. The acting user comes only from the session — tests prove an unauthenticated server action is rejected and a client-supplied user ID in a payload is never honored
  4. Admin can log out from the header and the session is genuinely invalid (revisiting a protected page requires signing in again)
  5. Admin can switch light/dark/system from the header toggle and the choice persists across reloads
**Plans:** 1/5 plans executed
Plans:
**Wave 1**
- [x] 01-01-PLAN.md — Boot on an empty database: toolchain, env, single tuned pool, full schema + Better Auth tables, `pnpm db:migrate` from empty (package-legitimacy gate)

**Wave 2** *(blocked on Wave 1 completion)*
- [ ] 01-02-PLAN.md — Themed UI foundation: shadcn init, UI-SPEC OKLCH tokens + class-based dark mode, ThemeProvider, 3-state theme toggle

**Wave 3** *(blocked on Wave 2 completion)*
- [ ] 01-03-PLAN.md — First-visit setup creates the admin (race-safe), signs in, protected `/dashboard` + `/settings` with return-path redirects

**Wave 4** *(blocked on Wave 3 completion)*
- [ ] 01-04-PLAN.md — Sign in with return-to-page (open-redirect safe), generic errors, genuine logout from the header

**Wave 5** *(blocked on Wave 4 completion)*
- [ ] 01-05-PLAN.md — Reference header/footer/panel, honest 404, theme persistence e2e, full phase gate
**UI hint:** yes

### Phase 2: Core Loop - Create & Redirect
**Goal**: The product's core value works end to end — the admin creates a link, sees it in the list with a copyable short URL on the configured domain, and that URL redirects visitors to the destination dependably and honestly.
**Mode:** mvp
**Depends on**: Phase 1
**Requirements**: LINK-01, LINK-02, LINK-03, LINK-04, LINK-08, LINK-09, LINK-14, REDIR-01, REDIR-02, REDIR-03, REDIR-04, REDIR-05
**Success Criteria** (what must be TRUE):
  1. Admin submits an HTTP/HTTPS destination (optionally with a title) and the new link appears at the top of the newest-first, cursor-paginated list without a full page reload; empty, malformed, or non-HTTP(S) input is rejected with the input preserved, and a double-submit produces exactly one link
  2. Every link receives a unique, URL-safe short code, and a forced collision is retried rather than producing a duplicate
  3. Each row shows the original URL with a favicon (neutral fallback, no server-side fetch), visually truncated with the full value accessible, and a Copy control that copies the full short URL on the configured domain with announced feedback and a selectable-text fallback when the clipboard is unavailable
  4. Visiting a short URL on any host that routes to the app returns a 302 to the stored destination with `Cache-Control: private, no-store`; the destination comes only from the stored record, never from query parameters
  5. Unknown codes get a deliberate not-found response and deactivated, expired, or deleted codes get an intentional gone/unavailable response (verified with fixtures); the redirect path makes no external calls and never renders a fabricated success
**Plans**: TBD
**UI hint**: yes

### Phase 3: Link Management & Click Analytics
**Goal**: The admin can manage every link's lifecycle from the table, and every redirect is counted honestly — All Clicks and rolling-30-day Unique per link are visible and derived from real recorded events.
**Mode:** mvp
**Depends on**: Phase 2
**Requirements**: LINK-10, LINK-11, LINK-12, LINK-13, AN-01, AN-02, AN-03, AN-04, UI-01
**Success Criteria** (what must be TRUE):
  1. Each row's Actions — duplicate, edit, activate/deactivate, delete, each icon-labeled with a tooltip — work end to end: duplicate yields a new code with the same destination and title, edit changes destination/title after validation while preserving the code, activate/deactivate flips the status and it is visibly shown, and delete requires confirmation after which the short URL stops redirecting
  2. The table matches the reference column order on desktop — Original URL → Short link (with Copy) → All Clicks → Unique → Actions
  3. Every valid redirect is recorded as an insert-only click event with bot/crawler requests tagged; the hot path never updates a counter column
  4. All Clicks and Unique show real numbers derived from recorded events; Unique counts distinct cookie identifiers over a rolling 30-day window, excludes tagged bots, stores the identifier only as a keyed hash, and is labeled as browsers rather than humans
  5. When analytics recording fails, the visitor is still redirected to the stored destination and no internal error is exposed
**Plans**: TBD
**UI hint**: yes

### Phase 4: Settings - Short Domain & Profile
**Goal**: The admin controls the main short domain and their own profile from the Settings page; a domain change takes effect on newly created links without touching existing ones or breaking redirect resolution.
**Mode:** mvp
**Depends on**: Phase 2
**Requirements**: SET-01, SET-03
**Success Criteria** (what must be TRUE):
  1. Admin can change the main short domain on the Settings page (validated as a bare host); after saving, newly created links show the new domain while existing links keep the domain they were created on
  2. Short URLs created before the change still resolve — a domain edit never breaks host-agnostic lookup
  3. Admin can edit basic profile information and the change persists and is reflected in the session/header
**Plans**: TBD
**UI hint**: yes

### Phase 5: Dashboard Search, States & Accessibility
**Goal**: The admin can find and navigate links efficiently, sees real usage statistics in place of the screenshot's quota panel, and the whole UI holds up across loading/empty/error states, small screens, keyboard use, and both themes.
**Mode:** mvp
**Depends on**: Phase 3, Phase 4
**Requirements**: LINK-05, LINK-06, LINK-07, LINK-15, UI-02, UI-03, UI-04
**Success Criteria** (what must be TRUE):
  1. Admin can search by destination URL or short code, filter by status (all/active/inactive), and sort by created date or click count — all server-side, combinable, with the default sort visible in the UI
  2. The usage panel, in the reference screenshot's quota-summary position, shows real total-links and active-links counts derived from the database
  3. Loading shows skeletons, an account with no links shows "create your first link", failures show an error with a working retry, and deactivated, deleted, and expired links are visibly distinct
  4. On tablet and mobile widths every table field and action remains reachable via horizontal scroll or a readable card layout
  5. Every control is keyboard-operable with an accessible name, copy/error feedback is announced, contrast holds in both themes, and reduced-motion is respected — across dashboard, Settings, and sign-in
**Plans**: TBD
**UI hint**: yes

### Phase 6: Load Test Gate & Hardening
**Goal**: The redirect path is proven at the defined social-burst profile and the results are documented, so the client can approve production sizing on evidence rather than assumption.
**Mode:** mvp
**Depends on**: Phase 5
**Requirements**: PERF-01
**Success Criteria** (what must be TRUE):
  1. A reproducible k6 test drives the redirect path at the defined social-burst profile, including a single hot link absorbing the full burst, and records p50/p95/p99 latency, error rate, and database connection usage
  2. Under the burst, insert-only analytics holds with no hot-row contention, every valid response is a 302 with correct cache headers, adversarial requests (unknown, gone, query-param destination injection) never yield a fabricated redirect or a leaked internal error, and the connection pool does not exhaust
  3. A written results document exists with the numbers, the test profile, and a production-sizing recommendation ready for the client's approval
**Plans**: TBD

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4 → 5 → 6

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Foundation & Authenticated Shell | 1/5 | In Progress | - |
| 2. Core Loop - Create & Redirect | 0/0 | Not started | - |
| 3. Link Management & Click Analytics | 0/0 | Not started | - |
| 4. Settings - Short Domain & Profile | 0/0 | Not started | - |
| 5. Dashboard Search, States & Accessibility | 0/0 | Not started | - |
| 6. Load Test Gate & Hardening | 0/0 | Not started | - |

## Project Skills & Conventions

Project skills live in `.agents/skills/` and apply where their description matches the work:

| Phase | Skills to honor |
|-------|-----------------|
| 1 | drizzle, create-auth, better-auth-best-practices, better-auth-security-best-practices |
| 2 | drizzle |
| 3 | drizzle (partitioned `click_events` queries and upserts) |
| 4 | better-auth-best-practices (profile edit via the auth implementation) |
| 5 | — |
| 6 | — |

Cross-phase conventions from PROJECT.md Constraints: Server Components by default; business logic in typed server-only services/repositories; `proxy.ts` (not `middleware.ts`) where a proxy is needed; 302 only on the redirect path; no raw IPs; no fabricated provider URLs or mocked success states.

**Coverage:** 36/36 v1 requirements mapped, each to exactly one phase — see REQUIREMENTS.md ## Traceability.
