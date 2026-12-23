---
phase: 01-foundation-authenticated-shell
plan: 01
subsystem: database
tags: [drizzle, drizzle-kit, postgresql, better-auth, zod, pg, vitest, migrations, partitions]

# Dependency graph
requires: []
provides:
  - "Zod 4 env module (`lib/env.ts`) failing fast on missing/short DATABASE_URL / BETTER_AUTH_SECRET / BETTER_AUTH_URL"
  - "Single module-scope tuned pg.Pool + Drizzle client (`db/index.ts`) over RQBv2 relations (app tables + auth tables + click_events)"
  - "Full app schema (`db/schema.ts`: links, link_visitors, app_settings) and ORM typing for partitioned click_events (`db/schema-click-events.ts`)"
  - "CLI-generated Better Auth tables (`db/auth-schema.ts`, uuid PKs) and the single-admin server instance (`features/auth/server/auth.ts`)"
  - "Committed migration stream: `drizzle/20261223134605_init` (7 tables) + `drizzle/20261223134606_click_events_partitions` (PARTITION BY RANGE + first monthly partition)"
  - "Documented provisioning commands (`pnpm db:generate` / `pnpm db:migrate`) + `.env.example`"
  - "Test infrastructure (`vitest.config.ts` node project) and the migrate-from-empty proof (`tests/db/migrate.test.ts`)"
affects: [01-02 (auth shell), 01-03 (setup screen), 01-04, 01-05, phase-02 redirect, phase-03 analytics partitions]

# Actuals (#2632) — pairs with the plan's estimate to calibrate future estimates.
# Same estimateTokens scale (chars/4 over the realized diff), never a harness token count.
actuals:
  tokens: 36800    # chars/4 over 3242 insertions + 32 deletions across 21 files
  tasks: 3
  commits: 2       # MEASURED: git rev-list --count eafca13..08f663f (plan metadata commit lands after)

tech-stack:
  added: [zod@4.6.7, pg@8.23.1, next-themes@0.4.6, server-only@0.0.1, "@types/pg", "@better-auth/drizzle-adapter@1.7.31", vitest@5.1.2, "@playwright/test@1.66.1", jsdom, "@vitejs/plugin-react", "@testing-library/react", "@testing-library/jest-dom", "@testing-library/user-event"]
  patterns: [single module-scope pg.Pool, RQBv2 defineRelations + authRelations part merge, migrate-from-empty via committed SQL, partition DDL owned by a custom migration, server-only import guards, Zod 4 top-level factories]

key-files:
  created:
    - lib/env.ts
    - drizzle.config.ts
    - db/schema.ts
    - db/schema-click-events.ts
    - db/index.ts
    - db/auth-schema.ts
    - features/auth/server/auth.ts
    - scripts/db-smoke.ts
    - vitest.config.ts
    - tests/db/migrate.test.ts
    - .env.example
    - drizzle/20261223134605_init/migration.sql
    - drizzle/20261223134605_init/snapshot.json
    - drizzle/20261223134606_click_events_partitions/migration.sql
    - drizzle/20261223134606_click_events_partitions/snapshot.json
  modified:
    - package.json
    - pnpm-lock.yaml
    - pnpm-workspace.yaml
    - .gitignore
    - docker-compose.yml
    - eslint.config.mjs

key-decisions:
  - "disableIpTracking: true (research Open Question 1 / T-01-04): no raw IP is persisted in any Phase 1 table — single admin, nothing consumes the IP"
  - "Rate limiting left at Better Auth framework defaults (production-on, built-in stricter /sign-in/email rule) — the T-01-03 mitigation; explicitly enabling it would throttle local Vitest/Playwright sign-in runs"
  - "Better Auth ids are uuid via advanced.database.generateId: \"uuid\" — the CLI's default text ids make links.user_id (uuid) -> user.id (text) an uncreatable FK in PostgreSQL"
  - "Migration folder layout follows drizzle-kit 1.0.0-rc.6 reality: timestamped folders (20261223134605_init), NO meta/_journal.json — rc.6's migrator throws MigrationsOutdatedCliError if that file exists"
  - "links.code unique constraint explicitly named links_code_unique (Postgres default would be links_code_key); the migration contract asserts that name"
  - "pnpm 12 allowBuilds: esbuild approved (benign native build), drizzle-kit's install-time skills script denied (the drizzle skill mandates manual refresh, never auto-update)"
  - "server-only import guards kept on lib/env.ts + db/index.ts + auth.ts; node tests alias server-only to its empty.js, tsx scripts run with NODE_OPTIONS=--conditions=react-server"

