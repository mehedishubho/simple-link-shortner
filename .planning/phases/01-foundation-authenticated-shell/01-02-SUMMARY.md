---
phase: 01-foundation-authenticated-shell
plan: 02
subsystem: ui
tags: [shadcn, tailwindcss-4, next-themes, oklch, dark-mode, radix-ui, lucide, vitest-jsdom, theme-toggle]

# Dependency graph
requires:
  - phase: 01-foundation-authenticated-shell (plan 01)
    provides: "vitest.config.ts node project with @ alias + server-only alias, pinned dependency set (next-themes, @testing-library/*, jsdom, @vitejs/plugin-react pre-installed), live Postgres for the node test project"
provides:
  - "UI-SPEC OKLCH design tokens in :root/.dark with @custom-variant dark class strategy and --radius 0.75rem (app/globals.css)"
  - "Root layout mounting next-themes ThemeProvider (attribute=class, defaultTheme=system, enableSystem, disableTransitionOnChange) with suppressHydrationWarning and the brand title template"
  - "Seven vendored shadcn primitives (button/input/label/card/alert/tooltip/separator) + cn() in lib/utils.ts, importable from @/components/ui/*"
  - "ThemeToggle component (3-state cycle, D-16 order, mounted-safe, tooltip + aria-label per Copywriting Contract) exporting ThemeToggle and ORDER"
  - "jsdom Vitest project (plugin-react, tests/setup.ts with matchMedia + ResizeObserver polyfills, jest-dom) beside the untouched node project"
  - "Theme-mechanism proof: tests/components/theme-toggle.test.tsx (5 tests) covering cycle order, html.dark class, localStorage persistence and the system->light wrap"
affects: [01-03 (auth pages use Card/Input/Label/Alert), 01-04 (protected shell header uses Button/Tooltip + ThemeToggle), 01-05 (e2e theme persistence), phase-05 responsive pass]

# Actuals (#2632) — pairs with the plan's estimate to calibrate future estimates.
# Same estimateTokens scale (chars/4 over the realized diff), never a harness token count.
actuals:
  tokens: 33600    # chars/4 over 2708 insertions + 279 deletions across 19 files (~45 chars/line)
  tasks: 2
  commits: 3       # MEASURED: git rev-list --count 55c6867..HEAD (b5fd5c9 + 266cd5a + 1839660; docs commit lands after)

tech-stack:
  added: ["class-variance-authority@^0.7.1", "cn@^0.5.2", "lucide-react@^1.95.0 (pre-approved at plan 01-01 gate)", "radix-ui@^1.9.1 (unified Radix monorepo package)", "tw-animate-css@^1.5.0"]
  patterns: ["CSS-first Tailwind 4 tokens: @custom-variant dark after @import, @theme inline mapping, :root/.dark OKLCH blocks", "shadcn components vendored via CLI into components/ui with data-slot attributes, unified radix-ui imports", "useSyncExternalStore hydration-safe mounted check", "next-themes useTheme().setTheme cycle with aria-label/tooltip from the Copywriting Contract", "per-project vitest config: node project (env/server tests) + jsdom project (component tests)"]

key-files:
  created:
    - components.json
    - components/theme-provider.tsx
    - components/theme-toggle.tsx
    - components/ui/button.tsx
    - components/ui/input.tsx
    - components/ui/label.tsx
    - components/ui/card.tsx
    - components/ui/alert.tsx
    - components/ui/tooltip.tsx
    - components/ui/separator.tsx
    - lib/utils.ts
    - tests/setup.ts
    - tests/components/theme-toggle.test.tsx
  modified:
    - app/globals.css
    - app/layout.tsx
    - vitest.config.ts
    - package.json
    - pnpm-lock.yaml
    - AGENTS.md

