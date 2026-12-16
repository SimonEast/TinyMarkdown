# Ticket #39: Replace Hardcoded Module Count Assertions in Demo Tests

- **Status:** resolved
- **Type:** task
- **Priority:** medium
- **Review:** auto
- **Created:** 2026-12-16

## Goal
Eliminate hardcoded module-count magic numbers in `demo/tests/` (such as `expect(...).toHaveLength(19)` in `demo/tests/app-check.test.ts` and any similar assertions in `demo/tests/modules-registry.test.ts` or `demo/tests/ui.test.ts`) by deriving expected counts dynamically from the live exported module list / registry so parallel module tickets never collide on a hardcoded number.

## Acceptance Criteria
1. Audit all files under `demo/tests/` for hardcoded module counts (e.g., `17`, `18`, `19`).
2. Replace hardcoded module counts with dynamic assertions comparing the demo registry / UI module cards against the actual exported modules from `src/index.ts` (or `demo/modules.ts` + a check that every module exported in `src/modules/` is accounted for) so missing or unregistered modules still fail the test loudly.
3. All tests pass (`npm run typecheck`, `npx vitest run --no-color`, `npm run size:check`).
4. Zero impact on `dist/` bundle sizes.

## Completion checklist (do not skip)
- [x] All acceptance criteria verified
- [x] Typecheck passes (`npm run typecheck`)
- [x] Full test suite passes (`npx vitest run --no-color`)
- [x] Bundle size check passes (`npm run size:check`)
- [x] Fresh `/verify-simon` subagent returned `PASS`

## Changes made 2026-12-16
- Added `demo/tests/helpers.ts` exporting `getExpectedModuleIds()`, which derives the sorted list of expected module IDs directly from `src/modules/*.ts` (excluding `.d.ts` files and subdirectories such as `tests/`).
- Updated `demo/tests/app-check.test.ts` to derive `allModules` from `getDiscoveredModules()` instead of manually importing every module and asserting `toHaveLength(19)`, and asserted exact sorted set equality against `getExpectedModuleIds()`.
- Updated `demo/tests/modules-registry.test.ts` to remove the hardcoded `EXPECTED_MODULE_IDS` array and stale `'all 18 exported modules'` test title, asserting exact sorted set equality between `getDiscoveredModules()` and `getExpectedModuleIds()`.
- Updated `demo/tests/ui.test.ts` to add a dynamic headless-browser assertion verifying that `.mod-item input[data-module-id]` cards rendered in the DOM match `getExpectedModuleIds()` 1-to-1.
- Audited `demo/tests/inspector.test.ts` (no hardcoded module counts present).

## Steps to verify
1. Run `npm run typecheck`, `npx vitest run --no-color`, and `npm run size:check` in the worktree; confirm all 23 test files (897 tests) and all bundle size budgets pass with zero `dist/` changes.
2. Confirm no hardcoded module-count assertions remain under `demo/tests/` (`grep -rnE '\b(17|18|19)\b' demo/tests/`).
3. Negative edge case: temporarily create an empty file `src/modules/__tmp_unregistered.ts`, run `npx vitest run --no-color demo/tests/modules-registry.test.ts demo/tests/app-check.test.ts demo/tests/ui.test.ts`, and verify all three suites fail loudly showing `"__tmp_unregistered"` missing from the discovered/rendered module list. Remove the temporary file and re-run to confirm green.

## Verification brake
*(Pending fresh `/verify-simon` subagent run — handed back to parent Overseer.)*

## Code improvement opportunities
- `tsconfig.json` currently includes only `src/**/*` and excludes `demo/`, so `npm run typecheck` does not typecheck `demo/` or `demo/tests/`. Adding a separate `tsconfig.demo.json` (or `typecheck:demo` script) would catch type drift in demo code and test helpers during CI.
- `demo/modules-registry.ts` still maintains a manual `FACTORY_MODULES` set (`htmlWhitelist`, `autolink`) and `FRIENDLY_NAMES` map. A convention or metadata export on factory modules could let `getDiscoveredModules()` discover new factory modules automatically without editing `demo/modules-registry.ts`.


### Verification Result (2026-12-16)
- **Verdict:** PASS (fresh `/verify-simon` subagent `c_19c31c86b9a17ea2`; 23/23 test files, 897/897 tests including 7 headless Chrome UI tests; `npm run size:check` PASS with 0 B dist impact).
