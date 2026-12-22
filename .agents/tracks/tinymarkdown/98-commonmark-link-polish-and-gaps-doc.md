# Ticket #98: High-ROI CommonMark Link & Reference Polish + Remaining Gaps Doc (M2)

- **Type**: enhancement
- **Status**: resolved
- **Priority**: high
- **Review**: auto
- **Target**: v1.2
- **Blocked by**: #97

## Goal
Close the 11 high-ROI, opt-in module CommonMark 0.31.2 failures (**M2**: target `603 → 614 / 652`, **94.2%**) with **0 bytes** added to `src/engine.ts` and no weakening of default security rules, then clearly document every remaining failing CommonMark 0.31.2 example.

## Scope (11 Target Examples)
1. **RFC 3986 percent-encoding of link destinations (+8)**: Examples `#32`, `#33`, `#202`, `#206`, `#502`, `#503`, `#504`, `#507` in `src/internal/inlineLinkParser.ts` and `src/modules/referenceLinks.ts`. `isSafeUrl()` remains strictly enforced *before* encoding.
2. **Parenthesized link titles `(...)` (+1)**: Example `#505` in `src/internal/inlineLinkParser.ts`.
3. **Multi-level nested brackets depth counter (+1)**: Example `#512` in `src/internal/inlineLinkParser.ts`.
4. **Backslash-escaped reference label matching (+1)**: Example `#545` in `src/modules/referenceLinks.ts`.
5. **Clear documentation of all 38 remaining CommonMark 0.31.2 failures**: Updated `tests/conformance/baseline.json` and `.agents/tracks/tinymarkdown/research/commonmark-full-parity-gap-analysis.md`.

## Changes made (2026-12-22)
- `src/internal/inlineLinkParser.ts`: Added `encodeLinkDestination()` (RFC 3986 percent-encoding called strictly after `isSafeUrl()` with lone-surrogate `try/catch`), added parenthesized `(title)` support rejecting unescaped nested `(`, and replaced boolean `nested` flag with integer `depth` counter capped at `MAX_PAREN_DEPTH` (32).
- `src/modules/referenceLinks.ts`: Applied `encodeLinkDestination()` strictly after `isSafeUrl()`, removed `unescapeBackslashes()` from `normalizeDefLabel()`, preserved `\` before single ASCII punctuation sentinels in `normalizeInlineLabel()`, and updated module JSDoc.
- 7 test files updated (`htmlEntities.test.ts`, `htmlUnrestricted.test.ts`, `linksImages.test.ts`, `referenceLinks.test.ts`, `subSup.test.ts`, `cross-library-security.test.ts`, `security.test.ts`) with new regression tests for `#202`, `#206`, `#502`–`#505`, `#507`, `#512`, `#545`, and XSS/scheme blocking.
- `tests/conformance/baseline.json` regenerated on merged `main` (`commonmarkFull === fullCommonMark === 614/652`, `94.2%`).
- `.agents/tracks/tinymarkdown/research/commonmark-full-parity-gap-analysis.md` updated to list all **38 remaining failures** by cluster.

## Verification brake
- Fresh-context `/verify-simon` audit (`036d25f7..cb27eebc`): **`PASS`** (0 Critical, 0 Major).
  - Audited `isSafeUrl()` ordering, percent-encoding / entity / lone-surrogate / control-char XSS probes, parenthesized title escaping, backslash label handling, `src/engine.ts` untouched (`957 bytes` gz), JSDoc updates, and `56/56` test files / `3,729/3,729` tests passing.
  - Minor note (addressed in wrap-up commit on `main`): regenerated `tests/conformance/baseline.json` and updated remaining-gaps doc & ticket sections.

## Code improvement opportunities
- `cross-library-security.test.ts:388`: `expect(html).toMatch(/%22|&quot;/)` can be tightened to `%22` for `href`/`src` destinations in a future cleanup pass.

## Acceptance Criteria
- [x] All 11 target CommonMark 0.31.2 examples pass (`fullCommonMark` and `commonmarkFull` reach `614 / 652`, `94.2%`).
- [x] Zero regressions in existing security/CVE regression tests (`src/modules/tests/`).
- [x] Zero changes to `src/engine.ts` (`957 bytes` gzipped unchanged).
- [x] Module JSDoc (`Supported syntax` / `Not supported`) updated for any modified syntax modules per `AGENTS.md`.
- [x] `tests/conformance/baseline.json` updated on merged `main`.
- [x] All 38 remaining failing CommonMark 0.31.2 examples documented clearly by cluster.
- [x] `npm run build`, `npx vitest run --no-color`, `node scripts/verify-size.mjs --check`, and `node tests/conformance/run.mjs` all pass.

## Completion checklist (do not skip)
- [x] Code changes reviewed against `AGENTS.md` and `docs/SECURITY.md`
- [x] Fresh `/verify-simon` subagent returned `PASS`
- [x] Ticket status updated and committed on branch
- [x] Merged `--no-ff` to `main` and pushed
