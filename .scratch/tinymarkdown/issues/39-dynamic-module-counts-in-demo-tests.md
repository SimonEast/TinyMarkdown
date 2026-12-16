# Ticket #39: Replace Hardcoded Module Count Assertions in Demo Tests

- **Status:** ready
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
- [ ] All acceptance criteria verified
- [ ] Typecheck passes (`npm run typecheck`)
- [ ] Full test suite passes (`npx vitest run --no-color`)
- [ ] Bundle size check passes (`npm run size:check`)
- [ ] Fresh `/verify-simon` subagent returned `PASS`