key-decisions:
  - "shadcn CLI pinned to 3.8.5: @latest now resolves to the redesigned 4.24.1 CLI where -b selects a component library (base/radix/aria/ui-sdk) and -d applies the base-nova preset — that output would violate the UI-SPEC's new-york/neutral/Radix contract; 3.8.5 is the newest CLI with the plan's documented -b --base-color semantics (the 4.x CLI itself suggests a previous version for the old flags)"
  - "shadcn kept out of package.json (research contract: CLI-only) — the 3.8.5 init added it to devDependencies and an @import \"shadcn/tailwind.css\" to globals.css; both reverted (the import's contents — data-* variant aliases, no-scrollbar, accordion keyframes — are unused by the seven vendored components, verified by grep)"
  - "--popover/--secondary/--accent and foregrounds point at the card/muted values per the UI-SPEC hover rule (hover/selected never primary); sidebar-primary/-ring pointed at primary/ring so no colour outside the contract exists even in unused tokens"
  - "Theme-cycle tests follow the D-16 formula exactly (system->light first): the plan's tests 2-4 expectations were internally inconsistent with its own test 1/test 5/D-16/wrap assumption — corrected, documented as a plan defect"
  - "Mounted check uses useSyncExternalStore (server/hydration snapshot false, client snapshot true): behavior-identical to the classic useEffect setMounted pattern but satisfies eslint-config-next 16's react-hooks/set-state-in-effect rule"
  - "ThemeToggle accepts a provider prop (default true wraps TooltipProvider) so plan 05's shell can supply one global provider while the component stays testable standalone"

patterns-established:
  - "Elevation convention for all later components: shadow-sm plus a 1px border (UI-SPEC quiet elevation; a convention, not a utility class)"
  - "Component tests live in tests/components/*.test.tsx under the jsdom vitest project; env/server tests stay tests/**/*.test.ts under the node project"
  - "jsdom setup polyfills (matchMedia, ResizeObserver) live in tests/setup.ts — extend, do not inline per test"

requirements-completed: [SET-02]

# Coverage metadata (#1602) — drives deterministic UAT routing in verify-work.
coverage:
  - id: D1
    description: "Class-based dark mode wired: @custom-variant dark immediately after the imports, .dark token block, zero prefers-color-scheme blocks, zero hardcoded font-family (Pitfall 1 + Arial cleanup)"
    verification:
      - kind: other
        ref: "command: grep -c '@custom-variant dark' app/globals.css == 1; grep -c 'prefers-color-scheme' app/globals.css == 0; grep -c 'Arial' app/globals.css == 0"
        status: pass
    human_judgment: false
  - id: D2
    description: "UI-SPEC OKLCH token contract in :root and .dark (--radius 0.75rem, light/dark brand petrol-blue, popover/secondary/accent at card/muted)"
    requirement: SET-02
    verification:
      - kind: other
        ref: "command: grep -c 'oklch' app/globals.css == 62; grep -c -- '--radius: 0.75rem' == 1; grep -c -- '--background: oklch(0.97 0.005 230)' == 1; grep -c -- '--primary: oklch(0.72 0.08 228)' == 1"
        status: pass
    human_judgment: true
    rationale: "Values are copied verbatim from the UI-SPEC and grep-verified, but whether the rendered light/dark palette reads right on screen is visual judgment reserved for UAT (no visual test exists in Phase 1)"
  - id: D3
    description: "Root layout serves themed HTML: ThemeProvider (attribute=class, defaultTheme=system, enableSystem, disableTransitionOnChange), suppressHydrationWarning, brand title template, body token classes"
    verification:
      - kind: other
        ref: "command: grep -c 'suppressHydrationWarning' app/layout.tsx == 1; grep -c 'ThemeProvider' app/layout.tsx == 3; grep -c 'Create Next App' app/layout.tsx == 0"
        status: pass
      - kind: other
        ref: "command: dev server fetch of / -> next-themes inline script (document.documentElement) PRESENT in served HTML"
        status: pass
    human_judgment: true
    rationale: "The no-flash guarantee (D-17) and live OS-switch following (D-15) cannot be asserted from jsdom/grep — a human must observe first paint and an OS theme switch in a real browser (Plan 05's e2e covers persistence, not flash)"
  - id: D4
    description: "Seven shadcn primitives vendored under components/ui/ + cn() in lib/utils.ts, importable from @/components/ui/* and type-safe"
    verification:
      - kind: other
        ref: "command: for f in button input label card alert tooltip separator; test -f components/ui/$f.tsx; test -f lib/utils.ts; test -f components.json"
        status: pass
      - kind: other
        ref: "command: pnpm exec tsc --noEmit exit 0; pnpm lint exit 0"
        status: pass
    human_judgment: false
  - id: D5
    description: "ThemeToggle cycles light -> dark -> system per D-16, applies html.dark, persists to localStorage, wraps system -> light, and starts at the system default (D-15)"
    requirement: SET-02
    verification:
      - kind: unit
        ref: "tests/components/theme-toggle.test.tsx#ThemeToggle (5 tests, jsdom project)"
        status: pass
      - kind: other
        ref: "command: pnpm exec vitest run -> 9/9 (node 4 + jsdom 5) exit 0"
        status: pass
    human_judgment: false
  - id: D6
    description: "Toggle copy follows the Copywriting Contract: aria-label 'Theme: {mode}. Switch to {next}', tooltip 'Switch to {next}', icon reflects mode (Sun/Moon/Monitor)"
    verification:
      - kind: unit
        ref: "tests/components/theme-toggle.test.tsx#accessible-name assertions (toHaveAccessibleName /^Theme: .../ and /Switch to ...$/)"
        status: pass
    human_judgment: true
    rationale: "The strings are asserted in jsdom, but whether the icon visually reflects the mode and the tooltip feels right on hover is a browser visual check for UAT"

