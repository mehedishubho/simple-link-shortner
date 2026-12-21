---
last_mapped_commit: c11052f64722e52d9330de5c4547b589c6b60a45
last_mapped_at: 2026-12-22
---
# Codebase Concerns

**Analysis Date:** 2026-12-22

> Context: The repository is a fresh Create Next App scaffold (only `app/layout.tsx`, `app/page.tsx`, `app/globals.css` exist as application code). Most "concerns" below are gaps between the documented architecture (`AGENTS.md`, `PRD.md`, `docs/GSD-HANDOFF.md`) and the actual code, plus tooling/config risks that will bite during the first implementation phases.

## Tech Debt

**Default scaffold homepage still in place:**
- Issue: `app/page.tsx` (69 lines) is the unmodified create-next-app marketing page with Next.js/Vercel links; `app/layout.tsx` still has `title: "Create Next App"` metadata.
- Files: `app/page.tsx`, `app/layout.tsx`
- Impact: No product functionality exists yet; anyone running the app sees placeholder content.
- Fix approach: Replace in the first UI phase; update metadata to the product name.

**Hardcoded development credentials in compose file:**
- Issue: `docker-compose.yml` contains inline `POSTGRES_USER`/`POSTGRES_PASSWORD` values (development-only, marked as such in a comment). The password is a trivial sequential value.
- Files: `docker-compose.yml`
- Impact: Low in dev, but the file is committed; if compose is ever reused for staging/prod the credential ships with it. Also sets a precedent of inline credentials.
- Fix approach: Keep dev values but move them to a `.env` consumed by compose (`env_file:`), keep `.env*` gitignored, and add a comment guard.

**Version-pinning anomalies in `package.json`:**
- Issue: TypeScript is installed via aliased packages (`typescript: "npm:@typescript/typescript6@6.0.2"` and `@typescript/native: "npm:typescript@7.1.2"`). Aliased TS versions can confuse tooling (ESLint parser, Next type generation, editors) that expect a real `typescript` package.
- Files: `package.json`, `pnpm-lock.yaml`
- Impact: Type-checking behavior may differ between CLI (`tsc` resolves the alias) and editors; two TypeScript majors are present simultaneously.
- Fix approach: Verify `pnpm lint`/`next build` and editor TS server agree; consolidate to a single pinned `typescript` version once Next 16.5.3 compatibility is confirmed.

**Release-candidate ORM pinned:**
- Issue: `drizzle-orm` and `drizzle-kit` are pinned to `1.0.0-rc.6` (pre-release).
- Files: `package.json`
- Impact: RC APIs may change before 1.0.0; migrations generated now may need regeneration on upgrade. Breaking changes can invalidate stored migration files.
- Fix approach: Pin exactly (already done), and re-run `drizzle-kit` checks on any upgrade; document the RC pin in migration docs.

**No database/auth code despite dependencies installed:**
- Issue: `better-auth`, `drizzle-orm`, `drizzle-kit`, `dotenv`, `tsx` are dependencies, but there is no `db/` or `src/` directory, no schema file, no migrations folder, no `drizzle.config.ts`, no auth config.
- Files: `package.json`, `docker-compose.yml`
- Impact: First database phase must create the entire data layer from scratch; compose services (Postgres on port 5433, Redis on 6380) exist but nothing connects to them.
- Fix approach: Expected — plan the first vertical slice to introduce `db/` schema + `drizzle.config.ts` + Better Auth setup together.

**Redis provisioned but deferred:**
- Issue: `docker-compose.yml` runs Redis (with `noeviction` for BullMQ) while `CLAUDE.md` explicitly defers Redis/BullMQ until justified.
- Files: `docker-compose.yml`, `CLAUDE.md`
- Impact: Harmless, but a running unused service can mislead agents into installing BullMQ early.
- Fix approach: Leave as-is, but note in plans that Redis is intentionally unused.

## Known Bugs

**Not detected.** No application logic exists beyond the scaffold page; no runtime code paths to exhibit bugs.

## Security Considerations

**No auth implemented yet:**
- Risk: The product (per `PRD.md`) is an authenticated link workspace; currently nothing gates any route.
- Files: `app/page.tsx` (public homepage), `package.json` (better-auth installed but unconfigured)
- Current mitigation: None needed yet — no sensitive endpoints exist.
- Recommendations: When auth lands, use the approved skills (`.agents/skills/better-auth-security-best-practices`), ensure redirect target validation for short links (open-redirect risk is the core domain hazard of a URL shortener), and keep `.env*` out of git (already gitignored).

