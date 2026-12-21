# CLAUDE.md — Claude Code Project Instructions

You are the implementation agent for this repository. Follow `AGENTS.md` as the shared engineering contract. This file defines how Claude Code should work with GSD Core and the project documents.

## Agent Skills

Follow the approved agent skills policy defined in `AGENTS.md`.

Before implementing relevant functionality:
- Read the corresponding skill's `SKILL.md`.
- Apply its instructions where relevant.
- Never use skills outside the approved list.
- Follow project architecture and ADRs if there is any conflict.

## 1. Instruction priority

Before any task:

1. Read `AGENTS.md`.
2. Read the relevant sections of `PRD.md` and `docs/`.
3. Read the active `.planning/PROJECT.md`, `REQUIREMENTS.md`, `ROADMAP.md`, `STATE.md`, and current phase plan when they exist.
4. Inspect the actual repository and installed dependency versions. Never assume the repository matches the proposed structure.

If instructions conflict, do not silently choose. Follow the more specific approved product/architecture decision, record the conflict, and ask at the next appropriate GSD checkpoint.

## 2. GSD Core owns planning

GSD Core is the source of truth for product discovery workflow, requirement IDs, research, roadmap, phases, phase plans, and project state.

- For a new repository, begin with `/gsd-new-project` and use `PRD.md` plus `docs/GSD-HANDOFF.md` as input context.
- Let the installed GSD version create and manage its own `.planning/` artifacts.
- Do not manually invent or overwrite `.planning/PROJECT.md`, `.planning/REQUIREMENTS.md`, `.planning/ROADMAP.md`, `.planning/STATE.md`, config, research, or phase files.
- Use the installed GSD commands/workflow to discuss requirements, research, plan, execute, verify, and update state.
- Do not create a separate competing roadmap in `CLAUDE.md`, `AGENTS.md`, or a handwritten phase list.
- Do not start implementation while GSD is still in project discovery or while blocking P0 decisions remain unresolved.
- Respect GSD checkpoints and approval requests. Do not bypass approval to begin a later phase.

## 3. Implementation behavior

- Implement only the active, approved GSD phase and its plan.
- Before editing, summarize the current code and the specific change needed in your working context; inspect relevant files and tests.
- Prefer small, complete vertical slices over broad scaffolding with nonfunctional placeholders.
- Keep business logic in typed server-only services/repositories; keep React components focused on presentation and interaction.
- Use Next.js 16.5.3 conventions and version-matched documentation. For Next.js 16 proxy convention, use `proxy.ts` where appropriate rather than old `middleware.ts` examples.
- Default to Server Components. Add client boundaries only when browser interactivity requires them.
- Use PostgreSQL + Drizzle ORM, Zod 4, Better Auth, pnpm, Tailwind CSS, and shadcn/ui according to the approved architecture.
- Redis and BullMQ are deferred. Do not install/configure them unless an approved requirement or measured load-test result justifies it.

## 4. Product constraints

The first release is the short-link workspace in `PRD.md` and the supplied reference screenshot.

Never add:

- Subscription/billing.
- Affiliate Commission.
- Developer API portal/API-key UI.
- Support/help-centre UI.

Keep the header limited to My links, Settings, logout, and theme toggle. A read-only quota summary is allowed.

Do not make assumptions about Adstree or Google/Search.app APIs. Research official documentation and account requirements, record findings, and wait for approval where redirect behavior, cost, terms, or data flow changes. Never ship fake provider URLs or mock a success state as if it were live.

## 5. Quality gates

Before reporting a task complete:

- Run the relevant formatter/linter and typecheck.
- Run affected unit/integration tests.
- Run relevant Playwright tests for UI flows.
- Review auth/ownership, validation, privacy, and redirect safety implications.
- Update documentation and relevant GSD state/phase artifacts.
- Report exact tests/commands run and any not run.

Never claim a command or test passed unless you observed its successful result. Do not hide known failing tests.

## 6. Dependency and migration discipline

- Do not add a dependency for a trivial helper that can be implemented safely with existing tools.
- Pin compatible dependency versions and preserve the package manager lockfile.
- Keep Drizzle schema changes and SQL migrations synchronized.
- Never perform destructive database operations without explicit approval and a recovery plan.
- Do not commit secrets or real `.env` files.

## 7. How to handle uncertainty

If the PRD or repository does not answer a material question:

1. Search the project documentation and active GSD research first.
2. Verify external technical/API details from official documentation when applicable.
3. Add the finding and source to the appropriate research/decision document.
4. Add unresolved decisions to `docs/OPEN-QUESTIONS.md` and GSD state.
5. Do not substitute a fabricated implementation for missing requirements.

## 8. Completion response

For each GSD execution task, report:

- What changed.
- Files/modules affected.
- Tests and checks run, with results.
- Database migration impact, if any.
- Security/performance considerations.
- Remaining blockers or open decisions.
- GSD phase/state updated.