# Metrics
duration: 2h 42m
completed: 2026-12-23
status: complete
---

# Phase 01 Plan 02: Design System & Theme Shell Summary

**UI-SPEC OKLCH tokens with class-based dark mode, seven vendored shadcn primitives, next-themes provider in the root layout, and a 3-state theme toggle whose cycle, html.dark class and localStorage persistence are proven by a jsdom Vitest suite.**

## Performance

- **Duration:** 2h 42m
- **Started:** 2026-12-23T16:01:28Z
- **Completed:** 2026-12-23T18:44:22Z
- **Tasks:** 2 (Task 1 tracer + Task 2 TDD)
- **Files changed:** 19 (13 created, 6 modified)

## Accomplishments

- Design tokens rewritten to the UI-SPEC contract: 62 OKLCH values across `:root`/`.dark`, `--radius: 0.75rem`, `@custom-variant dark (&:is(.dark *))` as the only dark switch, scaffold's OS media-query block and Arial body font removed (Pitfall 1 closed).
- Root layout extended in place: `LayoutProps<"/">` and Geist variables kept, `suppressHydrationWarning` + `ThemeProvider` (class strategy, system default, no-transition) added, brand metadata template (`"%s — Simple Link Shortner"`) replacing the scaffold's.
- Seven shadcn primitives vendored (new-york / neutral / CSS variables in `components.json`), `cn()` in `lib/utils.ts`, imports resolvable from `@/components/ui/*` — tsc and lint clean.
- ThemeToggle with the exact D-16 cycle (`ORDER = ["light","dark","system"]`), `setTheme(next)`, Sun/Moon/Monitor icons, `aria-label`/tooltip from the Copywriting Contract, hydration-safe mounted check, and a `provider` prop for the plan 05 shell.
- New jsdom Vitest project beside the untouched node project; 5 component tests prove the system default, the cycle order, the `html.dark` class, localStorage persistence and the system→light wrap. Full suite 9/9.

## Task Commits

Each task was committed atomically:

1. **Task 1: Tokens + provider — the root layout serves themed HTML** - `b5fd5c9` (feat; tracer task — full `<verify>` run end-to-end: greps, vendored-file checks, served-HTML script assertion, tsc, lint)
2. **Task 2 RED: failing theme-toggle cycle tests** - `266cd5a` (test; 5/5 NOT OK, exit 1, evidence in `.gsd/tdd-evidence/01-02/red-record.json`)
3. **Task 2 GREEN: 3-state theme toggle** - `1839660` (feat; 5/5 pass, full suite 9/9, tsc + lint exit 0, evidence in `.gsd/tdd-evidence/01-02/green-record.json`)

**Plan metadata:** committed separately after this summary (docs commit; worktree mode → SUMMARY.md + REQUIREMENTS.md only).

TDD gate compliance: RED `test(01-02)` commit precedes GREEN `feat(01-02)` commit (1839660 descends from 266cd5a); RED failed intentionally — all 5 target tests failed on the planned behavior assertions (accessible-name query failures on a rendered DOM; direct AssertionError on the ORDER tuple), not on module resolution (the RED commit ships a deliberately hollow stub so imports/render succeed). REFACTOR: no separate commit — the `useSyncExternalStore` mounted-check landed inside GREEN while reaching the lint gate. The machine classifier (`gsd_run check tdd-red-evidence`) was unavailable in the executor shell; semantic inspection was performed manually per RED step 4 and both evidence records are preserved under `.gsd/tdd-evidence/01-02/` (self-ignored).

## Files Created/Modified

