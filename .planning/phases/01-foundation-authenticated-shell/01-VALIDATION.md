---
phase: "01"
slug: "foundation-authenticated-shell"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-12-22"
---

# Phase 01 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 5.1.2 (unit/integration, jsdom + node environments) + Playwright 1.66.1 (E2E) — PRD-fixed, not yet installed |
| **Config file** | none — Wave 0 creates `vitest.config.ts` + `playwright.config.ts` |
| **Quick run command** | `pnpm exec vitest run` |
| **Full suite command** | `pnpm exec vitest run && pnpm exec playwright test` |
| **Estimated runtime** | not yet measured — set after Wave 0 installs the suite |
| **Integration prerequisite** | `docker compose up -d linkshortner-postgres` (integration tests target the dev Postgres container on host port 5433) |

---

## Sampling Rate

- **After every task commit:** Run `pnpm lint` + `pnpm exec tsc --noEmit` + the affected Vitest file
- **After every plan wave:** Run `pnpm exec vitest run`
- **Before `/gsd-verify-work`:** Full suite must be green (`pnpm exec vitest run && pnpm exec playwright test`)
- **Max feedback latency:** to be measured after Wave 0 (plan-checker flags delays above 30 s)

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

*Rows are added once PLAN.md files assign task IDs. The requirement → test mapping to carry into them is `01-RESEARCH.md` → `## Validation Architecture` → `Phase Requirements → Test Map`.*

---

## Wave 0 Requirements

- [ ] `pnpm add -D vitest@5.1.2 jsdom @vitejs/plugin-react @testing-library/react @testing-library/jest-dom @testing-library/user-event @playwright/test@1.66.1` — test framework install (flagged "too-new" by the research audit → human-verify checkpoint per RESEARCH.md Package Legitimacy Audit)
- [ ] `vitest.config.ts` — jsdom + node projects, `@` alias, jest-dom setup
- [ ] `playwright.config.ts` — `webServer` starting Next, `baseURL`
- [ ] `package.json` test scripts (`test`, `test:e2e`, `db:generate`, `db:migrate`)
- [ ] `tests/` + `e2e/` directories with the files named in the RESEARCH.md Phase Requirements → Test Map
- [ ] `.env` + `.env.example` — gitignored real env; example documents keys

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|

*None identified by research — RESEARCH.md's Phase Requirements → Test Map assigns an automated test to every Phase 1 requirement. Re-assess during planning.*

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency below the target set after Wave 0
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
