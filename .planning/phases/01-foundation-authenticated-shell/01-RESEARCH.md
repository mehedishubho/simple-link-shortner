# Phase 1: Foundation & Authenticated Shell - Research

**Researched:** 2026-12-22
**Domain:** Next.js 16 app foundation — Drizzle 1.0-rc schema/migrations over PostgreSQL, Better Auth email/password with first-run setup, protected routes, and a themed app shell (Tailwind 4 + shadcn/ui + next-themes)
**Confidence:** HIGH on stack versions (npm-verified this session) and MEDIUM on wiring details (official docs/source via Context7 this session; corroborated by `.planning/research/STACK.md` which verified the same versions live earlier today)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Implementation Decisions (locked — research these, not alternatives)

### Signed-out routing
- **D-01:** `/` shows a signed-out visitor nothing — it redirects to `/sign-in`. No public placeholder page.
- **D-02:** `/` visited by a signed-in admin redirects to `/dashboard`. Root is purely an entry alias; real pages live at `/dashboard` and `/settings`.
- **D-03:** The sign-in form lives at `/sign-in` (matches Better Auth documentation conventions).
- **D-04:** After logging out, the admin lands on `/sign-in`.
- **D-05:** Visiting `/sign-in` while already signed in redirects to `/dashboard` — never a double-login state.
- **D-06:** Unknown paths (e.g. `/xyz`) show a proper themed 404 page — honest about state, consistent with the project's honesty principle. No auth-aware catch-all.
- **D-07:** `/sign-in` renders standalone — no app header/nav (standard auth-screen pattern; doesn't show nav an unauthenticated visitor can't use).
- **D-08:** When the session expires mid-use, the next protected navigation silently redirects to `/sign-in` — no "session expired" notice state. (Locked by roadmap: after sign-in the admin still returns to the originally requested page.)
- **D-09:** The admin account is created via a **first-visit setup screen**, not env-provided credentials or a CLI seed: the app detects that no admin exists and shows a one-time in-browser setup page. Hard requirements for the researcher/planner: the setup path is strictly one-time and race-safe (two concurrent first requests must not both create an admin), it creates the account through Better Auth's API server-side (never SQL), and once an admin exists the setup URL must redirect to `/sign-in` so no signup-like route remains — keeping the roadmap's "no sign-up route exists" criterion true post-setup. Sign-in and setup pages must also guard against unauthenticated access after setup.

### Admin account & session
- **D-10:** Admin session duration: 7 days (Better Auth default expiry).
- **D-11:** Setup-screen password minimum: 12 characters (Better Auth's floor stays 8; the setup form enforces ≥ 12).
- **D-12:** Completing setup signs the admin in immediately and lands on `/dashboard` — no separate manual sign-in step.
- **D-13:** Setup URL visited after the admin exists behaves as if it never existed — redirect to `/sign-in` (no "already completed" page).

### Theme mechanics
- **D-14:** The light/dark/system preference is stored **device-local** (browser storage — the standard shadcn/ui + next-themes convention), not in the DB profile. Each device remembers its own choice; satisfies the roadmap's "persists across reloads".
- **D-15:** Default theme before any explicit choice: **follow the OS** (system), including live OS-switch response.
- **D-16:** The header toggle is a **3-state cycle button** (light → dark → system) whose icon reflects the current mode — one control, matching the reference screenshot's single icon button in the header's top-right.
- **D-17:** The standalone sign-in and setup pages are themed too (respecting the device preference / OS default) even though they carry no header toggle. Flash-of-wrong-theme prevention is expected (standard inline-script/cookie technique) — implementation detail for the planner.

### App shell
- **D-18:** Phase 1 builds the **full header** now: logo tile + wordmark, "My links" nav pill, "Settings", logout icon button, theme toggle — the screenshot's header trimmed to the project-allowed items (no Subscription / Affiliate Commission / Developer API / Support).
- **D-19:** Brand name: **"Simple Link Shortner"** — used in the header wordmark and footer, hardcoded in Phase 1. A simple logo tile in the screenshot's style accompanies it (the screenshot's "G" tile becomes a neutral mark).
- **D-20:** Dashboard content area in Phase 1: shell + "LINK MANAGEMENT / Your links" panel headings + an honest "No links yet — create your first link" empty state. No fake numbers, no disabled/inert forms (project rules forbid broad nonfunctional scaffolding).
- **D-21:** `/settings` is a bare protected stub page in Phase 1 (short "Settings arrive in Phase 4" note) — it exists so the protected-route redirect criterion covers it.
- **D-22:** Footer follows the screenshot's pattern (small centered line with the brand name); content follows D-19.

### Sign-in screen
- **D-23:** No "forgot password" link — v1 has no email infrastructure, so a recovery flow would be fake. Lost-password handling stays outside the app.
- **D-24:** Wrong credentials → inline themed alert inside the form card with the generic message ("Invalid email or password") required by the roadmap. Never reveals which field was wrong.
- **D-25:** Layout: brand wordmark above a centered card on the themed background — matches the screenshot's centered card aesthetic.
- **D-26:** Password fields have a show/hide (eye) toggle.

### Setup screen
- **D-27:** Fields: email + password + **confirm-password** (guards against a typo locking the single admin out with no email recovery).
- **D-28:** The 12-character rule is visible up front and validated live while typing, before submit.
- **D-29:** Copy welcomes and explains itself: "Set up Simple Link Shortner" + a line stating this one-time screen creates the admin account.
- **D-30:** If setup submission fails server-side: preserve the input, show a retryable error; the account-creation operation must be retry-safe (no half-created state).

### Logout
- **D-31:** Logout is immediate — no confirmation dialog (single admin, low stakes).
- **D-32:** The logout control is an icon-only square button with a tooltip and an accessible name, consistent with the theme toggle beside it and the screenshot's compact icon style.

### Responsive scope (Phase 1 portion)
- **D-33:** Phase 1 ships a simply-usable narrow layout (brand + icon controls visible, nav wraps/condenses). The thorough responsive pass — proper breakpoints, touch targets, verified across all pages — is Phase 5's job (UI-03/UI-04 verified against the final page set).

### Claude's Discretion
- None — every decision above was made explicitly by the user.

### Deferred Ideas (OUT OF SCOPE)
- **Site name + logo configurable from the Settings page** (user, 2026-12-22): the brand should be editable (name and logo) from Settings instead of hardcoded. Belongs in Phase 4 (Settings); not in v1 requirements today, so adding it formally is a roadmap decision (`/gsd-phase` or at Phase 4 planning). Phase 1 hardcodes "Simple Link Shortner" as the default (D-19); when implemented, this likely lands in `app_settings`.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| AUTH-01 | Admin can sign in with email/password using the single seeded account (no public signup path exists) | Better Auth `emailAndPassword.enabled` + `disableSignUp: true`; admin created via first-run setup screen calling `auth.api.createUser` server-side (verified: `createUser` never checks `disableSignUp`); sign-in via `authClient.signIn.email` with generic `INVALID_EMAIL_OR_PASSWORD` rejection (D-24); setup URL redirects to `/sign-in` once admin exists (D-13) |
| AUTH-02 | Dashboard and Settings routes require an authenticated session and redirect unauthenticated visitors to sign-in | Server-side `auth.api.getSession({ headers: await headers() })` in the `(app)` layout/pages + `redirect()`; `await headers()`/`cookies()` forces dynamic rendering so the check runs per request; return-to-page via `callbackURL` on `signIn.email` (default client redirect plugin navigates to it) |
| AUTH-03 | Every server-side read and mutation verifies ownership via the authenticated session; client-supplied user IDs are never trusted | Session helper (`requireUser()` pattern) called inside every server action/service; Better Auth session comes from the httpOnly cookie, never from payloads; AGENTS.md §4: proxy/pre-check is never the authorization boundary |
| AUTH-04 | Admin can log out, which invalidates the active session | Server action `auth.api.signOut({ headers: await headers() })` with `nextCookies()` as the LAST plugin (verified requirement) — deletes the session row server-side, so revisiting a protected page requires sign-in again |
| SET-02 | Admin can set a theme preference (light / dark / system) | Locked by D-14 to device-local storage: `next-themes` with `attribute="class"`, `defaultTheme="system"`, localStorage persistence (auto, `storageKey: "theme"`); 3-state cycle button via `useTheme().setTheme`; no DB column needed |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

The planner MUST honor these directives (extracted from root `CLAUDE.md`, `.claude/CLAUDE.md`, and `AGENTS.md` — they carry the same authority as CONTEXT.md decisions):

