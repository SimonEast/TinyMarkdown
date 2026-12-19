# 85 — Fix `markdown-it` Demo Parity Bugs & Existing-Module Gaps (`v1.1`)

- **Type:** bug
- **Status:** resolved
- **Target:** v1.1
- **Review:** auto

## Executive Summary + Action Steps

**Goal:** Close all existing-module bugs and gaps identified in `.scratch/tinymarkdown/research/markdown-it-demo-audit.md` so TinyMarkdown `v1.1` matches the `markdown-it` demo cleanly.

**Action Steps:**
1. **`src/modules/frontmatter.ts` (P0 bug):** Only treat a leading `---...---` or `+++...+++` block as frontmatter when its non-empty, non-comment interior lines contain at least one valid YAML (`key: value` / `key:`) or TOML (`key = value` / `[table]`) line — so a leading horizontal-rule banner (`---\n__Advertisement :)__\n---`) renders as normal Markdown + `<hr>`.
2. **`src/modules/footnotes.ts` (P1 bug + inline footnotes):**
   - Deduplicate repeated reference IDs (`fnref-2`, `fnref-2-2`, etc.) and render a separate backlink (`↩`) per reference in the footnote list item (valid HTML, no duplicate IDs).
   - Wrap multi-paragraph footnote bodies in proper `<p>...</p>` tags instead of joining paragraphs with raw `\n`.
   - Support inline footnotes (`^[inline footnote text]`), respecting escapes and code spans, numbered alongside regular footnotes.
3. **`src/modules/definitionLists.ts` (P1 bug + compact `~`):**
   - Keep indented continuation blocks (indented paragraphs and 8-space indented code blocks) inside the active `<dd>` instead of closing `</dl>` early.
   - Support compact `~ definition` syntax alongside `: definition`.
4. **`src/modules/emojis.ts`:** Add `:yum:` (`😋`) to the default shortcode map (so all 4 classic shortcodes in the `markdown-it` demo pass).
5. **`src/modules/typography.ts`:** Add `(c)`/`(C)` → `©`, `(r)`/`(R)` → `®`, `(tm)`/`(TM)` → `™`, `+-` → `±`, dot-run normalization (`..` / `.....` → `…`, `?.....` → `?..`, `!....` → `!..`), and repeated punctuation collapsing (`!!!!!!` → `!!!`, `????` → `???`, `,,` → `,`), respecting code spans and escapes.

## Acceptance Criteria
- [x] All 5 module fixes/enhancements implemented with clean, minimal, XSS-safe, O(N) code and updated Module Syntax JSDoc.
- [x] Regression tests added for every fixed bug and new syntax case.
- [x] `npm run typecheck`, `npx vitest run --no-color`, and `npm run size:check` pass (Core `<= 1,024 bytes`).

## Changes made 2026-12-18
- **`src/modules/frontmatter.ts`**: Added single-pass O(N) structural validation (`YAML_KEY_REGEX`, `TOML_ENTRY_REGEX`, `isCommentLine`) requiring non-empty, non-comment interior lines to contain at least one valid YAML (`key: value` / `key:`) or TOML (`key = value` / `[table]`) entry before stripping, preventing leading `---` Markdown banners (e.g. `markdown-it` Advertisement banner) from being swallowed. Updated Module Syntax JSDoc.
- **`src/modules/footnotes.ts`**:
  - Deduplicated repeated footnote reference IDs (`fnref-N`, `fnref-N-2`, `fnref-N-3`, ...) and emitted one `↩` backlink per occurrence in `<li id="fn-N">`.
  - Emitted separate `<x-fn>` IR tuples per blank-line-separated paragraph and wrapped multi-paragraph footnote bodies in `<p>...</p>` (placing backlinks inside the final `<p>`), keeping single-paragraph footnotes backwards-compatible.
  - Added inline footnote support (`^[inline text]`) numbered sequentially alongside named footnotes via collision-free `Symbol` keys, unstashing trusted Phase-3/5 sentinels in render phase, and excluding `^[^...]` so adjacent superscripts (`x^2^[^1]`) stay intact. Updated Module Syntax JSDoc.
- **`src/modules/definitionLists.ts`**:
  - Consumed blank-line-separated 4-space/tab indented continuation paragraphs and 8-space/double-tab indented code blocks inside the active `<dd>` (`['dd'] ... ['p'] / ['pre'] ... ['/dd']`) instead of closing `</dl>` early.
  - Extended `DEF_MARKER_REGEX` to support compact `~ definition` alongside `: definition` while excluding `~~` strikethrough, `~~~` fences, and `~sub~`. Updated Module Syntax JSDoc.
