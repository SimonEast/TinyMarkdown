# 88 — Add Substantial Missing Unit Tests & Prune Dead Branches (`v1.1`)

- **Type:** chore
- **Status:** resolved
- **Target:** v1.1
- **Review:** auto

## Executive Summary + Action Steps

**Goal:** Add the high-value P0 security/DoS and P1 CommonMark/module unit tests identified in `.scratch/tinymarkdown/research/coverage-branches-audit.md` (skipping tiny nitpick tests that don't test anything substantial) and prune the 4 remaining dead branches for free bundle-size savings.

**Action Steps:**
1. **Prune 4 dead branches** (verify each is truly unreachable before removing):
   - `src/modules/attrs.ts` (`:205` and `:344`)
   - `src/modules/htmlEntities.ts` (`:106–107`)
   - `src/modules/htmlUnrestricted.ts` (`:151`)
2. **Add substantial P0 Security & DoS unit tests:**
   - `htmlWhitelist.test.ts`: `rel="opener"` stripping, `rel` without `target="_blank"`, dedup of pre-existing `noopener`/`noreferrer`.
   - `markdownInHtml.test.ts`: `&tab;` / `&#999999;` URL obfuscation, false `markdown="1"` inside another attribute value, unbalanced single-line `<div>`, multi-line `<p markdown="span">`.
   - `headingIds.test.ts` / `headingSlug`: `noClose[level]` O(N) unclosed heading guard.
   - `emphasis.test.ts`: `openersBottom` O(N) short-circuit + astral-plane emoji flanking.
   - `htmlUnrestricted.test.ts`: unclosed inline `<!--`, `<![CDATA[`, `<!DOCTYPE`, `<?php`, `<!123>`.
3. **Add substantial P1 CommonMark/module unit tests:**
   - `referenceLinks.test.ts`: malformed-definition & empty-label edge cases.
   - `lists.test.ts`: 5+ spaces after marker, empty-`li` continuation.
   - `containers.test.ts`: tilde fences & non-closing lines.
   - `headerlessTables.test.ts`: indented `| --- |` & non-table `foo | bar`.
   - Skip trivial defensive/V8-artifact nitpicks.

## Acceptance Criteria
- [x] 4 dead branches pruned cleanly with zero behavioral regressions.
- [x] Substantial P0/P1 tests added across the target test files.
- [x] `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage`, and `npm run size:check` pass (Core `<= 1,024 bytes`).

## Changes made [2026-12-18]
- **Pruned 4 verified dead branches** (zero defensive security guards weakened):
  - `src/modules/attrs.ts`: removed redundant `if (merged)` after `valid.length === 0` guard (`:205`) and redundant `parts.length > 0` ternary after `parsed.size === 0` guard (`:344`).
  - `src/modules/htmlEntities.ts`: replaced unreachable `if (named !== undefined) ... return undefined` with `return getEntityMap().get(named!)` (`:106–107`), as `ENTITY_REGEX` has 3 mutually exclusive capturing groups.
  - `src/modules/htmlUnrestricted.ts`: removed redundant `if (htmlLines.length > 0)` inside `flushHtml()` (`:151`), since every caller is guarded by `inHtmlBlock` which always pushes a line before setting `inHtmlBlock = true`.
- **Added 33 substantial P0 & P1 unit tests across 9 test files:**
  - `src/modules/tests/htmlWhitelist.test.ts`: anchor `rel` hardening matrix (`rel="nofollow"` without `target="_blank"`, valueless `rel`, `rel="opener"` stripped without empty `rel=""`, pre-existing `noopener`/`noreferrer` dedup). Branch coverage `94.25%` → **`100%`**.
  - `src/modules/tests/markdownInHtml.test.ts`: `&tab;`/`&newline;`/`&#999999;` URL obfuscation stripping on opted-in attributes, false `markdown="1"` inside another attribute value, unbalanced single-line `<div>`, and multi-line `<p markdown="span">` alongside sibling blocks. Branch coverage `94.09%` → **`97.04%`**.
  - `src/modules/tests/headingIds.test.ts`: inline unclosed `<h1>` tags exercising `noClose[level]` O(N) guard in `headingSlug.ts` (correctness + 5,000-tag timing). `headingSlug.ts` branch coverage `92.31%` → **`100%`**.
  - `src/modules/tests/emphasis.test.ts`: astral-plane Unicode emoji flanking (`*😀*`, `😀 *text*`, `_😀_`) and `openersBottom` O(N) short-circuit (correctness + 10,000-pair timing). Branch coverage `92.56%` → **`95.04%`**.
  - `src/modules/tests/htmlUnrestricted.test.ts`: unclosed inline `<!--`, `<![CDATA[`, `<!DOCTYPE`, `<?php` (with trailing `>` to bypass fast-exit), and `<!123>`. Branch coverage `93.64%` → **`96.49%`**.
  - `src/modules/tests/referenceLinks.test.ts`: whitespace-only label, missing destination, unclosed `<url`, unbalanced `(` in bare destination, trailing whitespace line at EOF, and `[   ]` lookup. Branch coverage `95.38%` → **`97.94%`**.
  - `src/modules/tests/lists.test.ts`: 5+ spaces after marker (CommonMark §5.2), empty-`li` indented continuation, and multi-line `p` continuation inside mixed block. Branch coverage `96.71%` → **`98.02%`**.
  - `src/modules/tests/containers.test.ts`: tilde fences, non-closing fence lines, and inline backtick/tilde lines without `codeBlocks`. Branch coverage `94.59%` → **`98.64%`**.
  - `src/modules/tests/headerlessTables.test.ts`: 4-space-indented `| --- |` and ordinary pipe-containing paragraph `foo | bar`. Branch coverage `95.35%` → **`100%`**.
- **Verification results:**
  - `npm run typecheck`: PASS
  - `npx vitest run --no-color`: 49 test files passed, **3,219 tests passed** (0 failed)
  - `npm run test:coverage`: Overall branch coverage rose from **94.81%** → **96.20%** (`+1.39%`); statements `98.45%`, functions `99.32%`, lines `99.21%`
  - `npm run size:check`: Core Engine **912 bytes gzip** (`<= 1,024 bytes`, PASS; `src/engine.ts` untouched)

## Steps to verify
1. Run `npm run typecheck` and confirm zero TypeScript errors.
2. Run `npx vitest run --no-color` and confirm all 49 test files (3,219 tests) pass.
3. Run `npm run test:coverage` and verify `headingSlug.ts`, `htmlWhitelist.ts`, and `headerlessTables.ts` are at `100%` branch coverage and overall branch coverage is `>= 96.20%`.
4. Run `npm run size:check` and confirm Core Engine stays `912 B` gzip (`<= 1,024 B`).
5. Inspect `git diff src/modules/attrs.ts src/modules/htmlEntities.ts src/modules/htmlUnrestricted.ts` to verify only the 4 provably unreachable branches were pruned and no security guards were touched.

## Verification brake
- [x] Pass 1 (`c_f9112a7683705ade`): **PASS** — fresh `/verify-simon` verified all 4 dead branches strictly unreachable, zero security downgrades, 33 substantial P0/P1 tests, `typecheck`, `3,219/3,219` tests, `96.20%` V8 branch coverage (`+1.39%`), and `size:check` (Core `912 bytes` gzip).

## Code improvement opportunities
- `src/modules/htmlUnrestricted.ts:317` (`if (end !== -1) matchEnd = end + 1;` inside the `<!` ASCII-alpha declaration branch): because the outer loop guarantees `pos < lastGt` and `text[pos + 2]` is an ASCII letter, `lastGt >= pos + 3`, so `findClose(2, '>', pos + 3)` can never return `-1`. Worth noting as a minor dead branch if `htmlUnrestricted.ts` is refactored in a future cleanup.
- `src/modules/tests/headingIds.test.ts:207`: the existing `'<h1>'.repeat(10_000)` test with `htmlUnrestricted` hits Type 6 HTML block stashing (unstashed after `headingIds` runs), so only inline `<h1>` (or `htmlWhitelist`) actually exercises `headingSlug.ts`'s `noClose[level]` short-circuit.
- `src/modules/tests/containers.test.ts:337`: splitting `tildeFence` and `nonClosingFence` into a `test.each()` table would make failures pinpoint the exact case.

## Completion checklist (do not skip)
- [x] Implementation complete and tested
- [x] `/verify-simon` PASS recorded
- [x] Merged to `v1.1`
