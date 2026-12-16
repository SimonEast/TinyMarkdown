# Ticket #59: CommonMark 0.31.2 Setext Headings & Blockquote Lazy Continuation (+9–15 Examples)

- **Status:** ready
- **Type:** feat
- **Priority:** medium
- **Review:** batch
- **Created:** 2026-12-16

## Executive Summary & Action Steps
Close the next two cleanest medium-effort CommonMark 0.31.2 block-level clusters — Setext heading edge cases (`+5–8` examples → up to `27/27` 100%) and Blockquote lazy continuation lines (`+4–7` examples → up to `25/25` 100%) — lifting `fullCommonMark` toward **~89–90%**.

## Scope & Acceptance Criteria
1. **Setext Headings Polish (`src/modules/headings.ts`, +5 to +8 examples)**:
   - Allow 0–3 leading spaces on Setext heading text and underline lines (`#84`), reject 4+ space indented underlines as indented code / literal paragraph text (`#85`, `#87`), and support multi-line Setext heading text (`#82`: `Foo *bar\nbaz*\n====`).
2. **Blockquote Lazy Continuation (`src/modules/blockquotes.ts`, +4 to +7 examples)**:
   - Support CommonMark lazy continuation lines (`> bar\nbaz` staying inside the active `<blockquote>` paragraph until a blank line or block-interrupting construct: `#232`, `#233`, `#238`, `#247`) while maintaining O(N) linear time and zero nested-blockquote ReDoS.
3. **Security & Verification Gates**:
   - Add dedicated unit tests + 5,000-line ReDoS guardrails for both modules.
   - Core Engine stays `<= 1,024 B` gzip; `npm run typecheck`, `npx vitest run --no-color`, `npm run size:check` all pass.
   - Record before/after `fullCommonMark` section scores in `## Changes made`.

## Completion checklist (do not skip)
- [ ] All acceptance criteria verified
- [ ] Typecheck passes (`npm run typecheck`)
- [ ] Full test suite passes (`npx vitest run --no-color`)
- [ ] Bundle size check passes (`npm run size:check`, Core Engine `<= 1,024 B` gzip)
- [ ] Security & O(N) performance invariants verified
- [ ] Fresh `/verify-simon` subagent returned `PASS`
