# Ticket #60: Test Coverage Audit, Gap-Fill & README Highlight

- **Status:** ready-for-review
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
- [x] All acceptance criteria verified
- [x] Real coverage report run before and after gap-fill tests (metrics recorded in `## Changes made`)
- [x] `README.md` updated with thorough test coverage feature highlight
- [x] Typecheck passes (`npm run typecheck`)
- [x] Full test suite passes (`npx vitest run --no-color`)
- [x] Bundle size check passes (`npm run size:check`, `+0 B` Core Engine & Presets)
- [x] Fresh `/verify-simon` subagent returned `PASS`

## Changes made [2026-12-16]
- **Vitest V8 coverage setup (zero runtime impact)**:
  - Installed `@vitest/coverage-v8` (`^5.1.2`, resolved `5.1.2` matching `vitest@5.1.2`) as a `devDependency` in `package.json` / `package-lock.json`.
  - Created `vitest.config.ts` configuring V8 coverage over `src/**/*.ts` (excluding `src/**/tests/**`) and clean non-TTY reporter mode under `--no-color` / `CI`.
  - Added `"test:coverage": "vitest run --coverage --no-color"` to `package.json` and `coverage/` to `.gitignore`.
- **Before / After Coverage Metrics (`src/`)**:
  - **Before (baseline, 31 test files, 1,641 tests):** Statements `97.33%` | Branches `92.82%` | Functions `98.20%` | Lines `98.29%`
    - Lowest-coverage files/branches at baseline:
      - `src/modules/footnotes.ts`: `89.28%` Stmts / `72.97%` Branch / `83.33%` Funcs / `91.35%` Lines (`flushP`, blank-line-separated indented continuations, trailing paragraph lines, non-`p` flush)
      - `src/utils.ts`: `93.75%` Stmts / `80.00%` Branch / `80.00%` Funcs / `93.33%` Lines (`formatTitleAttr` had 0 tests)
      - `src/modules/indentedCodeBlocks.ts`: `93.93%` Stmts / `86.20%` Branch / `100%` Funcs / `95.16%` Lines (defensive blank-line trim & code-to-paragraph transitions)
      - `src/modules/htmlEntities.ts`: `95.45%` Stmts / `88.23%` Branch / `100%` Funcs / `97.22%` Lines (defensive `resolveEntity` fallthrough on line 87)
      - `src/modules/referenceLinks.ts`: `95.14%` Stmts / `89.47%` Branch / `100%` Funcs / `97.96%` Lines (escaped angle/bare destinations, escaped title quotes, nested `<a>` guard, invalid/unclosed second brackets)
      - `src/modules/htmlUnrestricted.ts`: `98.30%` Stmts / `91.08%` Branch / `100%` Funcs / `99.36%` Lines (`nextSentinel` advance after earlier `inlineCode` sentinel)
      - `src/modules/headerlessTables.ts`: `97.95%` Stmts / `91.89%` Branch / `100%` Funcs / `97.77%` Lines (Pattern 2 mismatch & ragged body rows)
      - `src/internal/inlineLinkParser.ts`: `96.03%` Stmts / `92.15%` Branch / `100%` Funcs / `98.23%` Lines (`> 32` nested parens, `> 1` nested bracket level, unclosed/invalid destinations & titles)
  - **After (32 test files, 1,708 tests, +67 targeted tests, 0 production code edits):** Statements `98.84%` (`+1.51%`) | Branches `95.37%` (`+2.55%`) | Functions `100%` (`+1.80%`) | Lines `99.36%` (`+1.07%`)
    - Key file improvements: `src/utils.ts` → `100%` all metrics; `src/engine.ts` → `100%` Stmts/Funcs/Lines & `96.87%` Branch; `src/internal/inlineLinkParser.ts` → `100%` Stmts/Funcs/Lines & `96.07%` Branch; `src/modules/footnotes.ts` → `98.80%` Stmts / `91.89%` Branch / `100%` Funcs / `98.76%` Lines; `src/modules/referenceLinks.ts` → `98.50%` Stmts / `94.73%` Branch / `100%` Funcs / `100%` Lines; `src/modules/headings.ts` → `100%` Branch/Funcs/Lines; `src/modules/typography.ts` → `100%` all metrics; `src/modules/headerlessTables.ts` → `97.29%` Branch; `src/modules/htmlUnrestricted.ts` → `100%` Lines.
