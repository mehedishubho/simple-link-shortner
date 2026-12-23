---
phase: 01-foundation-authenticated-shell
plan: 03
subsystem: auth
tags: [better-auth, setup-screen, race-safety, advisory-lock, sessions, server-actions, zod-4, playwright, e2e]

# Dependency graph
requires:
  - phase: 01-foundation-authenticated-shell (plan 01)
    provides: "db pool + auth instance (auth, type Session), migrated auth tables, live Postgres, vitest node project"
  - phase: 01-foundation-authenticated-shell (plan 02)
    provides: "shadcn primitives (Card/Input/Label/Button/Alert), ThemeProvider in the root layout, OKLCH tokens"
provides:
  - "Race-safe one-time setup service: createFirstAdmin (pg_advisory_xact_lock + count-then-create + auth.api.createUser, unique-email backstop) and adminExists()"
  - "Session helpers: getSessionFromHeaders (pure), request-cached getSession, requireUser(returnTo) with the silent callbackUrl redirect"
  - "First-run setup UI: Zod setupFormSchema, setupAction server action, SetupForm client component, standalone (auth) layout + /setup page"
  - "Protected shell skeleton: (app) layout UX gate, /dashboard honest empty state, /settings stub — each page self-verifies via requireUser"
  - "Better Auth route handler at /api/auth/[...all]"
  - "Playwright harness: sequential config, guarded reset script, helpers (resetAuthTables/ensureAdminAccount/TEST_EMAIL/TEST_PASSWORD), e2e/setup.spec.ts (5 tests)"
affects: [01-04 (sign-in form reuses session helpers + callbackUrl + e2e helpers), 01-05 (e2e theme persistence in the shell), phase-02 (links pages call requireUser), phase-04 (settings), phase-05 (responsive pass)]

# Actuals (#2632) — pairs with the plan's estimate to calibrate future estimates.
# Same estimateTokens scale (chars/4 over the realized diff), never a harness token count.
actuals:
  tokens: 11600    # (963 insertions + 67 deletions across 20 files) * ~45 chars/line / 4
  tasks: 3
  commits: 3       # MEASURED: git rev-list --count ba907e7..HEAD (docs commit lands after)

tech-stack:
  added: []        # no new packages — approved set only; chromium binary via official playwright install
  patterns: ["advisory-lock transaction guard around count-then-create (pg_advisory_xact_lock(hashtext('gshort:setup')))", "React cache() request-scoped session read; requireUser as the only authorization seam", "route groups: standalone (auth) vs protected (app) with pages owning the callbackUrl redirect", "shared-DB vitest suites run with fileParallelism: false", "Playwright storageState sharing for sequential signed-in tests"]

key-files:
  created:
    - features/auth/setup-schema.ts
    - features/auth/server/session.ts
    - features/auth/server/setup-service.ts
    - features/auth/server/setup-action.ts
    - features/auth/components/setup-form.tsx
    - app/api/auth/[...all]/route.ts
    - app/(auth)/layout.tsx
    - app/(auth)/setup/page.tsx
    - app/(app)/layout.tsx
    - app/(app)/dashboard/page.tsx
    - app/(app)/settings/page.tsx
    - tests/auth/setup.test.ts
    - tests/auth/session.test.ts
    - playwright.config.ts
    - e2e/helpers.ts
    - e2e/setup.spec.ts
    - scripts/reset-auth-tables.ts
  modified:
    - vitest.config.ts
    - .gitignore

key-decisions:
  - "Advisory lock over the research's guard-row claim for the setup race guard: PostgreSQL releases a transaction-scoped lock on connection loss, so a crash can never leave a permanent setup-done marker with no admin (planner rationale, documented in research Open Question 2)"
  - "The (app) layout reads the session but does NOT redirect: a layout-level redirect would win the render race against the pages' requireUser and drop callbackUrl, breaking D-08's return-to-page contract — pages own the redirect deterministically"
  - "Nested route-group layouts use explicit { children } typing: Next 16.5.3's generated LayoutRoutes union only contains '/', so LayoutProps<\"/setup\"> and LayoutProps<\"/dashboard\"> do not typecheck (doc example notwithstanding)"
  - "Signed-in /setup goes to /dashboard (D-05) and signed-out /setup goes to /sign-in (D-13): the page checks the session first, so the e2e D-13 assertion runs signed out"
  - "Live-DB vitest suites must not run as parallel test files (fileParallelism: false): two workers truncating one database trampled each other's rows and locks"