- **GSD workflow enforcement:** all repo edits go through GSD commands; no direct edits outside a GSD workflow unless the user explicitly bypasses.
- **Approved agent skills (only these four):** `.agents/skills/drizzle`, `.agents/skills/create-auth`, `.agents/skills/better-auth-best-practices`, `.agents/skills/better-auth-security-best-practices`. Read the relevant `SKILL.md` before implementing; project architecture/ADRs win on conflict.
- **Layering (mandatory):** business logic in typed server-only services/repositories; React components presentational; no direct DB access in UI components; server-only modules never imported into client components; Server Components by default, `"use client"` only for real browser interactivity (theme toggle, logout button, password show/hide, form state).
- **Next.js 16 conventions:** `proxy.ts` never `middleware.ts`; a proxy pre-check is NOT the authorization boundary — every server action/route handler/service authenticates independently; typed `LayoutProps<"/">` helper convention (already used in `app/layout.tsx` [VERIFIED: app/layout.tsx:20]).
- **Stack pins:** Next.js 16.5.3, React 19.3.1, drizzle-orm/drizzle-kit exactly `1.0.0-rc.6`, better-auth `^1.7.31`, Tailwind 4.3.3, pnpm 12.30.1. Zod 4 for server-side + env validation. No opportunistic dependency upgrades; preserve `pnpm-lock.yaml`.
- **Redis/BullMQ deferred:** do not install or configure (the Redis container in docker-compose is a placeholder only).
- **Do-not-add list:** no billing, affiliate commission, developer API portal, support UI, forgot-password/email flows, sign-up routes. Header limited to My links, Settings, logout, theme toggle (+ read-only quota later).
- **Database discipline:** Drizzle schema and SQL migrations stay synchronized; commit generated migrations; never destructive DB ops without approval and a recovery plan; transactions for atomic operations; bounded connection pools, never a new pool per request.
- **Security:** Zod validation server-side; safe stable error objects (no stack traces/SQL/session secrets); ownership enforced in the server layer; rate-limit login; parameterized queries (Drizzle); secrets server-only, never committed; no raw IP storage.
- **Honesty:** no fake numbers, no mocked success states, no fabricated provider URLs.
- **Quality gates before "task complete":** `pnpm lint`, typecheck, affected unit/integration tests, relevant Playwright tests, auth/ownership/validation/redirect-safety review, docs + GSD state updates; report exact commands run; never claim unobserved passes.

## Summary

