# GShort-style Link Management App

A Next.js 16.5.3 + PostgreSQL link-shortening and link-management application based on `docs/reference/dashboard-reference.png`.

## Agent Skills

This project maintains approved AI coding agent skills under:

`.agents/skills/`

See `AGENTS.md` for the approved skill list and usage policies.

## Start here

1. Read `PRD.md` for the product requirements.
2. Read `AGENTS.md` for rules shared by coding agents.
3. Read `CLAUDE.md` for Claude Code and GSD workflow instructions.
4. Read `docs/GSD-HANDOFF.md` and `docs/OPEN-QUESTIONS.md`.
5. Start GSD Core with `/gsd-new-project`; use the PRD and handoff as the project context.

GSD Core should create and own `.planning/` artifacts, including the project definition, requirements, roadmap, state, research, and phase plans. Those artifacts are intentionally not pre-created here.

## Proposed stack

- Next.js 16.5.3 App Router
- TypeScript
- PostgreSQL
- Drizzle ORM + Drizzle Kit
- Zod 4
- Better Auth
- Tailwind CSS + shadcn/ui
- pnpm
- Vitest + Playwright

Redis and BullMQ are intentionally deferred from the initial baseline. Add them only after approved requirements or measured performance needs justify them.

## Local development setup (after GSD approves the scaffold)

The following is the intended setup sequence. Exact package scripts should be created and verified during the initial implementation phase.

```bash
pnpm install
cp .env.example .env.local
# Fill in the local PostgreSQL connection and strong application secrets.
pnpm db:generate
pnpm db:migrate
pnpm dev
```

The project should provide and document scripts equivalent to:

- `dev` — start Next.js development server.
- `build` — production build.
- `start` — production server.
- `lint` — lint the codebase.
- `typecheck` — TypeScript check.
- `test` — unit/integration tests.
- `test:e2e` — Playwright end-to-end tests.
- `db:generate` — generate Drizzle migrations.
- `db:migrate` — apply migrations.
- `db:studio` — optional Drizzle Studio workflow.

Do not assume these scripts exist until they are added to `package.json`.

## Environment variables

See `.env.example`. Do not commit `.env.local` or real secrets.

## Important product constraints

- No Subscription, Affiliate Commission, Developer API, or Support sections.
- The screenshot's Google link and Search.app link columns are required UI, but actual provider APIs must be verified before integration.
- Adstree's role is unresolved. Do not invent an ad redirect/interstitial flow.
- PostgreSQL is the source of truth. Redis/queues are deferred.
- The 100,000–150,000 daily visit target must be verified through burst/load testing before production capacity is approved.

## Reference materials

- Screenshot: `docs/reference/dashboard-reference.webp`
- Product requirements: `PRD.md`
- Architecture: `docs/ARCHITECTURE.md`
- Data model: `docs/DATA-MODEL.md`
- Open decisions: `docs/OPEN-QUESTIONS.md`
- GSD handoff: `docs/GSD-HANDOFF.md`
