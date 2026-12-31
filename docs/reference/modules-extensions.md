---
title: Extension, CommonMark & Utility Modules
description: Hand-written reference for tables, inline extensions, docs extensions, code helpers, full HTML5 entities, and commonmarkSpec().
outline: [2, 3]
---

# Extension, CommonMark & Utility Modules

Opt-in extension, documentation, code, **HTML Entity Decoder**, and CommonMark spec plugins exported from `tinymkdown`. For exact build-time sizes, see the [live showcase Sizes & Parity panel](https://simoneast.github.io/TinyMarkdown/#stats).

## Tables & Lists Extensions

### `tables`

Parses GFM pipe tables with header rows, optional outer pipes, escaped pipes (`\|`), and column alignment (`:---`, `:---:`, `---:`).

- **Signature:** `const tables: Plugin`
- **Options:** None.
- **Presets:** `qa`, `gfmSafe`, `gfm`, `vitepress`.
- **Supported syntax:** Header + separator + body pipe tables emitting `<table>`, `<thead>`, `<tbody>`, `<tr>`, `<th>`, and `<td>` with `align` attributes.
- **Not supported:** MultiMarkdown headerless tables (pair with [`headerlessTables`](#headerlesstables)).
- **Learn more:** [Docs Site & Blog](/guides/docs-site-and-blog).

### `headerlessTables`

Adds MultiMarkdown support for tables without a header row. Requires [`tables`](#tables).

- **Signature:** `const headerlessTables: Plugin`
- **Options:** None.
- **Presets:** None *(opt-in)*.
- **Supported syntax:** Tables starting directly with a delimiter row (`| :--- | ---: |`) or using an empty header row.
- **Not supported:** Safely no-ops if [`tables`](#tables) is not registered.
- **Learn more:** [Docs Site & Blog](/guides/docs-site-and-blog).

### `taskLists`

Converts leading `[ ] `, `[x] `, and `[X] ` inside list items into disabled `<input type="checkbox">` elements. Requires [`lists`](/reference/modules-core#lists).

- **Signature:** `const taskLists: Plugin`
- **Options:** None.
- **Presets:** `gfmSafe`, `gfm`, `vitepress`.
- **Supported syntax:** Checked and unchecked task items at the start of a list item followed by whitespace.
- **Not supported:** Interactive (enabled) checkboxes; standalone checkboxes outside lists.
- **Learn more:** [Presets & Overriding Options](/learn/presets-and-options).

### `definitionLists`

Parses MultiMarkdown (`:`) and Pandoc (`~`) definition lists into `<dl>`, `<dt>`, and `<dd>`.

- **Signature:** `const definitionLists: Plugin`
- **Options:** None.
- **Presets:** None *(opt-in)*.
- **Supported syntax:** Multiple terms sharing definitions, multi-paragraph definitions, and inline formatting inside `<dt>` / `<dd>`.
- **Not supported:** Footnote definitions (`[^1]:`; use [`footnotes`](#footnotes)) or strikethrough (`~~`; use [`strikethrough`](#strikethrough)).
- **Learn more:** [Docs Site & Blog](/guides/docs-site-and-blog).

## Inline Extensions

### `strikethrough`

Converts GFM double-tilde `~~text~~` into `<del>text</del>`.

- **Signature:** `const strikethrough: Plugin`
- **Options:** None.
- **Presets:** `qa`, `gfmSafe`, `gfm`, `vitepress`.
- **Supported syntax:** Flanked double-tilde spans; skips HTML tags/attributes and code spans.
- **Not supported:** Space-padded (`~~ text ~~`), empty (`~~~~`), or 3+ tilde runs. Single-tilde subscript uses [`subSup`](#subsup); inserted text `++text++` uses [`ins`](#ins).
- **Learn more:** [Core Engine & Modular Plugins](/learn/core-and-plugins).

### `mark`

Converts `==highlighted==` into `<mark>highlighted</mark>`.

- **Signature:** `const mark: Plugin`
- **Options:** None.
- **Presets:** None *(opt-in)*.
- **Supported syntax:** Flanked `==` runs (including inner single `=`, such as `==a = b==`).
- **Not supported:** Space-padded (`== text ==`), empty (`====`), or 3+ equals runs.
- **Learn more:** [LLM Streaming & Auto-Healing](/learn/streaming).

### `ins`

Converts `++inserted++` into `<ins>inserted</ins>`.

- **Signature:** `const ins: Plugin`
- **Options:** None.
- **Presets:** None *(opt-in)*.
- **Supported syntax:** Flanked `++` runs (including inner single `+`, such as `++1 + 2++`).
- **Not supported:** Space-padded (`++ text ++`), empty (`++++`), or 3+ plus runs.
- **Learn more:** [Core Engine & Modular Plugins](/learn/core-and-plugins).

### `subSup`

Converts single-tilde `~text~` into `<sub>` and single-caret `^text^` into `<sup>`.

- **Signature:** `const subSup: Plugin`
- **Options:** None.
- **Presets:** None *(opt-in)*.
- **Supported syntax:** Compact spans without unescaped spaces (`H~2~O`, `r^2^`, or escaped spaces `foo~a\ b~`).
- **Not supported:** Unescaped spaces inside spans; does not collide with `~~strikethrough~~` ([`strikethrough`](#strikethrough)) or `[^1]` ([`footnotes`](#footnotes)).
- **Learn more:** [Core Engine & Modular Plugins](/learn/core-and-plugins).

### `typography`

Applies smart typographic substitutions: curly quotes, apostrophes, en/em dashes (`--` / `---`), ellipses (`...`), `(c)`, `(r)`, `(tm)`, and `+-`.

- **Signature:** `const typography: Plugin`
- **Options:** None.
- **Presets:** `qa`.
- **Supported syntax:** Prose typography; skips HTML tags/attributes, inline code spans, backslash escapes (`\---`), and bare `http(s)://` URLs.
- **Not supported:** Per-symbol disable flags or locale-specific quote pairs.
- **Learn more:** [User Comments, Chat & Q&A](/guides/user-comments-and-chat).

### `emojis`

Converts GitHub-style `:shortcode:` tokens into Unicode emojis. Dual-callable **Factory Plugin**.

```ts
function emojis(options?: EmojisOptions): Plugin
```

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `custom` | `Record<string, string>` | `undefined` | Extra or overriding shortcode mappings merged onto the active map. Values are HTML-escaped. |
| `map` | `Record<string, string>` | Built-in 117-shortcode table | Replaces the built-in table completely. Values are HTML-escaped. |

- **Presets:** `vitepress`.
- **Supported syntax:** `:rocket:`, `:+1:`, and custom shortcodes; skips code spans/blocks, HTML tags/attributes, and URLs.
- **Not supported:** Image-based custom emojis (supply text/Unicode only; values are escaped).
- **Learn more:** [Docs Site & Blog](/guides/docs-site-and-blog).

### `math`

Parses currency-safe inline TeX (`$...$`) and display TeX (`$$...$$`) math. Dual-callable **Factory Plugin**.

```ts
function math(options?: MathOptions): Plugin
```

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `render` | `(tex: string, displayMode: boolean) => string` | `undefined` | Synchronous TeX-to-HTML renderer (for example `katex.renderToString`). Returned HTML is inserted verbatim — always pass `trust: false` or sanitize. |
| `delimiters` | `boolean` | `false` | Wraps escaped TeX in `\(...\)` / `\[...\]` for client-side KaTeX or MathJax auto-renderers when `render` is omitted. |
| `classPrefix` | `string` | `'math'` | CSS class prefix (must match `/^[a-zA-Z0-9_-]+$/`; invalid values throw `TypeError`). |

- **Presets:** None *(opt-in)*.
- **Supported syntax:** Inline `$...$` and display `$$...$$`, protecting TeX internals from Markdown hooks while leaving currency (`$5 to $10`) literal.
- **Not supported:** Bundled KaTeX/MathJax runtime (pass your own `render` callback or enable `delimiters: true`).
- **Learn more:** [Syntax Highlighting & Math](/guides/syntax-highlighting-and-math).

## Documentation & Structure Extensions

### `frontmatter`

Strips leading YAML (`---` ... `---` / `...`) or TOML (`+++` ... `+++`) frontmatter blocks at line 0. Dual-callable **Factory Plugin**.

```ts
function frontmatter(options?: FrontmatterOptions): Plugin
```

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `onFrontmatter` | `(raw: string, format: 'yaml' \| 'toml') => void` | `undefined` | Receives the raw metadata text (without delimiters) and detected format. |
| `formats` | `('yaml' \| 'toml')[]` | `['yaml', 'toml']` | Limits recognized frontmatter delimiter formats. |

- **Presets:** `vitepress`.
- **Supported syntax:** Non-empty blocks containing at least one `key:` (YAML) or `key =` / `[table]` (TOML) line. Leading `---` rules still render as [`hr`](/reference/modules-core#hr).
- **Not supported:** Bundled YAML/TOML parsing (pass `raw` to your own parser inside `onFrontmatter`).
- **Learn more:** [Docs Site & Blog](/guides/docs-site-and-blog).

### `containers`

Parses VitePress fenced callouts (`::: type [Title] ... :::`). Dual-callable **Factory Plugin**.

```ts
function containers(options?: ContainersOptions): Plugin
```

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `types` | `readonly string[]` | `['info', 'tip', 'warning', 'danger', 'details', 'raw']` | Allowed container types (normalized lowercase; must match `/^[a-z0-9-]+$/`). |
| `classPrefix` | `string` | `'custom-block'` | Wrapper/title CSS class prefix (`::: raw` always uses `vp-raw`). Must match `/^[a-zA-Z0-9_-]+$/`. |
| `titles` | `Readonly<Record<string, string>>` | `'Details'` for `details`; uppercase type name for others (`::: raw` has no title) | Custom default titles per container type (overridden by inline fence titles). |

- **Presets:** `vitepress`.
- **Supported syntax:** Nested fences (`::::` around `:::`), `::: details` with `{open}`, `{no-title}`, and `::: raw`.
- **Not supported:** GitHub `> [!NOTE]` blockquote alerts (use [`alerts`](#alerts)); tabbed code groups (use [`codeGroups`](#codegroups)).
- **Learn more:** [Docs Site & Blog](/guides/docs-site-and-blog).

### `alerts`

Transforms GitHub/Obsidian callout blockquotes (`> [!NOTE]`, `TIP`, `IMPORTANT`, `WARNING`, `CAUTION`). Requires [`blockquotes`](/reference/modules-core#blockquotes). Dual-callable **Factory Plugin**.

```ts
function alerts(options?: AlertsOptions): Plugin
```

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `types` | `readonly string[]` | `['note', 'tip', 'important', 'warning', 'caution']` | Allowed alert types (matched case-insensitively; `[a-z0-9-]+`). |
| `classPrefix` | `string` | `'markdown-alert'` | CSS class prefix (must match `/^[a-z0-9-]+$/`). |
| `titles` | `Readonly<Record<string, string>>` | Capitalized type name | Custom default title per alert type (overridden by inline marker titles). |

- **Presets:** `vitepress`.
- **Supported syntax:** Standard GitHub alert markers and custom inline titles (`> [!TIP] Custom`).
- **Not supported:** Fenced `::: tip` containers (use [`containers`](#containers)).
- **Learn more:** [Docs Site & Blog](/guides/docs-site-and-blog).

### `footnotes`

Parses MultiMarkdown named footnotes (`[^id]` + `[^id]: text`) and inline footnotes (`^[text]`), appending a `<section class="footnotes">` with `↩` backlinks.

- **Signature:** `const footnotes: Plugin`
- **Options:** None.
- **Presets:** `vitepress`.
- **Supported syntax:** Sequential numbering, repeated references with unique `fnref-*` IDs, and multi-paragraph indented definitions. Unreferenced definitions are omitted.
- **Not supported:** Unmatched `[^id]` references stay literal text.
- **Learn more:** [Docs Site & Blog](/guides/docs-site-and-blog).

### `abbreviations`

Parses MultiMarkdown `*[TERM]: Expansion` definitions and wraps whole-word matches in `<abbr title="Expansion">TERM</abbr>`.

- **Signature:** `const abbreviations: Plugin`
- **Options:** None.
- **Presets:** None *(opt-in)*.
- **Supported syntax:** Case-sensitive longest-match precedence, punctuation/multi-word keys (`C++`, `Node.js`, `e.g.`), and XSS-escaped `title` values. Skips code and HTML tags.
- **Not supported:** Case-insensitive matching.
- **Learn more:** [Docs Site & Blog](/guides/docs-site-and-blog).

### `headingIds`

Assigns unique URL-safe `id="..."` slug attributes to headings, with optional permalink anchors. Requires [`headings`](/reference/modules-core#headings). Dual-callable **Factory Plugin**.

```ts
function headingIds(options?: HeadingIdsOptions): Plugin
```

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `prefix` | `string` | `''` | Optional prefix prepended to generated slugs (sanitized to `[a-z0-9-]`). |
| `prefixExistingIds` | `boolean` | `false` | When `true` with non-empty `prefix`, also prefixes existing explicit `id="..."` attributes. |
| `slugify` | `(text: string) => string` | GitHub-style slugger | Custom slug generator (output is sanitized to `[a-z0-9-]`). |
| `anchor` | `boolean \| { symbol?: string; className?: string; position?: 'before' \| 'after' }` | `false` | Injects permalink `<a class="header-anchor" href="#slug" aria-hidden="true">#</a>` links. |

- **Presets:** `vitepress` (`{ anchor: { position: 'after' } }`).
- **Supported syntax:** Deduplicates repeated headings (`-1`, `-2`), strips inline formatting before slugifying, and coordinates with [`toc`](#toc).
- **Not supported:** Manual `{#custom-id}` syntax (use [`attrs`](#attrs)); TOC rendering (use [`toc`](#toc)).
- **Learn more:** [Docs Site & Blog](/guides/docs-site-and-blog), [Security & Threat Models](/learn/security).

### `toc`

Replaces standalone `[[toc]]` or `[TOC]` markers with a nested `<nav>` table of contents. Requires [`headings`](/reference/modules-core#headings). Dual-callable **Factory Plugin**.

```ts
function toc(options?: TocOptions): Plugin
```

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `minLevel` | `number` | `2` | Minimum heading level (`1`–`6`) to include. |
| `maxLevel` | `number` | `3` | Maximum heading level (`1`–`6`) to include. |
| `listType` | `'ul' \| 'ol'` | `'ul'` | List element used for the TOC hierarchy. |
| `className` | `string` | `'table-of-contents'` | CSS class on the outer `<nav>` wrapper. |

- **Presets:** `vitepress`.
- **Supported syntax:** Standalone `[[toc]]` / `[TOC]` markers; automatically assigns matching `id` attributes or reuses [`headingIds`](#headingids).
- **Not supported:** Inline TOC markers embedded inside prose paragraphs.
- **Learn more:** [Docs Site & Blog](/guides/docs-site-and-blog).

### `attrs`

Applies allowlisted `{.class #id key=val}` attribute blocks to inline and block Markdown elements. Dual-callable **Factory Plugin**.

```ts
function attrs(options?: AttrsOptions): Plugin
```

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `allowed` | `string[]` | `['id', 'class']` | Permitted attribute names (case-insensitive). |
| `allowDataAttributes` | `boolean` | `false` | Permits custom `data-[a-z0-9-]+` attributes. |

- **Presets:** `vitepress`.
- **Security behavior:** Unconditionally blocks `on*`, `style`, `srcdoc`, URL attributes (`href`, `src`, `action`, `formaction`, `xlink:href`), `xmlns`, and prototype keys even if passed in `allowed`.
- **Supported syntax:** Heading, paragraph, list, and inline `{.class #id}` blocks with class merging. Prose `{name}` and code spans stay literal.
- **Not supported:** Arbitrary event handlers or inline CSS styles. For class-only shorthand, use [`classes`](#classes).
- **Learn more:** [Docs Site & Blog](/guides/docs-site-and-blog), [Security & Threat Models](/learn/security).

### `classes`

Class-only shorthand for [`attrs`](#attrs) that locks `allowed` strictly to `['class']`. Dual-callable **Factory Plugin**.

```ts
function classes(options?: Pick<AttrsOptions, 'allowDataAttributes'>): Plugin
```

- **Presets:** None *(opt-in shorthand)*.
- **Supported syntax:** `{.class-a .class-b}` attributes on inline and block Markdown elements.
- **Not supported:** Setting `id` or arbitrary attributes (use [`attrs`](#attrs)).
- **Learn more:** [Docs Site & Blog](/guides/docs-site-and-blog).

## Code Extensions

### `codeAnnotations`

Adds VitePress fenced code annotations: line highlighting (`{1,4-6}`), line numbers (`:line-numbers`, `:line-numbers=N`, `:no-line-numbers`), bracketed titles (`[file.ts]`), and magic comments (`[!code highlight]`, `focus`, `focus:N`, `++`, `--`, `warning`, `error`). Dual-callable **Factory Plugin**.

```ts
function codeAnnotations(options?: CodeAnnotationsOptions): Plugin
```

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `lineNumbers` | `boolean` | `false` | Enables line numbers by default on fenced code blocks (overridable per fence). |

- **Presets:** `vitepress`.
- **Module interactions:** When `codeAnnotations` claims a block (via `{ranges}`, `[title]`, `:line-numbers`, magic comments, or `lineNumbers: true`), it wraps every line in `<span class="line ...">...</span>` inside `<pre><code>`. Because `codeHighlight` only decodes basic HTML entities and does not strip `<span>` markup, avoid passing annotated blocks through `codeHighlight`; plain unannotated fences pass through untouched to `codeBlocks` and highlight normally.
- **Not supported:** Syntax coloring (pair with [`codeHighlight`](#codehighlight)); tabbed groups (pair with [`codeGroups`](#codegroups)).
- **Learn more:** [Syntax Highlighting & Math](/guides/syntax-highlighting-and-math).

### `codeGroups`

Renders VitePress-style zero-JS tabbed code groups (`::: code-group ... :::`) using accessible CSS radio inputs and `<label>` tabs. Dual-callable **Factory Plugin**.

```ts
function codeGroups(options?: CodeGroupsOptions): Plugin
```

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `idPrefix` | `string` | `'vp-cg-'` | Prefix for radio input `id` and `name` attributes (must match `/^[a-zA-Z0-9_-]+$/`; invalid values fall back to `'vp-cg-'`). |

- **Presets:** `vitepress`.
- **Supported syntax:** Multiple fenced code blocks inside `::: code-group`, with `[Tab Title]` labels or language fallbacks.
- **Not supported:** Arbitrary non-code prose tabs inside `::: code-group`.
- **Learn more:** [Docs Site & Blog](/guides/docs-site-and-blog).

### `codeHighlight`

Zero-dependency render connector for Shiki, Prism, or custom synchronous syntax highlighters. TinyMarkdown never bundles a highlighter. Dual-callable **Factory Plugin**.

```ts
function codeHighlight(options?: CodeHighlightOptions): Plugin
```

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `highlight` | `(code: string, lang: string) => string \| null \| undefined` | `undefined` | Synchronous highlighter returning full `<pre>...</pre>` HTML or inner `<code>` HTML. Returning `null`/`undefined` falls back to escaped `<pre><code>`. |
| `aliases` | `Readonly<Record<string, string>>` | `undefined` | Language alias map (for example `{ ts: 'typescript', sh: 'bash' }`). |
| `fallbackLang` | `string` | `undefined` | Default language for code blocks without a `language-*` class. |
| `onError` | `(error: unknown, lang: string) => void` | `undefined` | Invoked if `highlight()` throws; rendering falls back safely without crashing. |

- **Presets:** None *(opt-in)*.
- **Module interactions:** Targets exact `<pre><code ...></code></pre>` blocks emitted by `codeBlocks` / `indentedCodeBlocks`. Do not pass `codeAnnotations`-claimed blocks through `codeHighlight` (their inner `<span class="line">` markup is passed literally to the highlighter).
- **Security note:** Highlighted HTML returned by `highlight` is inserted verbatim. Ensure your highlighter escapes untrusted code tokens.
- **Learn more:** [Syntax Highlighting & Math](/guides/syntax-highlighting-and-math).

### `shikiHighlighter`

Adapter wrapping a pre-initialized Shiki `Highlighter` (`shiki` v1+) into a synchronous `CodeHighlightFn` for [`codeHighlight`](#codehighlight).

```ts
function shikiHighlighter(
  highlighter: ShikiHighlighterLike,
  options: ShikiAdapterOptions
): CodeHighlightFn

type ShikiAdapterOptions =
  | { theme: string; themes?: never; defaultColor?: string | false }
  | { themes: Record<string, string>; theme?: never; defaultColor?: string | false };
```

- **Parameters:** `highlighter` exposing `codeToHtml(code, options)` (and optional `getLoadedLanguages()`); `options` with either `{ theme, defaultColor? }` or `{ themes, defaultColor? }`.
- **Returns:** `CodeHighlightFn` — returns full `<pre class="shiki">...</pre>` HTML or `null` for unloaded languages.
- **Learn more:** [Syntax Highlighting & Math](/guides/syntax-highlighting-and-math).

### `prismHighlighter`

Adapter wrapping Prism (`prismjs`) into a synchronous `CodeHighlightFn` for [`codeHighlight`](#codehighlight).

```ts
function prismHighlighter(prism: PrismLike): CodeHighlightFn

interface PrismLike {
  languages: Readonly<Record<string, unknown>>;
  highlight(code: string, grammar: unknown, language: string): string;
}
```

- **Parameters:** `prism` exposing `languages` and `highlight(code, grammar, language)`.
- **Returns:** `CodeHighlightFn` — returns inner `<code>` HTML or `null` when the grammar is missing.
- **Learn more:** [Syntax Highlighting & Math](/guides/syntax-highlighting-and-math).

## CommonMark & Full Entities

### `htmlEntities`

Full CommonMark §2.5 **HTML Entity Decoder** covering decimal (`&#35;`), hex (`&#x1F600;`), and all 2,125 WHATWG HTML5 named character references.

- **Signature:** `const htmlEntities: Plugin`
- **Options:** None.
- **Presets:** None *(opt-in)*.
- **Supported syntax:** All HTML5 named and numeric character references; invalid code points (`&#0;`, surrogates, `> 0x10FFFF`) map to `U+FFFD`. Decoded output is re-escaped and stashed so `&lt;script&gt;` cannot inject raw HTML.
- **Not supported:** Leaving unknown named entities untouched for browser rendering (use [`htmlEntitiesLite`](/reference/modules-core#htmlentitieslite)).
- **Learn more:** [HTML Entities](/learn/html-entities), [CommonMark Parity](/learn/commonmark-parity).

### `commonmarkSpec`

Composable CommonMark 0.31.2 parser emitting real **IR Tuples** so extension plugins compose directly on top. Dual-callable **Factory Plugin**.

```ts
function commonmarkSpec(options?: CommonMarkSpecOptions): Plugin
```

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `allowRawHtml` | `boolean` | `false` | **Trusted input only.** Enables raw HTML blocks (§4.6) and inline HTML (§6.6). When `false`, raw HTML is escaped. |
| `allowAnyScheme` | `boolean` | `false` | **Trusted input only.** Permits arbitrary RFC 3986 URI schemes instead of enforcing [`isSafeUrl`](/reference/core#issafeurl). |
| `allowEntityInfoString` | `boolean` | `false` | **Trusted input only.** Decodes HTML entities inside fenced code info strings instead of truncating at `&`. |
| `breaks` | `boolean` | `false` | Renders soft line breaks (§6.8) as `<br>\n` instead of `\n`. |

- **Presets:** None *(opt-in)*.
- **Composition:** Pair with [`htmlEntities`](#htmlentities) for §2.5 entities and stack extension plugins (`frontmatter`, `tables`, `taskLists`, `headingIds`, `toc`, `codeHighlight`, `strikethrough`, `math`, `emojis`, `typography`, `footnotes`, `safeOutput`).
- **Redundant-plugin warning:** Pairing `commonmarkSpec()` with any of these 17 core syntax plugin IDs logs a one-time runtime `console.warn`: `bold`, `italics`, `emphasis`, `inlineCode`, `links`, `images`, `referenceLinks`, `headings`, `lists`, `blockquotes`, `codeBlocks`, `indentedCodeBlocks`, `hr`, `brs`, `htmlUnrestricted`, `htmlWhitelist`, `autolink`.
- **Learn more:** [CommonMark Parity](/learn/commonmark-parity), [Security & Threat Models](/learn/security).
