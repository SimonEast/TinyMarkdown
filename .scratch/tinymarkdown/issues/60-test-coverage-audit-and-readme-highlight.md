# Ticket #60: Test Coverage Audit, Gap-Fill & README Highlight

- **Status:** ready
- **Type:** chore
- **Priority:** high
- **Review:** batch
- **Created:** 2026-12-16

## Executive Summary & Action Steps
Inspect real line, branch, and function test coverage across TinyMarkdown (`src/`), identify genuine uncovered edge cases or error paths across core engine, utils, presets, and all 24 syntax modules, add targeted unit/security tests to close meaningful gaps, and highlight TinyMarkdown's thorough test coverage in `README.md` (backed by verified live numbers).

## Scope & Acceptance Criteria
1. **Run Real Coverage Audit**:
   - Use Vitest's built-in V8 coverage (`@vitest/coverage-v8` if installed, or check `npx vitest run --coverage`; if `@vitest/coverage-v8` is missing, add it as a `devDependency` only — zero runtime impact).
   - Capture exact before/after coverage metrics (Statements, Branches, Functions, Lines) across `src/` and list the lowest-coverage files/branches in `## Changes made`.
   - Add `"test:coverage": "vitest run --coverage --no-color"` to `package.json` (and ensure `coverage/` is in `.gitignore`).
2. **Close Meaningful Coverage Gaps**:
   - Inspect uncovered branches and error paths in `src/engine.ts`, `src/utils.ts`, `src/internal/*.ts`, and `src/modules/*.ts`.
   - Add focused, high-signal unit and edge-case tests (no bloated or brittle tests) to raise overall `src/` line & branch coverage cleanly.
   - Zero production code regressions and `+0 B` impact on Core Engine (`847 B` gzip) and Presets Bundle (`6,206 B` gzip).
3. **Update `README.md`**:
   - Highlight **Thoroughly tested** as a headline feature in `README.md` (citing exact verified test count, security/XSS obfuscation suites, headless Chromium UI tests, CommonMark 0.31.2 conformance suite, and live coverage %).
4. **Verification Gates**:
   - `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage`, `npm run size:check` (`+0 B` Core Engine & Presets) all pass.

## Completion checklist (do not skip)
- [ ] All acceptance criteria verified
- [ ] Real coverage report run before and after gap-fill tests (metrics recorded in `## Changes made`)
- [ ] `README.md` updated with thorough test coverage feature highlight
- [ ] Typecheck passes (`npm run typecheck`)
- [ ] Full test suite passes (`npx vitest run --no-color`)
- [ ] Bundle size check passes (`npm run size:check`, `+0 B` Core Engine & Presets)
- [ ] Fresh `/verify-simon` subagent returned `PASS`
