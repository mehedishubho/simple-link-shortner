# Stack Research

**Domain:** Authenticated URL-shortening and link-management workspace (single admin, first-party short links, ~100–150k redirect visits/day design target)
**Researched:** 2026-12-22
**Confidence:** HIGH for version facts (all verified live against npm registry dist-tags), MEDIUM for wiring details (official docs via Context7, key claims cross-checked against library source code), MEDIUM for domain patterns (multi-source consensus, no single authority)

## Recommended Stack

The PRD §10 stack is fixed and this research validates it as current and correctly wired. Every version below was checked against the live npm registry on 2026-12-22 unless noted.

### Core Technologies

| Technology | Version | Purpose | Why Recommended | Confidence |
|------------|---------|---------|-----------------|------------|
| Next.js (App Router) | 16.5.3 (pinned in repo) | Pages, dashboard, redirect route handlers | Current 16.x line; middleware→proxy rename landed in v16.0.0; route handlers are the right home for the DB-backed redirect path (config-level redirects can't query Postgres) | HIGH |
| React | 19.3.1 (pinned; = registry latest) | UI | Matches `latest` dist-tag exactly; Server Components by default per project constraint | HIGH |
| TypeScript (strict) | repo alias: `typescript` → `npm:@typescript/typescript6@6.0.2`; `@typescript/native` → `npm:typescript@7.1.2` | Type safety | Repo deliberately aliases two TS lines; do not "fix" this — verify during Phase 1 which binary the IDE/CI/eslint resolve | MEDIUM (repo-specific quirk, not externally verifiable) |
| PostgreSQL | 19 (docker-compose, port 5433, db `linkshortner`) | Primary datastore | Single indexed-lookup workload; comfortably serves 150k/day (~1.7 req/s avg, bursty) without Redis; provisioned already | HIGH |
| drizzle-orm | 1.0.0-rc.6 (**exact pin**, latest `rc` dist-tag; stable `latest` is 0.45.4) | Typed schema + queries | PRD-fixed. Greenfield schema authored natively for 1.0 (RQBv2, codecs). RC risk is real but bounded — see gotchas below | MEDIUM (pre-release) |
| drizzle-kit | 1.0.0-rc.6 (**exact pin**, same as drizzle-orm) | Migration generation/apply | Must stay version-locked with drizzle-orm (Postgres snapshot format bumped to 10 in the 1.0 RC line) | MEDIUM (pre-release) |
| Better Auth | 1.7.31 (pinned ^1.7.31; = registry latest) | Email/password sign-in, sessions | Exactly current; `disableSignUp` + admin plugin give the single-admin model natively — no email infrastructure needed | HIGH |
| Zod | 4.6.7 (latest) | Input validation | `z.httpUrl()` is a purpose-built fit for destination validation (http/https + valid domain); v4 `error` param replaces v3 `message` | HIGH |
| Tailwind CSS | 4.3.3 installed (latest 4.3.5; compatible) + @tailwindcss/turbopack | Styling | v4 CSS-first config (`@theme` in globals.css, no tailwind.config.js); Turbopack plugin already wired | HIGH |
| shadcn/ui (CLI) | 4.24.1 (CLI `latest`; use `npx shadcn@latest`) | Accessible UI primitives | Tailwind v4 + React 19 documented path; components are copied into the repo (no runtime dep) | HIGH |
| pnpm | 12.30.1 | Package manager | Already pinned via `packageManager`; preserves lockfile discipline | HIGH |

### Supporting Libraries

| Library | Version | Purpose | When to Use | Confidence |
|---------|---------|---------|-------------|------------|
| `pg` (node-postgres) + `@types/pg` | latest 8.x line | Driver for `drizzle-orm/node-postgres`; pooled connections | Always — the redirect path's DB access; tune pool `max` during load testing | HIGH |
| `@better-auth/drizzle-adapter` | 1.7.31 (version-locked to better-auth) | Better Auth adapter for **Drizzle ORM v1** (relations v2) | Always, instead of `better-auth/adapters/drizzle` (that targets Drizzle relations v1 / 0.x) | HIGH |
| `nanoid` | 6.0.2 | Short-code generation: `customAlphabet('A-Za-z0-9', 7)` — crypto-secure, unbiased sampling, URL-safe | Link creation. 62^7 ≈ 3.5×10^12 codes; DB unique constraint + bounded retry regardless | MEDIUM |
| `next-themes` | latest | Light/dark/system theme toggle | Settings page theme preference + header toggle (shadcn's canonical dark-mode strategy) | MEDIUM (shadcn-documented; re-verify at UI phase) |
| `sonner` | via `shadcn add sonner` | Toasts for copy/save feedback | Copy-to-clipboard announcements, error toasts | HIGH |
| `lucide-react` | via shadcn | Icons (scissors action, logout, theme) | Always | HIGH |
| `clsx` + `tailwind-merge` | via shadcn init | `cn()` util | Always (installed by init) | HIGH |
| `dotenv` | ^18.0.10 (installed) | Env loading for `drizzle.config.ts` and seed script | Always | HIGH |
| `tsx` | ^4.23.16 (installed) | Run `scripts/seed-admin.ts` outside Next | Deploy seeding of the admin account | HIGH |
| `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom` | latest | React component tests under Vitest jsdom | Component tests (links table, settings form) | HIGH |
| `jsdom` + `@vitejs/plugin-react` | latest | Vitest DOM environment + JSX transform | Component test config | HIGH |
| k6 (Grafana, external binary) | current stable | Redirect-path load testing: p50/p95/p99, error rate, burst ramps | Mandatory gate before production sizing (PROJECT.md requirement). Version not checked this session — verify at phase time | MEDIUM |

### Development Tools

| Tool | Purpose | Notes |
|------|---------|-------|
| drizzle-kit 1.0.0-rc.6 | `generate` → review SQL → `migrate` | Never `push` against production |
| Vitest 5.1.2 | Unit + integration tests | Two-environment setup: jsdom (components) + node (server services); integration tests against docker-compose Postgres :5433 |
| @playwright/test 1.66.1 | E2E (sign-in, create, redirect, copy) | `webServer` config per official Next.js guide |
| ESLint 9 + eslint-config-next 16.5.3 | Lint | Version-matched to Next |
| docker-compose (already provisioned) | Postgres 19 + Redis 8 | Redis is provisioned but stays unused app-side (deferred by decision) |

## Installation

```bash
# Runtime deps to add
pnpm add zod@4.6.7 nanoid@6.0.2 pg @better-auth/drizzle-adapter@1.7.31

# Dev deps to add
pnpm add -D @types/pg vitest@5.1.2 jsdom @vitejs/plugin-react \
  @testing-library/react @testing-library/jest-dom @testing-library/user-event \
  @playwright/test@1.66.1

# shadcn/ui — CLI only, never a package.json dependency
pnpm dlx shadcn@latest init
pnpm dlx shadcn@latest add button input table dialog alert-dialog dropdown-menu \
  sonner skeleton tabs switch label tooltip

# next-themes (theme toggle)
pnpm add next-themes
```

Already installed and to be kept as-is: `next@16.5.3`, `react@19.3.1`, `better-auth@^1.7.31`, `drizzle-orm@1.0.0-rc.6`, `drizzle-kit@1.0.0-rc.6`, `tailwindcss@4.3.3`, `@tailwindcss/turbopack@4.3.3`, `dotenv`, `tsx`, `eslint`/`eslint-config-next`, the TypeScript aliases, `pnpm@12.30.1`.

## Wiring & Configuration Notes (per piece)

### Better Auth — single seeded admin, no public registration
1. `src/lib/auth.ts`: import `drizzleAdapter` from **`@better-auth/drizzle-adapter/relations-v2`** (not `better-auth/adapters/drizzle` — the default adapter targets Drizzle relations v1 and the official 1.7 RC notes direct Drizzle ORM v1 users to the relations-v2 entry point). Config: `drizzleAdapter(db, { provider: "pg", schema })`.
2. `emailAndPassword: { enabled: true, disableSignUp: true }` — sign-in works; `/sign-up/email` rejects with `EMAIL_PASSWORD_SIGN_UP_DISABLED` (verified in Better Auth source).
3. `plugins: [admin()]` — adds the `role` field. Seed via `tsx scripts/seed-admin.ts` calling server-side `auth.api.createUser({ body: { email, password, name, role: "admin" } })`. **Verified in source:** server-side `createUser` does not check `disableSignUp`, so seeding works while registration is closed. Do not hand-insert user rows with SQL — you'd have to replicate Better Auth's password hashing and account linking exactly.
4. Sessions: defaults are fine (`expiresIn` 7 days, `updateAge` 1 day); optional `session.cookieCache` (default off, maxAge 300s, strategies compact/jwt/jwe) if dashboard load tests need it. `rateLimit` is disabled in dev and active in prod (window 10s, max 100) — keep enabled for the sign-in route. `trustedOrigins` must include the app origin and the configured short domain origin.
5. Route handler `app/api/auth/[...all]/route.ts` with `toNextJsHandler(auth.handler)`; client via `createAuthClient` from `better-auth/react`.
6. Schema: `npx auth@latest generate` writes `auth-schema.ts`. **`npx auth migrate` does NOT support Drizzle** (Kysely-only, verified in CLI source) — apply auth tables through drizzle-kit migrations like every other table.

### Drizzle ORM/Kit — RC discipline
1. `drizzle.config.ts` at repo root: `defineConfig({ dialect: "postgresql", schema: "./src/db/schema.ts", out: "./drizzle", dbCredentials: { url } })` with dotenv.
2. `db` instance: `drizzle({ connection: { connectionString: process.env.DATABASE_URL } })` from `drizzle-orm/node-postgres` (uses a `pg.Pool` — size it for burst redirect concurrency during load testing).
3. Workflow: `drizzle-kit generate` → human review of SQL → `drizzle-kit migrate`. `push` is dev-only convenience, never production.
4. **rc.6 gotchas (from official release notes):** ESM-only (`engines: ^20.19.0 || >=22.12.0` — pin the deploy Node version accordingly); query caching APIs removed entirely (`$withCache` etc. do not exist); subqueries selected as fields are now typed `| null`; `undefined` in relational filters throws at runtime (use `EmptyFilter` for intentional absence); RQBv2 is the default query strategy for Postgres since rc.5; drizzle-kit Postgres snapshot format is v10 — everyone and CI must run the exact same pinned RC.
5. Keep `drizzle-orm` and `drizzle-kit` on the identical exact version (repo already pins both).

### Redirect path — Next.js 16 specifics
- Serve short links from a root-level route handler (e.g. `app/[code]/route.ts`) with an explicit reserved-prefix list (`api`, `links`, `settings`, `login`, `_next`, `favicon.ico`, ...) that 404s reserved paths; code lookup stays host-agnostic per the domain-changeability decision.
- Return **302** (temporary) via `NextResponse.redirect(destination, 302)`. Never 301 — browsers/intermediaries cache it permanently, which silently kills click tracking and destination edits (multi-source consensus, RFC 9110). 307 only if a method-preserving case appears. Set `Cache-Control: private, no-store` on redirect responses.
- Use `NextResponse.redirect` in the handler rather than `redirect()` from `next/navigation` (the latter is oriented to page rendering and throws internally).
- `proxy.ts` (root, exported function named `proxy` or default, optional `config.matcher`) is **optional** for coarse dashboard-route gating. Official docs warn: matcher exclusions also skip Server Functions on that path, and proxy cannot be the authorization source — every server component/action/route handler re-verifies the session. Proxy defaults to Node.js runtime in 16; setting `runtime` inside proxy throws.
- The HMAC'd visitor cookie can be set directly on the redirect response inside the handler — no proxy involvement needed on the hot path.

### Zod 4
- Destination URL: `z.httpUrl()` (verified: equivalent to `z.url({ protocol: /^https?$/, hostname: z.regexes.domain })`). If the client later wants https-only: `z.url({ protocol: /^https$/ })`.
- Custom messages use the `error` param everywhere; `message` is deprecated-but-accepted.
- Use top-level factories (`z.email()`, `z.uuid()`, `z.iso.date()`); chained v3 forms (`z.string().email()`) are deprecated.
- Validate the incoming short-code path segment with a charset regex before any DB query.

### shadcn/ui on Tailwind 4
- `npx shadcn@latest init` (CLI 4.24.1) on the existing app; CSS variables on (default). New flags exist (`-b base|radix|aria`, `-p preset`) but defaults are fine.
- globals.css keeps `@import "tailwindcss"` plus the `@theme` CSS-variable block; there is no tailwind.config.js.
- Theme toggle = `next-themes` with class strategy; mount `sonner`'s Toaster in the root layout for copy feedback.

### Vitest / Playwright
- Vitest config: `defineConfig` from `vitest/config`, `@vitejs/plugin-react`, `test.environment: "jsdom"`, `setupFiles` importing `@testing-library/jest-dom/vitest`, `globals: true` (RTL auto-cleanup), alias `@` → `./src`. Use Vitest projects to separate jsdom component tests from node-environment server-service tests; integration tests hit the docker-compose Postgres.
- Playwright config per the official Next.js guide: `webServer` starts the app, `baseURL` set; E2E covers sign-in → create link → redirect → copy → edit/deactivate/delete.

## Alternatives Considered

| Recommended | Alternative | When to Use Alternative |
|-------------|-------------|-------------------------|
| drizzle-orm 1.0.0-rc.6 (pinned) | drizzle-orm 0.45.4 (stable `latest`) | Only if the client demands zero pre-release risk; note the schema would then need rework when 1.0 ships anyway. PRD fixed the RC; greenfield makes adopting it cheapest now |
| node-postgres (`pg`) driver | postgres-js; `drizzle-orm/postgres` (new lightweight driver bundled in rc.6, ex-`@drizzle-team/minipg`) | postgres-js is a fine equivalent; give `drizzle-orm/postgres` one RC cycle to prove itself before trusting it on the hot path |
| `nanoid` customAlphabet(7, base62) | Hand-rolled base62 from `node:crypto` | Only if strict zero-dep discipline wins; a correct hand-rolled version needs rejection sampling to avoid modulo bias — nanoid is small and does this right |
| `auth.api.createUser` seed | Direct SQL insert of the user row | Never, unless replicating Better Auth's hash format and account model exactly (fragile) |
| 302 redirect | 301/308 | Only for deliberately untracked, permanent redirects (not this product) |
| Route-handler redirect | `next.config.js redirects()` | Only for static, non-DB redirects (e.g. legacy path aliases) |
| Vitest 5.1.2 | Jest | PRD-fixed; Vitest has native ESM/TS and matches the Vite-era toolchain |
| Playwright 1.66.1 | Cypress | PRD-fixed; cross-browser support + official Next.js guide |
| Better Auth 1.7.31 | Auth.js/NextAuth, Lucia, Clerk | PRD-fixed and 1.7.31 is current; Clerk is SaaS (external dependency + cost); Lucia is now maintenance-oriented |
| `z.httpUrl()` | Custom regex or `z.string().url()` | v3 chained `.url()` is deprecated in v4 and too permissive (accepts non-http schemes); httpUrl encodes exactly the PRD's http/https rule |

## What NOT to Use

| Avoid | Why | Use Instead |
|-------|-----|-------------|
| `middleware.ts` | Deprecated and renamed in Next 16.0.0; codemod exists (`npx @next/codemod@canary middleware-to-proxy .`) | `proxy.ts` (and only for coarse gating) + per-route server-side auth checks |
| `better-auth/adapters/drizzle` with drizzle-orm 1.0 | Default adapter targets Drizzle relations v1; official docs route Drizzle ORM v1 to the relations-v2 package | `@better-auth/drizzle-adapter/relations-v2` |
| `npx auth migrate` | Explicitly unsupported with the Drizzle adapter (CLI exits with a message) | `npx auth generate` + `drizzle-kit migrate` |
| `drizzle-kit push` on any shared/prod DB | Bypasses migration history and snapshot discipline | `generate` → review → `migrate` |
| `$withCache` / drizzle query caching | Removed entirely in rc.6 — code using it will not compile/run | App-level caching (only if measured load justifies it, with approval) |
| Redis / BullMQ | Deferred by explicit project decision; no measured need yet | Postgres + connection pooling; revisit only after load tests |
| Zod v3 idioms (`z.string().email()`, `message` param) | Deprecated in v4; will mislead future upgrades | `z.email()`, `z.httpUrl()`, `error` param |
| 301 redirects for tracked links | Permanent browser caching breaks click counts and destination edits | 302 + `Cache-Control: private, no-store` |
| Raw IP storage, third-party analytics SDKs | PRD privacy constraint: HMAC'd first-party cookie only | `node:crypto` HMAC of a random first-party cookie ID |
| Hand-wired password hashing (bcrypt/argon2) for auth users | Better Auth manages hashing internally; duplicating it invites lock-out bugs | `auth.api.createUser` |
| react-hook-form | PRD: native forms unless complexity justifies; v1 has one input + settings forms | Native forms + server actions + Zod |
| Edge runtime for the redirect handler | Needs Postgres via node-postgres | Node.js runtime (PRD default) |
| Prisma / any second ORM | Stack is fixed; different migration and runtime model | Drizzle only |

## Stack Patterns by Variant

**If load tests show redirect p95 above target:**
- First: tune `pg.Pool` size and add a covering index on `short_code` (partial index excluding soft-deleted/inactive rows).
- Then: read-replica for the lookup path (`withReplicas` exists in the RC line — all writes go to primary by default).
- Only then: Redis for code lookup — requires an approved requirement or measured justification per project constraints.

**If a second short domain is ever added:** nothing in the stack changes — resolution is host-agnostic; Settings just updates the domain used for newly created links.

**If https-only destinations become a rule:** swap `z.httpUrl()` for `z.url({ protocol: /^https$/ })` — one-line change.

**If a second operator account is needed:** the Better Auth admin plugin role system already supports it; seed another user — no stack change.

## Version Compatibility

| Package A | Compatible With | Notes |
|-----------|-----------------|-------|
| better-auth@1.7.31 | @better-auth/drizzle-adapter@1.7.31 | Version-locked packages — always install the same version pair |
| drizzle-orm@1.0.0-rc.6 | drizzle-kit@1.0.0-rc.6 | Must match exactly; Postgres snapshot format v10; ESM-only |
| drizzle rc.6 | Node.js ^20.19.0 or >=22.12.0 | `engines` requirement from rc.6 release notes — pin deploy/runtime Node |
| next@16.5.3 | eslint-config-next@16.5.3, react@19.3.1 | Version-matched pair, already satisfied |
| tailwindcss@4.3.x | @tailwindcss/turbopack@same-version, shadcn CLI v4 | Keep plugin and core versions equal; 4.3.3 installed vs 4.3.5 latest is fine |
| vitest@5.1.2 | @vitejs/plugin-react (current), jsdom, @testing-library/* | vitest 5 is `latest`; V3 (3.2.7) and V4 (4.1.12) dist-tags exist if a pin is ever needed |
| zod@4.6.7 | drizzle-zod (only if ever added) | Check drizzle-zod's zod-4 support before installing — not needed for v1 |
| repo TS aliases | next@16.5.3, eslint 9 | `typescript` → `@typescript/typescript6@6.0.2`; `@typescript/native` → `typescript@7.1.2`. Leave aliases untouched; confirm during Phase 1 which one Next/eslint/IDE actually resolve |
| playwright@1.66.1 | next@16.5.3 | Official Next.js testing guide targets the current 16 line |

## Sources

- npm registry dist-tags (fetched live 2026-12-22): better-auth 1.7.31; @better-auth/drizzle-adapter 1.7.31; zod 4.6.7; vitest 5.1.2; playwright 1.66.1; shadcn 4.24.1; tailwindcss 4.3.5; react 19.3.1; nanoid 6.0.2; drizzle-orm `latest` 0.45.4 / `rc` 1.0.0-rc.6 — **HIGH**
- Next.js official proxy docs, nextjs.org/docs/app/api-reference/file-conventions/proxy (lastUpdated 2026-12-01): proxy rename, Node runtime default, matcher/Server Function caveats — **HIGH**
- Drizzle ORM official GitHub releases (rc.5 2026-10-21, rc.6 2026-11-20, 0.45.4): RC breaking changes, ESM-only, caching removal — **HIGH**
- Better Auth source via Context7 (`packages/better-auth/src/plugins/admin/routes.ts`, `init-options.ts`): disableSignUp semantics, createUser seeding behavior, cookieCache/session/rateLimit options — **MEDIUM** (source-verified)
- Better Auth docs via Context7 (adapters/drizzle.mdx, email-password.mdx, blogs/1-7-rc.mdx): relations-v2 adapter, `npx auth generate` vs unsupported `auth migrate` — **MEDIUM**
- Zod docs/source via Context7: `error` param, top-level formats, `z.httpUrl()` definition — **MEDIUM**
- shadcn/ui docs via Context7 (cli.mdx, installation/next.mdx): init flow, CLI options — **MEDIUM**
- Tailwind CSS docs via Context7: v4 install paths, `@theme` config — **MEDIUM**
- Vitest docs via Context7 (config: alias, globals, jsdom example) — **MEDIUM**
- Domain patterns (slug generation, 301/302/307, collision math): hellointerview.com, interviewsmate.com, medium.com capacity analysis, nanoid GitHub, shortlen/reslug/u2l redirect guides — **LOW–MEDIUM** (broad multi-source consensus; RFC 9110 grounding for redirect semantics)
- Repo facts: package.json, docker-compose.yml, .planning/PROJECT.md, PRD.md §10–§11 — ground truth for what is installed

---
*Stack research for: Gshort — authenticated URL-shortening and link-management workspace*
*Researched: 2026-12-22*