patterns-established:
  - "requireUser('<own path>') at the top of every protected page/action/service — the layout gate is UX only (Pitfall 3)"
  - "Per-field Zod errors surface only once a field is non-empty; the server action returns { error, fieldErrors } through useActionState"
  - "e2e helpers export TEST_EMAIL/TEST_PASSWORD/ensureAdminAccount for plan 04's sign-in tests; ensureAdminAccount returns false when an admin already exists"
  - "Vitest live-DB tests truncate session/account/user in beforeEach/afterAll and never close the module-scope pool"

requirements-completed: [AUTH-01, AUTH-02, AUTH-03]

# Coverage metadata (#1602) — drives deterministic UAT routing in verify-work.
coverage:
  - id: D1
    description: "Race-safe, retry-safe one-time admin creation through Better Auth's API (never SQL): concurrent first setups yield exactly one admin; schema bypass and createUser failures persist nothing"
    requirement: AUTH-01
    verification:
      - kind: integration
        ref: "tests/auth/setup.test.ts#setup service (7 tests, live PostgreSQL)"
        status: pass
      - kind: other
        ref: "command: pnpm exec vitest run tests/auth/setup.test.ts -> 7 passed"
        status: pass
    human_judgment: false
  - id: D2
    description: "Session helpers: identity comes only from the session cookie (forged headers/payloads yield nothing), requireUser redirects signed-out callers with an encoded return path, signOut deletes the session row"
    requirement: AUTH-03
    verification:
      - kind: integration
        ref: "tests/auth/session.test.ts#session helpers (6 tests, live PostgreSQL)"
        status: pass
      - kind: other
        ref: "command: pnpm exec vitest run tests/auth/session.test.ts -> 6 passed"
        status: pass
    human_judgment: false
  - id: D3
    description: "Browser first-run flow: empty DB routes / to /setup with the 12-char hint and three empty fields; UI creation signs in and lands on /dashboard; /setup closed once an admin exists; signed-out /dashboard keeps callbackUrl"
    requirement: AUTH-01
    verification:
      - kind: e2e
        ref: "e2e/setup.spec.ts (5 tests, chromium)"
        status: pass
      - kind: other
        ref: "command: pnpm exec playwright test e2e/setup.spec.ts -> 5 passed"
        status: pass
    human_judgment: false
  - id: D4
    description: "Setup card visual fidelity: fixed copy wraps naturally inside the 400px card without truncation; pending/disabled button and alert styling read correctly"
    verification: []
    human_judgment: true
    rationale: "Wrap behavior, truncation and visual composition need a human eye; the e2e asserts copy presence and visibility only, and Phase 1 has no visual-regression tooling"
  - id: D5
    description: "Protected dashboard renders the LINK MANAGEMENT / Your links panel with the honest empty state and the 'My links — Simple Link Shortner' title, only for a session holder"
    requirement: AUTH-02
    verification:
      - kind: e2e
        ref: "e2e/setup.spec.ts#creating the admin signs in and lands on the dashboard + signed-out redirect test"
        status: pass
    human_judgment: false
  - id: D6
    description: "Protected /settings renders the contract stub copy (heading 'Settings', note 'Settings arrive in Phase 4.') for a signed-in admin"
    requirement: AUTH-02
    verification: []
    human_judgment: true
    rationale: "No automated test visits /settings while signed in (out of the plan's e2e scope); the signed-out redirect was live-proven by fetch in Task 2 and the copy is grep-verified in source — a human should still see the page once"

# Metrics
duration: 1h 20m
completed: 2026-12-23
status: complete
---

# Phase 01 Plan 03: First-Run Setup & Protected Shell Summary

**Race-safe first-run setup (advisory-lock + Better Auth createUser, proven by live-DB concurrency tests), request-cached session helpers with a silent callbackUrl redirect, and a browser-proven path from an empty database to a protected dashboard — with the Playwright harness green (5/5) and the full Vitest suite at 22/22.**

## Performance

- **Duration:** 1h 20m
- **Started:** 2026-12-23T18:58:46Z
- **Completed:** 2026-12-23T20:19:12Z
- **Tasks:** 3
- **Files changed:** 20 (17 created, 3 modified; 963 insertions + 67 deletions)

## Accomplishments

