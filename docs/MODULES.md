# TinyMarkdown Modules Reference

TinyMarkdown starts with a **982 bytes** (minified + gzipped) core engine that intentionally renders only `<p>` paragraphs out of the box. Every other piece of Markdown syntax is an opt-in, tree-shakable module — anything you don't import is dropped by your bundler (`"sideEffects": false`).

All modules are exported from `'tinymkdown'`. The streaming utilities (`createMarkdownStream`, `completePartialMarkdown`) are available from `'tinymkdown/streaming'` (standalone subpath with zero core dependency — usable with `'tinymkdown/presets'` or other Markdown libraries) or directly from `'tinymkdown'`.

For pre-bundled combinations, see **[`docs/PRESETS.md`](./PRESETS.md)**. For security policies and XSS protections, see **[`docs/SECURITY.md`](./SECURITY.md)**.

## Quick Index

| Category | Modules |
| :--- | :--- |
| **Block** | [`headings`](#headings), [`codeBlocks`](#codeblocks), [`indentedCodeBlocks`](#indentedcodeblocks), [`blockquotes`](#blockquotes), [`lists`](#lists), [`taskLists`](#tasklists), [`tables`](#tables), [`headerlessTables`](#headerlesstables), [`hr`](#hr) |
| **Inline** | [`bold`](#bold), [`italics`](#italics), [`emphasis`](#emphasis), [`strikethrough`](#strikethrough), [`mark`](#mark), [`ins`](#ins), [`subSup`](#subsup), [`inlineCode`](#inlinecode), [`links`](#links), [`referenceLinks`](#referencelinks), [`autolink`](#autolink), [`images`](#images), [`brs`](#brs), [`typography`](#typography) |
| **HTML & Entities** | [`htmlWhitelist`](#htmlwhitelist), [`htmlUnrestricted`](#htmlunrestricted), [`markdownInHtml`](#markdowninhtml), [`htmlEntities`](#htmlentities), [`htmlEntitiesLite`](#htmlentitieslite) |
| **Extensions** | [`frontmatter`](#frontmatter), [`containers`](#containers), [`alerts`](#alerts), [`definitionLists`](#definitionlists), [`footnotes`](#footnotes), [`abbreviations`](#abbreviations), [`headingIds`](#headingids), [`toc`](#toc), [`math`](#math), [`emojis`](#emojis), [`attrs`](#attrs) *(incl. `classes`)*, [`safeOutput`](#safeoutput), [`codeAnnotations`](#codeannotations), [`codeGroups`](#codegroups), [`codeHighlight`](#codehighlight) |
| **Streaming** | [`completePartialMarkdown`](#completepartialmarkdown) *(`tinymkdown/streaming`)* |

*Module sizes below are measured individually with Vite + `terser` (3 passes) + gzip. Sizes up to `1,536 bytes` are shown in `bytes`; larger modules are shown in `KB`.*

---

## Block Modules

### `headings`

Parses ATX-style headings (`#`–`######`) and Setext-style underlined headings (`===` / `---`) into `<h1>`–`<h6>`.

- **Min + Gzip:** `757 bytes`
- **Included in presets:** `basic`, `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `vitepress`
- **Options:** None

```js
import { tinyMarkdown, headings } from 'tinymkdown';
const md = tinyMarkdown(headings);
```

**Markdown:**

```markdown
# Main Title
## Subtitle ##

Setext H1
=========

Setext H2
---------
```

**Rendered HTML:**

```html
<h1>Main Title</h1>
<h2>Subtitle</h2>
<h1>Setext H1</h1>
<h2>Setext H2</h2>
```

**Notes & companion modules:** Supports 0–3 leading spaces, empty ATX headings (`##`), and multi-line Setext headings. For automatic `id` slugs and permalink `#` anchors, add [`headingIds`](#headingids). For standalone `---` dividers, add [`hr`](#hr).

### `codeBlocks`

Parses fenced code blocks (` ``` ` or `~~~`, 3+ fence characters) into `<pre><code>...</code></pre>` with optional `class="language-*"`.

- **Min + Gzip:** `878 bytes`
- **Included in presets:** `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `vitepress`
- **Options:** None

```js
import { tinyMarkdown, codeBlocks } from 'tinymkdown';
const md = tinyMarkdown(codeBlocks);
```

**Markdown:**

````markdown
```ts
const sum = (a: number, b: number) => a + b;
```
````

**Rendered HTML:**

```html
<pre><code class="language-ts">const sum = (a: number, b: number) =&gt; a + b;
</code></pre>
```

**Notes & companion modules:** Shields code contents from all block/inline hooks and escapes HTML characters. Supports longer closing fences and fences nested inside [`blockquotes`](#blockquotes). For 4-space indented code blocks, use [`indentedCodeBlocks`](#indentedcodeblocks); for inline backtick spans, use [`inlineCode`](#inlinecode).

### `indentedCodeBlocks`

Parses 4-space or tab-indented code blocks (CommonMark §4.4) into `<pre><code>...</code></pre>`.

- **Min + Gzip:** `712 bytes`
- **Included in presets:** `qa`, `gfmSafe`, `gfm`, `commonmark`, `vitepress`
- **Options:** None

```js
import { tinyMarkdown, indentedCodeBlocks } from 'tinymkdown';
const md = tinyMarkdown(indentedCodeBlocks);
```

**Markdown:**

```markdown
    const a = 1;
    console.log(a);
```

**Rendered HTML:**

```html
<pre><code>const a = 1;
console.log(a);
</code></pre>
```

**Notes & companion modules:** Runs after [`lists`](#lists) so indented list continuations are never misread as code blocks, and never interrupts an active paragraph. For fenced code blocks with language classes, use [`codeBlocks`](#codeblocks).

### `blockquotes`

Parses `>`-prefixed lines into `<blockquote>...</blockquote>`, including arbitrary nesting and CommonMark §5.1 lazy continuation lines.

- **Min + Gzip:** `1,437 bytes`
- **Included in presets:** `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `vitepress`
- **Options:** None

```js
import { tinyMarkdown, blockquotes } from 'tinymkdown';
const md = tinyMarkdown(blockquotes);
```

**Markdown:**

```markdown
> Outer quote
>
> > Nested quote
```

**Rendered HTML:**

```html
<blockquote>
<p>Outer quote</p>
<blockquote>
<p>Nested quote</p>
</blockquote>
</blockquote>
```

**Notes & companion modules:** Iteratively parses inner blocks (headings, lists, tables, fenced code blocks, and inline formatting) without recursion limits. Pair with [`alerts`](#alerts) for GitHub/Obsidian `> [!NOTE]` callouts.

### `lists`

Parses unordered (`-`, `*`, `+`) and ordered (`1.`, `1)`) lists into `<ul>`/`<ol>` and `<li>`, supporting CommonMark §5.2–5.3 nesting, custom `start="N"`, marker-change splitting, and tight vs. loose `<p>` wrapping.

- **Min + Gzip:** `2.38 KB`
- **Included in presets:** `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `vitepress`
- **Options:** None

```js
import { tinyMarkdown, lists } from 'tinymkdown';
const md = tinyMarkdown(lists);
```

**Markdown:**

```markdown
- First item
  - Nested item
- Second item

3. Starts at three
4. Four
```

**Rendered HTML:**

```html
<ul>
<li>First item
<ul>
<li>Nested item</li>
</ul>
</li>
<li>Second item</li>
</ul>
<ol start="3">
<li>Starts at three</li>
<li>Four</li>
</ol>
```

**Notes & companion modules:** For `- [ ]` / `- [x]` checkboxes, add [`taskLists`](#tasklists). For `Term\n: Definition` lists, use [`definitionLists`](#definitionlists).

### `taskLists`

Converts leading `[ ] `, `[x] `, and `[X] ` inside list items into disabled `<input type="checkbox">` elements. Requires [`lists`](#lists).

- **Min + Gzip:** `265 bytes`
- **Included in presets:** `gfmSafe`, `gfm`, `vitepress`
- **Options:** None

```js
import { tinyMarkdown, lists, taskLists } from 'tinymkdown';
const md = tinyMarkdown(lists, taskLists);
```

**Markdown:**

```markdown
- [x] Write docs
- [ ] Publish v1.1
```

**Rendered HTML:**

```html
<ul>
<li><input type="checkbox" checked disabled> Write docs</li>
<li><input type="checkbox" disabled> Publish v1.1</li>
</ul>
```

**Notes & companion modules:** Must be paired with [`lists`](#lists). Only matches checkboxes at the start of a list item followed by whitespace; always emits `disabled` checkboxes.

### `tables`

Parses GitHub-Flavored Markdown (GFM) pipe tables with header rows, optional outer pipes, escaped pipes (`\|`), and `:---` / `:---:` / `---:` column alignment.

- **Min + Gzip:** `796 bytes`
- **Included in presets:** `qa`, `gfmSafe`, `gfm`, `vitepress`
- **Options:** None

```js
import { tinyMarkdown, tables } from 'tinymkdown';
const md = tinyMarkdown(tables);
```

**Markdown:**

```markdown
| Feature | Status | Score |
| :--- | :---: | ---: |
| Modular | Done | 100 |
```

**Rendered HTML:**

```html
<table>
<thead>
<tr>
<th align="left">Feature</th>
<th align="center">Status</th>
<th align="right">Score</th>
</tr>
</thead>
<tbody>
<tr>
<td align="left">Modular</td>
<td align="center">Done</td>
<td align="right">100</td>
</tr>
</tbody>
</table>
```

**Notes & companion modules:** For MultiMarkdown tables without a header row, pair with [`headerlessTables`](#headerlesstables).

### `headerlessTables`

Adds MultiMarkdown support for tables without a header row (either starting directly with the delimiter row or using an empty header row). Requires [`tables`](#tables).

- **Min + Gzip:** `707 bytes`
- **Included in presets:** None *(opt-in)*
- **Options:** None

```js
import { tinyMarkdown, tables, headerlessTables } from 'tinymkdown';
const md = tinyMarkdown(tables, headerlessTables);
```

**Markdown:**

```markdown
| :--- | ---: |
| Status | Active |
| Version | 1.1 |
```

**Rendered HTML:**

```html
<table>
<tbody>
<tr>
<td align="left">Status</td>
<td align="right">Active</td>
</tr>
<tr>
<td align="left">Version</td>
<td align="right">1.1</td>
</tr>
</tbody>
</table>
```

**Notes & companion modules:** Safely no-ops if [`tables`](#tables) is not registered. Supports column alignment, optional outer pipes, and escaped pipes (`\|`).

### `hr`

Parses thematic break dividers (`---`, `***`, `___`, with optional spaces/tabs between markers) into `<hr>`.

- **Min + Gzip:** `289 bytes`
- **Included in presets:** `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `vitepress`
- **Options:** None

```js
import { tinyMarkdown, hr } from 'tinymkdown';
const md = tinyMarkdown(hr);
```

**Markdown:**

```markdown
Above

---

Below
```

**Rendered HTML:**

```html
<p>Above</p>
<hr>
<p>Below</p>
```

**Notes & companion modules:** Requires 3+ matching characters on a line with 0–3 leading spaces. Setext `<h2>` underlines (`Title\n---`) are handled by [`headings`](#headings) at higher priority.

---

## Inline Modules

### `bold`

Lightweight regex-based bold parser converting `**text**` / `__text__` into `<strong>` and `***text***` / `___text___` into `<strong><em>`.

- **Min + Gzip:** `284 bytes`
- **Included in presets:** `basic`, `standard`, `qa`
- **Options:** None

```js
import { tinyMarkdown, bold } from 'tinymkdown';
const md = tinyMarkdown(bold);
```

**Markdown:**

```markdown
This is **bold** and ***bold italic***.
```

**Rendered HTML:**

```html
<p>This is <strong>bold</strong> and <strong><em>bold italic</em></strong>.</p>
```

**Notes & companion modules:** Enforces space-flanking and intraword underscore suppression (`foo__bar__baz` stays literal). Pair with [`italics`](#italics) (`527 bytes` combined) for lightweight UIs, or replace both with [`emphasis`](#emphasis) (`1,147 bytes`) for full CommonMark §6.2 nesting and Rule of 3.

### `italics`

Lightweight regex-based italics parser converting `*text*` and `_text_` into `<em>text</em>`.

- **Min + Gzip:** `243 bytes`
- **Included in presets:** `basic`, `standard`, `qa`
- **Options:** None

```js
import { tinyMarkdown, italics } from 'tinymkdown';
const md = tinyMarkdown(italics);
```

**Markdown:**

```markdown
This is *italic* and _also italic_.
```

**Rendered HTML:**

```html
<p>This is <em>italic</em> and <em>also italic</em>.</p>
```

**Notes & companion modules:** Enforces space-flanking (`2 * 3 * 4` stays literal) and intraword underscore suppression (`foo_bar_baz` stays literal). Pair with [`bold`](#bold) or replace both with [`emphasis`](#emphasis).

### `emphasis`

Full CommonMark §6.2 linear-time delimiter-stack emphasis and strong-emphasis parser. Drop-in replacement for [`bold`](#bold) + [`italics`](#italics).

- **Min + Gzip:** `1,147 bytes`
- **Included in presets:** `gfmSafe`, `gfm`, `commonmark`, `vitepress`
- **Options:** None

```js
import { tinyMarkdown, emphasis } from 'tinymkdown';
const md = tinyMarkdown(emphasis);
```

**Markdown:**

```markdown
***foo** bar* and **a *nested* run**
```

**Rendered HTML:**

```html
<p><em><strong>foo</strong> bar</em> and <strong>a <em>nested</em> run</strong></p>
```

**Notes & companion modules:** Implements CommonMark Rule of 3, Unicode punctuation flanking, intraword `_` suppression, and HTML/link scope isolation. Do not pair with `bold` or `italics` unless needed — `emphasis` handles both.

### `strikethrough`

Converts GFM double-tilde `~~text~~` into `<del>text</del>`.

- **Min + Gzip:** `177 bytes`
- **Included in presets:** `qa`, `gfmSafe`, `gfm`, `vitepress`
- **Options:** None

```js
import { tinyMarkdown, strikethrough } from 'tinymkdown';
const md = tinyMarkdown(strikethrough);
```

**Markdown:**

```markdown
Price: ~~$20~~ $15
```

**Rendered HTML:**

```html
<p>Price: <del>$20</del> $15</p>
```

**Notes & companion modules:** Rejects space-padded (`~~ text ~~`), empty (`~~~~`), and 3+ tilde (`~~~`) runs. Skips HTML tags/attributes and code spans. For single-tilde subscript (`~text~`), use [`subSup`](#subsup); for inserted text (`++text++`), use [`ins`](#ins).

### `mark`

Converts `==highlighted text==` (`markdown-it-mark` / Obsidian syntax) into `<mark>highlighted text</mark>`.

- **Min + Gzip:** `168 bytes`
- **Included in presets:** None *(opt-in)*
- **Options:** None

```js
import { tinyMarkdown, mark } from 'tinymkdown';
const md = tinyMarkdown(mark);
```

**Markdown:**

```markdown
This is ==highlighted== text.
```

**Rendered HTML:**

```html
<p>This is <mark>highlighted</mark> text.</p>
```

**Notes & companion modules:** Rejects space-padded (`== text ==`), empty (`====`), and 3+ equals (`===`) runs; allows inner single `=` (`==a = b==`). Composes cleanly with `bold`, `italics`, `emphasis`, and `links`.

### `ins`

Converts `++inserted text++` (`markdown-it-ins` syntax) into `<ins>inserted text</ins>`.

- **Min + Gzip:** `171 bytes`
- **Included in presets:** None *(opt-in)*
- **Options:** None

```js
import { tinyMarkdown, ins } from 'tinymkdown';
const md = tinyMarkdown(ins);
```

**Markdown:**

```markdown
Replace ~~old~~ ++new++ wording.
```

**Rendered HTML (with `strikethrough` and `ins`):**

```html
<p>Replace <del>old</del> <ins>new</ins> wording.</p>
```

**Notes & companion modules:** Rejects space-padded (`++ text ++`), empty (`++++`), and 3+ plus (`+++`) runs; allows inner single `+` (`++1 + 2++`). Skips HTML tags/attributes and stashed code/escape sentinels.

### `subSup`

Converts Pandoc / MultiMarkdown single-tilde `~text~` into `<sub>` and single-caret `^text^` into `<sup>`.

- **Min + Gzip:** `219 bytes`
- **Included in presets:** None *(opt-in)*
- **Options:** None

```js
import { tinyMarkdown, subSup } from 'tinymkdown';
const md = tinyMarkdown(subSup);
```

**Markdown:**

```markdown
Water is H~2~O and area is r^2^ (or foo~a\ b~).
```

**Rendered HTML:**

```html
<p>Water is H<sub>2</sub>O and area is r<sup>2</sup> (or foo<sub>a b</sub>).</p>
```

**Notes & companion modules:** Rejects unescaped spaces inside spans (`~a b~` stays literal; escape spaces with `\ `) and never collides with `~~strikethrough~~` ([`strikethrough`](#strikethrough)) or `[^1]` ([`footnotes`](#footnotes)).

### `inlineCode`

Parses single- and multi-backtick code spans (`` `code` ``, ``` ``code with `tick` `` ```) into `<code>...</code>`, shielding contents from HTML and inline Markdown hooks.

- **Min + Gzip:** `476 bytes`
- **Included in presets:** `basic`, `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `vitepress`
- **Options:** None

```js
import { tinyMarkdown, inlineCode } from 'tinymkdown';
const md = tinyMarkdown(inlineCode);
```

**Markdown:**

```markdown
Run `npm install tinymkdown` or ``use `backticks` safely``.
```

**Rendered HTML:**

```html
<p>Run <code>npm install tinymkdown</code> or <code>use `backticks` safely</code>.</p>
```

**Notes & companion modules:** Follows CommonMark §6.1 whitespace normalization (line breaks become spaces; one leading/trailing space is stripped when padded on both sides and non-empty). For multi-line code blocks, use [`codeBlocks`](#codeblocks) or [`indentedCodeBlocks`](#indentedcodeblocks).

### `links`

Parses inline Markdown links (`[text](url)` and `[text](url "title")`) into `<a href="...">text</a>` with built-in URL protocol validation.

- **Min + Gzip:** `1,029 bytes`
- **Included in presets:** `basic`, `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `vitepress`
- **Options:** None

```js
import { tinyMarkdown, links } from 'tinymkdown';
const md = tinyMarkdown(links);
```

**Markdown:**

```markdown
See [TinyMarkdown](https://simoneast.github.io/TinyMarkdown/ "Live Demo").
```

**Rendered HTML:**

```html
<p>See <a href="https://simoneast.github.io/TinyMarkdown/" title="Live Demo">TinyMarkdown</a>.</p>
```

**Notes & companion modules:** Dangerous URL schemes (`javascript:`, `vbscript:`, `data:`, `file:`, protocol-relative `//`) are automatically neutralized to plain label text. Supports angle-bracket URLs (`<url with spaces>`) and balanced nested parentheses. For `[text][id]` links, add [`referenceLinks`](#referencelinks); for bare URLs, add [`autolink`](#autolink).

### `referenceLinks`

Parses CommonMark §4.7 / §6.5 reference-style links and images (`[text][id]`, `[id][]`, `[id]`, `![alt][id]`, `![id][]`, `![id]`) using `[id]: url "title"` definitions.

- **Min + Gzip:** `3.11 KB`
- **Included in presets:** `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `vitepress`
- **Options:** None

```js
import { tinyMarkdown, referenceLinks } from 'tinymkdown';
const md = tinyMarkdown(referenceLinks);
```

**Markdown:**

```markdown
Read the [Docs][docs] or view ![Logo][logo].

[docs]: https://example.com/docs "Documentation"
[logo]: https://example.com/logo.png
```

**Rendered HTML:**

```html
<p>Read the <a href="https://example.com/docs" title="Documentation">Docs</a> or view <img src="https://example.com/logo.png" alt="Logo" />.</p>
```

**Notes & companion modules:** Case-insensitive whitespace-collapsed labels, first-definition-wins, and full `isSafeUrl()` sanitization. For inline links/images, use [`links`](#links) and [`images`](#images); for footnotes (`[^id]`), use [`footnotes`](#footnotes).

### `autolink`

Converts CommonMark §6.5 angle-bracket autolinks (`<https://...>`) and optional bare URLs, emails, and common-TLD domains into clickable `<a>` links.

- **Min + Gzip:** `1,179 bytes`
- **Included in presets:** `qa`, `gfmSafe`, `gfm`, `commonmark`, `vitepress`
- **Options:** Factory function `autolink(options?)`

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `bareUrls` | `boolean` | `true` | Link bare `http://` / `https://` URLs (and bare emails when `emails: true`) with smart trailing punctuation trimming. |
| `emails` | `boolean` | `false` | Link `<user@example.com>`, `mailto:` links, and (when `bareUrls: true`) bare email addresses. |
| `bareDomains` | `boolean` | `false` | Link bare domains with common TLDs such as `www.example.com` or `example.org/docs`. |

```js
import { tinyMarkdown, autolink } from 'tinymkdown';
const md = tinyMarkdown(autolink({ emails: true, bareDomains: true }));
```

**Markdown:**

```markdown
Visit https://example.com or email hi@example.com.
```

**Rendered HTML:**

```html
<p>Visit <a href="https://example.com">https://example.com</a> or email <a href="mailto:hi@example.com">hi@example.com</a>.</p>
```

**Notes & companion modules:** Angle-bracket `<https://...>` links are always enabled and validated via `isSafeUrl()`. Non-allowlisted schemes (`javascript:`, `data:`, `file:`, `irc:`) are rejected for XSS safety.

### `images`

Parses inline image syntax (`![alt](src)` and `![alt](src "title")`) into `<img src="..." alt="..." />` with URL protocol allowlisting and plain-text `alt` extraction.

- **Min + Gzip:** `1,304 bytes`
- **Included in presets:** `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `vitepress`
- **Options:** None

```js
import { tinyMarkdown, images } from 'tinymkdown';
const md = tinyMarkdown(images);
```

**Markdown:**

```markdown
![Cat](cat.png "Cute Cat")
```

**Rendered HTML:**

```html
<p><img src="cat.png" alt="Cat" title="Cute Cat" /></p>
```

**Notes & companion modules:** Dangerous `src` schemes render alt text as plain text instead of an `<img>` tag. For reference-style images (`![alt][id]`), add [`referenceLinks`](#referencelinks).

### `brs`

Converts two trailing ASCII spaces or a trailing backslash before a newline into `<br>\n` (CommonMark §6.7–6.8) and normalizes leading/trailing paragraph line spaces.

- **Min + Gzip:** `289 bytes`
- **Included in presets:** `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `vitepress`
- **Options:** None

```js
import { tinyMarkdown, brs } from 'tinymkdown';
const md = tinyMarkdown(brs);
```

**Markdown:**

```markdown
Line one\
Line two
```

**Rendered HTML:**

```html
<p>Line one<br>
Line two</p>
```

**Notes & companion modules:** Soft line breaks (single `\n` without 2+ trailing spaces or `\`) stay newlines. Raw `<br>` HTML tags require [`htmlWhitelist`](#htmlwhitelist) or [`htmlUnrestricted`](#htmlunrestricted).

### `typography`

Applies smart typographic replacements: curly quotes/apostrophes, em/en dashes (`---` / `--`), ellipsis (`...`), copyright/trademark/plus-minus symbols (`(c)`, `(r)`, `(tm)`, `+-`), and repeated punctuation collapsing.

- **Min + Gzip:** `583 bytes`
- **Included in presets:** `qa`
- **Options:** None

```js
import { tinyMarkdown, typography } from 'tinymkdown';
const md = tinyMarkdown(typography);
```

**Markdown:**

```markdown
(c) 2026 --- "don't wait..."
```

**Rendered HTML:**

```html
<p>© 2026 — “don’t wait…”</p>
```

**Notes & companion modules:** Skips HTML tags/attributes, stashed inline code spans, backslash-escaped runs (`\---`, `\...`, `\(c)`), and bare `http(s)://` URLs.

---

## HTML & Entities Modules

### `htmlWhitelist`

Safe HTML allowlist for untrusted user input: permits configured HTML tags and attributes while escaping unlisted tags (like `<script>`, `<iframe>`, `<svg>`, `<style>`) as plain text and stripping `on*` handlers, `style`, `srcdoc`, and unsafe URLs.

- **Min + Gzip:** `1.73 KB`
- **Included in presets:** `qa`, `gfmSafe`
- **Options:** Factory function `htmlWhitelist(options?)`

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `tags` | `string[]` | 43 safe tags (`b`, `i`, `strong`, `em`, `kbd`, `br`, `details`, `summary`, `mark`, `sub`, `sup`, `del`, `ins`, `p`, `div`, `span`, `blockquote`, `hr`, `pre`, `code`, `h1`–`h6`, `ul`, `ol`, `li`, `table`, `thead`, `tbody`, `tfoot`, `tr`, `th`, `td`, `caption`, `colgroup`, `col`, `a`, `img`, `video`, `source`) | Permitted HTML tag names. Passing `tags` replaces the default list. |
| `globalAttributes` | `string[]` | `['title', 'dir', 'lang']` | Attributes allowed on any permitted tag. `id` and `class` are opt-in to prevent DOM clobbering and host-CSS UI redressing. |
| `tagAttributes` | `Record<string, string[]>` | Safe allowlists for `a`, `img`, `details`, `ol`, `li`, `th`, `td`, `video`, `source`, `col`, `colgroup` | Tag-specific permitted attributes. Passing `tagAttributes` replaces the default map. |

```js
import { tinyMarkdown, htmlWhitelist } from 'tinymkdown';
const md = tinyMarkdown(htmlWhitelist());
```

**Markdown:**

```markdown
Press <kbd title="Control">Ctrl</kbd> <script>alert(1)</script>
```

**Rendered HTML:**

```html
<p>Press <kbd title="Control">Ctrl</kbd> &lt;script&gt;alert(1)&lt;/script&gt;</p>
```

**Security notes:** Automatically enforces `rel="noopener noreferrer"` on `target="_blank"` anchors, validates all URL-bearing attributes (`href`, `src`, `poster`, `srcset`, `ping`, etc.) with entity decoding, and unconditionally strips `on*`, `style`, and `srcdoc`.

### `htmlUnrestricted`

Passes arbitrary CommonMark §4.6 HTML blocks (Types 1–7) and §6.6 inline raw HTML through verbatim without sanitization.

> **Security Warning — Trusted Input Only:** `htmlUnrestricted` allows `<script>`, `<iframe>`, `<style>`, and event handlers verbatim. Never use it on untrusted user input — use [`htmlWhitelist`](#htmlwhitelist) instead.

- **Min + Gzip:** `1.92 KB`
- **Included in presets:** `gfm`, `commonmark`, `vitepress`
- **Options:** None

```js
import { tinyMarkdown, htmlUnrestricted } from 'tinymkdown';
const md = tinyMarkdown(htmlUnrestricted);
```

**Markdown:**

```markdown
<div align="center">
  <strong>Trusted HTML</strong>
</div>
```

**Rendered HTML:**

```html
<div align="center">
  <strong>Trusted HTML</strong>
</div>
```

**Notes & companion modules:** Backslash-escaped `<` (`\<script>`) remains escaped as literal text. For Markdown parsed inside safe HTML containers, see [`markdownInHtml`](#markdowninhtml).

### `markdownInHtml`

Parses Markdown inside safe HTML wrapper containers carrying `markdown="1"`, `markdown="block"`, or `markdown="span"` (PHP Markdown Extra / Kramdown / MultiMarkdown convention).

- **Min + Gzip:** `2.68 KB`
- **Included in presets:** None *(opt-in)*
- **Options:** Factory function `markdownInHtml(options?)`

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `allowedTags` | `string[]` | 15 semantic containers (`div`, `section`, `article`, `aside`, `details`, `summary`, `figure`, `figcaption`, `header`, `footer`, `main`, `nav`, `blockquote`, `span`, `p`) | HTML tags allowed to activate `markdown="..."` parsing. Dangerous tags (`script`, `iframe`, `svg`, `style`, `object`, `embed`, etc.) are always hard-blocked. |
| `allowedAttributes` | `string[]` | `['id', 'class', 'title', 'dir', 'lang', 'role', 'open', 'aria-*', 'data-*']` | Attributes preserved on the container tag (supports trailing `*` wildcards). `on*`, `style`, `srcdoc`, and `markdown` are always stripped. |

```js
import { tinyMarkdown, markdownInHtml, bold, lists } from 'tinymkdown';
const md = tinyMarkdown(markdownInHtml(), bold, lists);
```

**Markdown:**

```markdown
<div class="callout" markdown="1">
**Heads up:**

- Works without extra blank lines
</div>
```

**Rendered HTML:**

```html
<div class="callout">
<p><strong>Heads up:</strong></p>
<ul>
<li>Works without extra blank lines</li>
</ul>
</div>
```

**Notes & companion modules:** Use `markdown="span"` for inline-only rendering without `<p>` wrapping (e.g., `<span class="badge" markdown="span">**New**</span>`). Works cleanly alongside `htmlWhitelist()`, `htmlUnrestricted`, and `codeBlocks`. See [`docs/RECIPES.md`](./RECIPES.md) for using `markdownInHtml` with Web Components.

### `htmlEntities`

Full CommonMark §2.5 decoder for decimal (`&#35;`), hexadecimal (`&#x1F600;`), and all 2,125 WHATWG HTML5 named character references (`&copy;`, `&mdash;`, `&AElig;`, etc.).

- **Min + Gzip:** `7.67 KB`
- **Included in presets:** None *(opt-in)*
- **Options:** None

```js
import { tinyMarkdown, htmlEntities } from 'tinymkdown';
const md = tinyMarkdown(htmlEntities);
```

**Markdown:**

```markdown
Copyright &copy; 2026 &#x2014; TinyMarkdown &#128640;
```

**Rendered HTML:**

```html
<p>Copyright © 2026 — TinyMarkdown 🚀</p>
```

**Notes & companion modules:** Decoded output is re-escaped and stashed so `&lt;script&gt;` can never inject raw HTML. Replaces invalid code points (`&#0;`, surrogates, `> 0x10FFFF`) with `U+FFFD`. If you want an 87% smaller bundle for browser rendering, use [`htmlEntitiesLite`](#htmlentitieslite).

### `htmlEntitiesLite`

Lightweight opt-in entity decoder (`86.9%` smaller than `htmlEntities`) covering all numeric decimal/hex references plus 80 curated security and publishing named entities, passing unknown valid-syntax named entities (`&eacute;`, `&alpha;`) through cleanly for browsers to render natively.

- **Min + Gzip:** `1,056 bytes`
- **Included in presets:** None *(opt-in)*
- **Options:** None

```js
import { tinyMarkdown, htmlEntitiesLite } from 'tinymkdown';
const md = tinyMarkdown(htmlEntitiesLite);
```

**Markdown:**

```markdown
Copyright &copy; 2026 &mdash; caf&eacute; &#x1F600;
```

**Rendered HTML:**

```html
<p>Copyright © 2026 — caf&eacute; 😀</p>
```

**Notes & companion modules:** Always decodes the 37 security-critical entities (`&colon;`, `&Tab;`, `&sol;`, etc.) so obfuscated URLs like `javascript&colon;` are caught by `isSafeUrl()`. For full 2,125-entry HTML5 decoding in non-browser or spec-conformance environments, use [`htmlEntities`](#htmlentities).

### `commonmarkSpec`

Opt-in composable CommonMark 0.31.2 parser (`652 / 652` = `100.0%` parity with trusted-input flags; `646 / 652` = `99.1%` with URL & info-string security gates active) that emits real TinyMarkdown `IRTuple[]` blocks so extension plugins compose directly.

- **Min + Gzip:** `8.88 KB`
- **Included in presets:** None *(opt-in)*
- **Options:** Factory function `commonmarkSpec(options?)` (`allowRawHtml`, `allowAnyScheme`, `allowEntityInfoString`, `breaks` — all default `false`)

```js
import { tinyMarkdown, commonmarkSpec, htmlEntities, tables, taskLists } from 'tinymkdown';
const md = tinyMarkdown(commonmarkSpec(), htmlEntities, tables, taskLists);
```

**Notes & companion modules:** Compose with [`htmlEntities`](#htmlentities) for §2.5 HTML5 named + numeric character references, or [`htmlEntitiesLite`](#htmlentitieslite) for a compact browser decoder. Extension plugins (`frontmatter`, `tables`, `taskLists`, `headingIds`, `toc`, `codeHighlight`, `strikethrough`, `mark`, `ins`, `subSup`, `math`, `emojis`, `typography`, `footnotes`, `safeOutput`) compose directly on top of `commonmarkSpec` IR output. Pairing it with redundant core syntax plugins (such as `bold`, `italics`, `emphasis`, `headings`, `links`, `lists`, `codeBlocks`, `hr`, `brs`, `htmlUnrestricted`, `htmlWhitelist`, or `autolink`) logs a one-time runtime `console.warn`.

---

## Extension Modules

### `frontmatter`

Strips leading YAML (`---` ... `---` / `...`) or TOML (`+++` ... `+++`) frontmatter blocks at line 0 so metadata never appears in HTML output, with an optional callback to receive the raw metadata text.

- **Min + Gzip:** `847 bytes`
- **Included in presets:** `vitepress`
- **Options:** Factory function `frontmatter(options?)`

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `onFrontmatter` | `(raw: string, format: 'yaml' \| 'toml') => void` | `undefined` | Callback receiving the raw frontmatter text (without delimiters) and detected format. Pass `raw` to your own YAML/TOML parser if needed. |
| `formats` | `('yaml' \| 'toml')[]` | `['yaml', 'toml']` | Restrict which frontmatter delimiter formats are recognized. |

```js
import { tinyMarkdown, frontmatter, headings } from 'tinymkdown';

let meta = '';
const md = tinyMarkdown(
  frontmatter({ onFrontmatter: (raw) => { meta = raw; } }),
  headings,
);
```

**Markdown:**

```markdown
---
title: Hello World
author: Simon
---

# Welcome
```

**Rendered HTML:**

```html
<h1>Welcome</h1>
```

**Notes & companion modules:** Requires at least one `key:` (YAML) or `key =` / `[table]` (TOML) line in non-empty blocks so leading `---` horizontal-rule banners still render as [`hr`](#hr). Zero `eval`, zero bundled YAML/TOML parser.

### `containers`

Parses VitePress / `markdown-it-container` fenced callout blocks (`::: type [Optional Title] ... :::`) into `<div class="custom-block <type>">` or `<details class="custom-block details">`.

- **Min + Gzip:** `1,155 bytes`
- **Included in presets:** `vitepress`
- **Options:** Factory function `containers(options?)`

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `types` | `readonly string[]` | `['info', 'tip', 'warning', 'danger', 'details', 'raw']` | Allowed container types (case-insensitive on input, normalized to lowercase; must match `/^[a-z0-9-]+$/`). |
| `classPrefix` | `string` | `'custom-block'` | CSS class prefix for the container wrapper and title element (ignored by `::: raw`, which always uses `vp-raw`; must match `/^[a-zA-Z0-9_-]+$/`). |
| `titles` | `Readonly<Record<string, string>>` | — | Custom default titles keyed by container type (case-insensitive, stored in a prototype-safe `Map`; overridden by inline fence titles; falls back to `'Details'` for `details` or uppercase type name). |

```js
import { tinyMarkdown, containers } from 'tinymkdown';
const md = tinyMarkdown(containers());
```

**Markdown:**

```markdown
::: tip Pro Tip
You can nest inner **Markdown** blocks here.
:::
```

**Rendered HTML (with `bold`):**

```html
<div class="custom-block tip">
<p class="custom-block-title">Pro Tip</p>
<p>You can nest inner <strong>Markdown</strong> blocks here.</p>
</div>
```

**Notes & companion modules:** Supports iterative nesting via longer fence runs (`::::` around `:::`), `::: details` rendering as `<details><summary>...</summary>...</details>` (with `{open}` modifier to emit the `open` attribute), `{no-title}` to omit the title element, and `::: raw` rendering `<div class="vp-raw">...</div>` with no title element. For GitHub-style `> [!NOTE]` callouts, use [`alerts`](#alerts).

### `alerts`

Transforms GitHub / Obsidian callout blockquotes (`> [!NOTE]`, `> [!TIP]`, `> [!IMPORTANT]`, `> [!WARNING]`, `> [!CAUTION]`) into `<div class="markdown-alert markdown-alert-<type>">` while leaving ordinary blockquotes untouched. Requires [`blockquotes`](#blockquotes).

- **Min + Gzip:** `778 bytes`
- **Included in presets:** `vitepress`
- **Options:** Factory function `alerts(options?)`

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `types` | `readonly string[]` | `['note', 'tip', 'important', 'warning', 'caution']` | Allowed alert types (matched case-insensitively; normalized to lowercase `[a-z0-9-]+`). |
| `classPrefix` | `string` | `'markdown-alert'` | CSS class prefix for wrapper and title elements (must match `/^[a-z0-9-]+$/`). |
| `titles` | `Readonly<Record<string, string>>` | Capitalized type name | Custom default title per alert type. Overridden by an inline title on the marker line (`> [!TIP] Custom`). |

```js
import { tinyMarkdown, blockquotes, alerts } from 'tinymkdown';
const md = tinyMarkdown(blockquotes, alerts());
```

**Markdown:**

```markdown
> [!TIP] Quick Win
> Pair `alerts()` with `blockquotes`.
```

**Rendered HTML (with `inlineCode`):**

```html
<div class="markdown-alert markdown-alert-tip">
<p class="markdown-alert-title">Quick Win</p>
<p>Pair <code>alerts()</code> with <code>blockquotes</code>.</p>
</div>
```

**Notes & companion modules:** Must be paired with [`blockquotes`](#blockquotes). For `::: tip` fenced containers, use [`containers`](#containers).

### `definitionLists`

Parses MultiMarkdown / PHP Markdown Extra (`:`) and Pandoc (`~`) definition lists into semantic `<dl>`, `<dt>`, and `<dd>` elements.

- **Min + Gzip:** `723 bytes`
- **Included in presets:** None *(opt-in)*
- **Options:** None

```js
import { tinyMarkdown, definitionLists } from 'tinymkdown';
const md = tinyMarkdown(definitionLists);
```

**Markdown:**

```markdown
Apple
: Pomaceous fruit of plants of the genus Malus.
: Also a technology company.
```

**Rendered HTML:**

```html
<dl>
<dt>Apple</dt>
<dd>Pomaceous fruit of plants of the genus Malus.</dd>
<dd>Also a technology company.</dd>
</dl>
```

**Notes & companion modules:** Supports multiple terms sharing definitions, compact `~` markers, multi-paragraph definitions, and inline formatting inside `<dt>` and `<dd>`. Does not collide with [`footnotes`](#footnotes) (`[^1]:`) or [`strikethrough`](#strikethrough) (`~~`).

### `footnotes`

Parses MultiMarkdown named footnotes (`[^id]` + `[^id]: definition`) and inline footnotes (`^[text]`), numbering them sequentially by appearance and appending a `<section class="footnotes">` with `↩` backlinks.

- **Min + Gzip:** `1,270 bytes`
- **Included in presets:** `vitepress`
- **Options:** None

```js
import { tinyMarkdown, footnotes } from 'tinymkdown';
const md = tinyMarkdown(footnotes);
```

**Markdown:**

```markdown
TinyMarkdown is fast[^1] and modular^[Import only what you need].

[^1]: Linear-time parsing with zero dependencies.
```

**Rendered HTML:**

```html
<p>TinyMarkdown is fast<sup class="footnote-ref"><a href="#fn-1" id="fnref-1">1</a></sup> and modular<sup class="footnote-ref"><a href="#fn-2" id="fnref-2">2</a></sup>.</p>
<section class="footnotes">
<ol>
<li id="fn-1">Linear-time parsing with zero dependencies. <a href="#fnref-1" class="footnote-backref">↩</a></li>
<li id="fn-2">Import only what you need <a href="#fnref-2" class="footnote-backref">↩</a></li>
</ol>
</section>
```

**Notes & companion modules:** Supports repeated references (generating unique `fnref-*` IDs and multiple `↩` backlinks) and multi-paragraph indented definitions. Unreferenced definitions are omitted; unmatched `[^id]` markers remain literal text.

### `abbreviations`

Parses MultiMarkdown / `markdown-it-abbr` abbreviation definitions (`*[TERM]: Expansion`) and expands whole-word occurrences into `<abbr title="Expansion">TERM</abbr>`.

- **Min + Gzip:** `1,054 bytes`
- **Included in presets:** None *(opt-in)*
- **Options:** None

```js
import { tinyMarkdown, abbreviations } from 'tinymkdown';
const md = tinyMarkdown(abbreviations);
```

**Markdown:**

```markdown
The HTML specification works well with Node.js.

*[HTML]: Hyper Text Markup Language
*[Node.js]: JavaScript runtime built on V8
```

**Rendered HTML:**

```html
<p>The <abbr title="Hyper Text Markup Language">HTML</abbr> specification works well with <abbr title="JavaScript runtime built on V8">Node.js</abbr>.</p>
```

**Notes & companion modules:** Whole-word, case-sensitive matching with longest-match precedence (`HTML5` before `HTML`). Supports punctuation and multi-word keys (`C++`, `Node.js`, `R&D`, `e.g.`, `.NET`), skips code spans/blocks and HTML tags/attributes, and escapes all `title` text for XSS safety.

### `headingIds`

Assigns unique, URL-safe GitHub-style `id="..."` slug attributes to `<h1>`–`<h6>` headings, with optional permalink anchor links. Requires [`headings`](#headings).

- **Min + Gzip:** `1,303 bytes`
- **Included in presets:** `vitepress`
- **Options:** Factory function `headingIds(options?)`

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `prefix` | `string` | `''` | Optional prefix prepended to every generated slug (sanitized to `[a-z0-9-]`). |
| `slugify` | `(text: string) => string` | GitHub-style slugger | Custom slug generator receiving plain heading text (output is sanitized to `[a-z0-9-]`). |
| `anchor` | `boolean \| { symbol?: string; className?: string; position?: 'before' \| 'after' }` | `false` | Injects a permalink `<a class="header-anchor" href="#slug" aria-hidden="true">#</a>` link into each heading. |

```js
import { tinyMarkdown, headings, headingIds } from 'tinymkdown';
const md = tinyMarkdown(headings, headingIds({ anchor: true }));
```

**Markdown:**

```markdown
## Getting Started
```

**Rendered HTML:**

```html
<h2 id="getting-started">Getting Started <a class="header-anchor" href="#getting-started" aria-hidden="true">#</a></h2>
```

**Notes & companion modules:** Deduplicates repeated headings with `-1`, `-2`, … suffixes and coordinates automatically with [`toc`](#toc). For manual `{#custom-id}` attributes, see [`attrs`](#attrs).

### `toc`

Replaces standalone `[[toc]]` or `[TOC]` markers with a nested `<nav class="table-of-contents">` table of contents built from document headings. Requires [`headings`](#headings).

- **Min + Gzip:** `1.64 KB`
- **Included in presets:** `vitepress`
- **Options:** Factory function `toc(options?)`

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `minLevel` | `number` | `2` | Minimum heading level (`1`–`6`) to include. |
| `maxLevel` | `number` | `3` | Maximum heading level (`1`–`6`) to include. |
| `listType` | `'ul' \| 'ol'` | `'ul'` | List tag used for the TOC hierarchy. |
| `className` | `string` | `'table-of-contents'` | CSS class applied to the outer `<nav>` wrapper. |

```js
import { tinyMarkdown, headings, toc } from 'tinymkdown';
const md = tinyMarkdown(headings, toc());
```

**Markdown:**

```markdown
[[toc]]

## Intro

### Details
```

**Rendered HTML:**

```html
<nav class="table-of-contents"><ul><li><a href="#intro">Intro</a><ul><li><a href="#details">Details</a></li></ul></li></ul></nav>
<h2 id="intro">Intro</h2>
<h3 id="details">Details</h3>
```

**Notes & companion modules:** Automatically assigns matching `id` attributes when used standalone, or reuses custom slugs/prefixes from [`headingIds`](#headingids) when paired together.

### `math`

Parses currency-safe inline TeX math (`$...$`) and display math blocks (`$$...$$`) into `<span class="math math-inline">` and `<div class="math math-display">`, with optional KaTeX/MathJax auto-render delimiters or a custom synchronous `render` callback.

- **Min + Gzip:** `1,105 bytes`
- **Included in presets:** None *(opt-in)*
- **Options:** Factory function `math(options?)`

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `render` | `(tex: string, displayMode: boolean) => string` | `undefined` | Optional TeX-to-HTML renderer (e.g., `katex.renderToString`). **Security:** returned HTML is inserted verbatim — always pass `trust: false` or sanitize output. |
| `delimiters` | `boolean` | `false` | When `render` is omitted, wraps escaped TeX in `\(...\)` / `\[...\]` for client-side KaTeX/MathJax auto-renderers. |
| `classPrefix` | `string` | `'math'` | CSS class prefix for wrapper elements (must match `/^[a-zA-Z0-9_-]+$/`; invalid values throw `TypeError`). |

```js
import { tinyMarkdown, math } from 'tinymkdown';
const md = tinyMarkdown(math({ delimiters: true }));
```

**Markdown:**

```markdown
Euler's identity: $e^{i\pi} + 1 = 0$ (costs $5 to $10).

$$
E = mc^2
$$
```

**Rendered HTML:**

```html
<p>Euler's identity: <span class="math math-inline">\(e^{i\pi} + 1 = 0\)</span> (costs $5 to $10).</p>
<div class="math math-display">\[E = mc^2\]</div>
```

**Notes & companion modules:** Protects math internals from Markdown inline parsers (`_`, `*`, `\`, `<`, `>`). Currency amounts (`$5 and $10`, `$100`) remain literal text. When streaming LLM math output, pass `{ math: true }` to [`completePartialMarkdown`](#completepartialmarkdown).

### `emojis`

Converts GitHub-style `:shortcode:` tokens into Unicode emojis using a compact curated default map (110 emojis / 117 shortcodes), with optional `custom` extensions or full `map` replacement.

- **Min + Gzip:** `1,385 bytes`
- **Included in presets:** `vitepress`
- **Options:** Factory function `emojis(options?)`

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `custom` | `Record<string, string>` | `undefined` | Extra or overriding shortcode-to-emoji entries merged onto the active map. Values are HTML-escaped for XSS safety. |
| `map` | `Record<string, string>` | Built-in 117-shortcode table | Completely replaces the built-in table with your own map. Values are HTML-escaped for XSS safety. |

```js
import { tinyMarkdown, emojis } from 'tinymkdown';
const md = tinyMarkdown(emojis({ custom: { party: '🎉' } }));
```

**Markdown:**

```markdown
Ship it :rocket: :+1: :party:
```

**Rendered HTML:**

```html
<p>Ship it 🚀 👍 🎉</p>
```

**Notes & companion modules:** Skips inline code spans, code blocks, HTML tags/attributes, Markdown link/image URLs, and bare HTTP(S) URLs.

### `attrs`

Applies `{.class #id key=value}` attribute blocks (`markdown-it-attrs` / Pandoc / Kramdown syntax) to inline and block Markdown elements with strict allowlisting and automatic `class` merging. Also exports the class-only shorthand `classes(options?)`.

- **Min + Gzip:** `3.27 KB`
- **Included in presets:** `vitepress`
- **Options:** Factory function `attrs(options?)` or `classes(options?)`

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `allowed` | `string[]` | `['id', 'class']` | Permitted attribute names (case-insensitive). Not available on `classes()`, which locks `allowed` to `['class']`. |
| `allowDataAttributes` | `boolean` | `false` | Permit custom `data-[a-z0-9-]+` attributes. |

```js
import { tinyMarkdown, headings, bold, attrs, classes } from 'tinymkdown';
const md = tinyMarkdown(headings, bold, attrs());
// Or class-only shorthand: tinyMarkdown(bold, classes())
```

**Markdown:**

```markdown
## Intro {.hero #top}

**Note**{.badge}
```

**Rendered HTML:**

```html
<h2 class="hero" id="top">Intro</h2>
<p><strong class="badge">Note</strong></p>
```

**Security notes:** Unconditionally blocks `on*` event handlers, `style`, `srcdoc`, URL attributes (`href`, `src`, `action`, `formaction`, `xlink:href`), `xmlns`, and prototype keys — even if passed in `allowed`. When `target` or `rel` is allowed on `<a>`, `target` is restricted to `_blank`, `rel="noopener"` is enforced by default, and `rel="opener"` is stripped unless `allowOpener: true` (also supports opt-in `noreferrer` and `nofollow`). Prose curly braces (`{name}`) and code spans stay literal.

### `safeOutput`

Lightweight opt-in Phase-6b render hardening plugin (`0 bytes` when unused) that enforces uniform link `rel`, external `target="_blank"`, `referrerpolicy`, lazy image loading, and global `id` prefixing across all rendered HTML elements regardless of which plugins emitted them.

- **Min + Gzip:** `1.67 KB`
- **Included in presets:** None *(opt-in)*
- **Options:** Factory function `safeOutput(options?)`

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `noopener` | `boolean` | `true` | Enforce `rel="noopener"` on `a[target="_blank"]` links (ignored when `allowOpener: true`). |
| `allowOpener` | `boolean` | `false` | Preserve `rel="opener"` and skip automatic `noopener` enforcement. |
| `noreferrer` | `boolean` | `false` | Add `noreferrer` to `<a>` links. |
| `nofollow` | `boolean` | `false` | Add `nofollow` to external `http(s):` `<a>` links. |
| `ugc` | `boolean` | `false` | Add `ugc` to external `http(s):` `<a>` links. |
| `targetBlank` | `boolean` | `false` | Add `target="_blank"` (and `rel="noopener"`) to external `http(s):` `<a>` links. |
| `referrerPolicy` | `string` | `undefined` | Validated WHATWG `referrerpolicy` token applied to `<a>` and `<img>` (e.g. `'no-referrer'`, `'strict-origin-when-cross-origin'`). |
| `lazyImages` | `boolean` | `false` | Add `loading="lazy"` to `<img>` tags without an existing `loading` attribute. |
| `idPrefix` | `string` | `undefined` | Safe `[a-zA-Z0-9_-]` prefix prepended to all `id="..."` attributes to prevent DOM clobbering. |

```js
import { tinyMarkdown, links, images, safeOutput } from 'tinymkdown';
const md = tinyMarkdown(
  links,
  images,
  safeOutput({ targetBlank: true, nofollow: true, ugc: true, lazyImages: true, referrerPolicy: 'no-referrer' })
);
```

**Markdown:**

```markdown
[Site](https://example.com) ![Pic](https://example.com/a.png)
```

**Rendered HTML:**

```html
<p><a href="https://example.com" target="_blank" rel="noopener nofollow ugc" referrerpolicy="no-referrer">Site</a> <img src="https://example.com/a.png" alt="Pic" loading="lazy" referrerpolicy="no-referrer" /></p>
```

---

## Streaming Utilities (`tinymkdown/streaming`)

### `completePartialMarkdown`

Zero-dependency preprocessor that cleans up partial or truncated Markdown mid-stream — ideal for **LLM / AI chat streaming UIs**. Auto-closes open code fences, inline code, bold/italic/strikethrough delimiters, neutralizes incomplete links/images and raw HTML tags, and optionally strips incomplete trailing tokens (`stripTrailing: true`) so raw syntax never flashes on screen.

- **Min + Gzip:** `4.38 KB` *(entry point `tinymkdown/streaming`)*
- **Included in presets:** None *(standalone utility)*
- **Options:** `completePartialMarkdown(markdown, options?)`

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `inlineCode` | `boolean` | `true` | Auto-close unclosed inline code spans (`` ` ``, `` `` ``). |
| `emphasis` | `boolean` | `true` | Auto-close unclosed `*`, `_`, `**`, `__`, `***` (including partial closers like `**bold*` → `**bold**`). |
| `strikethrough` | `boolean` | `true` | Auto-close unclosed `~~` strikethrough (including `~~del~` → `~~del~~`). |
| `links` | `boolean` | `true` | Neutralize partial links (`[label](url` → `label`) and strip partial images (`![alt](url` → `""`) without ever emitting broken partial URLs. |
| `incompleteHtml` | `boolean` | `true` | Strip incomplete trailing HTML tag fragments (`<scr`, `<a href="..."`) instead of auto-closing `>`. |
| `stripTrailing` | `boolean` | `false` | Strip incomplete trailing tokens at EOF that cannot be safely auto-closed: bare `<`, trailing `\`, partial entities (`&amp`, `&#12`), partial emoji shortcodes (`:smi`), partial attribute blocks (`{.clas`), partial footnote refs (`[^1`), bare empty openers (`**`, `` ` ``, `~~`, `==`), partial `[text][ref` tails, and partial closing fence lines. |
| `mark` | `boolean` | `false` | Auto-close unclosed `==mark` highlights (for use with [`mark`](#mark)). |
| `math` | `boolean` | `false` | Auto-close unclosed `$$...` display math blocks and `$...` inline math spans while protecting TeX internals (for use with [`math`](#math)). |

```js
import { tinyMarkdownGfmSafe } from 'tinymkdown/presets';
import { completePartialMarkdown } from 'tinymkdown/streaming';

const chunk = 'Here is **streaming** `code and [docs](https://exam';
const clean = completePartialMarkdown(chunk, { stripTrailing: true });
const html = tinyMarkdownGfmSafe(clean).html();
```

**Partial Markdown input:**

```markdown
Here is **streaming** and `const x = 1
```

**Cleaned Markdown (`completePartialMarkdown`):**

```markdown
Here is **streaming** and `const x = 1`
```

**Rendered HTML:**

```html
<p>Here is <strong>streaming</strong> and <code>const x = 1</code></p>
```

**Notes:** Always closes open fenced code blocks (```` ``` ```` / `~~~`) automatically. Runs in linear `O(N)` time on the trailing block and never auto-closes `)` on partial URLs or `>` on partial HTML tags.

---

### `codeAnnotations`

Opt-in VitePress fenced code annotations: line highlighting (`{1,4-6}`), line numbers (`:line-numbers`, `:no-line-numbers`, `:line-numbers=N`), bracketed titles (`[file.ts]`), and inline magic comments (`[!code highlight]`, `[!code focus]`, `[!code focus:N]`, `[!code ++]`, `[!code --]`, `[!code warning]`, `[!code error]`).

- **Min + Gzip:** `2.36 KB`
- **Included in presets:** `vitepress`
- **Options:** `lineNumbers`, `classPrefix`

```js
import { tinyMarkdown, codeBlocks, codeAnnotations } from 'tinymkdown';
const md = tinyMarkdown(codeBlocks, codeAnnotations());
```

### `codeGroups`

Opt-in VitePress-style zero-JS tabbed code groups (`::: code-group ... :::`) using accessible CSS radio inputs and `<label>` tabs.

- **Min + Gzip:** `1,157 bytes`
- **Included in presets:** `vitepress`
- **Options:** `idPrefix`, `className`

```js
import { tinyMarkdown, codeBlocks, codeGroups } from 'tinymkdown';
const md = tinyMarkdown(codeBlocks, codeGroups());
```

### `codeHighlight`

Opt-in zero-dependency connector plugin for Shiki (`shikiHighlighter`), Prism (`prismHighlighter`), or custom synchronous syntax highlighters. TinyMarkdown never bundles `shiki` or `prismjs`.

- **Min + Gzip:** `948 bytes`
- **Included in presets:** none (opt-in; compose via `tinyMarkdown(vitepress, codeHighlight({ highlight }))`)
- **Options:** `highlight`, `aliases`, `fallbackLang`, `onError`

```js
import { tinyMarkdown, codeBlocks, codeHighlight, shikiHighlighter } from 'tinymkdown';
const md = tinyMarkdown(
  codeBlocks,
  codeHighlight({ highlight: shikiHighlighter(highlighter, { theme: 'github-dark' }) })
);
```
