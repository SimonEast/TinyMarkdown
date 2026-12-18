# 82 — Stabilize Flaky Millisecond Timing Assertions in ReDoS / Performance Tests

- **Type:** bug
- **Status:** open
- **Target:** v1.1 (or v1.0.1 patch)
- **Review:** auto

## Executive Summary + Action Steps

**Problem:** Across 16+ test files, there are ~29 wall-clock millisecond timing assertions (many with tight `50ms` ceilings such as `expect(elapsed).toBeLessThan(50)`). Under parallel Vitest worker contention (35–49 workers) or slower/busy local machines (including during `npm publish`'s `prepublishOnly` hook), linear $O(N)$ tests occasionally finish in `55–120ms` and flake, even though genuine $O(N^2)$ / ReDoS regressions take `2,000–30,000+ ms`.

**Action Steps:**
1. Audit all `toBeLessThan(...)` timing assertions across `src/tests/` and `src/modules/tests/` (including `emphasis.test.ts`, `lists.test.ts`, `formatting.test.ts`, `blockquotes.test.ts`, `headingsHr.test.ts`, `linksImages.test.ts`, `referenceLinks.test.ts`, `htmlUnrestricted.test.ts`, `htmlEntities.test.ts`, `taskLists.test.ts`, `inlineCode.test.ts`, `strikethrough.test.ts`, `security.test.ts`, `html-obfuscation.test.ts`, `cross-library-security.test.ts`, `autolink.test.ts`, `indentedCodeBlocks.test.ts`, plus any `v1.1` module tests).
2. Introduce a shared test helper (e.g. `assertLinearTime()` or `PERF_CEILING_MS` with JIT warm-up + generous ceiling like `250–500ms`, or ratio-based scaling check $T(2N) / T(N)$ where appropriate) so real $O(N^2)$ / ReDoS blowups still fail loudly while eliminating machine-load false positives.
3. Verify zero flakes across repeated full-suite runs (`npx vitest run --no-color` and `npm run test:coverage`).

## Acceptance Criteria
- [ ] All wall-clock timing assertions across `src/` use a consistent, machine-resilient threshold (with warm-up where needed) that still catches real $O(N^2)$ / ReDoS regressions.
- [ ] `npx vitest run --no-color` passes 3 consecutive runs with zero timing flakes.
- [ ] `npm run test:coverage` passes with zero timing flakes.

## Completion checklist (do not skip)
- [ ] All timing assertions audited and stabilized
- [ ] `/verify-simon` fresh subagent returns `PASS`
- [ ] Committed and pushed
