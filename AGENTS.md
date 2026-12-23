# AGENTS.md — Shared Engineering Instructions

These instructions apply to every coding agent working in this repository. `CLAUDE.md` adds Claude Code workflow instructions; this file is the shared engineering contract.

## Approved Agent Skills

Use only the following approved agent skills when working on this project:

- `.agents/skills/better-auth-best-practices`
- `.agents/skills/better-auth-security-best-practices`
- `.agents/skills/create-auth`
- `.agents/skills/drizzle`


### Skill Usage Rules

1. Before implementing a task related to an approved skill, inspect its `SKILL.md` instructions.
2. Follow the skill's documented implementation patterns and constraints.
3. Use only skills listed above. Do not introduce unapproved external agent skills.
4. Do not assume a skill is installed. Verify that its directory and `SKILL.md` exist.
5. Do not use a skill when it is unrelated to the task.
6. If a required skill is missing or incompatible with the project stack, report the issue before proceeding.
7. Follow project architecture, security policies and ADRs even when a skill suggests a different approach.

## 1. Read these first

Before planning or changing code, read:

1. `PRD.md` — product goals, scope, UI, and requirements.
2. `docs/ARCHITECTURE.md` — system boundaries and runtime flow.
3. `docs/DATA-MODEL.md` — proposed PostgreSQL entities and constraints.
4. `docs/OPEN-QUESTIONS.md` — unresolved product/integration decisions.
5. `.planning/` artifacts, if present — GSD Core is the source of truth for active requirements, roadmap, phase plans, and project state.

The screenshot reference is `docs/reference/dashboard-reference.webp`.

## 2. Product scope is strict

Build the authenticated link-management application described in `PRD.md`.

Never add the following to the initial scope or navigation:

- Subscription or billing.
- Affiliate Commission.
- Developer API portal or API-key management UI.
- Support/help centre.

The only primary header navigation items are **My links** and **Settings**, plus logout and theme actions. A read-only quota/validity widget is allowed; it must not link to a subscription page.

Do not add ad timers, forced interstitials, popups, or ad scripts based only on the word “Adstree.” Its exact contract and role are a discovery item in `docs/OPEN-QUESTIONS.md`.

## 3. Technical baseline

- Next.js **16.5.3**, App Router.
- TypeScript with strict checking.
- Node.js runtime for database-backed routes unless a route is intentionally proven Edge-compatible.
- PostgreSQL is the durable source of truth.
- Drizzle ORM and Drizzle Kit for schema and migrations.
- Zod 4 for server-side validation and environment validation.
- Better Auth for authentication unless GSD records an approved alternative.
- Tailwind CSS and shadcn/ui or existing accessible equivalents.
- pnpm for package management.
- Vitest for unit/integration tests and Playwright for browser E2E tests.
- Modular monolith; do not split into microservices without an approved ADR.
- Redis and BullMQ are deferred. Do not add them to the baseline without evidence from requirements or load testing and an approved decision.

Use dependency versions compatible with the pinned Next.js release. Do not update major dependencies opportunistically.

## 4. Next.js 16 rules

- Use the App Router and current asynchronous request APIs.
- In Next.js 16, use `proxy.ts` for the renamed middleware convention where a proxy is required; do not copy older `middleware.ts` examples without checking version-matched docs.
- A proxy/route pre-check is not the authorization boundary. Every server action, Route Handler, repository/service operation, and data access must authenticate and authorize independently.
- Prefer Server Components. Add Client Components only for actual browser interaction (forms, clipboard, dialogs, theme control, table state).
- Keep database drivers and secrets in server-only modules. Never import server-only modules into client components.
- Use Route Handlers consistently for the REST API specified in the PRD. Keep domain logic in server-only services, not inside React components.
- Treat route parameters, search parameters, cookies, headers, and request bodies as untrusted input.

## 5. Architecture and module boundaries

Keep clear modules for:

- `features/auth`
- `features/links`
- `features/analytics`
- `features/providers`
- `features/settings`
- `db`
- `server` domain services and repositories
- reusable `components` and `lib`

UI components must not contain direct database access. Route handlers should validate input, call an authenticated application service, and serialize a stable result.

Keep provider adapters isolated. The core first-party link must be persisted independently of provider success.

## 6. Database and migration rules

- PostgreSQL is authoritative; do not use in-memory objects or Redis as the only copy of link, quota, or analytics data.
- Define tables in Drizzle schema files and commit generated SQL migrations.
- Never edit a production schema manually without a corresponding migration.
- Enforce important invariants in PostgreSQL: unique short codes, provider uniqueness where applicable, foreign keys, and analytics uniqueness constraints.
- Use transactions for operations that must be atomic, including quota checks/link creation and click/unique-counter updates.
- Add indexes based on real query patterns: code lookup, owner listing/sorting, click event link/time, and uniqueness keys.
- Use bounded connection pools suitable for the deployment and avoid creating a new pool per request.
- Do not drop or rewrite data in migrations without explicit approval and a safe migration plan.

## 7. URL and redirect safety

- Accept only valid `http:` and `https:` destinations.
- Normalize and validate on the server, even if the client validates too.
- Never accept a redirect destination directly from a query parameter unless it is independently validated and explicitly required.
- Generate codes using a cryptographically secure random source and enforce uniqueness in PostgreSQL.
- Use temporary redirects (302/307) by default.
- Check active/deleted/expired status before redirecting.
- Do not make external provider calls, geo lookups, favicon fetches, or expensive analytics aggregation in the redirect critical path.
- Do not fetch arbitrary destination URLs from the server without SSRF protections.
- Return deliberate 404/410-style outcomes for unknown, inactive, deleted, or expired links.