- `createFirstAdmin()` is race-safe and retry-safe: `pg_advisory_xact_lock(hashtext('gshort:setup'))` serializes concurrent first requests, the count-check runs inside the lock, creation goes through `auth.api.createUser` (never SQL), and every failure path persists nothing — proven against the live database by two concurrency tests (different-email and same-email races each leave exactly one user) plus schema-bypass, `signUpEmail`-rejected, and uniform-sign-in-error tests.
- Session helpers shipped: `getSessionFromHeaders` (pure testable seam), request-cached `getSession` (one DB read per request shared across layout+page), and `requireUser(returnTo)` — the only authorization seam, redirecting signed-out callers to `/sign-in?callbackUrl=<encoded path>` (D-08) with identity never read from headers or payloads (AUTH-03, proven by forged-header and forged-payload tests).
- Sign-out is proven to delete the session row server-side: after `auth.api.signOut`, the old cookie resolves nothing and `count(session) === 0` (AUTH-04 server half).
- The browser proves the whole Walking Skeleton: empty DB routes `/` to `/setup` (12-char hint visible, three empty fields), UI submission creates the admin, signs in, and lands on the protected dashboard with the honest empty state; `/setup` is closed to everyone afterwards (D-13 signed-out → `/sign-in`; signed-in → `/dashboard` per D-05); signed-out `/dashboard` carries `callbackUrl=%2Fdashboard`.
- Playwright harness in place with the sequential database-sharing contract (`fullyParallel: false`, `workers: 1`, webServer on :3000, chromium project) and a guarded dev-only reset script that refuses non-localhost URLs (exit 1 proven).

## Task Commits

Each task was committed atomically:

1. **Task 1 (tracer): Server path — route handler, session helper, race-safe setup service** - `6682b65` (feat; tracer gate re-run end-to-end before expansion: 13/13 tests + greps + tsc + lint)
2. **Task 2: Browser path — / → /setup → create admin → signed in → protected /dashboard** - `b86099c` (feat; live dev-server fetch proofs included)
3. **Task 3: Playwright harness + first-run e2e** - `d607e13` (test)

