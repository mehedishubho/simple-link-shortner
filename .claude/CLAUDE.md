<!-- GSD:project-start source:PROJECT.md -->

## Project

**Gshort — Link Management Workspace**

A responsive, authenticated URL-shortening and link-management application built for a single client-admin. A signed-in admin submits a destination URL, gets a first-party short link on a configurable short domain, and manages all links from a single dashboard that closely follows the reference screenshot (`docs/reference/dashboard-reference.png`). Designed for a design target of 100,000–150,000 short-link visits per day with social/Facebook burst traffic.

**Core Value:** A signed-in admin can create a short link from any valid HTTP/HTTPS destination, and that link redirects visitors to its destination dependably — fast, correct, and honest about its state — at social-campaign scale.

### Constraints

- **Tech stack (fixed):** Next.js 16.5.3 App Router, TypeScript strict, PostgreSQL + Drizzle ORM/Kit, Zod 4, Better Auth, Tailwind CSS + shadcn/ui, pnpm, Vitest + Playwright — per PRD §10, AGENTS.md, and CLAUDE.md
- **Architecture:** Modular monolith; typed server-only services/repositories hold business logic; React components stay presentational; Server Components by default
- **Scale:** 100k–150k redirect visits/day is a design target to validate by load testing, not a server-sizing answer; redirect path must stay minimal (indexed lookup, status/expiry check, minimal click persistence, 302/307)
- **Security:** server-side ownership checks on every read/mutation; Zod validation server-side; HTTP/HTTPS-only destinations; crypto-secure codes; SSRF protections before any server-side fetch of destinations; no raw IP storage; secrets server-only
- **Honesty:** no fabricated provider URLs, no mocked success states, all dashboard figures from real data
- **Next.js 16 conventions:** `proxy.ts` (not `middleware.ts`); version-matched documentation
- **UI fidelity:** desktop column order follows the reference screenshot (adjusted for the single Short link column); tablet/mobile use horizontal scroll or card layout rather than compressing columns

<!-- GSD:project-end -->

<!-- GSD:stack-start source:codebase/STACK.md -->

## Technology Stack

## Languages

- TypeScript (strict mode) - all application code (`app/`, future `src/`). `tsconfig.json` sets `strict: true`, `moduleResolution: "bundler"`, path alias `@/* -> ./*`.
- CSS via Tailwind CSS 4 - styling in `app/globals.css`
- JavaScript (config files only): `eslint.config.mjs`, `next-env.d.ts`
- SQL - generated Drizzle migrations (none written yet)

## Runtime

- Node.js (Node 20 types via `@types/node@^20`)
- Edge runtime: not used; Node runtime is the default per `AGENTS.md` unless a route is proven Edge-compatible
- pnpm 12.30.1 (`packageManager` field in `package.json`, `pnpm-workspace.yaml` present)
- Lockfile: `pnpm-lock.yaml` present (committed)

## Frameworks

- Next.js 16.5.3 (App Router) - web framework. `next.config.ts` enables `cacheComponents: true`, `partialPrefetching: true`, Turbopack with Tailwind loader, and `experimental.agentFeedback`.
- React 19.3.1 / React DOM 19.3.1 - UI. Default to Server Components; client boundaries only where needed.
- Not installed yet. `AGENTS.md` mandates Playwright for UI flows and unit/integration tests as quality gates, but no test runner/config exists in `package.json` or the repo.
- Turbopack (via `@tailwindcss/turbopack@4.3.3` and Next.js dev/build)
- ESLint 9 flat config (`eslint.config.mjs`) with `eslint-config-next` core-web-vitals + TypeScript presets
- TypeScript 6.0.2 (`npm:@typescript/typescript6@6.0.2`) with `@typescript/native` aliased to typescript@7.1.2 in devDependencies (dual-version setup)
- tsx ^4.23.16 - script execution (e.g., Drizzle seed/migration scripts)
- drizzle-kit 1.0.0-rc.6 - schema migrations (no `drizzle.config.ts` exists yet)

## Key Dependencies

