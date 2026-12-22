# Walking Skeleton — Gshort (Simple Link Shortner)

**Phase:** 1 — Foundation & Authenticated Shell
**Generated:** 2026-12-23

> Architectural backbone for every later vertical slice. Treat this as a contract, not a scratchpad: Phases 2–6 add slices on top of these decisions without altering them. Sources: `01-CONTEXT.md` (D-01…D-33), `01-RESEARCH.md`, `01-UI-SPEC.md`, `.planning/PROJECT.md` Constraints.

## Capability Proven End-to-End

A first visitor opens the app on an empty database, creates the single admin account on a one-time setup screen, is signed in immediately, and lands on a protected, themed `/dashboard` — exercising one real DB write (Better Auth `createUser` under an advisory lock), one real DB read (session lookup per request), a server action, a client island, and the themed shell — and can later sign in with a return path, switch light/dark/system, and log out genuinely.

## Architectural Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Framework | Next.js 16.5.3 App Router (repo-root `app/`, no `src/`), React 19.3.1, Server Components by default, `cacheComponents: true` | PRD §10 fixed stack; session-gated pages become request-time rendered purely by reading `headers()` — no `force-dynamic`, no `proxy.ts` |
| Data layer | PostgreSQL 19 + Drizzle ORM/Kit `1.0.0-rc.6` (version-locked pair); ONE module-scope `pg.Pool` (`max: 10`, `statement_timeout: 5s`) in `db/index.ts`; provisioning by `pnpm db:generate → review → pnpm db:migrate` with committed per-migration folders; `click_events` partitioned monthly via a `--custom` migration and kept OUT of drizzle-kit's schema path | Roadmap criterion 1 ("provisioned from empty by the documented migrate command"); research Pitfall 7; partition DDL is raw SQL by design |
| Schema shape | `links`, `link_visitors` (PK `(link_id, visitor_hash)`), `app_settings` (key/value jsonb), `click_events` (PK `(id, occurred_at)`, PARTITION BY RANGE) + CLI-generated Better Auth tables (`db/auth-schema.ts` via `auth generate`, never `auth migrate`) | `.planning/research/ARCHITECTURE.md`; no raw IP column anywhere; `links.created_domain` stored at creation; `links.user_id` → Better Auth `user.id` |
| Auth | Better Auth 1.7.31 email/password via `@better-auth/drizzle-adapter/relations-v2`; `disableSignUp: true`; 7-day session; `advanced.ipAddress.disableIpTracking: true`; rate limiting at framework defaults (production-on); `plugins: [admin(), nextCookies()]` with `nextCookies()` LAST; admin created only through `auth.api.createUser` server-side under `pg_advisory_xact_lock(hashtext('gshort:setup'))` | Single-admin product (no signup, no email infra); `createUser` ignores `disableSignUp` and owns the hash format; advisory lock chosen over a guard-row claim because a crash between claim and create would permanently lock out an app with no recovery path; IP tracking off honours the no-raw-IP posture (research Open Q1, recorded) |
| Route protection | Route groups: `(auth)` standalone (no header) for `/sign-in`, `/setup`; `(app)` protected shell for `/dashboard`, `/settings`. `(app)/layout.tsx` gates with `getSession()` for UX; EVERY page additionally calls `requireUser("<own path>")`; every server action re-verifies. `requireUser` redirects to `/sign-in?callbackUrl=<encoded path>`; `safeCallbackUrl` accepts only same-origin relative paths | AGENTS.md §4: a layout/proxy pre-check is never the authorization boundary; return-to-page via Better Auth `callbackURL` |
| Routing alias | `/` → `/dashboard` (signed in) · `/sign-in` (admin exists) · `/setup` (no admin); `/setup` GET and POST → `/sign-in` once any user exists; unknown paths → themed `not-found.tsx` | D-01, D-02, D-09, D-13, D-06 |
| Design system | shadcn/ui (new-york, neutral, CSS variables) vendored under `components/ui/*`; Tailwind CSS 4.3.3 CSS-first tokens in `app/globals.css` — UI-SPEC OKLCH values in `:root` and `.dark`, `--radius: 0.75rem`, `@custom-variant dark (&:is(.dark *))`; icons `lucide-react`; fonts Geist (scaffold) | Fixed stack; UI-SPEC contract; Pitfall 1 (class-based dark mode) |
| Theme | `next-themes` 0.4.6 — `attribute="class"`, `defaultTheme="system"`, `enableSystem`, `disableTransitionOnChange`, `suppressHydrationWarning` on `<html>`; device-local (localStorage), never in the DB; one 3-state cycle button light → dark → system | D-14…D-17 |
| Directory layout | `app/{(auth),(app),api/auth/[...all]}` · `db/{index,schema,schema-click-events,auth-schema}.ts` · `features/auth/{server,components}/*` + `features/auth/setup-schema.ts` (shared Zod) · `components/{theme-provider,theme-toggle,app-nav,app-header,app-footer,logout-button}.tsx` + `components/ui/*` · `lib/{env,safe-redirect,utils}.ts` · `server/services/*` (from Phase 4) · `drizzle/` · `tests/{db,auth,components}` (Vitest) · `e2e/` (Playwright) · `scripts/` (dev-only tsx) | AGENTS.md §5 module names; server-only modules never imported by client components |
| Env & secrets | `lib/env.ts` parses `DATABASE_URL`, `BETTER_AUTH_SECRET` (≥32), `BETTER_AUTH_URL` once with Zod 4 and fails fast; `.env` gitignored, `.env.example` committed with placeholders | Research Pitfall 10; CLAUDE.md §6 |
| Testing | Vitest 5.1.2 (projects: `node` for live-DB integration, `jsdom` for components) + Playwright 1.66.1 (`workers: 1`, `fullyParallel: false`, `webServer` on :3000) — specs share one database and one admin; `scripts/reset-auth-tables.ts` (localhost-guarded) resets auth state for e2e | PRD-fixed runners; `01-VALIDATION.md` Nyquist contract |
| Deployment target | Undecided for production. Local full-stack run is the documented target for Phase 1 (below) | PROJECT.md: hosting undecided; Phase 6 load test informs sizing |

