# TinyMarkdown

**A tiny, safe Markdown-to-HTML parser for JavaScript and TypeScript — import only the syntax you need.**

Most Markdown parsers ship every feature at once, even if your app only needs bold, italics, and links. TinyMarkdown starts with a **957 bytes** (minified + gzipped) core that intentionally only renders paragraphs (`<p>`) out of the box — you opt in to everything else (headings, bold/italics, links, lists, tables, etc.) via modular plugins. Anything you don't import gets dropped by your bundler.

It's built to handle untrusted user input safely out of the box: raw HTML is escaped by default, dangerous links (`javascript:`, `vbscript:`, `data:`, `file:`, protocol-relative `//`) are blocked, and parsing runs in linear time so crafted input can't freeze your page.

**[Try the live, interactive demo](https://simoneast.github.io/TinyMarkdown/)** · **[All 43 Modules (`docs/MODULES.md`)](docs/MODULES.md)** · **[8 Presets (`docs/PRESETS.md`)](docs/PRESETS.md)**

---

## Why TinyMarkdown?

- **957 bytes gzipped core** — Intentionally minimal: out of the box, the core only gives you paragraph (`<p>`) tags, so you opt in to all other syntax via plugins. Zero dependencies, works in JavaScript and TypeScript (ESM, CommonJS, and built-in types), and tree-shakes cleanly (`sideEffects: false`).
- **Only ship what you use** — 43 small plugins for headings, lists, tables, footnotes, alerts, math, code annotations, code groups, syntax highlighter connectors, safe HTML, output hardening, and more (see **[`docs/MODULES.md`](docs/MODULES.md)**). You pay zero bytes for features you don't import.
- **Safe by default** — Escapes raw HTML, blocks unsafe URLs, and avoids slow regex backtracking (see [`docs/SECURITY.md`](docs/SECURITY.md)).
- **Streaming-ready for LLM UIs** — Opt-in `tinymkdown/streaming` (`completePartialMarkdown`) cleans up partial or truncated Markdown mid-stream by auto-closing open formatting/fences and stripping incomplete trailing tokens.
- **Simple or full bold and italics** — Use the tiny `bold` + `italics` plugins (`515 bytes` combined) for simple UIs, or swap in `emphasis` (`1,143 bytes`) when you need nested formatting and stricter CommonMark rules.
- **MultiMarkdown extras** — Features outside standard Markdown (like headerless tables, footnotes, definition lists, and abbreviations) follow [MultiMarkdown](https://fletcherpenney.net/multimarkdown/) syntax.
- **Thoroughly tested** — Automated test suite covering every module, cross-library adversarial XSS/mXSS/obfuscation vectors, ReDoS and deep-nesting guardrails, headless Chromium UI checks, and all 652 CommonMark 0.31.2 spec examples.

---

## Quickstart

All examples below work in both JavaScript and TypeScript.

### 1. Install

```bash
npm install tinymkdown
```

### 2. Start fast with a preset

Every preset is both **callable directly** and **composable inside `tinyMarkdown(preset, ...)`**:

```js
import { tinyMarkdown, basic, standard, gfmSafe, vitepress, brs, math } from 'tinymkdown';

// Minimal chat/comment preset
const commentHtml = basic('Hello **world**! [Docs](https://example.com)').html();

// GitHub Issues & Pull Requests preset — tables, task lists, autolinks, and safe HTML allowlist
const issueHtml = gfmSafe('- [x] Ship PR #42 with <kbd>Cmd+K</kbd>').html();

// Compose a preset directly with extra opt-in plugins (with or without `()`)
const docs = tinyMarkdown(vitepress, math);
const docsHtml = docs('::: tip\n$E = mc^2$\n:::').html();

// Override preset defaults using "last plugin wins" (e.g. GitHub-style soft line breaks)
const chat = tinyMarkdown(standard, brs({ breaks: true }));
const chatHtml = chat('Line 1\nLine 2').html(); // '<p>Line 1<br>\nLine 2</p>'
```

TinyMarkdown ships 8 tree-shakable presets from `tinymkdown/presets` (all 14 legacy v1.1 names remain exported as `@deprecated` aliases):

- **`basic`** — Chat, comments, notifications *(raw HTML escaped)*
- **`standard`** — Articles, blogs, docs *(raw HTML escaped)*
- **`qa`** — Stack Overflow / Q&A / forums *(adds tables, strikethrough, autolinks, smart typography, `htmlWhitelist()`)*
- **`gfmSafe`** — **GitHub Issues & Pull Requests** and untrusted user docs *(CommonMark `emphasis`, tables, task lists, strikethrough, autolinks, `htmlWhitelist()`)*
- **`gfm`** — Trusted GitHub READMEs & static sites *(same as `gfmSafe` with `htmlUnrestricted` — trusted input only)*
- **`commonmark`** — Spec-aligned CommonMark without the full HTML5 entity table *(trusted input only)*
- **`commonmarkFull`** — Full CommonMark parity including §2.5 HTML5 entities *(trusted input only)*
- **`vitepress`** — VitePress-compatible technical docs *(GFM + `frontmatter()`, `footnotes`, `emojis()`, `headingIds()`, `toc()`, `containers()`, `alerts()`, `attrs()`, `codeAnnotations()`, `codeGroups()`, `safeOutput()` — trusted input only)*

See **[`docs/PRESETS.md`](docs/PRESETS.md)** for the full module matrix, security policies, and direct links to every module in **[`docs/MODULES.md`](docs/MODULES.md)**.

### 3. Choose only the features you need

With no plugins, `tinyMarkdown()` only outputs paragraph (`<p>`) tags. Import only the plugins your UI needs (headings, bold/italics, links, lists, tables, etc.) so your bundler drops the rest (see **[`docs/MODULES.md`](docs/MODULES.md)** for every module's syntax, HTML output, and options):

```js
import { tinyMarkdown, bold, italics, links, inlineCode } from 'tinymkdown';

// Pass in only the modules you want to use
const md = tinyMarkdown(bold, italics, links, inlineCode);

// Render Markdown to HTML
const html = md('Check **this** out: `npm i tinymkdown`').html();
```

Result:

```html
<p>Check <strong>this</strong> out: <code>npm i tinymkdown</code></p>
```

### 4. Streaming & partial Markdown (LLM UIs)

When rendering token-by-token LLM responses, `createMarkdownStream` and `completePartialMarkdown` from `tinymkdown/streaming` incrementally buffer committed blocks and heal partial Markdown before parsing — auto-closing open formatting/fences, neutralizing half-streamed links/images, and (with `stripTrailing: true`) stripping incomplete trailing tokens so raw syntax never flashes on screen:

```js
import { tinyMarkdownGfmSafe } from 'tinymkdown/presets';
import { createMarkdownStream, completePartialMarkdown } from 'tinymkdown/streaming';

const stream = createMarkdownStream(tinyMarkdownGfmSafe, {
  heal: (md) => completePartialMarkdown(md, { stripTrailing: true }),
});
stream.append('# Hello\n\nStreaming **bol');
const html = stream.html();
const finalHtml = stream.flush();
```

Each trailing-syntax pass can also be tuned individually on `completePartialMarkdown`:
- `incompleteLinks?: 'text' | 'strip' | 'keep'` (falls back to `links`: `true` → `'text'`, `false` → `'keep'`; `'strip'` holds back the entire `[label](url` until `)` closes)
- `incompleteTables?: 'strip' | 'keep'` (holds pipe-table headers until a complete separator row arrives)
- `incompleteHeadings?: 'strip' | 'keep'` (strips bare trailing `#` / `##` markers with no text yet)
- `incompleteTaskLists?: 'strip' | 'keep'` (strips partial `- [` / `- [x` prefixes until `]` closes)
- `incompleteAlerts?: 'strip' | 'keep'` (strips partial `> [!` alerts and `:::` container openers/closers)
- `incompleteSetext?: 'strip' | 'keep'` (strips trailing `-`/`--`/`=`/`==` directly under a paragraph to prevent mid-line heading flips)

All five block-level options default to `'strip'` when `stripTrailing: true` and `'keep'` otherwise. See **[`docs/MODULES.md#completepartialmarkdown`](docs/MODULES.md#completepartialmarkdown)** for all streaming options (including opt-in `mark` and `math`).

### Add tables, footnotes, autolinks, and safe HTML

Call `autolink()` or `htmlWhitelist()` with no arguments to use their defaults. The full default options are shown below so you can copy, paste, and tweak them (passing `tags`, `globalAttributes`, or `tagAttributes` replaces that default list):

```js
// Import the modules you want to use
import {
  tinyMarkdown,
  standardPreset,
  tables,
  headerlessTables,
  taskLists,
  strikethrough,
  footnotes,
  autolink,
  htmlWhitelist,
} from 'tinymkdown';

// Build your custom markdown function with the standard preset plus any extra modules you want
const md = tinyMarkdown(
  ...standardPreset,
  tables,
  headerlessTables,
  taskLists,
  strikethrough,
  footnotes,

  // Default options for autolink() — angle-bracket <https://...> links are always on
  autolink({
    bareUrls: true,     // link bare http:// and https:// URLs
    emails: false,      // link email addresses and mailto: links
    bareDomains: false, // link bare domains like example.com
  }),

  // Default options for htmlWhitelist() — remove or add tags/attributes as needed
  htmlWhitelist({
    tags: [
      'b', 'i', 'strong', 'em', 'kbd', 'br', 'details', 'summary', 'mark', 'sub', 'sup', 'del', 'ins',
      'p', 'div', 'span', 'blockquote', 'hr', 'pre', 'code',
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
      'ul', 'ol', 'li',
      'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'caption', 'colgroup', 'col',
      'a', 'img', 'video', 'source',
    ],
    globalAttributes: ['title', 'dir', 'lang'], // id & class are opt-in to prevent DOM clobbering / UI redressing
    tagAttributes: {
      a: ['href', 'target', 'title', 'rel'],
      img: ['src', 'alt', 'title', 'width', 'height'],
      details: ['open'],
      ol: ['start', 'reversed', 'type'],
      li: ['value'],
      th: ['align', 'colspan', 'rowspan', 'scope'],
      td: ['align', 'colspan', 'rowspan'],
      video: ['src', 'controls', 'poster', 'width', 'height', 'loop', 'muted'],
      source: ['src', 'type'],
      col: ['span', 'width'],
      colgroup: ['span', 'width'],
    },
  }),
);

const html = md('- [x] Ship **v1** with <kbd>Ctrl+C</kbd> support — see https://example.com').html();
```

In `htmlWhitelist()`, unlisted tags (like `<script>`, `<iframe>`, `<svg>`, `<style>`) are escaped and appear as plain text (e.g., `&lt;script&gt;`), and `on*` event handlers (like `onmouseover`), `style` and `srcdoc` attributes, and unsafe URLs (`javascript:`, `data:`, protocol-relative `//`, etc. — including inside `srcset`, `ping`, and custom URL attributes) are always stripped. Links with `target="_blank"` automatically receive `rel="noopener"` (with `rel="opener"` stripped unless `allowOpener: true`, plus opt-in `noreferrer` and `nofollow` — or use [`safeOutput()`](docs/MODULES.md#safeoutput) to enforce policies globally across all plugins).

### CommonMark

To get closer to full CommonMark 0.31.2 compliance, swap `bold` + `italics` for `emphasis` and add `autolink()` and `htmlUnrestricted`.

> ⚠️ **Warning:** `htmlUnrestricted` and `commonmarkSpec({ allowRawHtml: true })` (plus `allowAnyScheme` / `allowEntityInfoString`) are for **trusted input only**. Assigning their output directly to `element.innerHTML` (including when toggling raw-HTML modes in demos) executes raw HTML/scripts by design — and CommonMark §4.6 comment blocks close on `-->` rather than HTML5 `--!>`. For untrusted input, use default `commonmarkSpec()` or `htmlWhitelist()` (or pair raw-HTML modes with a sanitizer like DOMPurify).

```js
import {
  tinyMarkdown,
  headings,
  links,
  referenceLinks,
  lists,
  codeBlocks,
  indentedCodeBlocks,
  blockquotes,
  images,
  hr,
  brs,
  inlineCode,
  // `emphasis` provides full CommonMark bold & italic nesting (replaces bold + italics)
  emphasis, 
  autolink,
  // WARNING: use `htmlUnrestricted` only when you trust the input — allows raw HTML tags
  htmlUnrestricted, 
} from 'tinymkdown';

const md = tinyMarkdown(
  headings,
  emphasis,
  links,
  referenceLinks,
  lists,
  codeBlocks,
  indentedCodeBlocks,
  blockquotes,
  images,
  hr,
  brs,
  inlineCode,
  autolink({ emails: true, bareUrls: false }),
  htmlUnrestricted,
);
```

### Recipes & Integration Guides

- **Using `rehype` / `hast` plugins:** Wire synchronous `rehype` transforms in ~10 lines with a `RenderHook` (`+0 bytes` to TinyMarkdown).
- **Custom Components / Web Components:** Render interactive Custom Elements (`<my-callout markdown="1">`, `<my-badge />`) safely without a client-side MDX compiler using `markdownInHtml` + `htmlWhitelist`.

See [`docs/RECIPES.md`](docs/RECIPES.md) for full copy-paste examples and security notes.

---

## How it compares

| Feature | TinyMarkdown | [`micromark`](https://github.com/micromark/micromark) | [`marked`](https://github.com/markedjs/marked) | [`markdown-it`](https://github.com/markdown-it/markdown-it) |
| :--- | :--- | :--- | :--- | :--- |
| **Size (minified + gzipped)** | **957 bytes** core · **31.91 KB** all 8 presets · **48.12 KB** full *(all 44 modules)* | ~14–15 KB core · ~22 KB w/ GFM | ~12–14 KB | ~28–33 KB |
| **Only bundle what you use** | **Yes** (44 individual plugins) | Partial (monolithic CommonMark core; GFM/MDX extensions are separate packages) | No (all-in-one core + extensions) | Partial (core rules + plugins) |
| **Dependencies** | **0** | 18 (`micromark-util-*`, `decode-named-character-reference`, etc.) | 0 | 3 (`uc.micro`, `entities`, `linkify-it`, etc.) |
| **Escapes raw HTML by default** | **Yes** (raw HTML is escaped unless you opt in) | Yes (`allowDangerousHtml: false` by default) | No (passes raw HTML through; needs [DOMPurify](https://github.com/cure53/DOMPurify)) | Yes (`html: false` by default) |
| **URL sanitization** | **Yes** (blocks `javascript:`, `data:`, `vbscript:`, `file:`, `//` in links, images, autolinks, and `htmlWhitelist`) | Partial (`allowDangerousProtocol: false` in Markdown links/images; not inside raw HTML when `allowDangerousHtml: true`) | No (allows `javascript:` links; needs [DOMPurify](https://github.com/cure53/DOMPurify)) | Partial (blocks bad schemes in Markdown links, but not inside raw HTML when `html: true`) |
| **CommonMark 0.31.2 tests** | **94.2%** modular · **100%** opt-in `commonmarkSpec` | **100%** | ~95%+ | ~100% |
| **Best for** | Small client bundles, tight formatting control, untrusted user input, LLM streaming UIs | 100% spec-compliant CommonMark/GFM or `remark` AST pipelines | Fast full GFM rendering (pair with [DOMPurify](https://github.com/cure53/DOMPurify)) | Full CommonMark support and a large plugin ecosystem |

*TinyMarkdown sizes come directly from `npm run size` (`terser` + gzip). [`micromark`](https://github.com/micromark/micromark), [`marked`](https://github.com/markedjs/marked), and [`markdown-it`](https://github.com/markdown-it/markdown-it) sizes are typical published minified + gzipped ranges.*

---

## Bundle sizes and modules

Measured with `npm run size` (`terser` minified + gzipped). See **[`docs/MODULES.md`](docs/MODULES.md)** for full syntax examples, rendered HTML, and options for every module.

| Bundle | Minified | Min + Gzip |
| :--- | :--- | :--- |
| **Core Engine** (`tinyMarkdown` + utils) | 1.71 KB | **957 bytes** |
| **Presets Bundle** (all 8 presets combined, pre-tree-shaking) | 81.58 KB | **31.91 KB** |
| **Full Library** (all 44 modules, incl. opt-in `htmlEntities` & `commonmarkSpec`) | 132.81 KB | **48.12 KB** |

<details>
<summary>Individual module sizes (all 44 modules + streaming, minified + gzipped)</summary>

| Module | Min + Gzip | Presets | What it adds |
| :--- | :--- | :--- | :--- |
| [`mark`](docs/MODULES.md#mark) | 168 bytes | — | `==highlighted==` text (`<mark>`) |
| [`ins`](docs/MODULES.md#ins) | 171 bytes | — | `++inserted++` text (`<ins>`) |
| [`strikethrough`](docs/MODULES.md#strikethrough) | 174 bytes | `qa`, `gfmSafe`, `gfm`, `vitepress` | `~~deleted~~` text |
| [`subSup`](docs/MODULES.md#subsup) | 219 bytes | — | `~subscript~` and `^superscript^` |
| [`italics`](docs/MODULES.md#italics) | 237 bytes | `basic`, `standard`, `qa` | Simple `*italic*` / `_italic_` |
| [`brs`](docs/MODULES.md#brs) | 256 bytes | `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `commonmarkFull`, `vitepress` | Hard line breaks (two trailing spaces or `\`); optional `{ breaks: true }` for soft line breaks |
| [`taskLists`](docs/MODULES.md#tasklists) | 265 bytes | `gfmSafe`, `gfm`, `vitepress` | `- [ ]` / `- [x]` checkboxes |
| [`bold`](docs/MODULES.md#bold) | 278 bytes | `basic`, `standard`, `qa` | Simple `**bold**` / `__bold__` |
| [`hr`](docs/MODULES.md#hr) | 285 bytes | `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `commonmarkFull`, `vitepress` | `---` / `***` / `___` horizontal rules |
| [`inlineCode`](docs/MODULES.md#inlinecode) | 472 bytes | `basic`, `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `commonmarkFull`, `vitepress` | `` `code` `` and `` ``code`` `` spans |
| [`typography`](docs/MODULES.md#typography) | 583 bytes | `qa` | Smart quotes, `--` en-dash, `---` em-dash, `...` |
| [`indentedCodeBlocks`](docs/MODULES.md#indentedcodeblocks) | 706 bytes | `qa`, `gfmSafe`, `gfm`, `commonmark`, `commonmarkFull`, `vitepress` | 4-space indented code blocks |
| [`headerlessTables`](docs/MODULES.md#headerlesstables) | 707 bytes | — | MultiMarkdown tables without a header row |
| [`definitionLists`](docs/MODULES.md#definitionlists) | 723 bytes | — | MultiMarkdown (`:`) / Pandoc (`~`) `<dl>` definition lists |
| [`headings`](docs/MODULES.md#headings) | 750 bytes | `basic`, `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `commonmarkFull`, `vitepress` | `# Headings` and underlined (`===` / `---`) headings |
| [`frontmatter`](docs/MODULES.md#frontmatter) | 768 bytes | `vitepress` | Strips leading YAML (`---`) / TOML (`+++`) frontmatter |
| [`codeBlocks`](docs/MODULES.md#codeblocks) | 769 bytes | `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `commonmarkFull`, `vitepress` | Fenced ```` ``` ```` and `~~~` code blocks |
| [`alerts`](docs/MODULES.md#alerts) | 773 bytes | `vitepress` | GitHub / Obsidian `> [!NOTE]` callout alerts |
| [`tables`](docs/MODULES.md#tables) | 796 bytes | `qa`, `gfmSafe`, `gfm`, `vitepress` | GFM pipe tables with column alignment |
| [`codeHighlight`](docs/MODULES.md#codehighlight) | 943 bytes | — | Opt-in zero-dependency connector for Shiki, Prism, or custom synchronous highlighters |
| [`abbreviations`](docs/MODULES.md#abbreviations) | 960 bytes | — | MultiMarkdown `*[TERM]: Expansion` `<abbr>` definitions |
| [`links`](docs/MODULES.md#links) | 987 bytes | `basic`, `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `commonmarkFull`, `vitepress` | Inline `[text](url "title")` links |
| [`createMarkdownStream`](docs/MODULES.md#createmarkdownstream) | 1,010 bytes | — | `tinymkdown/streaming` stateful block-buffered O(N) Markdown stream |
| [`htmlEntitiesLite`](docs/MODULES.md#htmlentitieslite) | 1,022 bytes | — | Lightweight opt-in decoder for numeric + 80 security/publishing named entities with browser pass-through |
| [`math`](docs/MODULES.md#math) | 1,099 bytes | — | Currency-safe `$...$` inline and `$$...$$` display TeX math |
| [`images`](docs/MODULES.md#images) | 1,132 bytes | `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `commonmarkFull`, `vitepress` | Inline `![alt](src "title")` images |
| [`emphasis`](docs/MODULES.md#emphasis) | 1,143 bytes | `gfmSafe`, `gfm`, `commonmark`, `commonmarkFull`, `vitepress` | Full CommonMark bold & italic nesting |
| [`containers`](docs/MODULES.md#containers) | 1,147 bytes | `vitepress` | VitePress `::: info`, `tip`, `warning`, `danger`, `details`, `raw` containers (`titles`, `{open}`, `{no-title}`) |
| [`codeGroups`](docs/MODULES.md#codegroups) | 1,151 bytes | `vitepress` | Zero-JS tabbed code groups (`::: code-group ... :::`) with CSS radio tabs |
| [`autolink`](docs/MODULES.md#autolink) | 1,171 bytes | `qa`, `gfmSafe`, `gfm`, `commonmark`, `commonmarkFull`, `vitepress` | `<https://...>`, `<email>`, and bare URLs/domains |
| [`footnotes`](docs/MODULES.md#footnotes) | 1,270 bytes | `vitepress` | MultiMarkdown `[^id]` and `^[inline]` footnotes |
| [`headingIds`](docs/MODULES.md#headingids) | 1,294 bytes | `vitepress` | Auto-generated URL-safe heading `id` slugs & `#` anchors |
| [`blockquotes`](docs/MODULES.md#blockquotes) | 1,347 bytes | `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `commonmarkFull`, `vitepress` | Nested `>` blockquotes |
| [`emojis`](docs/MODULES.md#emojis) | 1,378 bytes | `vitepress` | GitHub `:shortcode:` emojis (116 built-in + custom map) |
| [`safeOutput`](docs/MODULES.md#safeoutput) | 1,461 bytes | — | Opt-in Phase-6b output hardening (`rel`, `targetBlank`, `referrerPolicy`, `lazyImages`, `idPrefix`) |
| [`lists`](docs/MODULES.md#lists) | 1.58 KB | `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `commonmarkFull`, `vitepress` | Ordered, unordered, nested, tight, and loose lists |
| [`toc`](docs/MODULES.md#toc) | 1.64 KB | `vitepress` | Nested `<nav>` Table of Contents for `[[toc]]` / `[TOC]` |
| [`htmlWhitelist`](docs/MODULES.md#htmlwhitelist) | 1.70 KB | `qa`, `gfmSafe` | Allowlist for safe HTML tags and attributes |
| [`htmlUnrestricted`](docs/MODULES.md#htmlunrestricted) | 1.91 KB | `gfm`, `commonmark`, `commonmarkFull`, `vitepress` | Raw HTML blocks and inline tags (trusted input only) |
| [`codeAnnotations`](docs/MODULES.md#codeannotations) | 2.35 KB | `vitepress` | VitePress fenced code annotations (`{1,4-6}`, `:line-numbers`, `[title]`, magic comments) |
| [`referenceLinks`](docs/MODULES.md#referencelinks) | 2.62 KB | `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `commonmarkFull`, `vitepress` | Reference links & images (`[text][id]`, `[id][]`, `[id]`, `![alt][id]`) |
| [`markdownInHtml`](docs/MODULES.md#markdowninhtml) | 2.64 KB | — | Safe `<div markdown="1">` / `<span markdown="span">` containers |
| [`attrs`](docs/MODULES.md#attrs) | 2.86 KB | `vitepress` | Allowlisted `{.class #id key=val}` attributes (incl. `classes()`) |
| [`completePartialMarkdown`](docs/MODULES.md#completepartialmarkdown) | 3.24 KB | — | `tinymkdown/streaming` partial/truncated Markdown cleaner for LLM UIs |
| [`htmlEntities`](docs/MODULES.md#htmlentities) | 7.64 KB | `commonmarkFull` | Strictly opt-in CommonMark §2.5 decoder for numeric and all 2,125 HTML5 named entities |
| [`commonmarkSpec`](docs/MODULES.md#commonmarkspec) | 15.45 KB | — | Opt-in standalone CommonMark 0.31.2 parser (`652 / 652` = `100%` parity, secure by default) |

</details>

Each module's JSDoc lists what syntax it supports and what it leaves out (pointing to the companion module that handles it), so you can check the exact rules right in your editor.

---

## CommonMark 0.31.2 test coverage

Tested against all **652** examples in `commonmark-spec@0.31.2` (`npm run conformance`):

| Modules enabled | Passing | Rate |
| :--- | :--- | :--- |
| `commonmarkSpec({ allowRawHtml: true, allowAnyScheme: true, allowEntityInfoString: true })` *(opt-in spec parser, trusted input)* | **652 / 652** | **100.0%** |
| `commonmarkSpec({ allowRawHtml: true })` *(opt-in spec parser, URL & info-string security gates active)* | **646 / 652** | **99.1%** |
| `commonmarkFull` (`standard` swapping `bold` + `italics` → `emphasis`, plus `indentedCodeBlocks`, `autolink`, `htmlUnrestricted`, `htmlEntities`) | **614 / 652** | **94.2%** |
| `standard` + `tables`, `headerlessTables`, `indentedCodeBlocks`, `footnotes`, `autolink`, `htmlWhitelist()` *(XSS-safe)* | **498 / 652** | **76.4%** |
| `standard` *(minimal default preset)* | **447 / 652** | **68.6%** |

Smaller setups score lower by design — `standard` intentionally leaves out raw HTML, indented code blocks, autolinks, and complex nested emphasis to stay tiny and safe.

With the modular CommonMark plugins enabled (`commonmarkFull`), **18 spec sections pass at 100%** (including **Emphasis and strong emphasis**, **HTML blocks**, **Fenced code blocks**, **Link reference definitions**, **Setext headings**, **Block quotes**, **Images**, **Raw HTML**, **ATX headings**, **Hard line breaks**, **Backslash escapes**, **Indented code blocks**, and **Paragraphs**), alongside **Thematic breaks (94.7%)**, **Entity and numeric character references (94.1%)**, **Links (91.1%)**, **Code spans (90.9%)**, and **Lists (84.6%)**. Need strict 100% conformance? Opt in to `commonmarkSpec()`.

---

## Reporting bugs and security issues

- **Bugs and feature requests:** Open an issue on [GitHub Issues](https://github.com/SimonEast/TinyMarkdown/issues) with a small Markdown example, the modules you enabled, what HTML you expected, and what you got instead.
- **Security issues:** Please **do not** open a public issue for XSS or DoS bugs. Report them privately through [GitHub Security Advisories](https://github.com/SimonEast/TinyMarkdown/security/advisories/new). See [`docs/SECURITY.md`](docs/SECURITY.md) for TinyMarkdown's security rules and past audit fixes.

---

## Development

```bash
npm ci
npm run typecheck      # Check TypeScript types
npm test               # Run full test suite (unit, security, headless Chromium UI)
npm run test:coverage  # Run V8 test coverage report across src/
npm run size:check     # Check gzipped bundle size limits
npm run conformance    # Run CommonMark 0.31.2 spec tests
npm run docs:stats     # Dump Markdown/JSON bundle & parity tables
```

See [`docs/RELEASE.md`](docs/RELEASE.md) for the release, versioning, and npm/GitHub Pages publishing workflow.

## License

MIT
