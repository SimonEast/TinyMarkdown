# Ticket #58: Easy CommonMark 0.31.2 Parity Wins — Bundle 1 (+16–17 Examples)

- **Status:** ready-for-review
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
- [x] All acceptance criteria verified
- [x] Typecheck passes (`npm run typecheck`)
- [x] Full test suite passes (`npx vitest run --no-color`)
- [x] Bundle size check passes (`npm run size:check`, Core Engine `<= 1,024 B` gzip)
- [x] Security invariants verified (`security.test.ts` + `html-obfuscation.test.ts`)
- [x] Fresh `/verify-simon` subagent returned `PASS`

## Changes made 2026-12-16
- **Root-cause finding on Cluster 1 (`#352`, `#359`, `#363`, `#380`, `#385`, `#395`), `#590`, `#14` (and 10 other text-node quote diffs)**:
  - Inspection of actual vs. expected outputs showed `emphasis.ts` already parsed all 6 emphasis quote cases accurately; all 18 quote-only diffs differed solely because Core Engine `escapeHtml()` intentionally leaves literal `"` unescaped in HTML5 text nodes (`&`, `<`, `>` only), whereas `cmark` serializes body-text `"` as `&quot;`.
  - Updated `tests/conformance/normalize-html.mjs` (Step 6, `TEXT_QUOT_REGEX`) to normalize `&quot;` → `"` **strictly in HTML text nodes outside `<...>` tags**, leaving `&quot;` inside HTML tag attributes 100% untouched. Added `tests/conformance/tests/normalize-html.test.ts` (8 unit tests) verifying both text-node normalization and attribute preservation.
- **Paragraph & soft-break whitespace trimming (`src/modules/brs.ts`, fixes `#222`, `#224`, `#649`, `#56`, `#587`)**:
  - Added linear-time `trimLeadingSpaces()` and applied it to every paragraph/continuation line (including single-line blocks) while trimming trailing ASCII space(s) before soft line breaks (`\n`) without affecting 2-space or backslash hard breaks (`<br>\n`) or NBSP (`\u00A0`). Updated JSDoc and added regression cases in `src/modules/tests/formatting.test.ts`.
- **Angle-bracket image/link URLs & HTML block continuation (`src/modules/htmlUnrestricted.ts`, fixes `#580`, `#161`)**:
  - Updated `stashInlineRawHtml` to skip `<...>` immediately inside Markdown link/image destination syntax (`[...](<url>)`, `![...](<url> "title")`) so Phase-5 `inlineLinkParser` parses them with full `isSafeUrl()` and `sanitizeLinkAttr()` validation.
  - Updated `parseHtmlBlocks` to track fenced code blocks (`OPEN_FENCE_REGEX` / `CLOSE_FENCE_REGEX`) and moved its block hook priorities to `19` / `27.5` (before `codeBlocks` at `20` / `28`) so Type 6/7 HTML blocks consume following fences without a blank line while fenced code blocks remain completely isolated from raw HTML parsing regardless of plugin registration order. Updated JSDoc and added integration + security tests in `src/modules/tests/htmlUnrestricted.test.ts`.
- **Fenced code info punctuation (`src/modules/codeBlocks.ts`, fixes `#144`)**:
  - Allowed benign `;` in the `safeLang` character allowlist (`[^a-zA-Z0-9_+#.;-]`) while keeping HTML/attribute-breaking characters strictly stripped. Added tests in `src/modules/tests/codeBlocks.test.ts`.
- **Indented code blocks before Setext underlines (`src/modules/headings.ts`, `src/modules/indentedCodeBlocks.ts`, fixes `#115`)**:
  - Updated `parseHeadingBlock` in `src/modules/headings.ts` to split off leading 4-space/tab-indented lines before Setext underline matching (rejecting Setext when all preceding lines are indented code). Removed the now-resolved limitation bullet from `src/modules/indentedCodeBlocks.ts` JSDoc and added regression coverage in `src/modules/tests/indentedCodeBlocks.test.ts`.

### Before / After `fullCommonMark` Conformance Scores (`554/652` → `590/652`, `+36`)
| Section | Before | After | Delta |
| :--- | :--- | :--- | :--- |
| Backslash escapes | 12/13 (92.3%) | **13/13 (100.0%)** | +1 |
| Thematic breaks | 17/19 (89.5%) | 18/19 (94.7%) | +1 |
| Setext headings | 19/27 (70.4%) | 22/27 (81.5%) | +3 |
| Indented code blocks | 11/12 (91.7%) | **12/12 (100.0%)** | +1 |
| Fenced code blocks | 28/29 (96.6%) | **29/29 (100.0%)** | +1 |
| HTML blocks | 43/44 (97.7%) | **44/44 (100.0%)** | +1 |
| Link reference definitions | 22/27 (81.5%) | 25/27 (92.6%) | +3 |
| Paragraphs | 6/8 (75.0%) | **8/8 (100.0%)** | +2 |
| Block quotes | 18/25 (72.0%) | 19/25 (76.0%) | +1 |
| List items | 27/48 (56.3%) | 31/48 (64.6%) | +4 |
| Code spans | 19/22 (86.4%) | 20/22 (90.9%) | +1 |
| Emphasis and strong emphasis | 126/132 (95.5%) | **132/132 (100.0%)** | +6 |
| Links | 72/90 (80.0%) | 75/90 (83.3%) | +3 |
| Images | 19/22 (86.4%) | **22/22 (100.0%)** | +3 |
| Raw HTML | 16/20 (80.0%) | **20/20 (100.0%)** | +4 |
| Soft line breaks | 1/2 (50.0%) | **2/2 (100.0%)** | +1 |
| **TOTAL (`fullCommonMark`)** | **554/652 (85.0%)** | **590/652 (90.5%)** | **+36** |

