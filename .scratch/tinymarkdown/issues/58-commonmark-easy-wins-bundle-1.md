# Ticket #58: Easy CommonMark 0.31.2 Parity Wins — Bundle 1 (+16–17 Examples)

- **Status:** ready
- **Type:** feat
- **Priority:** high
- **Review:** batch
- **Created:** 2026-12-16

## Executive Summary & Action Steps
Close the highest-ROI, smallest-footprint CommonMark 0.31.2 failure clusters in `fullCommonMark` without touching Core Engine size (`<= 1,024 B` gzip) or weakening XSS guardrails (the 4 arbitrary-scheme autolink failures remain intentionally blocked). Targets **+16 to +17 CommonMark examples** (`554/652` → `~570–571/652`, **~87.5%**), bringing 6 additional spec sections to **100%**.

## Scope & Acceptance Criteria
1. **Emphasis quote-flanking fix (`src/modules/emphasis.ts`, +6 examples → `132/132` 100%)**:
   - Fix `#352`, `#359`, `#363`, `#380` (and remaining 2 emphasis quote cases) where prior HTML escaping of `"` to `&quot;` causes `emphasis` to misclassify flanking punctuation on patterns like `a*"foo"*` and `a_"foo"_`.
2. **Paragraph & soft-break whitespace trimming (+3 examples → Paragraphs `8/8` 100%, Soft line breaks `2/2` 100%)**:
   - Fix `#222`, `#224`, `#649`: strip 0–3 leading spaces on paragraph lines and trailing spaces before `\n` (without breaking 2-space hard breaks in `brs`).
3. **Angle-bracket image URLs & shortcut edge cases (`src/modules/images.ts` / `src/modules/referenceLinks.ts`, +3 examples → Images `22/22` 100%)**:
   - Fix `#580` (`![foo](<url>)`), `#587` (`![foo] \n[]`), and `#590` (`![[foo]]`) while preserving full URL sanitization (`isSafeUrl`) and attribute escaping (`escapeAttr`).
4. **1-Example Polish Bundle (+4 to +5 examples)**:
   - `#14` Backslash escapes (`\&ouml;` / `\"` → `13/13` 100%).
   - `#144` Fenced code blocks (`language-;` info string → `29/29` 100%, keeping attribute escaping strict).
   - `#56` Thematic breaks (` *-*\n` → `<em>-</em>`, not `<hr>`).
   - `#115` Indented code blocks immediately following ATX/Setext headings (`12/12` 100%).
   - `#161` HTML blocks (Type 6/7 continuation across lines without blank line → `44/44` 100%).
5. **Security & Verification Gates**:
   - All existing `security.test.ts` and `html-obfuscation.test.ts` pass 100%, plus new regression unit tests for every fixed case.
   - Core Engine stays `<= 1,024 B` gzip; `npm run typecheck`, `npx vitest run --no-color`, `npm run size:check` all pass.
   - Record before/after `fullCommonMark` section scores in `## Changes made`.

## Completion checklist (do not skip)
- [ ] All acceptance criteria verified
- [ ] Typecheck passes (`npm run typecheck`)
- [ ] Full test suite passes (`npx vitest run --no-color`)
- [ ] Bundle size check passes (`npm run size:check`, Core Engine `<= 1,024 B` gzip)
- [ ] Security invariants verified (`security.test.ts` + `html-obfuscation.test.ts`)
- [ ] Fresh `/verify-simon` subagent returned `PASS`