- `components.json` - shadcn config: new-york style, neutral base color, CSS variables, lucide icons
- `app/globals.css` - UI-SPEC OKLCH tokens (:root/.dark), @custom-variant dark, @theme inline mapping, radius scale; shadcn's base import dropped (unused)
- `app/layout.tsx` - ThemeProvider wrap, suppressHydrationWarning, body token classes, brand title template
- `components/theme-provider.tsx` - "use client" wrapper forwarding props to next-themes' ThemeProvider
- `components/theme-toggle.tsx` - 3-state cycle button; exports ThemeToggle + ORDER
- `components/ui/{button,input,label,card,alert,tooltip,separator}.tsx` - shadcn primitives vendored by the CLI (unified `radix-ui` imports)
- `lib/utils.ts` - `cn()` re-export
- `vitest.config.ts` - jsdom project (plugin-react, setup file) added beside the untouched node project
- `tests/setup.ts` - jest-dom matchers + matchMedia and ResizeObserver polyfills
- `tests/components/theme-toggle.test.tsx` - 5 jsdom tests for the theme mechanism
- `package.json` / `pnpm-lock.yaml` - shadcn-added deps (cva, cn, lucide-react, radix-ui, tw-animate-css); `shadcn` itself removed from devDependencies
- `AGENTS.md` - next dev's experimental.agentFeedback block committed (project-enabled feature; its own instruction is to commit it to keep the tree clean)

## Decisions Made

See `key-decisions` frontmatter. Notable:
- shadcn CLI pinned to 3.8.5 rather than `@latest` — the redesigned 4.x CLI cannot express the UI-SPEC's new-york/neutral/Radix configuration (`-b` became a component-library selector; `-d` applies the `base-nova` Base UI preset).
- Cycle-test expectations corrected to what the plan's own formula produces (`system→light→dark→system→light`); the plan's tests 2-4 chain contradicted its test 1, test 5, D-16 and the wrap edge-probe.
- `useSyncExternalStore` mounted check instead of the classic effect+setState pattern (identical SSR-identical placeholder behavior; required by the new `react-hooks/set-state-in-effect` lint rule).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] shadcn CLI redesign breaks the plan's init command**
- **Found during:** Task 1 (init)
- **Issue:** `pnpm dlx shadcn@latest init -y -b neutral -d` fails on the redesigned 4.24.1 CLI (`-b` now selects a component library, not the base color) and its defaults would generate Base UI components, violating the UI-SPEC's Radix/new-york/neutral contract. The 3.8.5 init also added `shadcn` to devDependencies and an `@import "shadcn/tailwind.css"` — the research contract forbids shadcn as a package.json dependency.
- **Fix:** Pinned the invocation to `shadcn@3.8.5` (newest CLI with `-b, --base-color` semantics; suggested by the 4.x CLI itself for legacy flags). Removed `shadcn` from devDependencies and dropped the import after verifying (grep) none of the seven vendored components reference its contents (data-* variant aliases, no-scrollbar, accordion keyframes).
- **Files modified:** package.json, pnpm-lock.yaml, app/globals.css (import line)
- **Verification:** init/add output matches the contract (`components.json` new-york/neutral/cssVariables); `pnpm exec tsc --noEmit`, `pnpm lint`, dev server build all green
- **Committed in:** b5fd5c9

