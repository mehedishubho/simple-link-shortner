---
last_mapped_commit: c11052f64722e52d9330de5c4547b589c6b60a45
last_mapped_at: 2026-12-22
---
<!-- refreshed: 2026-12-22 -->
# Architecture

**Analysis Date:** 2026-12-22

## System Overview

**Current state:** This repository is a fresh Next.js 16.5.3 (create-next-app) scaffold with planning documentation only. No application features are implemented yet. The intended architecture (per `docs/GSD-HANDOFF.md`, `PRD.md`, and `AGENTS.md`) is a modular monolith built on Next.js App Router, but only the default scaffold exists in code.

```text
┌─────────────────────────────────────────────────────────────┐
│                Next.js App Router (root `app/`)             │
│  `app/layout.tsx`          `app/page.tsx` (default page)    │
├─────────────────────────────────────────────────────────────┤
│  Planned layers (NOT YET IMPLEMENTED):                      │
│  - typed server-only services/repositories                  │
│  - Better Auth authentication                               │
│  - Drizzle ORM schema + migrations (no drizzle.config.ts)   │
├─────────────────────────────────────────────────────────────┤
│  Infrastructure (dev via `docker-compose.yml`)              │
│  - PostgreSQL 19 (port 5433)                                │
│  - Redis 8 (port 6380, reserved for deferred BullMQ)        │
└─────────────────────────────────────────────────────────────┘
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

**Overall:** Intended modular monolith on Next.js 16 App Router; currently a single-page scaffold.

**Key Characteristics:**
- **App Router at repo root** — the `app/` directory sits at the project root (no `src/` directory). The tsconfig path alias `@/*` maps to the repo root (`tsconfig.json`, paths).
- **Server-first** — `app/page.tsx` and `app/layout.tsx` are React Server Components; no client components exist yet.
- **Project rules mandate** (from `CLAUDE.md` / `AGENTS.md`): keep business logic in typed server-only services/repositories; components stay presentational; Server Components by default with client boundaries only where browser interactivity requires.
- **Deferred infra** — Redis/BullMQ must not be wired up unless an approved requirement justifies it; Redis exists only as a dev container placeholder.

## Layers

**Presentation (only layer present):**
- Purpose: Render pages/UI
- Location: `app/`
- Contains: Root layout, home page, Tailwind styles
- Depends on: React 19.3.1, next/font, next/image

**Planned — Services/Repositories (not yet created):**
- Purpose: Typed server-only business logic and data access
- Location: To be decided during GSD planning (no `services/`, `lib/`, or `db/` directories exist)
- Depends on: Drizzle ORM (`drizzle-orm` 1.0.0-rc.6 installed), Zod 4 (specified but not installed), Better Auth (`better-auth` ^1.7.31 installed)

**Planned — Data (not yet created):**
- Drizzle schema + Drizzle Kit migrations required to stay synchronized (per `CLAUDE.md` §6)
- No `drizzle.config.ts`, no `drizzle/` migrations folder, no schema files exist

## Data Flow

### Current (scaffold only)

1. Request hits Next.js dev/prod server (`next dev` / `next start`, scripts in `package.json`)
2. App Router serves `app/layout.tsx` wrapping `app/page.tsx`
3. Static response; no data access, no database calls, no auth

### Intended primary path (per `PRD.md` / `docs/GSD-HANDOFF.md`, unimplemented)

1. Authenticated user action in UI → server action / route handler
2. Zod 4 validation → server-only service → Drizzle repository
3. PostgreSQL via Drizzle ORM (`docker-compose.yml` service `linkshortner-postgres`)
4. Redirect flow for short links (provider/Adsterra chain still an open question — see `docs/GSD-HANDOFF.md` blockers)

**State Management:**
- None yet. No client state libraries; Server Components render static scaffold content.

## Key Abstractions

- None implemented. No custom types, services, repositories, or utility modules exist outside the scaffold.

## Entry Points

**Web app:**
- Location: `app/layout.tsx` (root layout) and `app/page.tsx` (route `/`)
- Triggers: HTTP requests to the Next.js server
- Responsibilities: Render the default placeholder page

**Build/dev tooling:**
- `next.config.ts` — Turbopack CSS loader for Tailwind v4, `cacheComponents: true`, `partialPrefetching: true`, `experimental.agentFeedback`
- `docker-compose.yml` — `docker compose up` starts Postgres 19 (host port 5433, user/db `linkshortner`, dev-only credentials flagged in the file) and Redis 8 (host port 6380, `noeviction` for future BullMQ)

**No proxy.ts / middleware.ts exists yet.** Per `CLAUDE.md`, when proxy behavior (e.g., short-link redirect handling) is added, use the Next.js 16 `proxy.ts` convention rather than `middleware.ts`.

## Architectural Constraints

- **Package manager:** pnpm 12.30.1 (`packageManager` field in `package.json`); `pnpm-workspace.yaml` present.
- **TypeScript:** strict mode, `moduleResolution: "bundler"`, target ES2017, path alias `@/*` → repo root. TS compiler provided via aliased packages: `typescript` → `@typescript/typescript6@6.0.2`, `@typescript/native` → `typescript@7.1.2` (`package.json` devDependencies).
- **Cache Components:** `next.config.ts` enables `cacheComponents: true` — dynamic data access must follow Next.js 16 cache-component semantics (`"use cache"` / dynamic APIs) once data fetching is added.
- **No destructive DB ops** without approval; Drizzle schema and SQL migrations must stay synchronized (`CLAUDE.md` §6).
- **Scope exclusions** (`CLAUDE.md` §4): no billing, affiliate commission, developer API portal, or support UI. Header limited to My links, Settings, logout, theme toggle (+ read-only quota).
- **Threading/runtime:** single Node.js process (Next.js); no workers.

## Anti-Patterns

None observed in code (scaffold is clean). Watch for these mandated-by-CLAUDE.md prohibitions during implementation:
- Do not place business logic in components — keep it in typed server-only services/repositories.
- Do not install/configure Redis/BullMQ without approved justification.
- Do not fabricate provider (Adsterra/Google/Search.app) URLs or mock success states as live (`CLAUDE.md` §4, `docs/GSD-HANDOFF.md`).

## Error Handling

**Strategy:** None implemented. No route handlers, no try/catch beyond scaffold defaults.

## Cross-Cutting Concerns

**Logging:** None (Next.js default console output).
**Validation:** Zod 4 is specified in project docs but not yet installed.
**Authentication:** Better Auth ^1.7.31 is installed but unconfigured (no `auth.ts`, no route handlers, no DB adapter wiring).

---

*Architecture analysis: 2026-12-22*