**Plan metadata:** committed separately after this summary (docs commit; worktree mode → SUMMARY.md only — REQUIREMENTS.md unchanged, shared requirement IDs settle in the orchestrator's post-wave pass).

## Files Created/Modified

- `features/auth/setup-schema.ts` - Zod 4 credential rules shared by server and client (z.email + min(12) with contract copy; confirm-password refine)
- `features/auth/server/session.ts` - getSessionFromHeaders / getSession / requireUser
- `features/auth/server/setup-service.ts` - adminExists + race-safe createFirstAdmin (advisory lock, createUser-only)
- `features/auth/server/setup-action.ts` - "use server" setup action: guards, Zod parse, create, sign-in, redirect
- `features/auth/components/setup-form.tsx` - client form: live validation, pending state, retryable error
- `app/api/auth/[...all]/route.ts` - toNextJsHandler(auth)
- `app/(auth)/layout.tsx` - standalone layout, no header/nav, brand wordmark
- `app/(auth)/setup/page.tsx` - one-time setup page with signed-in and already-setup redirects
- `app/(app)/layout.tsx` - protected shell skeleton; session gate is UX only
- `app/(app)/dashboard/page.tsx` - LINK MANAGEMENT / Your links + honest empty state
- `app/(app)/settings/page.tsx` - protected stub (D-21)
- `tests/auth/setup.test.ts` - 7 live-PostgreSQL proofs incl. both concurrency races
- `tests/auth/session.test.ts` - 6 live-PostgreSQL proofs: forged identity, redirect contract, sign-out invalidation
- `playwright.config.ts` - sequential e2e contract
- `e2e/helpers.ts` - resetAuthTables, ensureAdminAccount, TEST_EMAIL/TEST_PASSWORD
- `e2e/setup.spec.ts` - 5 browser proofs of the first-run path
- `scripts/reset-auth-tables.ts` - guarded truncate (localhost-only, exits 1 otherwise)
- `vitest.config.ts` - fileParallelism: false (shared-DB suites)
- `.gitignore` - Playwright output dirs

## Decisions Made

See `key-decisions` frontmatter. Notable:
- Advisory lock over the guard-row claim for D-09's race guard (crash-safety rationale documented in the service docblock).
- The (app) layout deliberately does not redirect: the pages' `requireUser` owns the redirect so the return path survives — a layout-level `redirect("/sign-in")` wins the render race and drops `callbackUrl`.
- Session-first guard order on `/setup`: signed-in → `/dashboard` (D-05), signed-out with an admin → `/sign-in` (D-13).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Parallel vitest test files trampled the shared dev database**
- **Found during:** Task 1 (first test run)
- **Issue:** Vitest ran `tests/auth/setup.test.ts` and `tests/auth/session.test.ts` as parallel workers on one PostgreSQL database: TRUNCATE in one file waited on the other's open auth transaction until statement_timeout, FK violations appeared mid-test, and concurrent creates saw phantom wipes (5 failures on first run).
- **Fix:** `fileParallelism: false` in vitest.config.ts — the three live-DB test files run sequentially.
- **Files modified:** vitest.config.ts
- **Verification:** 13/13 auth tests green, deterministically across repeated runs
- **Committed in:** 6682b65

**2. [Rule 1 - Bug] session.test.ts drove requireUser without syncing the cookie into the mocked request headers**
- **Found during:** Task 1
- **Issue:** `requireUser` reads the session through the mocked `next/headers`; the test only put the sign-in cookies on a local Headers object, so requireUser saw no cookie and redirected (1 failure).
- **Fix:** Sync the cookie headers into the module-level mocked Headers before calling requireUser.
- **Files modified:** tests/auth/session.test.ts
- **Verification:** 6/6 session tests pass
- **Committed in:** 6682b65

**3. [Rule 1 - Bug] (app) layout's plain redirect drops the callbackUrl return path**
- **Found during:** Task 2 (live fetch proof: /dashboard → bare /sign-in)
- **Issue:** The plan's layout instruction (`if (!session) redirect("/sign-in")`) wins the render race against the pages' `requireUser("<path>")`, so signed-out protected visits lost `callbackUrl` — contradicting the plan's own must-have truth, D-08 and e2e test 5.
- **Fix:** The layout keeps its session read (UX gate) but does not redirect; pages own the redirect. Now `/dashboard` → `/sign-in?callbackUrl=%2Fdashboard` and `/settings` → `/sign-in?callbackUrl=%2Fsettings`, proven live.
- **Files modified:** app/(app)/layout.tsx
- **Verification:** live probes + e2e test 5
- **Committed in:** b86099c

**4. [Rule 3 - Blocking] LayoutProps helper rejects nested route-group routes**
- **Found during:** Task 2 (typecheck)
- **Issue:** Next 16.5.3's generated `LayoutRoutes` union only contains `"/"`, so `LayoutProps<"/setup">` / `LayoutProps<"/dashboard">` fail tsc (the routes.d.ts doc example shows a nested route, but the generated union disagrees).
- **Fix:** Explicit `{ children: ReactNode }` props on the two nested layouts; the root layout keeps `LayoutProps<"/">`.
- **Files modified:** app/(auth)/layout.tsx, app/(app)/layout.tsx
- **Verification:** tsc exit 0
- **Committed in:** b86099c

**5. [Rule 1 - Bug] Vendored CardTitle renders a div, so the e2e heading assertion had no heading**
- **Found during:** Task 3 (first e2e authoring pass)
- **Issue:** shadcn 3.8.5's `CardTitle` is a `<div data-slot="card-title">`; the plan's e2e expects a visible heading "Set up Simple Link Shortner" and the UI-SPEC types it as a heading — no heading role existed.
- **Fix:** Nested a real `<h1>` (UI-SPEC heading 20/600) inside CardTitle; the vendored primitive stays untouched.
- **Files modified:** app/(auth)/setup/page.tsx
- **Verification:** e2e heading assertion passes; copy grep gate intact
- **Committed in:** d607e13

**6. [Rule 1 - Bug] Plan's e2e test 4 ran signed-in, where D-05 (not D-13) applies**
- **Found during:** Task 3 (first e2e run — 1 failed, got /dashboard)
- **Issue:** The plan lists "/setup after setup → /sign-in" inside the signed-in sequence, but the page's session-first guard sends signed-in visitors to /dashboard (the plan's own Task 2 action order and D-05). D-13's closed-path observation is the signed-out state.
- **Fix:** Moved the test to the signed-out group (fresh context), preserving the plan's test order and its URL-only assertion.
- **Files modified:** e2e/setup.spec.ts
- **Verification:** 5/5 e2e tests pass
- **Committed in:** d607e13

