---
last_mapped_commit: c11052f64722e52d9330de5c4547b589c6b60a45
last_mapped_at: 2026-12-22
---
# Technology Stack

**Analysis Date:** 2026-12-22

## Languages

**Primary:**
- TypeScript (strict mode) - all application code (`app/`, future `src/`). `tsconfig.json` sets `strict: true`, `moduleResolution: "bundler"`, path alias `@/* -> ./*`.
- CSS via Tailwind CSS 4 - styling in `app/globals.css`

**Secondary:**
- JavaScript (config files only): `eslint.config.mjs`, `next-env.d.ts`
- SQL - generated Drizzle migrations (none written yet)

## Runtime

**Environment:**
- Node.js (Node 20 types via `@types/node@^20`)
- Edge runtime: not used; Node runtime is the default per `AGENTS.md` unless a route is proven Edge-compatible

**Package Manager:**
- pnpm 12.30.1 (`packageManager` field in `package.json`, `pnpm-workspace.yaml` present)
- Lockfile: `pnpm-lock.yaml` present (committed)

## Frameworks

**Core:**
- Next.js 16.5.3 (App Router) - web framework. `next.config.ts` enables `cacheComponents: true`, `partialPrefetching: true`, Turbopack with Tailwind loader, and `experimental.agentFeedback`.
- React 19.3.1 / React DOM 19.3.1 - UI. Default to Server Components; client boundaries only where needed.

**Testing:**
- Not installed yet. `AGENTS.md` mandates Playwright for UI flows and unit/integration tests as quality gates, but no test runner/config exists in `package.json` or the repo.

**Build/Dev:**
- Turbopack (via `@tailwindcss/turbopack@4.3.3` and Next.js dev/build)
- ESLint 9 flat config (`eslint.config.mjs`) with `eslint-config-next` core-web-vitals + TypeScript presets
- TypeScript 6.0.2 (`npm:@typescript/typescript6@6.0.2`) with `@typescript/native` aliased to typescript@7.1.2 in devDependencies (dual-version setup)
- tsx ^4.23.16 - script execution (e.g., Drizzle seed/migration scripts)
- drizzle-kit 1.0.0-rc.6 - schema migrations (no `drizzle.config.ts` exists yet)

## Key Dependencies

**Critical:**
- `next@16.5.3` - App Router, Server Components, routing, `proxy.ts` convention (replaces middleware.ts)
- `react@19.3.1` / `react-dom@19.3.1` - rendering
- `drizzle-orm@1.0.0-rc.6` - PostgreSQL ORM (release candidate; pin carefully)
- `better-auth@^1.7.31` - authentication (not yet wired into the codebase)

**Infrastructure:**
- `drizzle-kit@1.0.0-rc.6` - migration generation/apply
- `dotenv@^18.0.10` - env loading for scripts
- `tailwindcss@4.3.3` - utility-first CSS (v4, CSS-first config via `app/globals.css`)

**Planned but NOT installed (per `AGENTS.md` / `CLAUDE.md`):**
- Zod 4 - server-side validation and env validation (required by architecture, not yet in `package.json`)
- shadcn/ui - component library (required by architecture, not yet installed)
- Redis / BullMQ - explicitly DEFERRED. Do not install/configure unless an approved requirement justifies it. (`docker-compose.yml` does provision a Redis container for later use.)

## Configuration

**Environment:**
- No `.env` file exists yet (checked 2026-12-22). `dotenv` is installed for script env loading.
- Key configs that will be required: `DATABASE_URL` (PostgreSQL), `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, Redis connection (deferred)

**Build:**
- `next.config.ts` - Next.js config (Turbopack, cacheComponents, partialPrefetching)
- `tsconfig.json` - strict TS, bundler resolution, `@/*` alias
- `eslint.config.mjs` - ESLint 9 flat config
- `pnpm-workspace.yaml` - pnpm build-script approval list (esbuild/sharp/unrs-resolver)
- No `drizzle.config.ts` yet - must be created when Drizzle is wired up

## Platform Requirements

**Development:**
- PostgreSQL 19 via Docker: `docker-compose.yml` runs `postgres:19-alpine` on host port 5433 (db `linkshortner`, user `linkshortner-admin`, dev-only credentials committed in compose file)
- Redis 8 container on host port 6380 (`noeviction` policy) - provisioned but app-side Redis usage is deferred
- pnpm 12.30.1, Node.js 20+

**Production:**
- Not configured. No deployment config (no Vercel/Dockerfile/CI files). Target hosting undecided.

## Current Implementation State

The repository is a fresh Create Next App scaffold (`app/layout.tsx`, `app/page.tsx`, `app/globals.css`, `public/`) plus planning documents (`PRD.md`, `AGENTS.md`, `CLAUDE.md`, `docs/GSD-HANDOFF.md`). None of the approved-stack services (Drizzle schema, Better Auth, Zod, shadcn/ui) are implemented yet. GSD Core (`.planning/`) owns the phase plan.

---

*Stack analysis: 2026-12-22*
