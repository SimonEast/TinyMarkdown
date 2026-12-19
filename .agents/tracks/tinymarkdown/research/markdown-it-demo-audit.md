# TinyMarkdown `v1.1` vs. `markdown-it` Live Demo Audit

**Date:** 2026-12-18  
**Branch Audited:** `v1.1` (`src/index.ts`, 33 active modules enabled simultaneously)  
**Reference Input:** Exact default demo Markdown from `https://markdown-it.github.io/` (4,606 bytes, verified byte-for-byte identical to `markdown-it/support/demo_template/sample.md` on `master`)

---

## Executive Summary & Action Steps

TinyMarkdown `v1.1` passes **27 of 40** audited demo syntax items (**67.5% PASS**, **6 PARTIAL / 15.0%**, **7 MISSING / 17.5%**), achieving **100% pass rate across all core CommonMark and GFM features** (headings, horizontal rules, emphasis, strikethrough, nested blockquotes, nested & offset lists, inline/indented/fenced code, aligned tables, titled links, autolinks, and inline/reference images) when `frontmatter` is not triggered by the demo's leading `---` rule.

All 13 gaps (`6 PARTIAL`, `7 MISSING`) fall into three crisp buckets:
1. **Real bugs in existing `v1.1` modules (3 high-priority fixes):**
   - `frontmatter` silently swallows the entire 11-line `--- __Advertisement :)__ ... ---` top banner because it never validates that the block interior resembles YAML/TOML key-value syntax.
   - `footnotes` emits **duplicate HTML `id="fnref-2"`** attributes on repeated references (invalid HTML) and flattens multi-paragraph footnote bodies into a single newline-joined `<li>`.
   - `definitionLists` closes `</dl>` before indented follow-up paragraphs/code blocks, causing `indentedCodeBlocks` to swallow both the 8-space code block *and* the 4-space third paragraph into a standalone `<pre><code>` outside `<dl>`.
2. **Small targeted enhancements to existing opt-in modules (3 low-cost upgrades):**
   - Add `:yum:='😋'` to `emojis` default table (~10 bytes) and optionally support an opt-in emoticon flag.
   - Extend `typography` (or add a `symbols`/`extended` option) for `(c)`, `(r)`, `(tm)`, `+-`, and dot-run/punctuation normalization.
   - Support compact `~` definition markers in `definitionLists` (optional or default) and inline footnotes `^[...]` in `footnotes`.
3. **New tiny opt-in modules (2 small plugins):**
   - `ins` (`++Inserted text++` → `<ins>Inserted text</ins>`, ~200 bytes gzip, mirrors `mark.ts`).
   - `abbreviations` (`*[HTML]: Hyper Text Markup Language` → `<abbr title="...">HTML</abbr>`, ~450 bytes gzip).

### Recommended Action Steps

1. **Fix `frontmatter` false-positive swallowing (P0 — Bug):** Add a linear O(N) guard in `src/modules/frontmatter.ts` requiring non-empty YAML frontmatter blocks to contain at least one `key:`-shaped line (and no unindented Markdown-only prose without any key-value pair) before stripping `--- ... ---`.
2. **Fix `footnotes` duplicate `id` & multi-paragraph `<p>` wrapping (P1 — Bug):** Track per-footnote reference counts (`fnref-2`, `fnref-2:1`) with multiple `↩` backlinks and wrap blank-line-separated footnote continuation blocks in `<p>` tags.
3. **Fix `definitionLists` indented continuation blocks (P1 — Bug):** Keep 4-space-indented follow-up paragraphs and 8-space-indented code blocks inside the open `<dd>` (dedenting by 4 spaces before deferring nested blocks), and optionally support `~` markers.
4. **Ship small opt-in parity wins (P2 — Enhancements):** Add `:yum:` to `emojis.ts`; add optional `ins` (`++text++`) and `abbreviations` (`*[ABBR]: ...`) modules; add opt-in `symbols` (`(c)`, `(r)`, `(tm)`, `+-`) and `inlineFootnotes` (`^[...]`) support aligned with `goals.md` tree-shaking rules.