**Redirect safety (future, domain-critical):**
- Risk: The core feature redirects users to stored destination URLs — the classic open-redirect/malware-abuse surface. `PRD.md`/`docs/OPEN-QUESTIONS.md` treat the Adstree provider contract as unresolved.
- Files: `docs/OPEN-QUESTIONS.md` (referenced by `AGENTS.md`), `PRD.md`
- Current mitigation: Process-level — `CLAUDE.md` forbids shipping fake provider URLs or guessing the Adstree contract.
- Recommendations: Before the redirect phase, decide on URL validation, blocklist/allowlist policy, and interstitial behavior; record as an ADR.

**Committed dev credentials:**
- Risk: See Tech Debt above — low severity, but review before any shared deployment.

## Performance Bottlenecks

**Not detected.** No runtime logic exists. Future watch items from the stack: short-code lookup must be an indexed unique lookup (Postgres via Drizzle), and `cacheComponents`/`partialPrefetching` are already enabled in `next.config.ts`.

## Fragile Areas

**Docs ↔ reality drift:**
- Files: `AGENTS.md`, `docs/`, `CLAUDE.md`
- Why fragile: `AGENTS.md` instructs agents to read `docs/ARCHITECTURE.md`, `docs/DATA-MODEL.md`, and `docs/OPEN-QUESTIONS.md` and references `docs/reference/dashboard-reference.webp` — none of these exist. `docs/` contains only `GSD-HANDOFF.md` and `docs/reference/dashboard-reference.png` (`.png`, not `.webp`).
- Safe modification: Either create the referenced docs or update `AGENTS.md` to point at `docs/GSD-HANDOFF.md` + `PRD.md`; fix the screenshot extension. Agents following `AGENTS.md` today will hit missing-file errors.
- Test coverage: N/A (documentation).

**Tool-assisted repo state:**
- Files: `.agents/`, `.claude/`, `.commandcode/`, `.opencode/`, `.zcode/`, `skills-lock.json`
- Why fragile: Multiple duplicated agent-tooling directories and a large uncommitted working tree (per git status: `AGENTS.md`, `README.md`, `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml` modified; many untracked dirs) sit on top of a single "Initial commit from Create Next App" commit. Work is entirely uncommitted.
- Safe modification: Commit the current state before starting implementation phases so phase diffs are reviewable.
- Test coverage: N/A.

## Scaling Limits

**Not applicable yet** — no traffic-handling code exists. The compose Postgres (port 5433) and Redis (port 6380) setup is local-dev only.

## Dependencies at Risk

**`next` 16.5.3 pinned exact:**
- Risk: Single-exact pin; `eslint-config-next` matches. Fine now, but any Next minor upgrade must be done deliberately.
- Impact: Low.
- Migration plan: Standard Next codemod path.

**`drizzle-orm` / `drizzle-kit` 1.0.0-rc.6:**
- Risk: Pre-release; see Tech Debt above.
- Migration plan: Watch 1.0.0 stable release; regenerate migrations if schema DSL changed.

**`better-auth` ^1.7.31 (caret range):**
- Risk: Caret range allows minor updates that may change auth schema/cookie behavior between lockfile regenerations.
- Impact: Session/schema drift in a security-sensitive area.
- Migration plan: Consider pinning exact once the auth schema is committed.

## Missing Critical Features

**Entire product surface not yet built** (expected for a scaffold, listed for planning clarity):
- Problem: No database schema/migrations, no Better Auth setup, no short-link CRUD, no redirect route (e.g., `proxy.ts` or catch-all route), no dashboard UI, no tests of any kind.
- Files: `app/` (only `page.tsx`, `layout.tsx`, `globals.css`), no `db/`, no `src/`, no `tests/`
- Blocks: Every PRD requirement.

**No test infrastructure:**
- Problem: No test runner, no Playwright config, no test scripts in `package.json` (`lint` is the only quality script). `CLAUDE.md` quality gates require unit/integration tests and Playwright UI tests.
- Blocks: Quality-gated execution phases cannot verify work.
- Fix approach: Early phase should add Vitest + Playwright configs matching `CLAUDE.md` gates.

**No CI pipeline:**
- Problem: No `.github/workflows/` or equivalent.
- Blocks: Automated lint/typecheck/test enforcement.

## Test Coverage Gaps

**Everything.** No test files or test configuration exist anywhere in the repo. Highest priority gap to close alongside the first implementation phase.

---

*Concerns audit: 2026-12-22*