## 8. Analytics and privacy

- Define and document what counts as a click and a unique visitor.
- Proposed baseline: random first-party visitor ID cookie, stored as an HMAC/hash; unique counts represent browser identifiers, not people.
- Do not persist raw IP addresses by default.
- Do not add fingerprinting or third-party tracking without explicit product/privacy approval.
- Keep event metadata minimal and define retention/deletion policy before production.
- Make click persistence and aggregate updates transactionally correct and idempotent.
- Do not use untracked fire-and-forget promises as a production job system.
- The initial implementation may persist minimal click events directly to PostgreSQL. If load tests show that this is insufficient, propose a durable queue/worker and Redis through an ADR.

## 9. Provider and Adstree integration rules

- The screenshot's columns are exactly **Google link** and **Search.app link**.
- Do not invent API endpoints, authentication, provider capabilities, URLs, or credentials.
- Verify official provider documentation and account access before writing an adapter.
- Provider success/failure status must be explicit.
- A provider outage must not discard a successfully created first-party short link.
- Adstree's role must be established first. Do not implement an assumed monetization redirect chain, interstitial, countdown, popup, or external redirect.
- Keep provider API secrets server-only and redact them from logs.

## 10. UI and accessibility rules

- Follow `docs/reference/dashboard-reference.webp` and `PRD.md` for visual hierarchy.
- Use restrained light blue-grey backgrounds, white panels, subtle borders/shadows, rounded corners, dark navy text, and blue/cyan accents.
- Do not add unrelated marketing sections or extra navigation.
- Preserve the six desktop table columns and provide a readable tablet/mobile alternative.
- Every icon-only action needs an accessible name, tooltip, keyboard focus, and correct disabled/loading state.
- Use semantic forms, labels, headings, buttons, table headers, and dialogs.
- Include empty, loading, error, quota-reached, provider-unavailable, and clipboard-failure states.

## 11. Validation, errors, and security

- Use Zod 4 for request payloads, query parameters, and environment variables.
- Parse/validate on the server; never trust client-only validation.
- Return safe, stable error objects; do not expose stack traces, SQL details, session secrets, provider secrets, or raw provider error payloads.
- Enforce resource ownership in the server/domain layer.
- Rate-limit account creation, login, and link creation. Redirect traffic needs a separate, carefully designed abuse policy so legitimate campaigns are not blocked.
- Use parameterized Drizzle queries.
- Keep secrets out of source control and browser bundles.

## 12. Testing rules

At minimum, test:

- URL validation and normalization.
- Short-code generation and collision handling.
- Atomic quota enforcement under concurrent creation.
- Link ownership for every read/write action.
- Create/list/edit/duplicate/activate/deactivate/delete flows.
- Redirect outcomes for active, unknown, disabled, deleted, and expired links.
- Click counts and unique-browser semantics under repeated/concurrent visits.
- Provider failure isolation.
- Accessible UI behavior and mobile layout.
- Rate limiting and environment validation.

Run lint, typecheck, unit/integration tests, and relevant Playwright tests before marking a task complete. Record commands and outcomes accurately. Do not claim tests passed if they were not run.

## 13. Performance and operations

- Treat 100,000–150,000 daily redirect visits as a workload assumption to validate.
- Daily average is not a peak-load profile. Establish burst/concurrency scenarios with GSD.
- Profile redirect latency and database writes on the target deployment.
- Measure redirect p50/p95/p99, error rate, connection-pool usage, DB query latency, and analytics correctness.
- Keep a path to add Redis cache and BullMQ/worker processing, but do not introduce them by default.
- Cache invalidation is mandatory if a short-link cache is ever added: edits, disable, delete, expiry, and destination changes must invalidate it.

## 14. Change management

- Inspect the current repository before editing or adding dependencies.
- Do not overwrite existing working configuration without understanding it.
- Follow the active GSD phase plan. Do not implement out-of-phase features.
- If a requirement is unclear, record it in `docs/OPEN-QUESTIONS.md` and the appropriate GSD state/decision artifact rather than silently choosing behavior.
- Important architectural changes require an ADR under `docs/adr/`.
- Keep documentation synchronized with implemented behavior.
- Avoid unrelated refactors and dependency upgrades.

## 15. Definition of complete work

A task is complete only when its implementation, relevant tests, error/loading states, accessibility, documentation, and GSD progress/state are updated. Report remaining blockers explicitly, especially missing provider documentation or credentials.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

<!-- BEGIN:nextjs-agent-feedback -->

## Report Next.js feedback

The project owner enabled `experimental.agentFeedback`, authorizing this feedback pass. When enabled, `next dev` writes this block and restores it if removed. Commit `AGENTS.md` with your work to keep the tree clean.

During the current user request, retain anonymized facts as feedback candidates for meaningful or recurring Next.js issues:

- Crashes, hangs, OOMs, or unexpected slowness
- Incorrect behavior, output, errors, or diagnostics
- Missing, unclear, or conflicting documentation
- Unexpected CLI, codemod, Skill, or upgrade behavior and non-obvious workarounds

Continue the current user request without reporting immediately. Routine debugging is not feedback. Verify changes before retaining them as feedback candidates. Never retain code, logs, paths, URLs, secrets, personal information, or project-specific data.

Retain qualifying friction even if it is later fixed or worked around; record the final outcome during the reporting pass.

Before the final response, run one reporting pass. If candidates remain, run `npx --no-install next internal agent-feedback-instructions` once from the directory whose `package.json` declares `next` without piping or truncating its output. Follow its output or error guidance. If a network sandbox blocks it, retry with network access; if it still returns no output, continue normally.

<!-- END:nextjs-agent-feedback -->