- **`src/modules/emojis.ts`**: Added `yum=😋` to `DEFAULT_EMOJI_TABLE` (now 110 emojis / 117 shortcodes) and updated JSDoc counts.
- **`src/modules/typography.ts`**: Added `(c)`/`(C)` → `©`, `(r)`/`(R)` → `®`, `(tm)`/`(TM)` → `™`, `+-` → `±`, dot-run normalization (`..`/`.....` → `…`, `?.....` → `?..`, `!....` → `!..`), and repeated punctuation collapsing (`!!!!`+ → `!!!`, `????`+ → `???`, `,,`+ → `,`), generalizing the escaped-punctuation guard across `-`, `.`, `!`, `?`, and `,`. Updated Module Syntax JSDoc.
- **Tests**: Updated and expanded `frontmatter.test.ts`, `footnotes.test.ts`, `definitionLists.test.ts`, `emojis.test.ts`, and `typography.test.ts` (+52 new tests covering all new behaviors, XSS/sentinel safety, and `< 500ms` O(N) ReDoS checks).
- **Check results**:
  - `npm run typecheck`: PASS
  - `npx vitest run --no-color`: PASS (49 test files, 3,238 tests passed)
  - `npm run size:check`: PASS (Core Engine `912 B` gzip `<= 1,024 B`, Full Library `32.87 KB` gzip, Presets `20.32 KB` gzip)

## Steps to verify
1. Run `npm run typecheck`, `npx vitest run --no-color`, and `npm run size:check` in the worktree.
2. In the demo or a quick Node script with all 5 modules + `hr`, `lists`, `bold`, `italics`, `links`, `inlineCode`, `indentedCodeBlocks`, `subSup`:
   - Verify a leading `---\n__Advertisement :)__\n---` banner renders `<hr>` + `<p><strong>Advertisement :)</strong></p>` + `<hr>` while `---\ntitle: Hello\n---` still strips cleanly.
   - Verify repeated `[^second]` references emit unique `fnref-2` / `fnref-2-2` IDs with two `↩` backlinks, multi-paragraph footnotes wrap in `<p>...</p>`, and `Inline^[text with **bold** and \`code\`]` numbers sequentially without breaking `x^2^[^1]`.
   - Verify `Term 2\n\n:   Def 2\n\n        { code }\n\n    Third para` keeps `<pre><code>` and `<p>` inside `<dd>`, and `Term 1\n  ~ Def 1` renders `<dl><dt><dd>` without affecting `~~del~~` or `H~2~O`.
   - Verify `:wink: :cry: :laughing: :yum:` renders all 4 emojis (`😉 😢 😆 😋`).
   - Verify `(c) (C) (r) (R) (tm) (TM) +-`, `test.. test... test..... test?..... test!....`, and `!!!!!! ???? ,,` transform cleanly while inline code and backslash escapes stay literal.

## Verification brake
- [x] Pass 1 (`c_849fd395b4f70fd3`): **PASS** — fresh `/verify-simon` verified all 5 modules (`2f4c94a`), XSS/sentinel/O(N) safety, Module Syntax JSDoc, `typecheck`, `3,238/3,238` tests, `build`, and `size:check` (Core `912 bytes` gzip).

## Code improvement opportunities
- Consider adding a dedicated integration test that parses the full `markdown-it` demo `sample.md` fixture end-to-end once Tickets #86 (`ins` / `abbreviations`) land, to guard against cross-module regressions.
- In `definitionLists.ts`, two consecutive blank-line-separated 8-space indented code blocks inside the same `<dd>` currently emit two adjacent `<pre><code>` elements rather than merging them into one; low-priority edge case worth noting if full CommonMark list-item parity is ever desired.
- Late-priority inline plugins (`subSup`, `typography`, `emojis`) run after `footnotes` (priority `85`), so inline `^[...]` footnotes don't get curly quotes/emojis transformed (unlike named `[^id]:` blocks); low-priority future polish.
- An inline footnote inside an unreferenced named footnote block (`[^unused]: see ^[ghost]`) still registers in `state.refs`; low-risk edge case for a future pass.

## Completion checklist (do not skip)
- [x] Implementation complete and tested
- [x] `/verify-simon` PASS recorded
- [x] Merged to `v1.1`