## Documented local full-stack run command

```bash
docker compose up -d linkshortner-postgres      # PostgreSQL 19 on localhost:5433
cp .env.example .env                             # then set BETTER_AUTH_SECRET to a 32+ char value
pnpm db:migrate                                  # provisions EVERYTHING from empty (app + auth tables, partitions)
pnpm dev                                         # http://localhost:3000 → /setup on first run
```

Quality gate: `pnpm exec vitest run && pnpm exec playwright test && pnpm exec tsc --noEmit && pnpm lint && pnpm build`.

## Stack Touched in Phase 1

- [x] Project scaffold — Next.js 16.5.3 already scaffolded; Phase 1 adds env validation, drizzle config, Vitest + Playwright harness, shadcn init (Plans 01–03)
- [x] Routing — `/`, `/setup`, `/sign-in`, `/dashboard`, `/settings`, `/api/auth/[...all]`, `not-found` (Plans 03–05)
- [x] Database — one real write (`createUser` → `user` + `account` rows; session rows on sign-in) AND one real read (`getSession` per request; `count(user)` for the setup guard) (Plans 01, 03)
- [x] UI — interactive elements wired to the API: setup form → server action → Better Auth; sign-in form → `authClient.signIn.email`; logout button → `signOutAction`; theme toggle → `setTheme` (Plans 02–05)
- [x] Deployment — documented local full-stack run command above (no hosting target yet)

## Out of Scope (Deferred to Later Slices)

- Links: create/list/copy/redirect (Phase 2); row actions + click analytics (Phase 3)
- Settings UI beyond the stub — short domain, profile, configurable brand name/logo (Phase 4; the "editable brand" idea was deferred by the user on 2026-12-22)
- Search/filter/sort, usage summary, loading/error states, full responsive + a11y pass (Phase 5)
- Load testing and production sizing (Phase 6)
- Password recovery / email flows (no email infrastructure in v1 — D-23); public signup (never); Redis/BullMQ (deferred); quota system (dropped); `proxy.ts` (not needed in v1)
- `app_settings` reads/writes — table exists (Phase 1 scope) but nothing reads it until Phase 4

## Subsequent Slice Plan

Each later phase adds one vertical slice on top of this skeleton without altering its architectural decisions:

- Phase 2: Core loop — create a link, list it newest-first with a copyable short URL on the configured domain, and have `/{code}` redirect honestly (host-agnostic, 302, deliberate 404/410). Adds `features/links`, `app/[code]/route.ts`; reuses `requireUser`, `db`, the tuned pool.
- Phase 3: Link management + click analytics — row actions; insert-only `click_events` into the monthly partitions created here; `link_visitors` rolling-30-day uniques. Adds `features/analytics`; the partition lifecycle runbook.
- Phase 4: Settings — `app_settings` service (read-through cache), short domain (`created_domain` on new links only), profile via Better Auth, editable brand (if promoted).
- Phase 5: Dashboard breadth — server-side search/filter/sort, usage summary, states, responsive + a11y across every page; Playwright gains mobile/a11y projects.
- Phase 6: Load-test gate — k6 against the redirect path; pool sizing evidence (`max: 10` is the starting point to tune).