- `next@16.5.3` - App Router, Server Components, routing, `proxy.ts` convention (replaces middleware.ts)
- `react@19.3.1` / `react-dom@19.3.1` - rendering
- `drizzle-orm@1.0.0-rc.6` - PostgreSQL ORM (release candidate; pin carefully)
- `better-auth@^1.7.31` - authentication (not yet wired into the codebase)
- `drizzle-kit@1.0.0-rc.6` - migration generation/apply
- `dotenv@^18.0.10` - env loading for scripts
- `tailwindcss@4.3.3` - utility-first CSS (v4, CSS-first config via `app/globals.css`)
- Zod 4 - server-side validation and env validation (required by architecture, not yet in `package.json`)
- shadcn/ui - component library (required by architecture, not yet installed)
- Redis / BullMQ - explicitly DEFERRED. Do not install/configure unless an approved requirement justifies it. (`docker-compose.yml` does provision a Redis container for later use.)

## Configuration

- No `.env` file exists yet (checked 2026-12-22). `dotenv` is installed for script env loading.
- Key configs that will be required: `DATABASE_URL` (PostgreSQL), `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, Redis connection (deferred)
- `next.config.ts` - Next.js config (Turbopack, cacheComponents, partialPrefetching)
- `tsconfig.json` - strict TS, bundler resolution, `@/*` alias
- `eslint.config.mjs` - ESLint 9 flat config
- `pnpm-workspace.yaml` - pnpm build-script approval list (esbuild/sharp/unrs-resolver)
- No `drizzle.config.ts` yet - must be created when Drizzle is wired up

## Platform Requirements

- PostgreSQL 19 via Docker: `docker-compose.yml` runs `postgres:19-alpine` on host port 5433 (db `linkshortner`, user `linkshortner-admin`, dev-only credentials committed in compose file)
- Redis 8 container on host port 6380 (`noeviction` policy) - provisioned but app-side Redis usage is deferred
- pnpm 12.30.1, Node.js 20+
- Not configured. No deployment config (no Vercel/Dockerfile/CI files). Target hosting undecided.

## Current Implementation State

<!-- GSD:stack-end -->

<!-- GSD:conventions-start source:CONVENTIONS.md -->

## Conventions

## Context

## Naming Patterns

- Next.js App Router convention: `page.tsx`, `layout.tsx`, route handlers as `route.ts` (see `app/`)
- Middleware uses the Next.js 16 name: `proxy.ts` (never `middleware.ts`) — per `AGENTS.md` section 4
- Feature modules use lowercase feature names: `features/auth`, `features/links`, `features/analytics`, `features/providers`, `features/settings` (`AGENTS.md` section 5)
- No source files exist yet beyond the scaffold; adopt kebab-case or domain terms matching the feature names above
- React components: PascalCase (`export default function Home()` in `app/page.tsx`)
- Utilities/services: camelCase (no examples yet; default to camelCase)
- camelCase for locals; UPPER_SNAKE for constants
- Font/config instances use camelCase objects (e.g., `geistSans`, `geistMono` in `app/layout.tsx`)
- Use TypeScript strict mode (`"strict": true` in `tsconfig.json`)
- Next.js framework types imported as `import type { Metadata } from "next"` (type-only imports, as in `app/layout.tsx`)
- Use the typed `LayoutProps<"/">` helper for layouts (Next 16 convention, `app/layout.tsx:20`)

## Code Style

- No Prettier/biome config detected. Default to existing file style: 2-space indent, double quotes, semicolons (matches scaffold files)
- Run `pnpm lint` before completing any task (script defined in `package.json`)
- ESLint 9 flat config: `eslint.config.mjs`
- Extends `eslint-config-next/core-web-vitals` and `eslint-config-next/typescript`
- Global ignores: `.next/**`, `out/**`, `build/**`, `next-env.d.ts`
- No custom rules added yet; do not weaken the next config
- TypeScript strict mode, `noEmit`, `moduleResolution: "bundler"`, `isolatedModules` (`tsconfig.json`)
- Path alias: `@/*` maps to repo root (`tsconfig.json` `paths`)

## Import Organization

- `@/*` → project root (`tsconfig.json`)

## Error Handling

- Route handlers validate input (Zod 4 planned), call an authenticated application service, and serialize a stable result (`AGENTS.md` section 5)
- Redirect flow returns deliberate 404/410 outcomes for unknown, inactive, deleted, or expired links (`AGENTS.md` section 7)
- Accept only `http:`/`https:` destinations; normalize and validate on the server even if the client validates too
- Treat route params, search params, cookies, headers, and request bodies as untrusted input (`AGENTS.md` section 4)
- Transactions for atomic operations: quota check + link creation, click/unique-counter updates (`AGENTS.md` section 6)
- A proxy/route pre-check is not the authorization boundary — every server action, Route Handler, repository/service operation must authenticate and authorize independently

## Logging

- No console logging in scaffold files
- Do not persist raw IP addresses (`AGENTS.md` section 8); keep event metadata minimal

## Comments

- Minimal comments in scaffold (`next.config.ts` has a single placeholder comment)
- Comment only non-obvious decisions; record material decisions in GSD research/decision docs instead (`CLAUDE.md` section 7)
- Not used in scaffold; optional for exported service functions

## Function Design

## Module Design

- Components: default exports for pages/layouts (`app/page.tsx`, `app/layout.tsx`)
- Named exports for utility/service functions (convention to follow)
- None yet; do not create until a module needs one

## Layering Rules (Mandatory)

- Keep business logic in **typed server-only services/repositories**; React components are presentation/interaction only
- UI components must not contain direct database access
- Keep DB drivers and secrets in server-only modules — never import server-only modules into client components
- Prefer Server Components; add `"use client"` boundaries only for real browser interactivity
- Use Route Handlers for the REST API; domain logic lives in server-only services, not React components
- Modular monolith — no microservices without approved ADR
- Keep provider adapters isolated; the first-party link is persisted independently of provider success
- PostgreSQL is authoritative — no in-memory/Redis as the only copy of link, quota, or analytics data
- Drizzle schema changes and SQL migrations stay synchronized; commit generated SQL migrations

## Product Constraints (Do-Not-Add List)

<!-- GSD:conventions-end -->

<!-- GSD:architecture-start source:ARCHITECTURE.md -->

## Architecture

## System Overview

```text

```

## Component Responsibilities

| Component | Responsibility | File |
|-----------|----------------|------|
| Root layout | Fonts (Geist/Geist Mono), html/body shell, metadata | `app/layout.tsx` |
| Home page | Default create-next-app placeholder page (Server Component) | `app/page.tsx` |
| Global styles | Tailwind CSS v4 entry | `app/globals.css` |
| Next config | Turbopack + Tailwind loader, cacheComponents, partialPrefetching | `next.config.ts` |
| Dev infrastructure | Postgres + Redis containers for local development | `docker-compose.yml` |

## Pattern Overview

- **App Router at repo root** — the `app/` directory sits at the project root (no `src/` directory). The tsconfig path alias `@/*` maps to the repo root (`tsconfig.json`, paths).
- **Server-first** — `app/page.tsx` and `app/layout.tsx` are React Server Components; no client components exist yet.
- **Project rules mandate** (from `CLAUDE.md` / `AGENTS.md`): keep business logic in typed server-only services/repositories; components stay presentational; Server Components by default with client boundaries only where browser interactivity requires.
- **Deferred infra** — Redis/BullMQ must not be wired up unless an approved requirement justifies it; Redis exists only as a dev container placeholder.

## Layers

- Purpose: Render pages/UI
- Location: `app/`
- Contains: Root layout, home page, Tailwind styles
- Depends on: React 19.3.1, next/font, next/image
- Purpose: Typed server-only business logic and data access
- Location: To be decided during GSD planning (no `services/`, `lib/`, or `db/` directories exist)
- Depends on: Drizzle ORM (`drizzle-orm` 1.0.0-rc.6 installed), Zod 4 (specified but not installed), Better Auth (`better-auth` ^1.7.31 installed)
- Drizzle schema + Drizzle Kit migrations required to stay synchronized (per `CLAUDE.md` §6)
- No `drizzle.config.ts`, no `drizzle/` migrations folder, no schema files exist

## Data Flow

### Current (scaffold only)

### Intended primary path (per `PRD.md` / `docs/GSD-HANDOFF.md`, unimplemented)

- None yet. No client state libraries; Server Components render static scaffold content.

## Key Abstractions

- None implemented. No custom types, services, repositories, or utility modules exist outside the scaffold.

## Entry Points

- Location: `app/layout.tsx` (root layout) and `app/page.tsx` (route `/`)
- Triggers: HTTP requests to the Next.js server
- Responsibilities: Render the default placeholder page
- `next.config.ts` — Turbopack CSS loader for Tailwind v4, `cacheComponents: true`, `partialPrefetching: true`, `experimental.agentFeedback`
- `docker-compose.yml` — `docker compose up` starts Postgres 19 (host port 5433, user/db `linkshortner`, dev-only credentials flagged in the file) and Redis 8 (host port 6380, `noeviction` for future BullMQ)

## Architectural Constraints

- **Package manager:** pnpm 12.30.1 (`packageManager` field in `package.json`); `pnpm-workspace.yaml` present.
- **TypeScript:** strict mode, `moduleResolution: "bundler"`, target ES2017, path alias `@/*` → repo root. TS compiler provided via aliased packages: `typescript` → `@typescript/typescript6@6.0.2`, `@typescript/native` → `typescript@7.1.2` (`package.json` devDependencies).
- **Cache Components:** `next.config.ts` enables `cacheComponents: true` — dynamic data access must follow Next.js 16 cache-component semantics (`"use cache"` / dynamic APIs) once data fetching is added.
- **No destructive DB ops** without approval; Drizzle schema and SQL migrations must stay synchronized (`CLAUDE.md` §6).
- **Scope exclusions** (`CLAUDE.md` §4): no billing, affiliate commission, developer API portal, or support UI. Header limited to My links, Settings, logout, theme toggle (+ read-only quota).
- **Threading/runtime:** single Node.js process (Next.js); no workers.

## Anti-Patterns

- Do not place business logic in components — keep it in typed server-only services/repositories.
- Do not install/configure Redis/BullMQ without approved justification.
- Do not fabricate provider (Adsterra/Google/Search.app) URLs or mock success states as live (`CLAUDE.md` §4, `docs/GSD-HANDOFF.md`).

## Error Handling

## Cross-Cutting Concerns

<!-- GSD:architecture-end -->

<!-- GSD:skills-start source:skills/ -->

## Project Skills

| Skill | Description | Path |
|-------|-------------|------|
| better-auth-best-practices | Configure Better Auth server and client, set up database adapters, manage sessions, add plugins, and handle environment variables. Use when users mention Better Auth, betterauth, auth.ts, or need to set up TypeScript authentication with email/password, OAuth, or plugin configuration. | `.agents/skills/better-auth-best-practices/SKILL.md` |
| better-auth-security-best-practices | Configure rate limiting, manage auth secrets, set up CSRF protection, define trusted origins, secure sessions and cookies, encrypt OAuth tokens, track IP addresses, and implement audit logging for Better Auth. Use when users need to secure their auth setup, prevent brute force attacks, or harden a Better Auth deployment. | `.agents/skills/better-auth-security-best-practices/SKILL.md` |
| create-auth | Scaffold and implement authentication in TypeScript/JavaScript apps using Better Auth. Detect frameworks, configure database adapters, set up route handlers, add OAuth providers, and create auth UI pages. Use when users want to add login, sign-up, or authentication to a new or existing project with Better Auth. | `.agents/skills/create-auth/SKILL.md` |
| drizzle | Work across the Drizzle ecosystem — drizzle-orm schema and query code, drizzle-kit migrations, and related tooling. Load before reading or editing any Drizzle file (anything importing `drizzle-orm/*`), defining or editing `drizzle.config.ts`, generating migrations, applying schema changes to a database (push), introspecting an existing database into a schema (pull), resolving drizzle-kit prompts or `missing_hints` output, choosing output modes, or decoding drizzle-kit JSON responses and errors — via CLI, SDK, or MCP. Load also when migrations from several git branches meet in one migrations folder, when a drizzle-kit command reports a broken migrations folder or branch conflicts, or when a command asks to run `drizzle-kit up`. Also runs a once-per-session staleness check against the installed `drizzle-kit`. | `.agents/skills/drizzle/SKILL.md` |
<!-- GSD:skills-end -->

<!-- GSD:workflow-start source:GSD defaults -->

## GSD Workflow Enforcement

Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Use these entry points:
- `/gsd-fast` for a trivial task inline, with no subagents and no PLAN.md
- `/gsd-quick` for small fixes, doc updates, and ad-hoc tasks
- `/gsd-debug` for investigation and bug fixing
- `/gsd-execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.
<!-- GSD:workflow-end -->

<!-- GSD:profile-start -->

## Developer Profile

> Profile not yet configured. Run `/gsd-profile-user` to generate your developer profile.
> This section is managed by `generate-claude-profile` -- do not edit manually.
<!-- GSD:profile-end -->
