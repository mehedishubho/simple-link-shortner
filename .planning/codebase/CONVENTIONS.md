---
last_mapped_commit: c11052f64722e52d9330de5c4547b589c6b60a45
last_mapped_at: 2026-12-22
---
# Coding Conventions

**Analysis Date:** 2026-12-22

## Context

The codebase is currently a fresh Create Next App scaffold (`app/page.tsx`, `app/layout.tsx` only). Most conventions below are **contractual** — defined in `AGENTS.md` (shared engineering contract), `CLAUDE.md`, and `PRD.md` — and must be followed when new code is written. Where the scaffold is the only evidence, that is noted.

## Naming Patterns

**Files:**
- Next.js App Router convention: `page.tsx`, `layout.tsx`, route handlers as `route.ts` (see `app/`)
- Middleware uses the Next.js 16 name: `proxy.ts` (never `middleware.ts`) — per `AGENTS.md` section 4
- Feature modules use lowercase feature names: `features/auth`, `features/links`, `features/analytics`, `features/providers`, `features/settings` (`AGENTS.md` section 5)
- No source files exist yet beyond the scaffold; adopt kebab-case or domain terms matching the feature names above

**Functions:**
- React components: PascalCase (`export default function Home()` in `app/page.tsx`)
- Utilities/services: camelCase (no examples yet; default to camelCase)

**Variables:**
- camelCase for locals; UPPER_SNAKE for constants
- Font/config instances use camelCase objects (e.g., `geistSans`, `geistMono` in `app/layout.tsx`)

**Types:**
- Use TypeScript strict mode (`"strict": true` in `tsconfig.json`)
- Next.js framework types imported as `import type { Metadata } from "next"` (type-only imports, as in `app/layout.tsx`)
- Use the typed `LayoutProps<"/">` helper for layouts (Next 16 convention, `app/layout.tsx:20`)

## Code Style

**Formatting:**
- No Prettier/biome config detected. Default to existing file style: 2-space indent, double quotes, semicolons (matches scaffold files)
- Run `pnpm lint` before completing any task (script defined in `package.json`)

**Linting:**
- ESLint 9 flat config: `eslint.config.mjs`
- Extends `eslint-config-next/core-web-vitals` and `eslint-config-next/typescript`
- Global ignores: `.next/**`, `out/**`, `build/**`, `next-env.d.ts`
- No custom rules added yet; do not weaken the next config

**Type checking:**
- TypeScript strict mode, `noEmit`, `moduleResolution: "bundler"`, `isolatedModules` (`tsconfig.json`)
- Path alias: `@/*` maps to repo root (`tsconfig.json` `paths`)

## Import Organization

**Order (observed in scaffold):**
1. Framework/type imports (`import Image from "next/image"`, `import type { Metadata } from "next"`)
2. Third-party packages
3. Local CSS (`import "./globals.css"` in `app/layout.tsx`)
4. Relative/aliased (`@/...`) modules

**Path Aliases:**
- `@/*` → project root (`tsconfig.json`)

## Error Handling

**Patterns (contract from `AGENTS.md`):**
- Route handlers validate input (Zod 4 planned), call an authenticated application service, and serialize a stable result (`AGENTS.md` section 5)
- Redirect flow returns deliberate 404/410 outcomes for unknown, inactive, deleted, or expired links (`AGENTS.md` section 7)
- Accept only `http:`/`https:` destinations; normalize and validate on the server even if the client validates too
- Treat route params, search params, cookies, headers, and request bodies as untrusted input (`AGENTS.md` section 4)
- Transactions for atomic operations: quota check + link creation, click/unique-counter updates (`AGENTS.md` section 6)
- A proxy/route pre-check is not the authorization boundary — every server action, Route Handler, repository/service operation must authenticate and authorize independently

## Logging

**Framework:** None configured yet (no logging library in `package.json`).

**Patterns:**
- No console logging in scaffold files
- Do not persist raw IP addresses (`AGENTS.md` section 8); keep event metadata minimal

## Comments

**When to Comment:**
- Minimal comments in scaffold (`next.config.ts` has a single placeholder comment)
- Comment only non-obvious decisions; record material decisions in GSD research/decision docs instead (`CLAUDE.md` section 7)

**JSDoc/TSDoc:**
- Not used in scaffold; optional for exported service functions

## Function Design

**Size:** Prefer small, complete vertical slices over broad scaffolding with nonfunctional placeholders (`CLAUDE.md` section 3)

**Parameters:** Server actions/route handlers receive untrusted input and must validate before use

**Return Values:** Stable serialized results from route handlers; no raw DB rows leaking to client components

## Module Design

**Exports:**
- Components: default exports for pages/layouts (`app/page.tsx`, `app/layout.tsx`)
- Named exports for utility/service functions (convention to follow)

**Barrel Files:**
- None yet; do not create until a module needs one

## Layering Rules (Mandatory)

From `CLAUDE.md` / `AGENTS.md` sections 3-5:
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

From `CLAUDE.md` section 4 — never add: subscription/billing, affiliate commission, developer API portal/API-key UI, support/help-centre UI. Header limited to My links, Settings, logout, theme toggle (+ read-only quota summary). Redis/BullMQ deferred unless approved.

---

*Convention analysis: 2026-12-22*