patterns-established:
  - "Provisioning from empty: docker compose -p link-shortner up -d linkshortner-postgres -> pnpm db:migrate (no drizzle-kit push anywhere)"
  - "All Drizzle access goes through the one pool exported from db/index.ts; scripts/tests import `pool` from @/db"
  - "click_events DDL lives only in the custom partition migration; db/schema-click-events.ts is ORM typing kept in lockstep by review"
  - "Task-2-style package-legitimacy evidence table (registry age, repo, downloads, postinstall) precedes any [SUS] install"

requirements-completed: [AUTH-01]  # storage half delivered here (migrated auth tables); AUTH-01 completes with plans 01-03/01-04 (shared-ID gate blocks marking it now)

# Coverage metadata (#1602) — drives deterministic UAT routing in verify-work.
coverage:
  - id: D1
    description: "pnpm db:migrate provisions a fresh PostgreSQL 19 database from empty with all 8 tables (user/session/account/verification/links/click_events/link_visitors/app_settings), 2 journal rows, partitioned click_events (relkind p, 1 attached partition) and the named indexes/PK"
    requirement: AUTH-01
    verification:
      - kind: integration
        ref: "tests/db/migrate.test.ts#migrate-from-empty provisioning (4 tests, live Postgres)"
        status: pass
      - kind: other
        ref: "command: pnpm db:migrate (apply exit 0) + pnpm db:migrate (idempotent re-run exit 0)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Exactly one module-scope pg.Pool (max 10, 30s idle, 5s connection/statement timeouts) connects and every Drizzle access goes through it"
    verification:
      - kind: other
        ref: "command: NODE_OPTIONS=--conditions=react-server pnpm exec tsx scripts/db-smoke.ts -> ok 1 / max 10"
        status: pass
      - kind: other
        ref: "command: grep -c 'new Pool' db/index.ts == 1; grep -c 'statement_timeout' db/index.ts >= 1"
        status: pass
    human_judgment: false
  - id: D3
    description: "Zod 4 env validation fails fast at boot naming the offending key when a secret is missing/short"
    verification:
      - kind: other
        ref: "command: BETTER_AUTH_SECRET='' tsx scripts/db-smoke.ts -> exit 1, ZodError path names BETTER_AUTH_SECRET"
        status: pass
      - kind: other
        ref: "command: grep -c 'z.url()' lib/env.ts >= 2; grep -c 'min(32)' lib/env.ts >= 1"
        status: pass
    human_judgment: false
  - id: D4
    description: "Single-admin Better Auth server config: disableSignUp, nextCookies() last, disableIpTracking, rate limits at framework defaults, uuid ids, relations-v2 adapter"
    requirement: AUTH-01
    verification:
      - kind: other
        ref: "command: grep contracts on features/auth/server/auth.ts (disableSignUp/admin()+nextCookies()/disableIpTracking/relations-v2/expiresIn) + pnpm exec tsc --noEmit"
        status: pass
    human_judgment: true
    rationale: "The config is verified structurally (greps + typecheck), but its behavioral truth (sign-in works, sign-up rejected, sign-out clears cookies) is exercised by Plans 02/03's integration and Playwright suites — runtime auth behavior is out of this plan's scope"
  - id: D5
    description: "Dependency discipline: approved packages installed at exact pins, lockfile updated, no db:push script anywhere"
    verification:
      - kind: other
        ref: "command: grep -c 'drizzle-kit push' package.json == 0; pnpm-lock.yaml diff shows only the Task-2-approved packages"
        status: pass
    human_judgment: false

# Metrics
duration: 3h 27m
completed: 2026-12-23
status: complete
---