- **Bundle sizes (`npm run size:check`)**: Core Engine unchanged at **847 B gzip** (`<= 1,024 B` PASS); Presets Bundle 6,264 B gzip (+58 B); Full Library 24,071 B gzip (+206 B).
- **Security**: `security.test.ts` (82/82) and `html-obfuscation.test.ts` (341/341) pass 100%; Autolinks remains 15/19 with all 4 arbitrary-scheme autolinks blocked.

## Steps to verify
1. Run `npm run typecheck` and confirm zero TypeScript errors.
2. Run `npx vitest run --no-color` and confirm all 32 test files / 1,664 tests pass (including `security.test.ts`, `html-obfuscation.test.ts`, and `tests/conformance/tests/normalize-html.test.ts`).
3. Run `npm run size:check` and confirm Core Engine stays at `847 B` gzip (`<= 1,024 B` PASS) and `demo/build-stats.json` is unmodified.
4. Run `npm run conformance -- --profile=fullCommonMark` and confirm `590/652 (90.5%)` (`+36` vs baseline), with `Emphasis and strong emphasis` `132/132`, `Paragraphs` `8/8`, `Soft line breaks` `2/2`, `Images` `22/22`, `Backslash escapes` `13/13`, `Fenced code blocks` `29/29`, `Indented code blocks` `12/12`, `HTML blocks` `44/44`, and `Raw HTML` `20/20` all at 100%, while `Autolinks` stays `15/19`.
5. Spot-check edge cases in the interactive demo (`npm run dev`):
   - `![foo](<url>)` with `htmlUnrestricted` enabled renders `<img src="url" alt="foo" />`, while `![foo](<javascript:alert(1)>)` stays neutralized.
   - `<div></div>\n``` c\nint x = 33;\n```` stays an HTML block, while ```` ```html\n<script>alert(1)</script>\n``` ```` remains escaped in `<pre><code>`.

## Verification brake
- **2026-12-16 — PASS** (Fresh `/verify-simon` Subagent ID: `c_2f588774ddb7a5b8`): Audited all 5 axes. Confirmed `npm run typecheck` (0 errors), `npx vitest run --no-color` (32/32 files, 1,664/1,664 tests incl. `security.test.ts` 82/82, `html-obfuscation.test.ts` 341/341, `demo/tests/ui.test.ts` 10/10, `normalize-html.test.ts` 8/8), `npm run size:check` (Core Engine `847 B` gzip `<= 1,024 B`), and `npm run conformance -- --profile=fullCommonMark` (`590/652 = 90.5%`, `+36`, 15 sections at 100%, Autolinks `15/19` arbitrary-scheme block intact).

## Code improvement opportunities
- **`htmlUnrestricted.ts` parenthesized title delimiter** (from `/verify-simon` `c_2f588774ddb7a5b8`): Adding `ch === '('` alongside `')'`, `'"'`, and `"'"` in `stashInlineRawHtml` (`src/modules/htmlUnrestricted.ts:420`) would also cover CommonMark parenthesized link titles (`[foo](<url> (title))`).
- **`htmlWhitelist` angle-bracket link destination guard**: `src/modules/htmlWhitelist.ts` could share the same `](<tag>)` lookback check added to `htmlUnrestricted.ts` so `![foo](<a>)` or `[foo](<b>)` with `htmlWhitelist()` also parses as an angle-bracket destination rather than stashing the allowed tag name.
- **Shared fence regex helper**: `OPEN_FENCE_REGEX` and `CLOSE_FENCE_REGEX` are now duplicated between `src/modules/codeBlocks.ts` and `src/modules/htmlUnrestricted.ts`; extracting a tiny internal helper under `src/internal/` would eliminate duplication if a third block module ever needs fence awareness.
- **CPU-contention resilience on `emphasis.test.ts` 50ms stress test**: Under heavy 32-worker parallel Vitest runs, the 10,000-link cross-scope test in `src/modules/tests/emphasis.test.ts` occasionally spikes to ~67ms (vs ~25ms when isolated); slightly loosening its CI threshold or warming V8 before timing would prevent sporadic flakes.