**2. [Rule 1 - Bug] Plan's theme-cycle test expectations are internally inconsistent**
- **Found during:** Task 2 (GREEN iteration)
- **Issue:** With `ORDER = ["light","dark","system"]` and `next = ORDER[(i+1)%3]` (both the plan's), the first click from the D-15 initial state `system` yields **light** (the wrap). The plan's tests 2-4 instead expected system→dark→system→light, which contradicts the plan's own test 1 ("Theme: system … Switch to light"), test 5 (ORDER tuple), D-16 ("light → dark → system") and the edge-probe assumption ("wraps at its end (system → light)").
- **Fix:** Kept the component formula exactly as the plan/research specify; rewrote tests 2-4 to the corrected sequence system→light→dark→system→light, preserving every behavior the plan wanted proven (dark class on dark, localStorage persistence, wrap adjacency).
- **Files modified:** tests/components/theme-toggle.test.tsx
- **Verification:** 5/5 tests pass; the RED evidence (same test IDs failing on the stub) remains valid — failures were behavior-level, not expectation-dependent
- **Committed in:** 1839660

**3. [Rule 1 - Bug] useEffect mounted-check trips eslint react-hooks/set-state-in-effect**
- **Found during:** Task 2 (lint gate)
- **Issue:** The plan/research's literal `useEffect(() => setMounted(true), [])` pattern is rejected by eslint-config-next 16's new rule ("Calling setState synchronously within an effect can trigger cascading renders") — the project quality gate requires lint exit 0.
- **Fix:** Replaced with the behavior-identical `useSyncExternalStore` mounted check (server/hydration snapshot `false` → placeholder markup identical to SSR; client snapshot `true` → real button after hydration).
- **Files modified:** components/theme-toggle.tsx
- **Verification:** lint exit 0; 5/5 tests still pass; served HTML still hydration-safe (suppressHydrationWarning + placeholder)
- **Committed in:** 1839660

**4. [Rule 3 - Blocking] jsdom test environment gaps (cleanup + ResizeObserver)**
- **Found during:** Task 2 (GREEN iteration)
- **Issue:** (a) Vitest runs without `globals: true`, so RTL's automatic cleanup never registers — renders leaked across tests ("Found multiple elements with the role button"). (b) jsdom lacks `ResizeObserver`; Radix's tooltip PopperContent crashed during pointer movement, intermittently swallowing clicks.
- **Fix:** Explicit `afterEach(cleanup)` in the test file; `ResizeObserver` stub (and the pre-existing matchMedia mock) in `tests/setup.ts`.
- **Files modified:** tests/components/theme-toggle.test.tsx, tests/setup.ts
- **Verification:** deterministic 5/5 pass across repeated runs; no PopperContent errors in output
- **Committed in:** 1839660

---

**Total deviations:** 4 auto-fixed (3 Rule 1/plan-defect bugs, 2 Rule 3 blockers — counted once each)
**Impact on plan:** All fixes were required by toolchain realities (CLI redesign, new lint rule, jsdom gaps) or by the plan's own internal consistency (D-16 cycle); no scope creep — every plan deliverable shipped.

## Issues Encountered

- `gsd_run` is not on the executor's PATH in this worktree shell: the machine TDD-evidence classifier, the commit SDK, and the broken-windows ledger were not runnable. Substitutes: manual semantic RED inspection (records preserved in `.gsd/tdd-evidence/01-02/`, self-ignored), raw `git commit` with the same guard chain (cwd sentinel, branch allow-list, per-plan head ledger), and no `WINDOWS.md` append (ledger optional/best-effort per protocol).
- `vitest --reporter=tap --outputFile=...` did not write the TAP file in this setup; the stdout capture (which contains the full TAP report) is preserved as the evidence instead.
- `next typegen` had to run before the first tsc (fresh worktree lacks gitignored `.next/types` for `LayoutProps` — same known scaffold condition as plan 01-01's deviation 13).

## User Setup Required

None - no external service configuration required. A worktree-local `.env` was created from the tracked `.env.example` with a freshly generated `BETTER_AUTH_SECRET` (gitignored; not committed).

## Next Phase Readiness

- Plans 03-05 can import `Button`, `Input`, `Label`, `Card`, `Alert`, `Tooltip` (+ `TooltipProvider`/`TooltipTrigger`/`TooltipContent`), `Separator` from `@/components/ui/*`, `ThemeToggle`/`ORDER` from `@/components/theme-toggle`, and `ThemeProvider` from `@/components/theme-provider` (plan success criterion met).
- The dark-mode strategy is proven by an automated test before any page relies on it (Pitfall 1 closed); Pitfall 2 (hydration) is handled by `suppressHydrationWarning` + the mounted check.
- Plan 05 note: render `<ThemeToggle provider={false} />` inside a shell-level `TooltipProvider` (the component's `provider` prop) to share one Radix provider across icon buttons.
- The served `/` HTML was verified to contain the next-themes inline script; visual fidelity of the palette remains for UAT (see coverage D2/D3/D6).

## Self-Check: PASSED

All 13 created files exist on disk; commits `b5fd5c9`, `266cd5a`, `1839660` are ancestors of HEAD; working tree clean apart from gitignored artifacts (`.env`, `.next`, `.gsd/tdd-evidence/`); package pins unchanged (`next@16.5.3`, `drizzle-orm@1.0.0-rc.6`, `drizzle-kit@1.0.0-rc.6`, `better-auth@^1.7.31`, `tailwindcss@4.3.3`; `lucide-react` present).

---
*Phase: 01-foundation-authenticated-shell*
*Completed: 2026-12-23*