# Phase 01 Plan 01: Database & Auth Backbone Summary

**Full product database provisioned from empty by `pnpm db:migrate` (8 tables incl. monthly-partitioned `click_events`), one tuned module-scope pool, and the single-admin Better Auth server config — proven by a live-PostgreSQL test suite.**

## Performance

- **Duration:** 3h 27m (includes one mid-plan blocking-human checkpoint for package legitimacy)
- **Started:** 2026-12-23T10:27:21Z
- **Completed:** 2026-12-23T13:54:05Z
- **Tasks:** 3
- **Files changed:** 21 (14 hand-authored or authored-by-CLI, 7 config/lockfile)

## Accomplishments

- Roadmap criterion 1 satisfied: an empty PostgreSQL 19 database is fully provisioned by the documented `pnpm db:migrate` command — apply and idempotent re-run both exit 0, proven by `tests/db/migrate.test.ts` (4/4 green against the live server: 8 tables, 2 journal rows, `click_events` relkind `p` with 1 attached partition, `links_code_unique` + `click_events_link_id_occurred_at_idx` + `link_visitors` composite PK present).
- One module-scope tuned `pg.Pool` (max 10, 30s idle, 5s connection/statement timeouts) with Drizzle over RQBv2 relations — smoke script proves `ok 1` / `max 10` against the live container.
- Single-admin Better Auth server config in place: sign-up disabled, 7-day session, IP tracking disabled (no raw IPs), rate limits at framework defaults, `nextCookies()` last, `@better-auth/drizzle-adapter/relations-v2`, uuid ids.
- Zod 4 env module fails fast naming the offending key (proven by negative test with an emptied secret).
- Test infrastructure seeded for the phase: `vitest.config.ts` node project with `@` alias and the server-only empty-module alias.

## Task Commits

Each task was committed atomically:

1. **Task 1: Empty Postgres → generated init migration + live pool connection** - `36900bc` (feat; tracer task, verified end-to-end before expansion)
2. **Task 2: Package legitimacy checkpoint** - no commit (evidence gathered; decision: **approved — all four packages**, none held back; recorded below)
3. **Task 3: Apply the full schema from empty and prove migrate-from-empty** - `08f663f` (feat; supersedes Task 1's init migration — the regeneration is the plan's own workflow)

**Plan metadata:** committed separately after this summary (docs commit).

## Task 2 Decision Record (package legitimacy — gate="blocking-human")

Human approved **all four** flagged packages on 2026-12-23; evidence table shown before approval:

| Package (pinned) | repository | created | last-week downloads | postinstall |
|---|---|---|---|---|
| @better-auth/drizzle-adapter@1.7.31 | github.com/better-auth/better-auth (official) | 2026-01-21 | 20,705,498 | none |
| vitest@5.1.2 | github.com/vitest-dev/vitest (official) | 2021-12-03 | 207,168,865 | none |
| @playwright/test@1.66.1 | github.com/microsoft/playwright (official) | 2020-09-24 | 129,767,310 | none |
| lucide-react@1.96.0 (Plan 02, shadcn CLI) | github.com/lucide-icons/lucide (official) | 2020-10-19 | 149,610,616 | none |

## Files Created/Modified

- `lib/env.ts` - Zod 4 env schema parsed once at boot (server-only)
- `drizzle.config.ts` - drizzle-kit config over db/schema.ts + db/auth-schema.ts (click_events deliberately excluded)
- `db/schema.ts` - links / link_visitors / app_settings with timestamptz, composite PK, named unique constraint
- `db/schema-click-events.ts` - ORM typing for partitioned click_events (DDL owned by custom migration)
- `db/index.ts` - THE single module-scope pool + drizzle client over RQBv2 relations
- `db/auth-schema.ts` - CLI-generated Better Auth tables (uuid PKs, defineRelationsPart)
- `features/auth/server/auth.ts` - betterAuth() single-admin config; exports auth + type Session
- `scripts/db-smoke.ts` - live pool smoke check
- `vitest.config.ts` - node project (Plan 02 adds the jsdom project)
- `tests/db/migrate.test.ts` - migrate-from-empty proof against live PostgreSQL
- `.env.example` - three documented keys, tracked; real `.env` gitignored
- `drizzle/20261223134605_init/*` + `drizzle/20261223134606_click_events_partitions/*` - committed migration stream
- `package.json` - scripts (db:generate, db:migrate, typecheck, test, test:e2e) + pinned deps
- `docker-compose.yml`, `pnpm-workspace.yaml`, `eslint.config.mjs`, `.gitignore` - infra/config fixes (see deviations)

