---
last_mapped_commit: c11052f64722e52d9330de5c4547b589c6b60a45
last_mapped_at: 2026-12-22
---
# External Integrations

**Analysis Date:** 2026-12-22

## APIs & External Services

**None implemented.** No application-level external API calls exist in the codebase (`app/` contains only the Create Next App scaffold: `app/layout.tsx`, `app/page.tsx`, `app/globals.css`, `app/favicon.ico`).

**Planned / discovery-stage (do not implement without approval):**
- Adstree - ad-redirect provider. Its contract is an explicit open discovery item (`AGENTS.md`, `docs/OPEN-QUESTIONS.md` referenced from `AGENTS.md`). Never ship fake provider URLs or mock success states. Research official docs and wait for approval before coding redirect behavior.
- Google/Search.app APIs - explicitly "do not make assumptions" per `CLAUDE.md`; requires research and approval before any integration.

## Data Storage

**Databases:**
- PostgreSQL 19 (primary durable source of truth)
  - Provisioned by `docker-compose.yml` (`postgres:19-alpine`, host port 5433, db/user per compose file — development-only credentials, override in shared/production)
  - ORM: Drizzle ORM 1.0.0-rc.6 + drizzle-kit 1.0.0-rc.6
  - No schema, no `drizzle.config.ts`, no migrations exist yet

**File Storage:**
- None (local filesystem only; static assets in `public/`)

**Caching:**
- None in application code. Redis 8 container exists in `docker-compose.yml` (host port 6380, `noeviction` policy for future BullMQ), but Redis/BullMQ are DEFERRED by `CLAUDE.md` — do not wire them into the app without an approved requirement.

## Authentication & Identity

**Auth Provider (planned):**
- Better Auth ^1.7.31 (`better-auth` is in `package.json` dependencies)
  - Implementation: not yet present — no `auth.ts`, no route handlers, no adapter wired
  - Database adapter: Drizzle/PostgreSQL per `AGENTS.md` technical baseline
  - Approved skills to follow: `.agents/skills/better-auth-best-practices`, `.agents/skills/better-auth-security-best-practices`, `.agents/skills/create-auth`
- No other auth providers configured

## Monitoring & Observability

**Error Tracking:**
- None

**Logs:**
- Default Next.js console logging; no structured logging library

## CI/CD & Deployment

**Hosting:**
- Not configured (no Vercel/Docker/CI files in repo)

**CI Pipeline:**
- None

## Environment Configuration

**Required env vars (once integrations are wired):**
- `DATABASE_URL` - PostgreSQL connection (compose exposes host port 5433)
- `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` - Better Auth
- Zod-based env validation is planned (per `AGENTS.md`) but not implemented

**Secrets location:**
- No `.env` file exists yet (existence checked 2026-12-22). Never commit `.env` files per `CLAUDE.md`. `docker-compose.yml` contains development-only PostgreSQL credentials inline (explicitly flagged as DEVELOPMENT ONLY).

## Webhooks & Callbacks

**Incoming:**
- None

**Outgoing:**
- None

---

*Integration audit: 2026-12-22*