- **Targeted Tests Added (using `test.each` tables per `testing.md`)**:
  - Created `src/tests/utils.test.ts` (31 tests covering `escapeHtml`, `escapeAttr`, `isEscaped`, `isSafeUrl`, and `formatTitleAttr`).
  - Hardened `src/modules/tests/emphasis.test.ts` O(N) ReDoS stress tests with JIT warm-up and coverage-aware timing ceilings (`250ms` under V8 coverage instrumentation via `VITEST_COVERAGE=1` in `vitest.config.ts`, `50ms` uninstrumented for raw delimiter runs, `100ms` uninstrumented for the 10,000-link cross-scope test) so `npm run test:coverage` and parallel runs pass reliably without losing O(N) protection.
  - Added edge-case tests in `src/tests/engine.test.ts`, `src/modules/tests/footnotes.test.ts`, `src/modules/tests/indentedCodeBlocks.test.ts`, `src/modules/tests/referenceLinks.test.ts`, `src/modules/tests/linksImages.test.ts`, `src/modules/tests/htmlUnrestricted.test.ts`, `src/modules/tests/headingsHr.test.ts`, `src/modules/tests/lists.test.ts`, `src/modules/tests/typography.test.ts`, and `src/modules/tests/headerlessTables.test.ts`.
- **README.md**:
  - Updated the `"Thoroughly tested"` bullet with exact verified metrics (`1,708 automated tests`, `99.36% line, 95.37% branch, and 100% function coverage across src/`) and added `npm run test:coverage` to the `## Development` command list.
- **Zero Production Code / Bundle Impact**:
  - `npm run size:check`: Core Engine `847 B` gzip (`+0 B`), Presets Bundle `6,206 B` gzip (`+0 B`), Full Library `23,865 B` gzip (`+0 B`). `demo/build-stats.json` and `tests/conformance/baseline.json` untouched.

## Steps to verify
1. Run `npm run typecheck` — exits 0 with no TypeScript errors.
2. Run `npx vitest run --no-color` — 32 test files, 1,708 tests pass.
3. Run `npm run test:coverage` — 32 test files, 1,708 tests pass with `98.84%` Statements, `95.37%` Branches, `100%` Functions, `99.36%` Lines across `src/`, and `coverage/` remains untracked (ignored by `.gitignore`).
4. Run `npm run size:check` — Core Engine `847 B` gzip (`PASS`), Presets Bundle `6,206 B` gzip, Full Library `23,865 B` gzip (`+0 B` change).
5. Inspect `README.md` line 18 and `## Development` to verify the exact test count (`1,708`), coverage percentages (`99.36% line, 95.37% branch, and 100% function`), and `npm run test:coverage` command.

## Verification brake
- **2026-12-16 (Pass 1) — FAIL** (Fresh `/verify-simon` Subagent ID: `c_261bd1d329303a1a`): Caught V8 coverage instrumentation timing flake in `emphasis.test.ts` and minor doc version typo (`^5.1.2`). Fixed by Implementer `c_3d92359f7c207f86`.
- **2026-12-16 (Pass 2) — PASS** (Fresh `/verify-simon` Subagent ID: `c_76f257fa3196aa70`): Verified `VITEST_COVERAGE=1` propagation in `vitest.config.ts`, JIT warm-up + coverage-aware ceilings in `emphasis.test.ts`, `^5.1.2` accuracy, `npm run typecheck` (0 errors), `npx vitest run --no-color` (32/32 files, 1,708/1,708 tests incl. 10 UI tests), 2 consecutive `npm run test:coverage` runs (`EXIT 0`, `98.84%` Stmts / `95.37%` Branch / `100%` Funcs / `99.36%` Lines), `npm run size:check` (`+0 B` across all bundles), and zero production code changes.

## Code improvement opportunities
- **`src/utils.ts` (`formatTitleAttr`)**: `formatTitleAttr` is exported from `src/utils.ts` (and `src/index.ts` if re-exported) but currently unused by `links`, `images`, or `referenceLinks` (which use `sanitizeLinkAttr` / `sanitizeDefAttr` with sentinel unstashing and SEC-12 stashing). Worth deciding in a future cleanup whether to keep it as a public helper or remove/deprecate if unused externally.
- **Dead/defensive blank-line trim in `src/modules/indentedCodeBlocks.ts` (lines 54–59, 126–128)**: Because Phase 1 strips outer blank lines and Phase 1b splits on `\n\s*\n`, lines 55, 58, and 128 are only reachable if a custom upstream block plugin emits a `p` block containing raw leading/trailing/inner blank lines. Keeping them is safe defensively, or they can be reviewed during a future bundle-minimization pass.
- **Vitest worker speed**: Vitest logs `at least ~3.10s faster with isolate: false` across the 32 test files; if all test suites remain strictly stateless (except `demo/tests/ui.test.ts` which launches Puppeteer), evaluating `isolate: false` or workspace projects could cut CI test time by ~30%.