---

## Audit Methodology & Module Configuration

The exact 4,606-byte demo source embedded in `https://markdown-it.github.io/` was extracted and parsed using Node `v22.14.0` (`npx tsx`) against `src/index.ts` on branch `v1.1` with all 33 non-conflicting modules enabled:

- **Block:** `frontmatter()`, `codeBlocks`, `indentedCodeBlocks`, `blockquotes`, `containers()`, `alerts()`, `tables`, `headerlessTables`, `footnotes`, `headings`, `headingIds()`, `toc()`, `hr`, `lists`, `taskLists`, `definitionLists`
- **Inline / HTML:** `inlineCode`, `math()`, `htmlWhitelist()`, `markdownInHtml()`, `htmlEntities`, `emphasis` (in place of `bold` + `italics`), `strikethrough`, `mark`, `subSup`, `brs`, `links`, `referenceLinks`, `autolink()`, `images`, `typography`, `emojis()`, `attrs()`

Because `frontmatter()` swallowed lines 1–11 of the demo, the audit was executed **both with and without `frontmatter()`** to verify the top Advertisement banner independently.

---

## Complete Example-by-Example Coverage Table

| # | Section | Demo Example / Syntax | Status | TinyMarkdown Module(s) | Rendered Output & Discrepancy Notes |
|---|---|---|---|---|---|
| 1 | Top Banner | Leading `---` ... `---` Advertisement wrapper | **PARTIAL** | `frontmatter`, `hr` | **Bug with `frontmatter()` enabled:** `frontmatter` treats lines 1–11 as YAML frontmatter and deletes the entire Advertisement banner (`HTML length: 6,614` vs `6,994`). Without `frontmatter()`, both `---` render `<hr>` cleanly. |
| 2 | Top Banner | Bold links & 2-space wrapped list items (`__[pica](...)__`) | **PASS** | `emphasis`, `links`, `lists` | Renders `<ul><li><strong><a href="...">pica</a></strong> - ...</li>...</ul>` cleanly (when `frontmatter` is off). |
| 3 | Headings | `# h1` through `###### h6` | **PASS** | `headings`, `headingIds` | Renders `<h1 id="h1-heading-8">h1 Heading 8-)</h1>` through `<h6 id="h6-heading">h6 Heading</h6>`. (Literal `8-)` tracked under #28.) |
| 4 | Horizontal Rules | `___`, `---`, `***` | **PASS** | `hr` | All three render `<hr>`. |
| 5 | Typography | `(c) (C) (r) (R) (tm) (TM) +-` | **MISSING** | `typography` | Left literal: `<p>(c) (C) (r) (R) (tm) (TM) +-</p>`. Expected (`markdown-it`): `© © ® ® ™ ™ ±`. Explicitly listed under "Not supported" in `typography.ts`. |
| 6 | Typography | `test.. test... test..... test?..... test!....` | **PARTIAL** | `typography` | Renders `test.. test… test….. test?….. test!….`. Only exact `...` converts to `…`. Expected (`markdown-it`): `test… test… test… test?.. test!..` (`\.{2,}` → `…`, then `([?!])…` → `$1..`). |
| 7 | Typography | `!!!!!! ???? ,,` | **MISSING** | `typography` | Left literal: `!!!!!! ???? ,,`. Expected (`markdown-it`): `!!! ??? ,` (collapsing 4+ `!`/`?` to 3 and 2+ `,` to `,`). |
| 8 | Typography | `--` and `---` dashes | **PASS** | `typography` | Renders `–` (en-dash) and `—` (em-dash). |
| 9 | Typography | `"Smartypants, double quotes" and 'single quotes'` | **PASS** | `typography` | Renders `“Smartypants, double quotes” and ‘single quotes’`. |
| 10 | Emphasis | `**This is bold text**` and `__This is bold text__` | **PASS** | `emphasis` (`bold`) | Both render `<strong>This is bold text</strong>`. |
| 11 | Emphasis | `*This is italic text*` and `_This is italic text_` | **PASS** | `emphasis` (`italics`) | Both render `<em>This is italic text</em>`. |
| 12 | Emphasis | `~~Strikethrough~~` | **PASS** | `strikethrough` | Renders `<del>Strikethrough</del>`. |
| 13 | Blockquotes | Nested `>`, `>>`, `> > >` | **PASS** | `blockquotes` | Renders 3 nested `<blockquote>` levels accurately. |
| 14 | Lists | Unordered nested (`+`, `-`, `*`) + marker-change list split | **PASS** | `lists` | Nested 2-space sub-lists work and changing markers (`*`, `+`, `-`) starts separate `<ul>` blocks matching CommonMark/`markdown-it`. |
| 15 | Lists | Ordered (`1. 2. 3.` + blank lines + `1. 1.`) | **PASS** | `lists` | Produces a single loose `<ol>` with `<p>`-wrapped `<li>` items, matching CommonMark §5.3 & `markdown-it`. |
| 16 | Lists | Ordered list start offset (`57. foo`, `1. bar`) | **PASS** | `lists` | Renders `<ol start="57"><li>foo</li><li>bar</li></ol>`. |
| 17 | Code | Inline `` `code` `` | **PASS** | `inlineCode` | Renders `<code>code</code>`. |
| 18 | Code | 4-space indented code block | **PASS** | `indentedCodeBlocks` | Renders `<pre><code>// Some comments\nline 1...\n</code></pre>`. |
| 19 | Code | Fenced code block (no language) | **PASS** | `codeBlocks` | Renders `<pre><code>Sample text here...\n</code></pre>`; `...` inside fence is properly shielded from `typography`. |
| 20 | Code | Fenced code block with language (```` ``` js ````) | **PASS** | `codeBlocks` | Renders `<pre><code class="language-js">...</code></pre>`. (No bundled syntax highlighter by design.) |
| 21 | Tables | Standard GFM pipe table | **PASS** | `tables` | Renders `<table><thead>...</thead><tbody>...</tbody></table>`. |
| 22 | Tables | Right-aligned columns (`------:` / `-----------:`) | **PASS** | `tables` | Renders `<th align="right">` and `<td align="right">` (GFM `align` attribute vs `markdown-it`'s `style="text-align:right"`). |
| 23 | Links | Inline link `[link text](...)` & titled link `[...](... "title text!")` | **PASS** | `links` | Both render accurately with `href` and `title="title text!"`. |
| 24 | Links | Bare URL autolink (`https://github.com/nodeca/pica`) | **PASS** | `autolink` | Auto-converts bare URL to `<a href="https://github.com/nodeca/pica">...</a>`. |
| 25 | Images | Inline `![Minion](...)` & titled `![Stormtroopocat](... "The Stormtroopocat")` | **PASS** | `images` | Both render `<img src="..." alt="..." />` with `title` preserved. |
| 26 | Images | Reference-style image (`![Alt text][id]` + `[id]: url "The Dojocat"`) | **PASS** | `images`, `referenceLinks` | Renders `<img src="https://octodex.github.com/images/dojocat.jpg" alt="Alt text" title="The Dojocat" />`; definition line is stripped. |
| 27 | Plugins: Emojis | Classic shortcodes `:wink: :cry: :laughing: :yum:` | **PARTIAL** | `emojis` | Renders `😉 😢 😆 :yum:`. 3 of 4 convert; `:yum:` is absent from the curated 109-emoji `DEFAULT_EMOJI_TABLE` (workaround: `emojis({ custom: { yum: '😋' } })`). |
| 28 | Plugins: Emojis | ASCII emoticons (`:)`, `8-)`, `:-)`, `:-(`, `;)`) | **MISSING** | `emojis` | All 5 emoticons stay literal across the top banner, `h1`, and Emojis section. Explicitly unsupported in `emojis.ts` to keep bundle lean and avoid false positives. |
| 29 | Plugins: Sub/Sup | `19^th^` and `H~2~O` | **PASS** | `subSup` | Renders `19<sup>th</sup>` and `H<sub>2</sub>O`. |
| 30 | Plugins: `<ins>` | `++Inserted text++` (and heading `[\<ins>](...)`) | **MISSING** | *(None)* | Renders literal `<p>++Inserted text++</p>`. Expected: `<p><ins>Inserted text</ins></p>`. (Backslash-escaped heading `[\<ins>](...)` renders `&lt;ins&gt;` cleanly.) |
| 31 | Plugins: `<mark>` | `==Marked text==` (and heading `[\<mark>](...)`) | **PASS** | `mark` | Renders `<p><mark>Marked text</mark></p>` and `<h3 id="mark"><a ...>&lt;mark&gt;</a></h3>`. |
| 32 | Plugins: Footnotes | Named refs (`[^first]`, `[^second]`) & `<section class="footnotes">` | **PASS** | `footnotes` | Sequential numbering (`1`, `2`), `<sup id="fnref-1"><a href="#fn-1" class="footnote-ref">1</a></sup>`, and `<section class="footnotes">` with `↩` backlinks work. |
| 33 | Plugins: Footnotes | Multi-paragraph definition (`[^first]`) | **PARTIAL** | `footnotes` | Indented second paragraph (`and multiple paragraphs.`) is merged into the same `<li>` with a raw `\n` instead of separate `<p>` blocks (`<li id="fn-1"><p>...</p><p>... <a ...>↩</a></p></li>`). |
| 34 | Plugins: Footnotes | Duplicated footnote reference (`[^second]` referenced twice) | **PARTIAL** | `footnotes` | Both references emit identical `id="fnref-2"` (**invalid duplicate HTML ID**), and `<li id="fn-2">` emits only a single `↩` backlink instead of distinct `fnref-2` / `fnref-2:1` IDs and two backlinks. |
| 35 | Plugins: Footnotes | Inline footnote (`Inline footnote^[Text of inline footnote] definition.`) | **MISSING** | `footnotes` | Renders literal `Inline footnote^[Text of inline footnote] definition.`. Explicitly listed under "Not supported" in `footnotes.ts`. |
| 36 | Plugins: Deflists | Loose `Term\n\n:   Def` with lazy continuation & inline markup in `<dt>` | **PASS** | `definitionLists` | `Term 1` (with lazy continuation) and `Term 2 with <em>inline markup</em>` render valid `<dl>`, `<dt>`, `<dd>`. |
| 37 | Plugins: Deflists | Multi-paragraph & nested indented code inside `<dd>` (`Term 2`) | **PARTIAL** | `definitionLists`, `indentedCodeBlocks` | **Broken layout:** `definitionLists` closes `</dl>` after `Definition 2`. `indentedCodeBlocks` (priority 55) then merges both the 8-space `{ some code... }` block *and* the 4-space `Third paragraph of definition 2.` into a single `<pre><code>` outside `<dl>`. |
| 38 | Plugins: Deflists | Compact `~` syntax (`Term 1\n  ~ Definition 1`, `~ Definition 2a/2b`) | **MISSING** | `definitionLists` | Renders as plain `<p>` paragraphs because `DEF_MARKER_REGEX` only matches `:`. (`~` is `markdown-it-deflist`/Pandoc syntax; MultiMarkdown uses `:`.) |
| 39 | Plugins: Abbreviations | `*[HTML]: Hyper Text Markup Language` + whole-word `HTML` vs `xxxHTMLyyy` | **MISSING** | *(None)* | No `abbreviations` module exists. Definition renders literally (`<p>*[HTML]: Hyper Text Markup Language</p>`) and `HTML` is not wrapped in `<abbr title="...">`. |
| 40 | Plugins: Containers | `::: warning\n*here be dragons*\n:::` | **PASS** | `containers` | Renders `<div class="custom-block warning"><p class="custom-block-title">WARNING</p><p><em>here be dragons</em></p></div>`. Uses VitePress-style default title (vs `markdown-it-container`'s custom-renderer `<div class="warning">`). |

¹ **Status definitions:** **PASS** = renders semantically equivalent HTML matching `markdown-it` demo expectations; **PARTIAL** = feature exists in TinyMarkdown `v1.1` but exhibits a bug, missing edge case, or broken interaction on the demo input; **MISSING** = syntax is not implemented in `v1.1` and passes through as literal text.

---

## Summary Metrics

- **Total Demo Syntax Items Audited:** 40
- **PASS:** 27 (67.5%)
- **PARTIAL:** 6 (15.0%)
- **MISSING:** 7 (17.5%)
- **Core CommonMark / GFM Parity (items 2–4, 10–26):** 20 / 20 PASS (100.0%, excluding `frontmatter` collision on item #1)
- **Typography Parity (items 5–9):** 2 PASS, 1 PARTIAL, 2 MISSING
- **Plugins Parity (items 27–40):** 5 PASS, 4 PARTIAL, 5 MISSING

---

## Prioritized Fix Recommendations

### Tier 1 — Bugs in Existing Modules (Fix First)

1. **`frontmatter.ts` — Prevent swallowing non-frontmatter `--- ... ---` Markdown blocks (P0)**
   - **Root cause:** `src/modules/frontmatter.ts` (lines 139–179) strips anything between a line-0 `---` and the next `---` without inspecting the interior. Any document beginning with a horizontal rule `---` (like the `markdown-it` demo banner) loses its entire opening section.
   - **Fix:** Before accepting a `--- ... ---` (or `+++ ... +++`) block as frontmatter, run a fast O(N) structural check on the interior lines: require at least one top-level `key:` line for YAML (e.g., `/^[A-Za-z0-9_.-]+[ \t]*:/`) or `key =` / `[section]` line for TOML, and reject if the first non-empty, non-comment line is plain Markdown prose/formatting without a key-value structure.
   - **Estimated size impact:** ~80–120 bytes gzip.

2. **`footnotes.ts` — Fix duplicate `id="fnref-N"` & multi-paragraph `<p>` wrapping (P1)**
   - **Root cause:** `src/modules/footnotes.ts` tracks only `Map<id, num>` (not occurrence count), so repeated `[^second]` references emit duplicate `id="fnref-2"` attributes and only one backref. Multi-paragraph definitions join blank-line-separated chunks with `\n` instead of `<p>` tags.
   - **Fix:**
     - Track `counts: Map<string, number>` so the 1st reference gets `id="fnref-2"`, the 2nd gets `id="fnref-2:1"`, etc., and emit one `↩` backlink per occurrence (`#fnref-2`, `#fnref-2:1`).
     - Preserve paragraph breaks inside `x-fn` definitions (e.g. join continuation chunks with `\n\n` when separated by a blank line, and split into `<p>...</p>` during render when multiple paragraphs exist).
   - **Estimated size impact:** ~120–180 bytes gzip.

3. **`definitionLists.ts` — Handle 4-space indented continuation blocks inside `<dd>` (P1)**
   - **Root cause:** `src/modules/definitionLists.ts` processes only single `p` tuples, immediately pushing `['/dl']` after `Definition 2`. Subsequent 4-space-indented paragraphs (`Third paragraph of definition 2.`) and 8-space code blocks (`{ some code... }`) fall through to `indentedCodeBlocks` (priority 55) as a single `<pre><code>` outside `<dl>`.
   - **Fix:** While an open `<dd>` is active, consume immediately following `p` blocks whose lines are indented by `>= 4` spaces (or a tab), dedent by 4 spaces, and emit nested blocks (`['p', ...]` or `['pre', ...]` if still 4+ spaces indented after dedent) inside `<dd>...</dd>` before closing `['/dl']`.
   - **Estimated size impact:** ~200–300 bytes gzip.

### Tier 2 — Small Enhancements to Existing Opt-In Modules

4. **`emojis.ts` — Add `:yum:` to `DEFAULT_EMOJI_TABLE` (and consider optional emoticons) (P2)**
   - Adding `yum=😋` to `DEFAULT_EMOJI_TABLE` costs ~8 bytes and achieves 4/4 on the `markdown-it` classic shortcode demo.
   - Keep ASCII emoticons (`:)`, `8-)`, `:-)`, `:-(`, `;)`) strictly opt-in (e.g. `emojis({ emoticons: true })` or a separate tiny `emoticons` module) to avoid corrupting prose, code-adjacent text, or `8-)` lists.

5. **`definitionLists.ts` — Optional compact `~` definition marker (P2)**
   - In `DEF_MARKER_REGEX`, supporting `^ {0,3}(?::|~(?!~))[ \t]+(.*)$` (explicitly excluding `~~` strikethrough and `~~~` code fences) enables `markdown-it-deflist` / Pandoc compact `~` lists in ~30 bytes while preserving MultiMarkdown `:` compatibility.

6. **`typography.ts` — Optional extended typographer symbols & dot-run normalization (P2)**
   - Current `typography` is a plain `Plugin` constant (~600 bytes). To avoid bloating existing presets (`qaPreset`), either:
     - Add a separate tiny opt-in `typographySymbols` module (~150 bytes gzip) handling `(c)`/`(C)` → `©`, `(r)`/`(R)` → `®`, `(tm)`/`(TM)` → `™`, `+-` → `±`, dot-run normalization (`\.{2,}` → `…`, `([?!])…` → `$1..`), and punctuation collapsing (`([?!]){4,}` → `$1$1$1`, `,{2,}` → `,`), **or**
     - Add `typography.ts` options (if converted to a dual plugin/factory or separate export) while keeping `qaPreset` lean.

7. **`footnotes.ts` — Inline footnotes `^[...]` (P3)**
   - Add an inline pass (or opt-in `inlineFootnotes` flag/module) matching `^\[([^\[\]\n]+)\]` (skipping HTML tags/sentinels), registering synthetic auto-numbered definitions into `FootnoteState` so inline and named footnotes share unified sequential numbering.
   - **Estimated size impact:** ~150–200 bytes gzip.

### Tier 3 — Small New Opt-In Modules

8. **`src/modules/ins.ts` — `++Inserted text++` → `<ins>Inserted text</ins>` (P2)**
   - Mirrors `src/modules/mark.ts` (`==...==` → `<mark>...</mark>`) almost line-for-line, skipping HTML tags, sentinels, and backslash escapes, with strict linear O(N) matching and zero XSS surface.
   - **Estimated size impact:** ~200–250 bytes gzip (0 bytes when not imported).

9. **`src/modules/abbreviations.ts` — `*[ABBR]: Full Title` → `<abbr title="Full Title">ABBR</abbr>` (P3)**
   - Block hook extracts `^\*\[([^\]]+)\]:[ \t]*(.*)$` definitions (stripping them from output and escaping titles via `escapeAttr(escapeHtml(...))`).
   - Inline/render hook replaces whole-word matches (`\bABBR\b` or Unicode-aware word boundaries) outside HTML tags, sentinels, and URLs, ensuring `HTML` converts while `xxxHTMLyyy` stays untouched.
   - **Security note:** Must escape both the abbreviation key (regex-escaped) and title attribute (`escapeAttr`), and skip `<a ...>`, `<code>`, and existing `<abbr>` tags.
   - **Estimated size impact:** ~400–550 bytes gzip (0 bytes when not imported).
