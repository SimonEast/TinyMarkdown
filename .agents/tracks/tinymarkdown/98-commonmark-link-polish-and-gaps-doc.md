# Ticket #98: High-ROI CommonMark Link & Reference Polish + Remaining Gaps Doc (M2)

- **Type**: enhancement
- **Status**: ready
- **Priority**: high
- **Review**: auto
- **Target**: v1.2
- **Blocked by**: #97

## Goal
Close the 11 high-ROI, opt-in module CommonMark 0.31.2 failures (**M2**: target `603 → 614 / 652`, **94.2%**) with **0 bytes** added to `src/engine.ts` and no weakening of default security rules, then clearly document every remaining failing CommonMark 0.31.2 example.

## Scope (11 Target Examples)
1. **RFC 3986 percent-encoding of link destinations (+8)**: Examples `#32`, `#33`, `#202`, `#206`, `#502`, `#503`, `#504`, `#507` in `src/internal/inlineLinkParser.ts` and `src/modules/referenceLinks.ts`. Ensure `isSafeUrl()` security checks remain strictly enforced *before* and unaffected by percent-encoding (no bypasses for `javascript:`, `data:`, `vbscript:`, or whitespace/entity obfuscation).
2. **Parenthesized link titles `(...)` (+1)**: Example `#505` in `src/internal/inlineLinkParser.ts` (accept `(title)` in addition to `"title"` and `'title'`, escaping attributes properly and rejecting nested unescaped parens per CommonMark).
3. **Multi-level nested brackets depth counter (+1)**: Example `#512` in `src/internal/inlineLinkParser.ts` (replace boolean `nested` flag with integer depth counter).
4. **Backslash-escaped reference label matching (+1)**: Example `#545` in `src/modules/referenceLinks.ts` (do not unescape backslashes inside inline/collapsed reference labels during dictionary key lookup, per CommonMark §6.5).
5. **Clear documentation of all remaining CommonMark 0.31.2 failures**: Update `tests/conformance/baseline.json` and update/add clear remaining-gaps documentation in `.agents/tracks/tinymarkdown/research/commonmark-full-parity-gap-analysis.md` (and note any public doc delta in `README.md` / `docs/PRESETS.md` if stats changed) listing every single remaining failing example grouped by root cause.

## Acceptance Criteria
- [ ] All 11 target CommonMark 0.31.2 examples pass (`fullCommonMark` and `commonmarkFull` reach `>= 614 / 652`).
- [ ] Zero regressions in existing security/CVE regression tests (`src/modules/tests/`).
- [ ] Zero changes to `src/engine.ts` (`957 bytes` gzipped unchanged).
- [ ] Module JSDoc (`Supported syntax` / `Not supported`) updated for any modified syntax modules per `AGENTS.md`.
- [ ] `tests/conformance/baseline.json` and `demo/build-stats.json` / stats in `README.md` (if changed) updated.
- [ ] All remaining failing CommonMark 0.31.2 examples documented clearly by cluster.
- [ ] `npm run build`, `npx vitest run --no-color`, `node scripts/verify-size.mjs --check`, and `node tests/conformance/run.mjs` all pass.

## Verification brake
*(To be completed by a fresh `/verify-simon` subagent)*

## Completion checklist (do not skip)
- [ ] Code changes reviewed against `AGENTS.md` and `docs/SECURITY.md`
- [ ] Fresh `/verify-simon` subagent returned `PASS`
- [ ] Ticket status updated and committed on branch
- [ ] Merged `--no-ff` to `main` and pushed
