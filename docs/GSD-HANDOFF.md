# GSD Core Project Handoff

This file gives GSD Core the intended starting context. GSD remains responsible for turning this into a researched, approved roadmap.

## Project goal

Build an authenticated link-shortening and link-management application based on `PRD.md` and `docs/reference/dashboard-reference.webp`.

## Source documents

- `PRD.md` — user goals, scope, UI details, functional and non-functional requirements.
- `AGENTS.md` — shared engineering rules.
- `CLAUDE.md` — Claude Code execution workflow.
- `docs/ARCHITECTURE.md` — proposed modular-monolith architecture.
- `docs/DATA-MODEL.md` — conceptual schema proposal.
- `docs/OPEN-QUESTIONS.md` — product and technical uncertainties.
- `docs/ACCEPTANCE-CRITERIA.md` — testable release checklist.
- `docs/adr/` — initial architecture decision records.

## Fixed starting constraints

- Next.js 16.5.3 App Router.
- TypeScript.
- PostgreSQL.
- Drizzle ORM + Drizzle Kit.
- Zod 4.
- Better Auth candidate (verify exact version/configuration).
- Tailwind CSS + shadcn/ui or existing accessible equivalents.
- pnpm.
- Vitest + Playwright.
- Modular monolith.
- Redis and BullMQ deferred until requirements or measurements justify them.
- No Subscription, Affiliate Commission, Developer API, or Support sections.

## Known traffic assumption

The expected workload discussed is 100,000–150,000 short-link visits/day, likely with social/Facebook spikes. Treat this as a design target to validate, not a server-sizing answer. Calculate average rate, then research/define burst and concurrency assumptions. Require load tests before production capacity is approved.

## Key discovery blockers

1. Confirm whether “Adstree” means Adsterra. Adsterra's official guide describes Smart Direct Link as an ad-monetization URL that routes visitors to advertising offers; verify account ownership, API capability, and the intended redirect chain before implementation.
2. Meaning and generation contract for the Google link and Search.app link columns.
3. Whether the first-party redirect is direct or passes through an approved ad/monetization provider.
4. Hostname strategy: same domain or separate short domain.
5. Registration/email verification policy.
6. Whether the app creates a first-party short URL, only provider-specific URLs, or a first-party wrapper around an Adsterra/other provider link.
7. Advanced options for v1.
8. Unique visitor definition and analytics retention/privacy.
9. Quota/entitlement rules.

See `docs/OPEN-QUESTIONS.md` for the full list.

## GSD workflow

1. Inspect the repository and current installed GSD Core version.
2. Run `/gsd-new-project`.
3. Use `PRD.md` and this handoff as the project vision and requirements context.
4. Research technical and product uncertainties using official sources and the available Adstree/provider account documentation.
5. Generate GSD-managed `.planning/PROJECT.md`, `.planning/REQUIREMENTS.md`, `.planning/ROADMAP.md`, `.planning/STATE.md`, config, research, and phase plans using the installed GSD version.
6. Convert PRD requirements into traceable requirement IDs and identify which are P0/P1/deferred.
7. Present blocking questions and proposed decisions before implementation.
8. Propose a phased roadmap with explicit exit criteria and testing.
9. Wait for the user's normal GSD approval checkpoint before executing the first phase.

Do not hand-write a competing roadmap in this repository. Do not pre-create GSD's own planning artifacts in this pack.

## Suggested first planning outcome

The first GSD planning session should produce:

- A validated v1 scope.
- A requirements set with IDs and priorities.
- Research findings for stack/auth/provider/Adstree/redirect/security/performance.
- Approved architecture decisions.
- A phased roadmap and phase verification strategy.
- A list of items explicitly deferred beyond v1.
