---
last_mapped_commit: c11052f64722e52d9330de5c4547b589c6b60a45
last_mapped_at: 2026-12-22
---
# Testing Patterns

**Analysis Date:** 2026-12-22

## Current State

**No tests exist yet.** The repository is a fresh Create Next App scaffold (`app/page.tsx`, `app/layout.tsx`) with no test runner installed, no test config files, and no test scripts in `package.json`. There are no `*.test.*` or `*.spec.*` files anywhere outside `node_modules`.

The sections below describe the **mandated testing contract** from `AGENTS.md` and `CLAUDE.md` that all new tests must follow.

## Test Framework (Contract)

**Runner:**
- Vitest — unit and integration tests (`AGENTS.md` section 3: "Vitest for unit/integration tests")
- Playwright — browser E2E tests (`AGENTS.md` section 3)
- Neither is installed in `package.json` yet; add them when the first test-bearing phase begins

**Assertion Library:**
- Vitest built-in `expect` (standard with Vitest)

**Run Commands (planned, not yet defined):**
```bash
pnpm lint                # ESLint (exists today: "lint": "eslint" in package.json)
pnpm tsc --noEmit        # Typecheck (strict mode; tsconfig.json)
pnpm vitest              # Unit/integration (to be added)
pnpm playwright test     # E2E (to be added)
```

Note: `package.json` currently has no `typecheck` or `test` scripts. Add them when introducing Vitest/Playwright.

## Test File Organization

**Location (recommended once tests exist):**
- Co-locate unit tests next to source: `foo.test.ts` beside `foo.ts`
- E2E tests in a top-level `e2e/` or `tests/` directory with `playwright.config.ts` at root
- No existing precedent; pick one and keep it consistent

**Naming:**
- `*.test.ts` / `*.test.tsx` for Vitest
- Playwright specs: `*.spec.ts`

## Test Structure

**Suite Organization (planned pattern):**
```typescript
import { describe, it, expect } from "vitest";

describe("createLink", () => {
  it("rejects non-http destinations", () => {
    expect(result.success).toBe(false);
  });
});
```

**Patterns:**
- Test behavior against the validation/redirect rules in `AGENTS.md` sections 6-8, not implementation details
- No setup/teardown pattern exists yet; use Vitest `beforeEach`/`afterEach` when DB fixtures are needed

## Mocking

**Framework:** Vitest `vi.mock` / `vi.fn` (planned).

**What to Mock:**
- External provider adapters (`features/providers`) — never hit real Adstree/provider APIs in tests
- Time/random for short-code generation (or assert on properties: uniqueness, charset, length)
- External HTTP in Playwright E2E via route interception where provider calls would occur

**What NOT to Mock:**
- Core link persistence logic — test against a real PostgreSQL instance (Docker Compose service exists in `docker-compose.yml`)
- Zod validation schemas — test them directly with real inputs

## Fixtures and Factories

**Test Data:**
- None exist yet. When added, prefer factory functions returning valid Drizzle row shapes over inline literals
- Environment for tests: use `.env.test` style vars; never commit real `.env` (`CLAUDE.md` section 6)

**Location:**
- Create `tests/fixtures/` or co-located `__fixtures__` when the first fixture appears

## Coverage

**Requirements:** None enforced. No coverage tooling configured.

**View Coverage (once Vitest added):**
```bash
pnpm vitest run --coverage
```

## Test Types

**Unit Tests:**
- Zod schemas, code generation, URL validation/normalization, provider adapters (mocked)
- Scope: pure functions and server-only services with mocked DB boundaries

**Integration Tests:**
- Drizzle repositories against real PostgreSQL (via `docker-compose.yml` service)
- Must cover transactional invariants from `AGENTS.md` section 6: unique short codes, quota check + link creation atomicity, click/unique-counter idempotency

**E2E Tests:**
- Playwright, mandated by `AGENTS.md` section 3 and `CLAUDE.md` section 5 ("Run relevant Playwright tests for UI flows")
- Cover: login, link creation, redirect outcomes (404/410 for unknown/inactive/expired), settings

## Mandatory Test Scenarios

From `AGENTS.md` section 12 ("At minimum, test:") and quality gates:
- URL validation (only `http:`/`https:` accepted; reject others)
- Redirect safety: active/deleted/expired status checks, 302/307 temporary redirects, deliberate 404/410 outcomes
- Auth/ownership on every server action and Route Handler
- Analytics click persistence correctness and idempotency
- Quota enforcement

## Quality Gates Before Reporting Complete

From `CLAUDE.md` section 5:
1. Run formatter/linter (`pnpm lint`) and typecheck
2. Run affected unit/integration tests
3. Run relevant Playwright tests for UI flows
4. Review auth/ownership, validation, privacy, redirect-safety implications
5. Report exact commands run and results — never claim a test passed unless its success was observed; never hide failing tests

---

*Testing analysis: 2026-12-22*
