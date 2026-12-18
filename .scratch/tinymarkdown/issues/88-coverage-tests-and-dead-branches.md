# 88 — Add Substantial Missing Unit Tests & Prune Dead Branches (`v1.1`)

- **Type:** chore
- **Status:** ready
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
- [ ] 4 dead branches pruned cleanly with zero behavioral regressions.
- [ ] Substantial P0/P1 tests added across the target test files.
- [ ] `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage`, and `npm run size:check` pass (Core `<= 1,024 bytes`).

## Verification brake
- [ ] Fresh `/verify-simon` subagent returns `PASS`

## Completion checklist (do not skip)
- [ ] Implementation complete and tested
- [ ] `/verify-simon` PASS recorded
- [ ] Merged to `v1.1`