## Decisions Made

See `key-decisions` frontmatter. Notable:
- IP tracking disabled (Open Question 1 resolved toward the project's no-raw-IP posture); recorded as the T-01-04 disposition.
- Rate limiting deliberately NOT set to `enabled: true` — framework defaults keep production-on rate limiting with the stricter built-in `/sign-in/email` rule while leaving local test runs unthrottled (T-01-03 mitigation, per plan instruction).
- `advanced.database.generateId: "uuid"` so auth PKs match the app schema's uuid foreign keys.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] pnpm-workspace.yaml build-script approval placeholder**
- **Found during:** Task 1 (pre-execution install)
- **Issue:** `allowBuilds: esbuild: set this to true or false` was a literal string placeholder; pnpm 12 hard-failed install with ERR_PNPM_IGNORED_BUILDS. Plan's `onlyBuiltDependencies` naming is the pnpm ≤10 key (removed in v11).
- **Fix:** Real pnpm 12 schema — `esbuild: true` (plan-sanctioned benign native build), `sharp`/`unrs-resolver: false`, `drizzle-kit: false` (install-time `skills` script denied; the drizzle skill mandates manual refresh, never auto-update).
- **Files modified:** pnpm-workspace.yaml
- **Verification:** `pnpm install --frozen-lockfile` green
- **Committed in:** 36900bc

**2. [Rule 3 - Blocking] server-only package unresolvable**
- **Found during:** Task 1 (lib/env.ts, db/index.ts)
- **Issue:** `server-only` ships only as a transitive dep of `next`; pnpm's isolated node_modules doesn't expose it, but the research posture requires the import guard.
- **Fix:** Installed `server-only@0.0.1` (official, zero-dependency).
- **Files modified:** package.json, pnpm-lock.yaml
- **Verification:** `require.resolve('server-only')` + typecheck
- **Committed in:** 36900bc

**3. [Rule 3 - Blocking] postgres:19-alpine data-directory layout**
- **Found during:** Task 1 (DB startup)
- **Issue:** PG18+ images store data under `/var/lib/postgresql/<major>/docker` (docker-library/postgres#1259/#37); the compose mount at the pre-18 path `/var/lib/postgresql/data` left the volume "unused" and the entrypoint refused to boot.
- **Fix:** Single volume mount at `/var/lib/postgresql` (the image's own documented configuration). Volume verified EMPTY (read-only inspect) before the change — no data touched; the old anonymous volume remains untouched host state.
- **Files modified:** docker-compose.yml
- **Verification:** container healthy; cluster persisted across later stop/start
- **Committed in:** 36900bc

**4. [Rule 1 - Bug] Unquoted POSTGRES_PASSWORD parsed as YAML number**
- **Found during:** Task 1 (DB smoke connection)
- **Issue:** `POSTGRES_PASSWORD: 0123456789` parsed as the number 123456789 and reached the container as `1.23456789e+08`, breaking every TCP password auth.
- **Fix:** Quoted the value in docker-compose.yml; aligned the minutes-old, zero-row cluster via `ALTER ROLE` (verified 0 rows in all tables first — nothing lost).
- **Files modified:** docker-compose.yml (only the compose file is committed; the ALTER ran on the dev container)
- **Verification:** smoke test `ok 1` / `max 10` exit 0
- **Committed in:** 36900bc

**5. [Rule 1 - Bug] drizzle-orm 1.0.0-rc.6 removed `schema` from drizzle() config**
- **Found during:** Task 1 (typecheck)
- **Issue:** The plan's `drizzle({ client, schema })` shape no longer typechecks — rc.6's DrizzleConfig has only logger/relations/jit/paramsInErrors (RQBv2).
- **Fix:** `relations: defineRelations({...tables})` with the generated `authRelations` part spread AFTER it (Better Auth's documented composition for Drizzle v1).
- **Files modified:** db/index.ts
- **Verification:** tsc exit 0; db.query typing intact
- **Committed in:** 36900bc (initial), 08f663f (auth-relations composition)

**6. [Rule 1 - Bug] Top-level await / missing env in tsx scripts**
- **Found during:** Task 1 (db-smoke)
- **Issue:** No `"type": "module"` in package.json → tsx interprets .ts as CJS (top-level await illegal); plain tsx also doesn't load `.env` or the react-server condition needed by the server-only guard.
- **Fix:** async `main()` wrapper + `import "dotenv/config"`; canonical invocation documented: `NODE_OPTIONS="--conditions=react-server" pnpm exec tsx scripts/db-smoke.ts`. Vitest aliases `server-only` to its own `empty.js` (same as Next's server bundles) and loads dotenv in the config.
- **Files modified:** scripts/db-smoke.ts, vitest.config.ts
- **Verification:** smoke test green; test suite green
- **Committed in:** 36900bc / 08f663f

**7. [Plan defect] drizzle-kit rc.6 migration layout differs from the plan's naming**
- **Found during:** Task 1 (db:generate) / Task 3 (test assertions)
- **Issue:** Plan expects `drizzle/0000_init/`, `drizzle/0001_click_events_partitions/` and `drizzle/meta/_journal.json`. drizzle-kit 1.0.0-rc.6 emits timestamped folders and **throws MigrationsOutdatedCliError if meta/_journal.json exists**; `0000_init` folder names parse as NaN timestamps in rc.6's migrator.
- **Fix:** Kept rc.6's timestamped layout (`20261223134605_init`, `20261223134606_click_events_partitions`); NO meta/_journal.json created; verify commands satisfied by CONTENT. The `__drizzle_migrations` = 2 rows assertion (DB-side journal) is unaffected.
- **Files modified:** drizzle/* (folder names), tests/db/migrate.test.ts (information_schema query excludes partition children via pg_class.relispartition)
- **Verification:** migrate apply + re-run exit 0; 4/4 tests green
- **Committed in:** 08f663f

**8. [Rule 3 - Blocking] auth-schema placeholder to keep Task 1's typecheck green**
- **Found during:** Task 1
- **Issue:** Plan requires `db/schema.ts` to reference `user` from `./auth-schema` before that file exists, while Task 1's verify requires tsc exit 0 — mutually exclusive as written.
- **Fix:** Temporary clearly-marked placeholder `db/auth-schema.ts` (Better Auth canonical pg shape); Task 3's CLI run REPLACED it — the final file is CLI-generated (`pnpm dlx auth@latest generate --config features/auth/server/auth.ts --output db/auth-schema.ts --yes`), never hand-written.
- **Files modified:** db/auth-schema.ts
- **Verification:** `grep -c pgTable db/auth-schema.ts` = 5 (>= 4 required)
- **Committed in:** 36900bc (placeholder) → 08f663f (CLI-generated replacement)

**9. [Rule 1 - Bug] Better Auth CLI generated text ids (uuid FK impossible)**
- **Found during:** Task 3 (schema generation)
- **Issue:** Default CLI output made `user.id`/`session.user_id` etc. `text`; the plan's `links.userId` is uuid — PostgreSQL cannot create a uuid→text foreign key.
- **Fix:** `advanced.database.generateId: "uuid"` in auth.ts (Better Auth's documented option) and regenerated via CLI — all auth PKs/FKs now uuid with `pg_catalog.gen_random_uuid()` defaults. No generated file hand-edited.
- **Files modified:** features/auth/server/auth.ts, db/auth-schema.ts (CLI)
- **Verification:** regenerated init migration shows uuid FKs; migrate applies cleanly
- **Committed in:** 08f663f

**10. [Rule 1 - Bug] links.code unique constraint name**
- **Found during:** Task 3 (test run)
- **Issue:** Postgres's default name for an inline UNIQUE is `links_code_key`, but the migration contract asserts `links_code_unique`.
- **Fix:** Explicit `.unique("links_code_unique")` in db/schema.ts; init migration regenerated; database re-provisioned from empty (verified zero rows in every table before the reset — nothing lost; recovery plan = re-run `pnpm db:migrate`).
- **Files modified:** db/schema.ts, drizzle/20261223134605_init/*
- **Verification:** pg_indexes lists `links_code_unique`; 4/4 tests green
- **Committed in:** 08f663f

**11. [Rule 3 - Blocking] Better Auth CLI cannot resolve server-only imports**
- **Found during:** Task 3 (auth generate)
- **Issue:** The CLI's config loader throws on the server-only guard anywhere in the auth.ts → @/db → lib/env.ts import chain (its own documented remedy: remove temporarily, restore after).
- **Fix:** Temporarily stripped the three guards, ran `auth generate`, restored all three immediately.
- **Files modified:** lib/env.ts, db/index.ts, features/auth/server/auth.ts (guards restored)
- **Verification:** guards present in the committed files; tsc/lint/tests green after restore
- **Committed in:** 08f663f

**12. [Rule 3 - Blocking] pnpm lint scanned non-app tooling directories**
- **Found during:** Task 1 (lint gate)
- **Issue:** Bare `eslint` linted `.claude/`, `.agents/`, `.planning/`, `.commandcode/`, `.opencode/`, `.zcode/` (4,500+ pre-existing errors in GSD/agent tooling — not app code).
- **Fix:** Added those directories to `globalIgnores` in eslint.config.mjs (no rule weakened).
- **Files modified:** eslint.config.mjs
- **Verification:** `pnpm lint` exit 0, zero warnings on app code
- **Committed in:** 36900bc

**13. [Rule 3 - Blocking] Fresh-worktree scaffold typecheck failure (LayoutProps)**
- **Found during:** Task 1 (typecheck)
- **Issue:** `app/layout.tsx` uses Next 16's `LayoutProps` helper whose types live in gitignored `.next/types` — absent in a fresh worktree.
- **Fix:** Ran `pnpm exec next typegen` (generated artifacts stay gitignored). Pre-existing scaffold condition, unblocked the task gate only.
- **Files modified:** none committed
- **Verification:** tsc exit 0
- **Committed in:** (no diff)

---

**Total deviations:** 13 auto-fixed (6 Rule 1 bugs, 7 Rule 3 blockers incl. 1 plan-defect layout correction)
**Impact on plan:** All fixes were required to make the pinned toolchain behave as the plan intended; no scope creep — every plan deliverable shipped. The plan's literal migration-folder/journal expectations were corrected to the rc.6 reality the pins force.

## Issues Encountered

- The dev Postgres container was cleanly stopped by an external actor mid-plan (exit 0, checkpointed); restarted with `docker compose -p link-shortner up -d linkshortner-postgres` — data intact, no action lost.
- `pnpm db:generate --name` requires no `--` separator under pnpm 12 (it forwards the literal `--`); used `pnpm db:generate --name=init` form.

## User Setup Required

None - no external service configuration required (dev Postgres runs via docker compose; `.env.example` documents the three keys).

## Next Phase Readiness

- Every later plan can import `@/db`, `@/lib/env`, `@/features/auth/server/auth` and find working, tested modules (plan success criterion met).
- Ready for 01-02 (auth shell): `type Session` exported; sign-in route handler + session helper are its scope. Plan 02 must add the jsdom Vitest project to the existing `vitest.config.ts` and may reuse the server-only alias.
- The dev Postgres container is healthy; the database currently holds the migrated schema with zero rows.
- Note for the orchestrator: docker-compose.yml here carries two fixes (18+ volume mount path, quoted password) that the main checkout needs post-merge; future `docker compose -p link-shortner up` from the merged tree picks them up.

## Self-Check: PASSED

All 13 created files exist on disk; commits `36900bc` and `08f663f` are ancestors of HEAD; `.env` remains gitignored; working tree clean apart from gitignored artifacts.

---
*Phase: 01-foundation-authenticated-shell*
*Completed: 2026-12-23*
