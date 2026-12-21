---
last_mapped_commit: c11052f64722e52d9330de5c4547b589c6b60a45
last_mapped_at: 2026-12-22
---
# Codebase Structure

**Analysis Date:** 2026-12-22

## Directory Layout

```text
[project-root]/
├── app/                  # Next.js App Router (at repo root, no src/)
│   ├── favicon.ico
│   ├── globals.css       # Tailwind CSS v4 entry
│   ├── layout.tsx        # Root layout (fonts, html shell)
│   └── page.tsx          # Route "/" — default create-next-app placeholder
├── docs/                 # Project planning/handoff documentation
│   ├── GSD-HANDOFF.md    # Handoff context for GSD Core workflow
│   └── reference/
│       └── dashboard-reference.png  # UI reference screenshot
├── public/               # Static assets (scaffold SVGs)
├── .planning/codebase/   # GSD codebase maps (this document)
├── .claude/              # GSD Core installation (commands, agents, workflows)
├── .agents/skills/       # Shared agent skills (better-auth, drizzle, create-auth)
├── AGENTS.md             # Shared engineering contract
├── CLAUDE.md             # Claude Code execution rules
├── PRD.md                # Product requirements (420 lines)
├── docker-compose.yml    # Dev infra: Postgres 19 (5433), Redis 8 (6380)
├── eslint.config.mjs     # ESLint 9 flat config (eslint-config-next)
├── next.config.ts        # Next.js 16 config (cacheComponents, Turbopack)
├── package.json          # Scripts: dev, build, start, lint
├── pnpm-lock.yaml
├── pnpm-workspace.yaml
└── tsconfig.json         # Strict TS, alias @/* → repo root
```

## Directory Purposes

**`app/`:**
- Purpose: Next.js App Router routes and global UI shell
- Contains: Root layout, one page, global CSS, favicon
- Key files: `app/layout.tsx`, `app/page.tsx`

**`docs/`:**
- Purpose: Human-authored project documentation feeding the GSD workflow
- Contains: `GSD-HANDOFF.md` (source constraints, open blockers, workflow steps), `docs/reference/` (dashboard UI screenshot)
- Key files: `docs/GSD-HANDOFF.md`

**`public/`:**
- Purpose: Static assets served at `/`
- Contains: Default create-next-app SVGs (`next.svg`, `vercel.svg`, etc.)
- Generated: No; scaffold-owned

**`.claude/`, `.agents/`:**
- Purpose: Tooling — installed GSD Core workflows/commands and shared agent skills
- Contains: Not application code; do not modify during feature work

**`.planning/`:**
- Purpose: GSD-managed planning artifacts (PROJECT/REQUIREMENTS/ROADMAP/STATE, codebase maps)
- Contains: Currently only `codebase/`
- Generated/managed by GSD commands; not hand-edited

## Key File Locations

**Entry Points:**
- `app/layout.tsx`: Root layout — Geist fonts, `<html>`/`<body>` shell, metadata
- `app/page.tsx`: Route `/` — placeholder page (Server Component, to be replaced by the app home)
- `package.json` scripts: `pnpm dev`, `pnpm build`, `pnpm start`, `pnpm lint`

**Configuration:**
- `next.config.ts`: Turbopack Tailwind loader, `cacheComponents: true`, `partialPrefetching: true`
- `tsconfig.json`: strict, bundler resolution, path alias `@/*` → repo root
- `eslint.config.mjs`: ESLint 9 flat config with `eslint-config-next`
- `docker-compose.yml`: local Postgres 19 + Redis 8 (dev-only credentials, flagged in-file)

**Core Logic:**
- None yet — no `lib/`, `services/`, `db/`, `components/`, `drizzle.config.ts`, or auth files exist

**Testing:**
- None yet — no test runner config (Vitest + Playwright are specified in `docs/GSD-HANDOFF.md` but not installed)

## Naming Conventions

**Files:**
- Next.js App Router convention: `page.tsx`, `layout.tsx`, lowercase names
- Root configs in kebab-case or canonical names: `docker-compose.yml`, `eslint.config.mjs`, `next.config.ts`
- Docs in UPPERCASE: `PRD.md`, `AGENTS.md`, `GSD-HANDOFF.md`

**Directories:**
- lowercase: `app/`, `docs/`, `public/`

**Path alias:**
- `@/*` maps to the repository root (not `src/`) — import as `@/app/...`, `@/lib/...` once created

## Where to Add New Code

Per `CLAUDE.md` §3 (typed server-only services/repositories; presentational components; Next.js 16.5.3 conventions):

**New route/page:**
- `app/<route>/page.tsx` (+ `layout.tsx` only if needed); nested segments as folders

**New API route handler:**
- `app/api/<name>/route.ts`

**Proxy (redirect handling for short links):**
- `proxy.ts` at repo root (Next.js 16 convention — NOT `middleware.ts`)

**Business logic / services:**
- A typed, server-only module tree (e.g., `lib/services/`, `lib/repositories/`) — exact location to be fixed in the GSD phase plan; use `@/` alias imports

**Database:**
- Drizzle schema (e.g., `db/schema.ts` or `lib/db/schema.ts` per phase plan) + `drizzle.config.ts`; keep migrations in a `drizzle/` folder synchronized with schema changes

**Components (shared UI):**
- `components/` at root (shadcn/ui convention); client components marked `"use client"` only when browser interactivity requires

**Tests:**
- Vitest unit/integration alongside or in a `tests/` dir (to be decided by phase plan); Playwright specs for UI flows

## Special Directories

**`.claude/`:**
- Purpose: Installed GSD Core (commands, agents, workflows, templates)
- Generated: Yes (tooling install)
- Committed: Yes (untracked at snapshot time)

**`.agents/skills/`:**
- Purpose: Shared skill definitions (better-auth, drizzle, create-auth) referenced by `AGENTS.md` policy
- Committed: Yes (untracked at snapshot time)

**`node_modules/`, `.next/`, `tsconfig.tsbuildinfo`:**
- Generated build/dependency artifacts; not committed

---

*Structure analysis: 2026-12-22*
