# Phase 1: Foundation & Authenticated Shell - Context

**Gathered:** 2026-12-22
**Status:** Ready for planning

<domain>
## Phase Boundary

Phase 1 delivers the foundation every later phase stands on: the full database schema migrated from empty (links, monthly-partitioned `click_events`, `link_visitors`, `app_settings`, Better Auth tables), one tuned PostgreSQL connection pool, Better Auth email/password auth with a single admin account created through a first-run setup screen (no public signup), protected routes (`/dashboard`, `/settings`) that redirect signed-out visitors to `/sign-in` and return them to the requested page after signing in, and the themed app shell (header, footer, light/dark/system theme) styled after `docs/reference/dashboard-reference.png` with the brand "Simple Link Shortner". Link features, analytics, and domain configuration arrive in later phases — Phase 1 is the shell they all inherit.

Roadmap success criteria remain the contract: seeded-style sign-in against a database provisioned from empty by a documented migrate command, generic credential rejection, no signup route post-setup, return-to-requested-page, session-derived acting user, genuine logout, and persistent theme choice.

</domain>

<decisions>
## Implementation Decisions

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

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Product & contract
- `PRD.md` — §3 scope exclusions, §10 fixed stack, §11 analytics model context for the schema tables this phase migrates
- `AGENTS.md` — engineering contract: layering (server-only services), error handling, `proxy.ts` convention, security posture
- `docs/GSD-HANDOFF.md` — handoff notes and known blockers feeding research
- `CLAUDE.md` (root) and `.claude/CLAUDE.md` — agent instructions, quality gates, do-not-add list

### Planning artifacts
- `.planning/ROADMAP.md` — Phase 1 goal, success criteria (the acceptance contract), Phase 1 skill table
- `.planning/REQUIREMENTS.md` — AUTH-01…04, SET-02, full traceability; the schema scope named in the roadmap overview
- `.planning/PROJECT.md` — constraints, key decisions (Better Auth email/password, single admin, no quota), traffic shape
- `.planning/research/SUMMARY.md` — project research including Phase 1-relevant findings (Drizzle rc pinning, Better Auth setup)
- `.planning/phases/01-foundation-authenticated-shell/01-CONTEXT.md` — this file

### Design reference
- `docs/reference/dashboard-reference.png` — header composition (logo tile + wordmark, nav pills, icon buttons), panel headings, card aesthetic, footer; the fidelity target for the Phase 1 shell (with excluded nav items dropped and brand replaced per D-19)

### Project skills (ROADMAP Phase 1 row — honor during implementation)
- `.agents/skills/drizzle/SKILL.md` — schema + drizzle-kit migrations (load before any Drizzle work)
- `.agents/skills/create-auth/SKILL.md` — Better Auth scaffolding flow
- `.agents/skills/better-auth-best-practices/SKILL.md` — server/client configuration, database adapter, session management
- `.agents/skills/better-auth-security-best-practices/SKILL.md` — rate limiting, secrets, CSRF, trusted origins, session security

### Codebase maps
- `.planning/codebase/STACK.md` — installed versions, what exists vs planned
- `.planning/codebase/ARCHITECTURE.md` — current scaffold state, intended layers
- `.planning/codebase/CONVENTIONS.md` — naming, layering rules, error-handling contracts

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `app/layout.tsx` — Geist/Geist Mono fonts, `LayoutProps<"/">` typed helper; the shell's html/body root extends this
- `app/globals.css` — Tailwind CSS 4 entry (CSS-first config); light/dark theme variables land here
- `docker-compose.yml` — PostgreSQL 19 on host port 5433 (db/user `linkshortner`), already provisioned for dev
- `tsx` + `dotenv` (installed) — script execution path for migrate/seed tooling

### Established Patterns
- Fresh create-next-app scaffold only — no services, schema, auth wiring, tests, or shadcn/ui exist yet; Phase 1 establishes all patterns
- Server Components by default; `cacheComponents: true` in `next.config.ts` → session-aware pages must follow Next.js 16 cache-component semantics (dynamic APIs), not ad-hoc fetching
- Strict TypeScript, `@/*` path alias, 2-space/double-quote style, ESLint 9 next flat config
- Next.js 16 naming: `proxy.ts` (never `middleware.ts`) if a proxy is introduced
- pnpm 12.30.1; Drizzle 1.0.0-rc.6 and better-auth ^1.7.31 installed but unwired; no `drizzle.config.ts` yet

### Integration Points
- `app/page.tsx` — currently the scaffold placeholder; becomes the `/` → dashboard/sign-in redirect (D-01/D-02)
- New route segments `/sign-in`, `/dashboard`, `/settings` hang off the root layout's shell
- `package.json` scripts gain the documented migrate command the roadmap's success criterion 1 requires

</code_context>

<specifics>
## Specific Ideas

- The user wants the shell to closely follow `docs/reference/dashboard-reference.png` — centered pill-style header with logo tile + wordmark, compact icon buttons (logout, theme), "LINK MANAGEMENT / Your links" panel headings, small centered footer — with the four excluded nav items removed and the brand changed to "Simple Link Shortner" (D-18/D-19).
- The setup screen was chosen deliberately over env-seeded credentials: the user wants to open the app in a browser on first run and create the admin interactively (D-09).

</specifics>

<deferred>
## Deferred Ideas

- **Site name + logo configurable from the Settings page** (user, 2026-12-22): the brand should be editable (name and logo) from Settings instead of hardcoded. Belongs in Phase 4 (Settings); not in v1 requirements today, so adding it formally is a roadmap decision (`/gsd-phase` or at Phase 4 planning). Phase 1 hardcodes "Simple Link Shortner" as the default (D-19); when implemented, this likely lands in `app_settings`.

</deferred>

---

*Phase: 1-Foundation & Authenticated Shell*
*Context gathered: 2026-12-22*
