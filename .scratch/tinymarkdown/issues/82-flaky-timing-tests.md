# 82 — Stabilize Flaky Millisecond Timing Assertions in ReDoS / Performance Tests

- **Type:** bug
- **Status:** resolved
- **Target:** v1.1 (or v1.0.1 patch)
- **Review:** auto

## Executive Summary + Action Steps

**Problem:** Across 16+ test files, there are ~29 wall-clock millisecond timing assertions (many with tight `50ms` ceilings such as `expect(elapsed).toBeLessThan(50)`). Under parallel Vitest worker contention (35–49 workers) or slower/busy local machines (including during `npm publish`'s `prepublishOnly` hook), linear $O(N)$ tests occasionally finish in `55–120ms` and flake, even though genuine $O(N^2)$ / ReDoS regressions take `2,000–30,000+ ms`.

**Action Steps:**
1. Audit all `toBeLessThan(...)` timing assertions across `src/tests/` and `src/modules/tests/` (including `emphasis.test.ts`, `lists.test.ts`, `formatting.test.ts`, `blockquotes.test.ts`, `headingsHr.test.ts`, `linksImages.test.ts`, `referenceLinks.test.ts`, `htmlUnrestricted.test.ts`, `htmlEntities.test.ts`, `taskLists.test.ts`, `inlineCode.test.ts`, `strikethrough.test.ts`, `security.test.ts`, `html-obfuscation.test.ts`, `cross-library-security.test.ts`, `autolink.test.ts`, `indentedCodeBlocks.test.ts`, plus any `v1.1` module tests).
2. Introduce a shared test helper (e.g. `assertLinearTime()` or `PERF_CEILING_MS` with JIT warm-up + generous ceiling like `250–500ms`, or ratio-based scaling check $T(2N) / T(N)$ where appropriate) so real $O(N^2)$ / ReDoS blowups still fail loudly while eliminating machine-load false positives.
3. Verify zero flakes across repeated full-suite runs (`npx vitest run --no-color` and `npm run test:coverage`).

## Acceptance Criteria
- [x] All wall-clock timing assertions across `src/` use a consistent, machine-resilient threshold (with warm-up where needed) that still catches real $O(N^2)$ / ReDoS regressions.
- [x] `npx vitest run --no-color` passes 3 consecutive runs with zero timing flakes.
- [x] `npm run test:coverage` passes with zero timing flakes.

## Completion checklist (do not skip)
- [x] All timing assertions audited and stabilized
- [x] `/verify-simon` fresh subagent returns `PASS`
- [x] Committed and pushed

## Changes made 2026-12-18

- Audited all 52 test files across `src/**/*.test.ts`, `demo/**/*.test.ts`, `tests/**/*.test.ts`, and `scripts/**/*.test.ts` for wall-clock timing assertions (`performance.now()`, `Date.now()`, `hrtime`, `toBeLessThan`, `toBeLessThanOrEqual`).
- Confirmed that every previously tight assertion across `src/modules/tests/*` and `src/tests/*` is already at `500ms` (with `emphasis.test.ts` using `500ms` normally / `1000ms` under `--coverage` and a JIT warm-up).
- Found and raised the one remaining tight wall-clock ceiling in `src/streaming/tests/completePartialMarkdown.test.ts` (`MAX_MS` from `150` to `500`, and updated its test title from `(< 150ms)` to `(< 500ms)`).
- Kept edits minimal per CEO guidance ("no need for major work unless friction persists") and avoided touching files overlapping `#90`/`#91`.
- Verified `npm run typecheck`, 3 consecutive `npx vitest run --no-color` runs (52/52 files, 3,530/3,530 tests each), and `npm run test:coverage` (52/52 files, 3,530/3,530 tests) all pass with zero timing flakes.

## Steps to verify

1. Inspect the diff on branch `agent/t82-timing-check` (`git diff main..HEAD`) to confirm only `src/streaming/tests/completePartialMarkdown.test.ts` and this ticket file were modified.
2. Run a repo-wide scan for remaining `< 500` timing ceilings across `src/` and `demo/` test files:
   ```bash
   grep -rnE "toBeLessThan\(" src/ demo/ --include="*.test.ts"
   ```
   Confirm every wall-clock assertion uses `500` (or `stressCeilingMs`/`crossScopeCeilingMs`/`budgetMs`/`MAX_MS` >= `500`).
3. Run typecheck, 2–3 consecutive test passes, and coverage:
   ```bash
   npm run typecheck
   npx vitest run --no-color
   npx vitest run --no-color
   npm run test:coverage
   ```
   Confirm all 52 test files (3,530 tests) pass consistently with zero timing flakes.

## Verification brake

- [x] Fresh `/verify-simon` subagent (`c_8ecbb52c4172e214`) returns `PASS` — confirmed zero remaining `< 500ms` wall-clock ceilings across `src/`, `typecheck` passed, and full 52-file Vitest run (3,530/3,530 tests) passed cleanly.

## Code improvement opportunities

- **Stale test description labels (`< 50ms` / `< 150ms`)**: Roughly 20 existing test files (e.g. `blockquotes.test.ts`, `formatting.test.ts`, `headingsHr.test.ts`, `htmlEntities.test.ts`, `htmlUnrestricted.test.ts`, `inlineCode.test.ts`, `linksImages.test.ts`, `referenceLinks.test.ts`, `strikethrough.test.ts`, `taskLists.test.ts`, `alerts.test.ts`, `attrs.test.ts`, `containers.test.ts`, `headingIds.test.ts`, `htmlEntitiesLite.test.ts`, `mark.test.ts`, `markdownInHtml.test.ts`, `math.test.ts`, `subSup.test.ts`, `toc.test.ts`, `cross-library-security.test.ts`, `html-obfuscation.test.ts`, `security.test.ts`) already assert `toBeLessThan(500)` in code but still mention `(< 50ms)` or `(< 150ms)` in their `describe`/`test` titles. Intentionally left untouched here to keep the diff minimal and avoid merge conflicts with `#90`/`#91`; worth a quick cosmetic sweep later if convenient.
- **Shared timing constant/helper**: If timing flakes ever return on slower CI runners, extracting a shared `PERF_CEILING_MS` helper (similar to `emphasis.test.ts`'s coverage-aware ceiling) would allow adjusting all ReDoS bounds in one place.