Phase 1 stands on four pillars, all already fixed by prior project research and re-verified this session: (1) a **Drizzle 1.0.0-rc.6 schema + migrations** covering the full product schema (links, monthly-partitioned `click_events`, `link_visitors`, `app_settings`) plus the generated Better Auth tables, applied to an empty PostgreSQL 19 database by a documented `drizzle-kit generate → review → migrate` command; (2) **Better Auth 1.7.31** email/password with `disableSignUp: true` and a **first-run setup screen** (D-09) that creates the single admin through the server-side API under a race-safe guard; (3) **protected routes** where every server component/action independently re-verifies the session (Next 16's dynamic-API semantics make this natural: reading `cookies()`/`headers()` forces per-request rendering); and (4) the **themed app shell** matching `docs/reference/dashboard-reference.png` — centered pill header (logo tile + "Simple Link Shortner" wordmark, My links, Settings, logout, theme toggle), "LINK MANAGEMENT / Your links" panel with an honest empty state, small centered footer — with device-local light/dark/system theming via next-themes and shadcn/ui on Tailwind 4.

The riskiest piece is D-09's race-safe one-time setup. The verified building blocks: Better Auth's admin plugin `auth.api.createUser` called server-side (no request/headers) proceeds without a session and **never checks `disableSignUp`** — so account creation works while public sign-up is closed; Better Auth's `user` table **hardcodes `email` as unique + required** in its core schema generator, giving a DB-level backstop for same-email races; and the remaining different-email race is closed with a Postgres advisory lock (or an atomic singleton guard row) around the count-check-then-create sequence. Retry-safety (D-30) falls out naturally: if `createUser` fails, nothing durable was written by the setup path itself, so a retry simply re-enters the same guarded sequence.

The main discipline points for the planner are the documented RC/renames: Drizzle rc is ESM-only, uses per-migration folders with `migration.sql` + `snapshot.json`, and must be pinned exactly (`1.0.0-rc.6`) with drizzle-kit version-locked; `npx auth migrate` is Kysely-only and must NOT be used — auth tables come from `npx auth generate` applied via drizzle-kit like every other table; `nextCookies()` must be the last plugin or server-action sign-out won't clear cookies; and the scaffold's `globals.css` currently uses a `prefers-color-scheme` media query for dark mode, which must be converted to a `.dark` class block plus Tailwind 4's `@custom-variant dark` or the class-based toggle won't affect `dark:` utilities.

**Primary recommendation:** Build in dependency order — (1) env + drizzle.config + db client (one module-scope tuned pool) + full schema incl. auth tables, migrate-from-empty proven; (2) Better Auth server/client wiring + setup screen with race-safe guard + sign-in page; (3) route groups `(auth)` standalone vs `(app)` protected shell with per-request session checks and return-to-page; (4) header/footer/theme (next-themes + shadcn, cycle toggle) — and prove each roadmap success criterion with a test (Vitest integration for auth/session/ownership, Playwright E2E for the four user-visible flows).

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Admin account creation (first-run setup) | API/Backend (server action → Better Auth API) | Database (advisory lock / unique email backstop) | Creation must go through Better Auth server-side (D-09); the race guard is a DB-level primitive |
| Sign-in / sign-out / session lifecycle | API/Backend (Better Auth route handler + server actions) | Frontend Server (RSC session reads) | Better Auth owns hashing, sessions, cookies; RSC pages read the session per request |
| Route protection + redirects (D-01/02/05/08) | Frontend Server (SSR) | — | `getSession` + `redirect()` in server components/layouts; proxy.ts deliberately NOT used (AGENTS.md: never the auth boundary; adds a hop) |
| Theme preference (light/dark/system, D-14–17) | Browser/Client (localStorage via next-themes) | — | Device-local by decision; next-themes' injected head script prevents flash; no DB involvement |
| Schema + migrations from empty | Database/Storage (drizzle-kit) | — | `generate → review → migrate`; generated SQL committed; monthly partition DDL via custom migration |
| App shell UI (header/footer/panels) | Frontend Server (RSC) + Client islands | — | Shell is server-rendered; toggle/logout/password-visibility/form state are `"use client"` islands |
| Connection pool | API/Backend (server-only module) | — | One module-scope `pg.Pool` under Drizzle; sized ~10–20 with `statement_timeout` (pitfall 11) |

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| next | 16.5.3 (pinned in repo) | App Router, RSC, route handlers, typed routes | Already installed; cacheComponents/partialPrefetching enabled [VERIFIED: package.json:15; next.config.ts:8-9] |
| react / react-dom | 19.3.1 (pinned) | UI | Already installed [VERIFIED: package.json:16-17] |
| better-auth | ^1.7.31 (installed exactly 1.7.31) | Email/password auth, sessions, admin plugin | Current latest; `disableSignUp` + admin plugin encode the single-admin model natively [VERIFIED: npm registry + node_modules/better-auth/package.json] |
| @better-auth/drizzle-adapter | 1.7.31 (version-locked to better-auth) | Drizzle ORM v1 adapter — import from `/relations-v2` | Official split package for Drizzle 1.0 RQBv2; the in-package `better-auth/adapters/drizzle` targets relations v1 [CITED: github.com/better-auth/better-auth — docs/blogs/1-7-rc.mdx] |
| drizzle-orm / drizzle-kit | exactly 1.0.0-rc.6 (pinned, version-locked pair) | Typed schema + migrations | PRD-fixed; per-migration folder layout, snapshot v10, ESM-only [VERIFIED: package.json:14,25; CITED: github.com/drizzle-team/drizzle-orm-docs — pg/v0-v1-changes.mdx] |
| pg + @types/pg | 8.23.1 (latest 8.x) | node-postgres driver under Drizzle; one pooled client | Default Drizzle node-postgres path; pool is tunable for later burst load [VERIFIED: npm registry] |
| zod | 4.6.7 (latest) | Server-side validation: setup form (email, ≥12 password, confirm-match), env validation (DATABASE_URL, BETTER_AUTH_SECRET) | PRD-fixed; top-level factories + `error` param [VERIFIED: npm registry] |
| tailwindcss + @tailwindcss/turbopack | 4.3.3 (installed) | Styling, CSS-first config | Already wired via Turbopack loader [VERIFIED: package.json:20,28] |
| shadcn/ui (CLI) | current (npx shadcn@latest) | Accessible UI primitives copied into repo: button, input, label, card, alert, tooltip, separator (as needed) | Official Tailwind-v4 + React 19 path; components are vendored, no runtime dep [CITED: ui.shadcn.com/docs/tailwind-v4] |
| next-themes | 0.4.6 (latest) | Device-local light/dark/system theme, class strategy, no-flash | shadcn's canonical dark-mode strategy; satisfies D-14–17 [VERIFIED: npm registry; CITED: github.com/pacocoursey/next-themes + ui.shadcn.com/docs/dark-mode/next] |
| pnpm | 12.30.1 | Package manager | Pinned via `packageManager` [VERIFIED: package.json:32] |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| dotenv | ^18.0.10 (installed) | Env loading for drizzle.config.ts and any script | Always (already installed) |
| tsx | ^4.23.16 (installed) | TS script execution if a maintenance script is ever needed | Already installed |
| lucide-react | via shadcn add | Icons: logout, sun/moon/monitor (theme cycle), eye/eye-off | Installed as a shadcn dependency |
| sonner | via shadcn add sonner | Toasts for "Signed out" / setup errors if desired | Optional in Phase 1 (inline alerts per D-24/D-30 are the primary pattern); Toaster mounts in root layout if used |
| vitest | 5.1.2 | Unit + integration tests (auth/session/ownership, migrate-from-empty) | PRD-fixed; Wave 0 install [VERIFIED: npm registry] |
| @playwright/test | 1.66.1 | E2E: setup → dashboard, sign-in/return, logout, theme persistence | PRD-fixed; Wave 0 install [VERIFIED: npm registry] |
| @vitejs/plugin-react, jsdom, @testing-library/* | latest | Vitest environments for component + node tests | Wave 0 install with vitest |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| First-run setup screen (D-09) | CLI/env seed script | User explicitly chose in-browser setup; seed scripts remain possible later but are out of scope |
| Per-layout/per-page session checks | `proxy.ts` coarse gating | Proxy is optional in v1 (host-agnostic design needs no Host routing), never the auth boundary, and adds a per-request hop; AGENTS.md forbids treating it as the boundary. Skip in Phase 1 |
| next-themes | Hand-rolled inline script + cookie | next-themes is the shadcn-documented standard with no-flash script, system detection, storage built in — do not hand-roll |
| drizzle-kit migrate | drizzle-kit push | Push skips migration history/snapshot discipline; the roadmap requires provisioning from empty by a *documented migrate command* |
| `auth.api.listUsers().total` for the setup guard count | Direct Drizzle `COUNT(*)` on the user table | Direct read avoids auth-API session semantics entirely (the count is a plain read, not a mutation; creation still goes through Better Auth's API per D-09) |

**Installation:**
```bash
# Runtime deps (Phase 1)
pnpm add zod@4.6.7 pg @better-auth/drizzle-adapter@1.7.31 next-themes@0.4.6

# Dev deps
pnpm add -D @types/pg vitest@5.1.2 jsdom @vitejs/plugin-react \
  @testing-library/react @testing-library/jest-dom @testing-library/user-event \
  @playwright/test@1.66.1

# shadcn/ui — CLI only, never a package.json dependency
pnpm dlx shadcn@latest init
pnpm dlx shadcn@latest add button input label card alert tooltip separator sonner

# Better Auth CLI (one-off schema generation; runs via dlx)
# pnpm dlx auth@latest generate   → writes the Drizzle auth schema file

# NOTE: nanoid (short-code generator) is a Phase 2 dependency — do not install yet.
# NOTE: Redis/BullMQ stay uninstalled (deferred by project decision).
```

**Version verification:** all versions in the tables above were checked live this session via `npm view` (zod 4.6.7, nanoid 6.0.2, pg 8.23.1, next-themes 0.4.6, @better-auth/drizzle-adapter 1.7.31, vitest 5.1.2, @playwright/test 1.66.1) and against `node_modules/better-auth/package.json` (exactly 1.7.31, so the adapter must pin 1.7.31 to stay version-locked).

## Package Legitimacy Audit

> Ran `gsd-tools query package-legitimacy check --ecosystem npm` this session; versions cross-checked with `npm view`.

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| zod | npm | mature (published 2026-10-12) | ~521M/wk | github.com/colinhacks/zod | OK | Approved |
| nanoid | npm | mature (2026-10-05) | ~428M/wk | github.com/ai/nanoid | OK | Approved — but Phase 2 install, not Phase 1 |
| pg | npm | mature (2026-09-30) | ~115M/wk | github.com/brianc/node-postgres | OK | Approved |
| next-themes | npm | mature (2025-03-11) | ~35M/wk | github.com/pacocoursey/next-themes | OK | Approved |
| sonner | npm | mature (2026-08-09) | ~61M/wk | github.com/emilkowalski/sonner | OK | Approved (via shadcn add) |
| @better-auth/drizzle-adapter | npm | new package, frequent releases (2026-12-18) | ~20M/wk | github.com/better-auth/better-auth (official monorepo) | SUS (reason: "too-new") | Flagged — planner inserts `checkpoint:human-verify` before install. Note: this is the package Better Auth's official 1.7 RC docs direct Drizzle-ORM-v1 users to [CITED: better-auth 1-7-rc.mdx]; the SUS verdict reflects its recent publish date, not an untrusted source |
| vitest | npm | very active (2026-11-25) | ~209M/wk | github.com/vitest-dev/vitest (official) | SUS (reason: "too-new") | Flagged — planner inserts `checkpoint:human-verify` before install. PRD-fixed test runner; verdict reflects release cadence |
| @playwright/test | npm | very active (2026-12-17) | ~129M/wk | github.com/microsoft/playwright (official) | SUS (reason: "too-new") | Flagged — planner inserts `checkpoint:human-verify` before install. PRD-fixed E2E runner |
| lucide-react | npm | very active (2026-12-22) | ~150M/wk | github.com/lucide-icons/lucide (official) | SUS (reason: "too-new") | Flagged — planner inserts `checkpoint:human-verify` before install. Standard shadcn icon dep |

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** `@better-auth/drizzle-adapter`, `vitest`, `@playwright/test`, `lucide-react` — all four are first-party packages of their respective official projects with very high download counts; the seam flagged them solely for recent publish dates. Per protocol the planner gates each install behind a `checkpoint:human-verify` task (the versions to install are pinned above, which bounds the risk).
**Postinstall-script check:** `zod`, `nanoid`, `next-themes` have no postinstall scripts [VERIFIED: npm registry `scripts.postinstall` empty this session].

## Architecture Patterns

### System Architecture Diagram

```
FIRST VISIT (empty DB)
  Admin browser ──GET /──► app/page.tsx (root alias)
                              │ reads session + checks "admin exists?" (server-side)
                              ├─ no admin ──► /setup  (D-01/D-09)
                              └─ signed-out ─► /sign-in └─ signed-in ─► /dashboard (D-02)

SETUP FLOW (D-09, one-time)
  /setup form ── server action ──► [ setup service (server-only) ]
      │  1. pg advisory lock (serialize concurrent first requests)
      │  2. COUNT(user) > 0?  ── yes ─► redirect /sign-in (D-13: behaves as if never existed)
      │  3. auth.api.createUser({ body: { email, password, name, role: "admin" } })  ← never SQL
      │  4. lock released; failure ⇒ nothing persisted ⇒ retry-safe (D-30)
      └─ success ─► session cookie set ─► redirect /dashboard (D-12)
           (DB backstop: user.email UNIQUE — Better Auth schema hardcodes it)

SIGN-IN FLOW
  /sign-in form ── authClient.signIn.email({ email, password, callbackURL })
      ├─ invalid ─► generic "Invalid email or password" inline alert (D-24;
      │              Better Auth throws INVALID_EMAIL_OR_PASSWORD uniformly + timing hash)
      └─ valid ─► client redirect plugin navigates to callbackURL
                     = originally requested protected page (AUTH-02 return-to-page)

PROTECTED NAVIGATION (every request)
  /(app) layout + pages ── await cookies()/headers() ⇒ dynamic rendering
      └─ getSession(auth, headers) ─┬─ null ─► redirect(`/sign-in?callbackUrl=<path>`) (D-08: silent)
                                    └─ session ─► render shell (header: logo+wordmark,
                                      My links, Settings, logout, 3-state theme toggle;
                                      "LINK MANAGEMENT / Your links"; honest empty state;
                                      centered footer) (D-18–D-22)

LOGOUT (AUTH-04)
  header icon ── server action ──► auth.api.signOut({ headers })  [nextCookies() = LAST plugin]
      ─► session row deleted server-side ─► redirect /sign-in (D-04; genuinely invalid)

THEME (D-14–D-17, device-local)
  ThemeProvider (client) in root layout ── attribute="class", defaultTheme="system"
      └─ injected head script sets html.class before paint (no flash)
          └─ localStorage["theme"] persists across reloads
              └─ 3-state cycle button: light → dark → system (useTheme.setTheme)
```

### Recommended Project Structure

Follows AGENTS.md §5 module names (`features/auth`, `db`, server services, `components`, `lib`) and the App Router route-group pattern that separates the standalone auth screens (D-07) from the protected shell:

```
link-shortner/                    (repo root = project root; @/* → root)
├── app/
│   ├── layout.tsx                # root: Geist fonts, ThemeProvider, suppressHydrationWarning on <html>
│   ├── page.tsx                  # "/" entry alias → redirect per session/admin-exists (D-01/D-02)
│   ├── not-found.tsx             # themed 404 (D-06)
│   ├── globals.css               # Tailwind 4; :root/.dark tokens + @theme inline + @custom-variant dark
│   ├── (auth)/
│   │   ├── layout.tsx            # standalone centered-card layout — NO header (D-07/D-25)
│   │   ├── sign-in/page.tsx      # sign-in form (D-03/D-23–D-26); redirects signed-in → /dashboard (D-05)
│   │   └── setup/page.tsx        # first-run setup (D-09, D-27–D-30); redirects → /sign-in once admin exists (D-13)
│   ├── (app)/
│   │   ├── layout.tsx            # PROTECTED shell: header + footer; per-request session check (D-18/D-22)
│   │   ├── dashboard/page.tsx    # panel headings + honest empty state (D-20)
│   │   └── settings/page.tsx     # bare protected stub (D-21)
│   └── api/auth/[...all]/route.ts  # toNextJsHandler(auth)
├── db/
│   ├── index.ts                  # Drizzle client over ONE module-scope pg.Pool (server-only)
│   ├── schema.ts                 # links, click_events (partitioned), link_visitors, app_settings
│   └── auth-schema.ts            # GENERATED by `auth generate` — committed
├── features/auth/
│   ├── server/auth.ts            # betterAuth({ ... }) config (server-only)
│   ├── server/session.ts         # getSession/requireUser helpers
│   ├── server/setup-service.ts   # race-safe first-run admin creation (D-09)
│   └── components/               # sign-in form, setup form, logout button ("use client" islands)
├── server/
│   └── services/settings.ts      # app_settings read-through (skeleton; UI is Phase 4)
├── components/
│   ├── theme-provider.tsx        # "use client" wrapper around NextThemesProvider
│   ├── theme-toggle.tsx          # 3-state cycle button (D-16)
│   ├── app-header.tsx / app-footer.tsx
│   └── ui/                       # shadcn primitives (vendored by CLI)
├── drizzle/                      # generated migrations (committed) incl. custom partition DDL
├── drizzle.config.ts
├── tests/                        # vitest (unit/integration) + e2e/ (playwright)
└── vitest.config.ts, playwright.config.ts   # Wave 0 (none exist yet)
```

Deliberately **absent in Phase 1:** `proxy.ts` (optional in v1; redirect hot path arrives in Phase 2 and is host-agnostic), `app/[code]/route.ts` (Phase 2), `features/links` / `features/analytics` (Phases 2–3). `app_settings` table is created now (schema scope is Phase 1) but its UI is Phase 4.

### Pattern 1: Server-side session gating with return-to-page (AUTH-02, D-01/02/05/08)

**What:** A tiny server-only helper every protected layout/page calls; reading `cookies()`/`headers()` makes the route dynamic so the check re-runs per request. Redirects carry the original path so sign-in can return the admin to it.
**When to use:** Every page/layout under `(app)`, the root alias, and inversely on `/sign-in` + `/setup` (signed-in/setup-complete → redirect away).
**Example:**
```typescript
// Source: Better Auth docs (basic-usage.mdx) + Next.js redirect() docs, fetched via Context7 2026-12-22
// features/auth/server/session.ts  (server-only)
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";

export async function getSession() {
  return auth.api.getSession({ headers: await headers() }); // null when signed out
}

export async function requireUser(returnTo: string) {
  const session = await getSession();
  if (!session) {
    // D-08: silent redirect; callbackUrl drives return-to-page after sign-in
    redirect(`/sign-in?callbackUrl=${encodeURIComponent(returnTo)}`);
  }
  return session; // acting user comes ONLY from here (AUTH-03) — never from payloads
}
```
```tsx
// app/(app)/layout.tsx — every protected segment re-verifies independently
export default async function AppLayout(props: LayoutProps<"/dashboard">) {
  await requireUser("/dashboard"); // throws NEXT_REDIRECT when signed out
  return <Shell>{props.children}</Shell>;
}
```
The sign-in form reads `callbackUrl` from `searchParams`, validates it as a **relative** path (must start with `/` and not `//` — reject absolute/external URLs), and passes it as `callbackURL` to `authClient.signIn.email`; Better Auth's default client redirect plugin then navigates to it after success (verified in `packages/better-auth/src/client/fetch-plugins.ts`), and Better Auth separately validates callbackURL against `trustedOrigins`.

### Pattern 2: Race-safe first-run setup (D-09, D-12, D-13, D-30)

**What:** The setup server action serializes concurrent first requests with a Postgres advisory lock, checks whether any user exists (plain Drizzle read), and creates the admin through Better Auth's API — never SQL. A different-email concurrent race is closed by the lock; a same-email race is additionally backstopped by the UNIQUE constraint Better Auth hardcodes on `user.email`.
**When to use:** Exactly one place: the setup service.
**Example:**
```typescript
// Source: Better Auth admin plugin routes (source-verified via Context7 2026-12-22):
// auth.api.createUser without request/headers proceeds without a session and
// never checks emailAndPassword.disableSignUp. user.email is unique+required
// in Better Auth's core table definitions (packages/core/src/db/get-tables.ts).
// features/auth/server/setup-service.ts  (server-only)
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { auth } from "./auth";
import { user } from "@/db/auth-schema";

export async function createFirstAdmin(input: { email: string; password: string; name: string }) {
  return db.transaction(async (tx) => {
    // 1. Serialize concurrent first-time setups (single lock key for the app)
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext('gshort:setup'))`);
    // 2. One-time guard: any existing user ⇒ setup is over (D-13)
    const [{ count }] = await tx
      .select({ count: sql<number>`count(*)::int` })
      .from(user);
    if (count > 0) return { ok: false as const, reason: "already-setup" };
    // 3. Create through Better Auth's API — hashing/account rows handled internally (never SQL)
    await auth.api.createUser({
      body: { email: input.email, password: input.password, name: input.name, role: "admin" },
    });
    return { ok: true as const };
  });
}
// Failure modes: createUser throws ⇒ transaction rolls back (the lock is the only
// side effect, and it releases) ⇒ nothing persisted ⇒ retry-safe (D-30).
// Unique-violation from a same-email race maps to the same "already-setup" redirect.
```
After success the server action establishes the session and redirects to `/dashboard` (D-12). Two implementation notes for the planner: (a) `auth.api.createUser` writes via its own adapter connection — if the project wants the count-check and the creation in ONE database transaction, the alternative is a **singleton guard row** in `app_settings` claimed with `INSERT ... ON CONFLICT DO NOTHING RETURNING id` as the atomic gate (claim row → createUser → on failure delete the row to restore retryability); both designs are race-safe, and either satisfies D-09 — pick one and test it. (b) `/setup` and `/sign-in` pages also redirect signed-in visitors to `/dashboard` (D-05) and `/setup` redirects to `/sign-in` once any admin exists (D-13).

### Pattern 3: Themed shell with device-local 3-state theme (D-14–D-17)

**What:** shadcn's documented dark-mode setup — next-themes `ThemeProvider` with `attribute="class"`, `defaultTheme="system"`, `enableSystem`, `disableTransitionOnChange`, and `suppressHydrationWarning` on `<html>` — plus the Tailwind 4 class-variant declaration. The toggle is a single `"use client"` cycle button using `useTheme()`.
**When to use:** Root layout + header (and the standalone `(auth)` pages are themed through the same root provider, D-17).
**Example:**
```tsx
// Source: ui.shadcn.com/docs/dark-mode/next (fetched 2026-12-22) + next-themes README
// components/theme-provider.tsx
"use client";
import * as React from "react";
import { ThemeProvider as NextThemesProvider } from "next-themes";

export function ThemeProvider({ children, ...props }: React.ComponentProps<typeof NextThemesProvider>) {
  return <NextThemesProvider {...props}>{children}</NextThemesProvider>;
}

// app/layout.tsx (extends the existing scaffold root)
<html lang="en" suppressHydrationWarning className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
  <body className="min-h-full flex flex-col">
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      {children}
    </ThemeProvider>
  </body>
</html>
```
```tsx
// components/theme-toggle.tsx — 3-state cycle (D-16); mounted-check avoids hydration mismatch
"use client";
import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Monitor, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const ORDER = ["light", "dark", "system"] as const;

export function ThemeToggle() {
  const [mounted, setMounted] = useState(false);
  const { theme, setTheme } = useTheme();
  useEffect(() => setMounted(true), []);
  if (!mounted) return <Button variant="ghost" size="icon" aria-hidden />;
  const next = ORDER[(ORDER.indexOf(theme as (typeof ORDER)[number]) + 1) % ORDER.length];
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="icon" onClick={() => setTheme(next)}
          aria-label={`Theme: ${theme}. Switch to ${next}`}>
          {theme === "system" ? <Monitor /> : theme === "dark" ? <Moon /> : <Sun />}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{`Switch to ${next}`}</TooltipContent>
    </Tooltip>
  );
}
```
**Required CSS conversion (concrete edit):** the scaffold's `app/globals.css` currently switches dark values via `@media (prefers-color-scheme: dark)` [VERIFIED: app/globals.css:15-20]. For the class strategy this must become a `.dark { ... }` block plus `@custom-variant dark (&:is(.dark *));` — otherwise every `dark:` utility keeps answering the OS media query and ignores the toggle. The shadcn Tailwind-v4 init/scaffold normally writes this line; verify it exists immediately after `shadcn init`.

### Pattern 4: One tuned connection pool + migrate-from-empty (roadmap criterion 1)

**What:** A single server-only Drizzle client over one module-scope `pg.Pool`, and a documented `db:migrate` command that provisions a fresh database fully (app tables + auth tables + partition DDL).
**When to use:** `db/index.ts` and `package.json` scripts, established in the first plan.
**Example:**
```typescript
// Source: Drizzle docs get-started-postgresql.mdx (Context7 2026-12-22) + project PITFALLS #11
// db/index.ts (server-only)
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";
import * as authSchema from "./auth-schema";

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10, // start conservative; tuned in Phase 6 load test (roadmap gate)
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
  statement_timeout: 5_000, // no query may pin a connection forever
});

export const db = drizzle({ client: pool, schema: { ...schema, ...authSchema } });
```
```ts
// drizzle.config.ts (repo root — none exists yet [VERIFIED: repo listing 2026-12-22])
import { defineConfig } from "drizzle-kit";
import "dotenv/config";

export default defineConfig({
  schema: "./db/schema.ts",           // app tables; auth-schema.ts is imported/re-exported here too
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL! },
});
```
```jsonc
// package.json scripts (documented migrate command required by success criterion 1)
"db:generate": "drizzle-kit generate",
"db:migrate": "drizzle-kit migrate"
// Provisioning from empty: docker compose up -d linkshortner-postgres → pnpm db:migrate
// Auth tables: pnpm dlx auth@latest generate writes db/auth-schema.ts; it then ships in the
// SAME drizzle-kit migration stream (never `npx auth migrate` — Kysely-only, exits on Drizzle).
```

### Anti-Patterns to Avoid
- **`middleware.ts` or a proxy as the auth gate:** renamed to `proxy.ts` in Next 16, and per AGENTS.md §4 it is never the authorization boundary. Every server component/action re-verifies. Phase 1 needs no proxy at all.
- **`npx auth migrate` with the Drizzle adapter:** exits by design (Kysely-only). Use `auth generate` + drizzle-kit.
- **`better-auth/adapters/drizzle` with drizzle-orm 1.0:** targets relations v1; use `@better-auth/drizzle-adapter/relations-v2`.
- **Hand-written SQL INSERT for the admin:** must replicate Better Auth's password hash format and account-link rows exactly — the verified rule is `auth.api.createUser` only (D-09).
- **`drizzle-kit push` for provisioning:** bypasses the migration history the roadmap's "provisioned from empty by the documented migrate command" criterion depends on.
- **Storing theme in the DB or Server Component reads of the theme:** theme is device-local (D-14); reading it server-side causes hydration mismatches and defeats the no-flash script.
- **`z.string().email()` / `message` param (Zod v3 idioms):** use `z.email()`, `z.httpUrl()` where relevant, and the `error` param.
- **Placing the sign-in/setup pages inside the shell layout:** D-07 requires standalone rendering — use route groups so `(auth)` has no header.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Password hashing + verification | bcrypt/argon2 code, hand-inserted user rows | `auth.api.createUser` / Better Auth internals | Hash format must match Better Auth's verifier exactly or the admin is locked out (project PITFALL 8) |
| Race-safe one-time initialization | "Check-then-insert" without a lock | Advisory lock (or `ON CONFLICT DO NOTHING` guard row) + UNIQUE email backstop | Concurrent first requests are exactly the race D-09 forbids; DB primitives make it atomic |
| Session issuance/cookies/CSRF/origin checks | Custom cookie + session table code | Better Auth (`nextCookies()`, `getSession`, `signOut`) | Verified defaults: httpOnly, Secure in prod, SameSite=Lax, 7-day expiry; CSRF/origin checks on |
| Theme switching without flash | Inline cookie/localStorage script of your own | next-themes | Injected head script handles system/live-switch/incognito cases; documented no-flash guarantee |
| Accessible icon buttons, tooltips, form primitives | Custom ARIA wiring | shadcn/ui (button, tooltip, label, input, alert) | Vendored, accessible, matches the screenshot's compact icon style (D-32) |
| Migrations/partition DDL | Hand-applied psql scripts | drizzle-kit `generate` / `generate --custom` / `migrate` | Snapshot discipline + committed SQL is the auditable, re-runnable path |
| Return-to-page redirects | Session-storage hacks in the browser | `callbackURL` param through sign-in (Better Auth) | The client redirect plugin navigates to `callbackURL` after sign-in; validated against trusted origins |

**Key insight:** Every "deceptively simple" piece of this phase (auth, races, theming, migrations) has a documented library primitive. The phase's job is wiring, not invention — hand-rolled versions of any of these are where single-admin apps historically break (locked-out admins, double admins, theme flashes, migration drift).

## Common Pitfalls

### Pitfall 1: Tailwind 4 class-based dark mode silently not working
**What goes wrong:** After wiring next-themes, toggling to dark changes nothing (or only non-`dark:` tokens change).
**Why it happens:** Tailwind v4 defaults `dark:` variants to the `prefers-color-scheme` media query; the scaffold's `globals.css` also hardcodes a media-query dark block [VERIFIED: app/globals.css:15-20]. The class attribute on `<html>` is ignored unless the variant is redeclared.
**How to avoid:** Convert the media-query block to `.dark { ... }` and add `@custom-variant dark (&:is(.dark *));` right after the `@import "tailwindcss";` line; confirm `shadcn init` output includes it.
**Warning signs:** dark: utilities responding in incognito-but-light-OS; toggle icon changes but colors don't.

### Pitfall 2: Hydration mismatches from theme + toggle
**What goes wrong:** React hydration warnings or a wrongly-rendered toggle icon on first paint.
**Why it happens:** next-themes updates `<html>` client-side (server renders it without the class) and `useTheme()` values initialize to `undefined` on the server.
**How to avoid:** `suppressHydrationWarning` on `<html>` (one level deep — required) and the mounted-check pattern in the toggle (Pattern 3).
**Warning signs:** console hydration errors on load; icon flash from sun→moon.

### Pitfall 3: Treating the layout as the authorization boundary
**What goes wrong:** A server action or nested page trusts that "the layout checked the session".
**Why it happens:** Layouts render per navigation, but AGENTS.md §4 explicitly makes every server action / route handler / service operation authenticate independently; a layout check is UX, not security.
**How to avoid:** `requireUser()` (or `getSession`) at the top of every server action and service entry point; tests prove an unauthenticated server-action call is rejected and a client-supplied user id in a payload is ignored (roadmap criterion 3 — make this a named test).
**Warning signs:** any server action whose first statement is not a session check.

### Pitfall 4: Setup race or half-created admin (D-09/D-30)
**What goes wrong:** Two concurrent first requests create two admins; or a failed create leaves the app believing setup is done.
**Why it happens:** Check-then-create without serialization; a guard flag written before the account exists.
**How to avoid:** Pattern 2 — advisory lock (or atomic guard-row claim) around count-check + `auth.api.createUser`; on failure nothing persists (retry-safe); same-email races backstopped by the hardcoded UNIQUE on `user.email`.
**Warning signs:** two user rows after a scripted concurrent-setup test; setup URL still rendering after an error.

### Pitfall 5: Signup-like routes surviving setup
**What goes wrong:** `/setup` remains reachable post-setup (a signup-equivalent route), or `/sign-up/*` endpoints appear open.
**Why it happens:** Only the page is guarded, not the action; or `disableSignUp` is forgotten.
**How to avoid:** `emailAndPassword: { enabled: true, disableSignUp: true }` (server API rejects sign-up); `/setup` redirects to `/sign-in` whenever any user exists — including for POSTs of the setup action, not just GETs (D-13/D-09); no `/sign-up` page is ever created.
**Warning signs:** curl POST to the setup action after setup succeeds in creating a second user.

### Pitfall 6: Server-action sign-out not clearing cookies
**What goes wrong:** Logout appears to work but the next request still carries a valid session.
**Why it happens:** `nextCookies()` missing or not the LAST plugin — Set-Cookie from the sign-out response never lands.
**How to avoid:** `plugins: [admin(), nextCookies()]` — nextCookies last (verified doc requirement); logout via server action `auth.api.signOut({ headers: await headers() })`, then client-side redirect to `/sign-in` (D-04).
**Warning signs:** revisiting `/dashboard` after logout renders the shell (criterion 4 fails).

### Pitfall 7: Drizzle RC workflow drift
**What goes wrong:** `push` against the dev DB, v0-style `relations()` schema code that doesn't compile, or CI applying a different RC than dev.
**Why it happens:** Tutorial muscle memory (v0 docs); loose version ranges.
**How to avoid:** exact pins `1.0.0-rc.6` for BOTH drizzle-orm and drizzle-kit (already pinned [VERIFIED: package.json:14,25]); `generate → review SQL → migrate`; per-migration folder layout (`migration.sql` + `snapshot.json`); partition DDL via `generate --custom`; never `npx auth migrate`.
**Warning signs:** `relations()` imports in schema files; flat SQL files next to `_journal.json`; lockfile diff changing the RC.

### Pitfall 8: Better Auth config mistakes (baseURL, rate limits, IP tracking)
**What goes wrong:** Cookies not sticking over a proxy (baseURL mismatch); brute-force surface left open; session table quietly storing raw IPs against the no-raw-IP posture.
**Why it happens:** Defaults differ between dev/prod; `ipAddress` + `userAgent` columns are part of the standard generated session schema (visible in Better Auth's generated-schema snapshots).
**How to avoid:** Set `BETTER_AUTH_SECRET` (32+ chars) and `BETTER_AUTH_URL` via env only; keep CSRF/origin checks enabled; leave rate limiting enabled (prod default; sensitive endpoints are stricter); explicitly decide `advanced.ipAddress.disableIpTracking` and record the decision (see Open Questions 1).
**Warning signs:** sign-in works on http but not https; session table containing an `ipAddress` value nobody decided to store.

### Pitfall 9: Statically-prerendered auth pages / wrong dynamic boundaries
**What goes wrong:** A protected page or the root alias renders once at build time and serves stale redirect decisions.
**Why it happens:** Next infers static rendering when a component avoids dynamic APIs.
**How to avoid:** All gated pages read `cookies()`/`headers()` via the session helper (that IS the dynamic opt-in — verified Next 16 behavior); assert in tests that a signed-out request after sign-in-out gets a fresh redirect.
**Warning signs:** `next build` listing `(app)` routes or `/` as static/prerendered.

### Pitfall 10: Env validation gaps
**What goes wrong:** App boots with a missing/weak `BETTER_AUTH_SECRET` or wrong `DATABASE_URL` and fails obscurely later.
**Why it happens:** No `.env` exists yet [VERIFIED: repo state 2026-12-22] and nothing validates env at boot.
**How to avoid:** A Zod 4 env schema parsed once in a server-only module (DATABASE_URL, BETTER_AUTH_SECRET, BETTER_AUTH_URL); fail fast with clear messages; `.env` stays gitignored; `.env.example` documents keys (no real secrets committed per CLAUDE.md).
**Warning signs:** `process.env.X!` non-null assertions scattered instead of one parsed object.

## Code Examples

Verified patterns from official sources (all fetched via Context7 this session unless noted):

### Better Auth server instance (single-admin config)
```typescript
// Source: better-auth docs — installation.mdx, next.mdx, session-management.mdx, 1-7-rc.mdx (Context7)
// features/auth/server/auth.ts  (server-only)
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins";           // adds the role field
import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2"; // Drizzle ORM v1 entry point
import { db } from "@/db";
import * as schema from "@/db/schema";                 // app + auth tables

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,          // sign-up endpoints reject; seeding via createUser unaffected
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,  // 7 days — D-10 (this is also the default)
    updateAge: 60 * 60 * 24,      // default refresh cadence
  },
  plugins: [admin(), nextCookies()], // nextCookies MUST be last (server-action cookies)
});
export type Session = typeof auth.$Infer.Session;
```

### Route handler + client
```typescript
// Source: better-auth docs — integrations/next.mdx (Context7)
// app/api/auth/[...all]/route.ts
import { auth } from "@/features/auth/server/auth";
import { toNextJsHandler } from "better-auth/next-js";
export const { GET, POST } = toNextJsHandler(auth);

// features/auth/components/auth-client.ts  ("use client" boundary module)
import { createAuthClient } from "better-auth/react";
export const authClient = createAuthClient();
// authClient.signIn.email({ email, password, callbackURL }) → { data, error }
```

### Sign-in form action shape (generic error per D-24)
```tsx
// Source: better-auth docs — concepts/client.mdx + api/routes/sign-in.ts (source-verified:
// INVALID_EMAIL_OR_PASSWORD thrown uniformly for unknown email / wrong password, with a
// timing-equalizing hash on unknown emails)
"use client";
const { error } = await authClient.signIn.email({
  email, password,
  callbackURL: validatedRelativePath, // return-to-page (AUTH-02); client plugin navigates on success
});
if (error) {
  setAlertMessage("Invalid email or password"); // generic — never reveals which field (D-24)
}
```

### Logout server action (AUTH-04, D-31/D-32)
```typescript
// Source: better-auth docs — integrations/next.mdx (Context7)
"use server";
import { headers } from "next/headers";
import { auth } from "@/features/auth/server/auth";

export async function signOutAction() {
  await auth.api.signOut({ headers: await headers() }); // deletes the session server-side
}
// client: await signOutAction(); then router.push("/sign-in") / window.location = "/sign-in" (D-04)
```

### Better Auth schema generation (auth tables)
```bash
# Source: better-auth docs — adapters/drizzle.mdx + CLI source (Context7):
# `auth migrate` explicitly refuses Drizzle adapters; generate + drizzle-kit is the path.
pnpm dlx auth@latest generate   # writes db/auth-schema.ts (user/session/account/verification + role field)
pnpm db:generate                # drizzle-kit generate folds auth tables into the migration stream
pnpm db:migrate                 # applies everything to the (empty) database
```

### Monthly partition DDL (custom migration for `click_events`)
```bash
# Source: drizzle-kit generate docs (Context7): --custom emits an empty custom migration
pnpm db:generate -- --name=init            # declarative tables
pnpm db:generate -- --custom --name=click_events_partitions
# then author raw SQL in that folder's migration.sql:
#   CREATE TABLE "click_events" (...) PARTITION BY RANGE (created_at);
#   CREATE TABLE "click_events_2026_12" PARTITION OF "click_events" FOR VALUES FROM ('2026-12-01') TO ('2027-01-01');
```
(Phase 1 only creates the partitioned table + first partition; the partition-drop runbook and retention policy arrive with analytics in Phase 3.)

### Env schema (Zod 4)
```typescript
// Source: Zod v4 conventions — top-level factories, `error` param (project STACK.md, Context7-verified)
// lib/env.ts (server-only)
import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.url(),
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.url(),
});
export const env = envSchema.parse(process.env); // fail fast at boot
```

### Root entry alias (D-01/D-02) and themed 404 (D-06)
```tsx
// app/page.tsx — server component; cookies() read keeps it dynamic
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { user } from "@/db/auth-schema";
import { sql } from "drizzle-orm";
import { getSession } from "@/features/auth/server/session";

export default async function RootAlias() {
  const session = await getSession();
  if (session) redirect("/dashboard");                    // D-02
  const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(user);
  redirect(count === 0 ? "/setup" : "/sign-in");          // D-01 + D-09 first-visit detection
}
// app/not-found.tsx — themed (root layout provides ThemeProvider), honest 404 (D-06)
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `middleware.ts` | `proxy.ts` (Node runtime only; `export const runtime` in proxy throws) | Next 16.0.0 | Phase 1 uses no proxy at all; Phase 2's redirect is a route handler, not proxy logic |
| Tailwind config JS + `darkMode: "class"` | CSS-first: `@theme inline` + `@custom-variant dark` in globals.css | Tailwind v4 | globals.css is the only theme config surface; the scaffold's media-query dark block must be converted |
| Drizzle v0 `relations()` / flat migrations | `defineRelations()` (RQBv2), per-migration folders with snapshot.json | drizzle-orm 1.0-rc line (rc.5/rc.6) | Schema authored natively for v1; `drizzle-kit up` exists only for legacy folders (not needed on greenfield) |
| `better-auth/adapters/drizzle` | `@better-auth/drizzle-adapter/relations-v2` (split package) | Better Auth 1.7 RC | The adapter must be installed version-locked at 1.7.31 |
| `cacheComponents` absent / `dynamic = "force-dynamic"` | `cacheComponents: true` + dynamic APIs (`await cookies()`) opting routes into request-time rendering | Next 16 (enabled in this scaffold [VERIFIED: next.config.ts:8]) | Session-gated pages are dynamic *because* they read cookies — no segment-config exports needed |
| Zod v3 chained validators | Top-level factories (`z.email()`, `z.httpUrl()`) + `error` param | Zod 4 | All new validation code uses v4 idioms |

**Deprecated/outdated (do not copy from tutorials):** `middleware.ts` examples; `drizzle({ casing })`-era snippets; `npx auth migrate` with Drizzle; `z.string().email()`; media-query-only dark mode for class toggles.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `pg_advisory_xact_lock(hashtext(...))` semantics (transaction-scoped, released at commit/rollback) | Pattern 2 | Low — if unavailable, the guard-row `INSERT ... ON CONFLICT DO NOTHING` variant is the documented fallback; both satisfy D-09 |
| A2 | `shadcn init` writes `@custom-variant dark (&:is(.dark *))` into globals.css on Tailwind v4 projects | Pattern 3 / Pitfall 1 | Low — planner verifies the line exists right after init; one-line manual add if missing |
| A3 | Playwright `webServer` config pattern for Next.js E2E (starts `next dev`/`start`, sets baseURL) | Validation Architecture | Low — standard documented pattern; config authored in Wave 0 |
| A4 | Better Auth rate-limit production defaults (window 10s / max 100; stricter on sensitive endpoints) and secret entropy warnings | Security Domain | Low — taken from the approved `better-auth-security-best-practices` skill and project STACK.md (doc-verified in the earlier session); planner re-checks the options reference when configuring |
| A5 | Which TypeScript binary the toolchain resolves (repo aliases `typescript` → `@typescript/typescript6@6.0.2`, `@typescript/native` → `typescript@7.1.2`) — verify in Phase 1, do not "fix" | Standard Stack | Medium — build/lint could behave unexpectedly if the resolved line differs from expectations; verification task planned in Phase 1 per project research |
| A6 | `auth.api.listUsers` server-side no-session behavior | Alternatives table | None material — recommendation is a direct Drizzle COUNT read (no auth semantics needed); listUsers is only the alternative |
| A7 | Exact `@custom-variant` syntax string matches the current Tailwind 4.x line (syntax was confirmed by multiple secondary sources, not by an official doc page this session) | Pitfall 1 | Low — typecheck/build fails loudly if the syntax is off; trivial fix |

## Open Questions (RESOLVED)

1. **Session-table IP/user-agent storage vs the no-raw-IP posture** (Pitfall 8) — RESOLVED: `advanced.ipAddress.disableIpTracking: true` in the Better Auth server config (plan 01-01, Task 3 — `features/auth/server/auth.ts`); recorded as a decision in that task's summary and dispositioned as T-01-04 (no raw IP is persisted in any Phase 1 table).
   - What we know: Better Auth's generated session table includes `ipAddress` and `userAgent` columns by default (visible in its generated-schema snapshots); AGENTS.md §8 says "do not persist raw IP addresses by default"; the posture there targets visitor analytics, and an admin's own login IP is a different (security-audit) case.
   - What's unclear: whether the user wants `advanced.ipAddress.disableIpTracking: true` (strictest reading of the posture) or default tracking for login-audit value.
   - Recommendation: default to `disableIpTracking: true` for v1 (single admin, no email recovery, nothing consumes the IP), record it as a decision; raise at the plan checkpoint for confirmation.
2. **Setup guard flavor: advisory lock vs atomic guard row** (Pattern 2) — RESOLVED: advisory lock — `pg_advisory_xact_lock(hashtext('gshort:setup'))` inside a `db.transaction` spanning count-then-create, with the `user.email` UNIQUE constraint as the DB backstop (plan 01-03, Task 1 — `features/auth/server/setup-service.ts`). Chosen over the recommended guard-row claim: a process crash between a guard-row claim and `createUser` would leave a permanent "setup done" marker with no admin — an unrecoverable lock-out for an app with no recovery flow — whereas the transaction-scoped lock is released by PostgreSQL on connection loss. Race safety proven by the concurrency tests in `tests/auth/setup.test.ts`; dispositioned as T-01-07.
   - What we know: both are race-safe; the lock needs one transaction spanning count + createUser (advisory lock inside a Drizzle transaction, but `auth.api.createUser` uses its own adapter connection); the guard row makes the claim atomic in app_settings but needs compensation (delete row on failed create) to stay retry-safe (D-30).
   - What's unclear: none materially — this is an implementation choice.
   - Recommendation: guard-row claim (`INSERT ... ON CONFLICT DO NOTHING RETURNING id`) as the primary gate with the UNIQUE email constraint as backstop, plus a concurrency test; keep the advisory lock as the documented alternative.
3. **First `/setup` discoverability when another visitor reaches the app first** (D-09 edge) — RESOLVED: accepted risk — inherent to the user-chosen first-run setup model (D-09) for a private deployment; dispositioned as T-01-12 (Elevation of Privilege, medium, accept) in plan 01-03's threat model; the setup copy states it creates the admin account (D-29); network-level protection is deployment scope, not Phase 1.
   - What we know: anyone who hits the app before the real admin can claim the single admin account. This is inherent to the user's chosen first-run-setup model (D-09) and acceptable for a private deployment, but it is a real window.
   - Recommendation: surface this in the plan's UI copy ("this screen creates the admin account" per D-29 already communicates it) and note it as an accepted risk; mitigation beyond that (network-level protection) is deployment-scope, not Phase 1.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | Next 16 + drizzle rc.6 engines (`^20.19.0 \|\| >=22.12.0`) | ✓ | 24.21.0 | — |
| pnpm | All package ops | ✓ | 12.30.1 | — |
| Docker daemon | Postgres container | ✓ | 27.5.1 (CLI 29.9.3) | — |
| PostgreSQL 19 container (`linkshortner-postgres`, host port 5433) | Migrations, integration tests | ✗ not currently running | compose file present [VERIFIED: docker-compose.yml:3-18] | Start with `docker compose up -d linkshortner-postgres` (first plan task) |
| drizzle-kit + tsx + dotenv | Migrations, scripts | ✓ (installed) | 1.0.0-rc.6 / ^4.23.16 / ^18 | — |
| better-auth | Auth | ✓ (installed, exactly 1.7.31) | 1.7.31 | — |
| vitest / playwright | Test suites | ✗ not installed | — | Wave 0 install (PRD-fixed; flagged SUS above) |
| shadcn CLI | UI primitives | ✗ (dlx-on-demand) | latest via pnpm dlx | — |
| Redis | Nothing in Phase 1 | (container provisioned, app-side use deferred by decision) | — | Not needed |

**Missing dependencies with no fallback:** none blocking — Postgres requires only the documented compose command; test runners are Wave 0 installs.

**Missing dependencies with fallback:** vitest/Playwright/shadcn are one-command installs gated by the SUS checkpoint noted in the audit.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 5.1.2 (unit/integration, jsdom + node environments) + Playwright 1.66.1 (E2E) — PRD-fixed, **not yet installed** |
| Config file | none — Wave 0 creates `vitest.config.ts` + `playwright.config.ts` (no test script exists in package.json [VERIFIED: package.json:8-10]) |
| Quick run command | `pnpm exec vitest run` |
| Full suite command | `pnpm exec vitest run && pnpm exec playwright test` |
| Integration prerequisite | `docker compose up -d linkshortner-postgres` (tests target `postgresql://linkshortner-admin:...@localhost:5433/linkshortner`) |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| AUTH-01 | Setup screen creates admin once; concurrent setups yield exactly one user; post-setup `/setup` → `/sign-in`; sign-in works; wrong password → generic error; sign-up endpoints rejected | integration + E2E | `pnpm exec vitest run tests/auth/setup.test.ts` + `pnpm exec playwright test e2e/auth.spec.ts` | ❌ Wave 0 |
| AUTH-01 (criterion 1) | Fresh empty DB + documented migrate command → sign-in works (provisioning proof) | integration (throwaway DB or fresh container) | `pnpm db:migrate` against a fresh database + smoke test script | ❌ Wave 0 |
| AUTH-02 | Signed-out `/dashboard` and `/settings` → redirect to `/sign-in?callbackUrl=…`; after sign-in, admin lands on the originally requested page; `/` aliases per D-01/D-02; signed-in `/sign-in` → `/dashboard` (D-05) | E2E | `pnpm exec playwright test e2e/protection.spec.ts` | ❌ Wave 0 |
| AUTH-03 | Unauthenticated server-action call rejected; client-supplied user id in a payload never honored (acting user from session only) | unit/integration | `pnpm exec vitest run tests/auth/session.test.ts` | ❌ Wave 0 |
| AUTH-04 | Logout deletes the session server-side; revisiting a protected page requires sign-in again | E2E | `pnpm exec playwright test e2e/logout.spec.ts` | ❌ Wave 0 |
| SET-02 | Theme toggle cycles light→dark→system; choice persists across reloads; OS default before first choice; no flash | E2E (+ component test for cycle logic) | `pnpm exec playwright test e2e/theme.spec.ts` | ❌ Wave 0 |
| Schema | Migrate-from-empty applies all tables incl. partitioned `click_events` and auth tables; re-run is idempotent | integration | `pnpm exec vitest run tests/db/migrate.test.ts` | ❌ Wave 0 |

### Sampling Rate
- **Per task commit:** `pnpm lint` + `pnpm exec tsc --noEmit` + affected vitest file
- **Per wave merge:** full `pnpm exec vitest run`
- **Phase gate:** full vitest + Playwright suite green before `/gsd-verify-work`

### Wave 0 Gaps
- [ ] `pnpm add -D vitest@5.1.2 jsdom @vitejs/plugin-react @testing-library/react @testing-library/jest-dom @testing-library/user-event @playwright/test@1.66.1` (SUS-flagged packages → checkpoint per audit)
- [ ] `vitest.config.ts` — jsdom + node projects, `@` alias, jest-dom setup
- [ ] `playwright.config.ts` — `webServer` starting Next, `baseURL`
- [ ] `package.json` test scripts (`test`, `test:e2e`, `db:generate`, `db:migrate`)
- [ ] `tests/` + `e2e/` directories with the files mapped above
- [ ] `.env` + `.env.example` (gitignored real env; example documents keys)

## Security Domain

> `security_enforcement: true`, `security_asvs_level: 1` (config.json). ASVS Level 1 applies.

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | yes | Better Auth email/password; `disableSignUp: true`; password ≥12 enforced at setup (D-11) on top of Better Auth's floor; generic `INVALID_EMAIL_OR_PASSWORD` (uniform error + timing hash) |
| V3 Session Management | yes | Better Auth sessions: DB-backed, 7-day expiry, `updateAge` 1 day, httpOnly + Secure(prod) + SameSite=Lax cookies; server-side revocation via `signOut`; `nextCookies()` last plugin |
| V4 Access Control | yes | Single admin; acting user derived only from the server session (`requireUser`), never payloads; every server action/service re-verifies (AUTH-03); ownership checks designed in from Phase 2 onward |
| V5 Input Validation | yes | Zod 4 schemas server-side: setup (email + ≥12 password + confirm-match), sign-in, env schema; `searchParams` treated as untrusted — `callbackUrl` validated as a relative path |
| V6 Cryptography | yes | Better Auth-internal password hashing (never hand-rolled); `BETTER_AUTH_SECRET` 32+ chars server-only; no custom crypto anywhere in Phase 1 |
| V7 Error Handling/Logging | yes | Generic themed inline alerts (D-24/D-30); no stack traces/SQL/secret leakage in responses; safe stable error objects per AGENTS.md §11 |
| V14 Config/CSRF | yes | Better Auth CSRF + origin checks kept enabled; `trustedOrigins` defaults to baseURL origin; secrets via env only, `.env` gitignored |

### Known Threat Patterns for Next.js 16 + Better Auth + Postgres

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Brute-force/credential stuffing on `/sign-in` | Spoofing | Better Auth rate limiting (enabled by default in production; stricter per-endpoint rules available for `/sign-in/email`) |
| User enumeration via error messages or timing | Information Disclosure | Uniform INVALID_EMAIL_OR_PASSWORD + Better Auth's hash-on-unknown-email timing equalizer; D-24 forbids field-specific hints |
| Setup-page abuse: second admin creation, post-setup signup-equivalent route | Elevation/Tampering | Race-safe guard (Pattern 2) + `disableSignUp` + `/setup` → `/sign-in` redirect whenever any user exists, enforced for GET *and* POST |
| Login CSRF / session fixation | Spoofing/Tampering | Better Auth CSRF/origin checks on (never disabled); session token regenerated at sign-in by the framework |
| Session cookie theft | Spoofing | httpOnly + Secure in production + SameSite=Lax; 7-day expiry; server-side revocation on logout (AUTH-04 test proves genuine invalidation) |
| Raw IP retention drifting in via defaults | (Privacy/Repudiation) | Explicit `advanced.ipAddress.disableIpTracking` decision recorded (Open Question 1); no other IP-derived logic exists |
| Secrets leakage into client bundle or repo | Information Disclosure | Auth/db modules server-only; `server-only` import enforcement; `.env` gitignored; no `NEXT_PUBLIC_` secrets |
| Unvalidated redirect via `callbackUrl` param | Tampering | Relative-path-only validation (must start with `/`, reject `//` and absolute URLs); Better Auth also validates callbackURL against trustedOrigins |
| XSS through user-provided fields (brand, forms) | Tampering | React default escaping; no `dangerouslySetInnerHTML`; shadcn primitives |

## Sources

### Primary (fetched this session, 2026-12-22)
- Context7 `/better-auth/better-auth` — integrations/next.mdx (toNextJsHandler, nextCookies-last, server-action signOut), basic-usage.mdx (getSession), session-management.mdx (expiresIn/updateAge defaults), adapters/drizzle.mdx + blogs/1-7-rc.mdx (relations-v2 adapter), packages/better-auth/src/plugins/admin/routes.ts (createUser no-session + ignores disableSignUp — source), packages/better-auth/src/api/routes/sign-in.ts (INVALID_EMAIL_OR_PASSWORD uniformity — source), packages/better-auth/src/client/fetch-plugins.ts (callbackURL redirect plugin — source), packages/core/src/db/get-tables.ts (email unique+required — source), packages/cli/src/commands/migrate.ts (auth migrate refuses Drizzle — source)
- Context7 `/pacocoursey/next-themes` — ThemeProvider/suppressHydrationWarning/attribute=class, ThemeProvider options, no-flash guarantee, mounted-check pattern
- Context7 `/drizzle-team/drizzle-orm-docs` — get-started-postgresql.mdx (drizzle connection/client forms), migrations.mdx (generate folder layout, programmatic migrator), drizzle-kit-generate.mdx (--custom/--name), pg/v0-v1-changes.mdx (defineRelations, undefined-filters, replicas)
- Context7 `/vercel/next.js` — layouts-and-pages + layout.mdx (LayoutProps/PageProps helpers), redirect.mdx (NEXT_REDIRECT semantics), headers.mdx (dynamic opt-in via request-time APIs)
- WebFetch ui.shadcn.com/docs/dark-mode/next — exact ThemeProvider snippet (`attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange`, suppressHydrationWarning)
- WebFetch ui.shadcn.com/docs/tailwind-v4 — `@theme inline` token structure
- npm registry via `npm view` + gsd-tools package-legitimacy (versions, downloads, postinstall checks)

### Secondary (project artifacts, cross-corroborating)
- `.planning/research/STACK.md`, `PITFALLS.md`, `ARCHITECTURE.md`, `SUMMARY.md` — same versions verified live earlier on 2026-12-22; pool/pitfall disciplines; structure rationale
- `AGENTS.md` (§3–§12 engineering contract), root `CLAUDE.md`, `.claude/CLAUDE.md` (workflow + constraints)
- `.agents/skills/` SKILL.md files: drizzle, create-auth, better-auth-best-practices, better-auth-security-best-practices (rate-limit defaults, secret requirements, security checklist)
- `docs/reference/dashboard-reference.png` — shell composition fidelity target (viewed this session)
- WebSearch results pointing to ui.shadcn.com dark-mode/Tailwind-v4 docs (LOW per seam; upgraded to cited primary fetches above)

### Tertiary (LOW confidence — verify during planning/execution)
- `@custom-variant dark` exact syntax (multiple community sources; not on an official page fetched this session — A2/A7)
- `pg_advisory_xact_lock` semantics (standard PostgreSQL knowledge, not fetched this session — A1)

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — every version npm-verified this session; matches same-day project research
- Auth/session wiring: MEDIUM-HIGH — official docs + actual Better Auth source via Context7 this session; corroborated by project STACK.md/PITFALLS.md
- Architecture/structure: MEDIUM — route-group + features layout derived from AGENTS.md contract and prior ARCHITECTURE.md; exact file layout is planner's call
- Setup race-safety design: MEDIUM — primitives verified individually (createUser semantics, unique email, advisory-lock idiom assumed A1); the composed pattern needs the Phase 1 concurrency test to prove it
- Theme mechanics: HIGH — official next-themes + shadcn docs fetched; one syntax item flagged LOW (A7)

**Research date:** 2026-12-22
**Valid until:** 2027-01-21 (30 days; stack is pinned, RC line could move — re-verify drizzle rc dist-tag if planning slips past a month)

**Note for planner:** per the coordinator's gate notice, this phase has no UI design contract yet — after planning opens, run `/gsd-ui-phase 1` to produce the UI-SPEC before implementation tasks touch visual fidelity (D-18–D-29 reference the screenshot but the pixel-level contract is the UI gate's job).