**7. [Plan defect - verify command] `min(12)` literal grep contradicts the plan's own error-copy requirement**
- **Found during:** Task 1 (verify)
- **Issue:** The verify gate greps the literal `min(12)`, while the same plan mandates the `error` messages in setup-schema.ts — a message argument makes the literal substring impossible (`min(12, {`).
- **Fix:** Kept the contract copy (the stronger requirement, echoed by the UI-SPEC Copywriting Contract); the gate is satisfied by content: `grep -c 'min(12'` = 1 proves the 12-character floor (same resolution precedent as plan 01-01's plan-defect gates).
- **Files modified:** none (no code change warranted)
- **Verification:** min(12, { error: "Password must be at least 12 characters." }) present; live validation tests exercise it
- **Committed in:** 6682b65 (as part of the schema file)

**8. [Rule 3 - Blocking] Playwright output dirs untracked; Windows tsx `-e` spawn broken**
- **Found during:** Task 3 / Task 2 runtime proofs
- **Issue:** (a) `test-results/` (trace + storageState) is generated output and would stay untracked. (b) `pnpm exec tsx -e "<script>"` fails on Windows ("batch file arguments are invalid") — inline tsx evaluation is unusable for the Task 2 service-call proof.
- **Fix:** (a) Added the Playwright output dirs to .gitignore. (b) Temp proof scripts written under `.gsd/` (locally git-excluded via the worktree's `info/exclude`, never committed) and deleted after use; the committed equivalent is `scripts/reset-auth-tables.ts`'s invocation pattern.
- **Files modified:** .gitignore (tracked); `.gsd/` scratch (local only, removed)
- **Verification:** working tree clean; guard exit-1 proven against a remote host
- **Committed in:** d607e13

---

**Total deviations:** 8 (5 Rule 1 bugs, 2 Rule 3 blockers, 1 plan-defect verify command)
**Impact on plan:** All fixes reconcile the plan's own internal contracts (D-05 vs D-13, callbackUrl truth vs layout instruction, heading assertion vs vendored primitive, grep literal vs required copy). No scope creep — every plan deliverable shipped and every acceptance criterion is green.

## Issues Encountered

- `gsd_run` is not on the executor's PATH in this worktree shell (same as plan 02): the SDK commit verb and the broken-windows ledger append were not runnable. Substitutes: raw `git commit` with the full guard chain (cwd sentinel, branch allow-list, per-plan head ledger), no `WINDOWS.md` append (ledger optional/best-effort per protocol).
- The e2e's shared signed-in state uses a storageState file under `test-results/` (gitignored); Playwright's `reuseExistingServer: true` contract means a stale dev server on :3000 would be reused by the e2e — none was left running (server stopped after Task 2's proof; port free before Task 3).

## User Setup Required

None - no external service configuration required. A worktree-local `.env` was created from the tracked `.env.example` with a freshly generated `BETTER_AUTH_SECRET` (gitignored; not committed).

## Known Stubs

- `app/(app)/settings/page.tsx` is an intentional stub — heading "Settings" + note "Settings arrive in Phase 4." — mandated by D-21 so the protected-route criterion covers the route; real settings ship in Phase 4. No data wiring is owed by this plan.

## Next Phase Readiness

- Plans 04–05 can import `getSession`/`requireUser` from `@/features/auth/server/session`, `adminExists`/`createFirstAdmin` from the setup service, `setupFormSchema` from the setup schema, and `SetupForm` from the setup form (plan success criterion met).
- Plan 04 (sign-in) inherits: `TEST_EMAIL`/`TEST_PASSWORD`/`ensureAdminAccount` from `e2e/helpers.ts` (it returns `false` when an admin exists — plan 04 adds the sign-in path), the `callbackUrl` redirect contract proven end-to-end, and the standalone `(auth)` layout.
- Plans 04/05 add the header and footer to `app/(app)/layout.tsx` (currently a bare flex column; `getSession` already awaited there).
- The dev database is back to an empty auth state after the e2e run (reset script truncates in `beforeAll`).
- No blockers or open decisions.

## Self-Check: PASSED

All 17 created files exist on disk; commits `6682b65`, `b86099c`, `d607e13` are ancestors of HEAD; working tree clean apart from gitignored artifacts (`.env`, `.next`, `test-results/`); full suite green at summary time (vitest 22/22, e2e 5/5, tsc + lint exit 0).

---
*Phase: 01-foundation-authenticated-shell*
*Completed: 2026-12-23*
