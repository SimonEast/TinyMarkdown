# TinyMarkdown

**A tiny, safe Markdown-to-HTML parser for JavaScript and TypeScript — import only the syntax you need.**

Most Markdown parsers ship every feature at once, even if your app only needs bold, italics, and links. TinyMarkdown starts with a **982 bytes** (minified + gzipped) core that intentionally only renders paragraphs (`<p>`) out of the box — you opt in to everything else (headings, bold/italics, links, lists, tables, etc.) via modular plugins. Anything you don't import gets dropped by your bundler.

It's built to handle untrusted user input safely out of the box: raw HTML is escaped by default, dangerous links (`javascript:`, `vbscript:`, `data:`, `file:`, protocol-relative `//`) are blocked, and parsing runs in linear time so crafted input can't freeze your page.

**[Try the live, interactive demo](https://simoneast.github.io/TinyMarkdown/)** · **[Documentation](https://simoneast.github.io/TinyMarkdown/docs/)** · **[All 44 Modules](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-core)** · **[7 Presets](https://simoneast.github.io/TinyMarkdown/docs/reference/presets)**

---

## Why TinyMarkdown?

- **982 bytes gzipped core** — Intentionally minimal: out of the box, the core only gives you paragraph (`<p>`) tags, so you opt in to all other syntax via plugins. Zero dependencies, works in JavaScript and TypeScript (ESM, CommonJS, and built-in types), and tree-shakes cleanly (`sideEffects: false`).
- **Only ship what you use** — 44 small plugins for headings, lists, tables, footnotes, alerts, math, code annotations, code groups, syntax highlighter connectors, safe HTML, output hardening, and more (see **[Module Reference](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-core)**). You pay zero bytes for features you don't import.
- **Safe by default** — Escapes raw HTML, blocks unsafe URLs, and avoids slow regex backtracking (see [`docs/SECURITY.md`](docs/SECURITY.md)).
- **Streaming-ready for LLM UIs** — Opt-in `tinymkdown/streaming` (`completePartialMarkdown`) cleans up partial or truncated Markdown mid-stream by auto-closing open formatting/fences and stripping incomplete trailing tokens.
- **Simple or full bold and italics** — Use the tiny `bold` + `italics` plugins (`527 bytes` combined) for simple UIs, or swap in `emphasis` (`1,147 bytes`) when you need nested formatting and stricter CommonMark rules.
- **MultiMarkdown extras** — Features outside standard Markdown (like headerless tables, footnotes, definition lists, and abbreviations) follow [MultiMarkdown](https://fletcherpenney.net/multimarkdown/) syntax.
- **Thoroughly tested** — Automated test suite covering every module, adversarial XSS (script injection), mXSS (browser re-parsing XSS), and obfuscation vectors, ReDoS (slow regex backtracking) and deep-nesting guardrails, headless Chromium UI checks, and all 652 CommonMark 0.31.2 spec examples.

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

TinyMarkdown ships 7 tree-shakable presets (all 12 legacy v1.1 names remain exported as `@deprecated` aliases). Importing presets from `'tinymkdown'` and `'tinymkdown/presets'` tree-shakes identically:

- **`basic`** — Chat, comments, notifications *(raw HTML escaped)*
- **`standard`** — Articles, blogs, docs *(raw HTML escaped)*
- **`qa`** — Stack Overflow / Q&A / forums *(adds tables, strikethrough, autolinks, smart typography, `htmlWhitelist()`)*
- **`gfmSafe`** — **GitHub Issues & Pull Requests** and untrusted user docs *(CommonMark `emphasis`, tables, task lists, strikethrough, autolinks, `htmlWhitelist()`)*
- **`gfm`** — Trusted GitHub READMEs & static sites *(same as `gfmSafe` with `htmlUnrestricted` — trusted input only)*
- **`commonmark`** — Spec-aligned CommonMark without the full HTML5 entity table *(trusted input only; compose with opt-in `htmlEntities` for §2.5 HTML5 entities)*
- **`vitepress`** — VitePress-compatible technical docs *(GFM + `frontmatter()`, `footnotes`, `emojis()`, `headingIds()`, `toc()`, `containers()`, `alerts()`, `attrs()`, `codeAnnotations()`, `codeGroups()`, `safeOutput()` — trusted input only)*

See **[Presets Reference](https://simoneast.github.io/TinyMarkdown/docs/reference/presets)** for the full module matrix, security policies, and direct links to every module in **[Module Reference](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-core)**.

### 3. Choose only the features you need

With no plugins, `tinyMarkdown()` only outputs paragraph (`<p>`) tags. Import only the plugins your UI needs (headings, bold/italics, links, lists, tables, etc.) so your bundler drops the rest (see **[Module Reference](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-core)** for every module's syntax, HTML output, and options):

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
import { gfmSafe } from 'tinymkdown/presets';
import { createMarkdownStream, completePartialMarkdown } from 'tinymkdown/streaming';

const stream = createMarkdownStream(gfmSafe, {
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

All five block-level options default to `'strip'` when `stripTrailing: true` and `'keep'` otherwise. See **[Streaming API Reference](https://simoneast.github.io/TinyMarkdown/docs/reference/streaming#completepartialmarkdown)** for all streaming options (including opt-in `mark` and `math`).

### Add tables, footnotes, autolinks, and safe HTML

Call `autolink()` or `htmlWhitelist()` with no arguments to use their defaults. The full default options are shown below so you can copy, paste, and tweak them (passing `tags`, `globalAttributes`, or `tagAttributes` replaces that default list):

```js
// Import the modules you want to use
import {
  tinyMarkdown,
  standard,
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
  standard,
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

In `htmlWhitelist()`, unlisted tags (like `<script>`, `<iframe>`, `<svg>`, `<style>`) are escaped and appear as plain text (e.g., `&lt;script&gt;`), and `on*` event handlers (like `onmouseover`), `style` and `srcdoc` attributes, and unsafe URLs (`javascript:`, `data:`, protocol-relative `//`, etc. — including inside `srcset`, `ping`, and custom URL attributes) are always stripped. Links with `target="_blank"` automatically receive `rel="noopener"` (with `rel="opener"` stripped unless `allowOpener: true`, plus opt-in `noreferrer` and `nofollow` — or use [`safeOutput()`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-core#safeoutput) to enforce policies globally across all plugins).

### CommonMark

To get closer to full CommonMark 0.31.2 compliance, swap `bold` + `italics` for `emphasis` and add `autolink()` and `htmlUnrestricted`.

> ⚠️ **Warning:** `htmlUnrestricted` and `commonmarkSpec({ allowRawHtml: true })` (plus `allowAnyScheme` / `allowEntityInfoString`) are for **trusted input only**. Assigning their output directly to `element.innerHTML` (including when toggling raw-HTML modes in demos) executes raw HTML/scripts by design — and CommonMark §4.6 comment blocks only close on `-->` (not the browser-accepted HTML5 ending `--!>`). For untrusted input, use default `commonmarkSpec()` or `htmlWhitelist()` (or pair raw-HTML modes with a sanitizer like DOMPurify).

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

See [Guides](https://simoneast.github.io/TinyMarkdown/docs/guides/node-ssr-and-rehype) for full copy-paste examples and security notes.

---

## How it compares

| Feature | TinyMarkdown | [`micromark`](https://github.com/micromark/micromark) | [`marked`](https://github.com/markedjs/marked) | [`markdown-it`](https://github.com/markdown-it/markdown-it) |
| :--- | :--- | :--- | :--- | :--- |
| **Size (minified + gzipped)** | **982 bytes** core · **25.16 KB** all 7 presets · **50.72 KB** full *(all 44 modules)* | ~14–15 KB core · ~22 KB w/ GFM | ~12–14 KB | ~28–33 KB |
| **Only bundle what you use** | **Yes** (44 individual plugins) | Partial (monolithic CommonMark core; GFM/MDX extensions are separate packages) | No (all-in-one core + extensions) | Partial (core rules + plugins) |
| **Dependencies** | **0** | 18 (`micromark-util-*`, `decode-named-character-reference`, etc.) | 0 | 3 (`uc.micro`, `entities`, `linkify-it`, etc.) |
| **Escapes raw HTML by default** | **Yes** (raw HTML is escaped unless you opt in) | Yes (`allowDangerousHtml: false` by default) | No (passes raw HTML through; needs [DOMPurify](https://github.com/cure53/DOMPurify)) | Yes (`html: false` by default) |
| **URL sanitization** | **Yes** (blocks `javascript:`, `data:`, `vbscript:`, `file:`, `//` in links, images, autolinks, and `htmlWhitelist`) | Partial (`allowDangerousProtocol: false` in Markdown links/images; not inside raw HTML when `allowDangerousHtml: true`) | No (allows `javascript:` links; needs [DOMPurify](https://github.com/cure53/DOMPurify)) | Partial (blocks bad schemes in Markdown links, but not inside raw HTML when `html: true`) |
| **CommonMark 0.31.2 tests** | **100%** *(via `commonmarkSpec`)* | **100%** | ~95%+ | ~100% |
| **Best for** | Small client bundles, tight formatting control, untrusted user input, LLM streaming UIs | 100% spec-compliant CommonMark/GFM or `remark` AST pipelines | Fast full GFM rendering (pair with [DOMPurify](https://github.com/cure53/DOMPurify)) | Full CommonMark support and a large plugin ecosystem |

*TinyMarkdown sizes come directly from `npm run size` (`terser` + gzip). [`micromark`](https://github.com/micromark/micromark), [`marked`](https://github.com/markedjs/marked), and [`markdown-it`](https://github.com/markdown-it/markdown-it) sizes are typical published minified + gzipped ranges.*

---

## Bundle sizes and modules

Measured with `npm run size` (`terser` minified + gzipped). See **[Module Reference](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-core)** for full syntax examples, rendered HTML, and options for every module.

| Bundle | Minified | Min + Gzip |
| :--- | :--- | :--- |
| **Core Engine** (`tinyMarkdown` + utils) | 1.82 KB | **982 bytes** |
| **Presets Bundle** (all 7 presets combined, pre-tree-shaking) | 69.70 KB | **25.16 KB** |
| **Full Library** (all 44 modules, incl. opt-in `htmlEntities` & `commonmarkSpec`) | 141.48 KB | **50.72 KB** |

<details>
<summary>Individual module sizes (all 44 modules + streaming, minified + gzipped)</summary>

| Module | Min + Gzip | Presets | What it adds |
| :--- | :--- | :--- | :--- |
| [`mark`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-extensions#mark) | 168 bytes | — | `==highlighted==` text (`<mark>`) |
| [`ins`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-extensions#ins) | 171 bytes | — | `++inserted++` text (`<ins>`) |
| [`strikethrough`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-extensions#strikethrough) | 177 bytes | `qa`, `gfmSafe`, `gfm`, `vitepress` | `~~deleted~~` text |
| [`subSup`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-extensions#subsup) | 219 bytes | — | `~subscript~` and `^superscript^` |
| [`italics`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-core#italics) | 243 bytes | `basic`, `standard`, `qa` | Simple `*italic*` / `_italic_` |
| [`taskLists`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-extensions#tasklists) | 265 bytes | `gfmSafe`, `gfm`, `vitepress` | `- [ ]` / `- [x]` checkboxes |
| [`bold`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-core#bold) | 284 bytes | `basic`, `standard`, `qa` | Simple `**bold**` / `__bold__` |
| [`brs`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-core#brs) | 289 bytes | `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `vitepress` | Hard line breaks (two trailing spaces or `\`); optional `{ breaks: true }` for soft line breaks |
| [`hr`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-core#hr) | 289 bytes | `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `vitepress` | `---` / `***` / `___` horizontal rules |
| [`inlineCode`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-core#inlinecode) | 476 bytes | `basic`, `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `vitepress` | `` `code` `` and `` ``code`` `` spans |
| [`typography`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-extensions#typography) | 583 bytes | `qa` | Smart quotes, `--` en-dash, `---` em-dash, `...` |
| [`headerlessTables`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-extensions#headerlesstables) | 707 bytes | — | MultiMarkdown tables without a header row |
| [`indentedCodeBlocks`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-core#indentedcodeblocks) | 712 bytes | `qa`, `gfmSafe`, `gfm`, `commonmark`, `vitepress` | 4-space indented code blocks |
| [`definitionLists`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-extensions#definitionlists) | 723 bytes | — | MultiMarkdown (`:`) / Pandoc (`~`) `<dl>` definition lists |
| [`headings`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-core#headings) | 757 bytes | `basic`, `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `vitepress` | `# Headings` and underlined (`===` / `---`) headings |
| [`alerts`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-extensions#alerts) | 778 bytes | `vitepress` | GitHub / Obsidian `> [!NOTE]` callout alerts |
| [`tables`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-extensions#tables) | 796 bytes | `qa`, `gfmSafe`, `gfm`, `vitepress` | GFM pipe tables with column alignment |
| [`frontmatter`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-extensions#frontmatter) | 847 bytes | `vitepress` | Strips leading YAML (`---`) / TOML (`+++`) frontmatter |
| [`codeBlocks`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-core#codeblocks) | 878 bytes | `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `vitepress` | Fenced ```` ``` ```` and `~~~` code blocks |
| [`codeHighlight`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-extensions#codehighlight) | 948 bytes | — | Opt-in zero-dependency connector for Shiki, Prism, or custom synchronous highlighters |
| [`createMarkdownStream`](https://simoneast.github.io/TinyMarkdown/docs/reference/streaming#createmarkdownstream) | 1,008 bytes | — | `tinymkdown/streaming` stateful block-buffered O(N) Markdown stream |
| [`links`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-core#links) | 1,029 bytes | `basic`, `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `vitepress` | Inline `[text](url "title")` links |
| [`abbreviations`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-extensions#abbreviations) | 1,054 bytes | — | MultiMarkdown `*[TERM]: Expansion` `<abbr>` definitions |
| [`htmlEntitiesLite`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-core#htmlentitieslite) | 1,056 bytes | — | Lightweight opt-in decoder for numeric + 80 security/publishing named entities with browser pass-through |
| [`math`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-extensions#math) | 1,105 bytes | — | Currency-safe `$...$` inline and `$$...$$` display TeX math |
| [`emphasis`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-core#emphasis) | 1,147 bytes | `gfmSafe`, `gfm`, `commonmark`, `vitepress` | Full CommonMark bold & italic nesting |
| [`containers`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-extensions#containers) | 1,155 bytes | `vitepress` | VitePress `::: info`, `tip`, `warning`, `danger`, `details`, `raw` containers (`titles`, `{open}`, `{no-title}`) |
| [`codeGroups`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-extensions#codegroups) | 1,157 bytes | `vitepress` | Zero-JS tabbed code groups (`::: code-group ... :::`) with CSS radio tabs |
| [`autolink`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-core#autolink) | 1,179 bytes | `qa`, `gfmSafe`, `gfm`, `commonmark`, `vitepress` | `<https://...>`, `<email>`, and bare URLs/domains |
| [`footnotes`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-extensions#footnotes) | 1,270 bytes | `vitepress` | MultiMarkdown `[^id]` and `^[inline]` footnotes |
| [`headingIds`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-extensions#headingids) | 1,303 bytes | `vitepress` | Auto-generated URL-safe heading `id` slugs & `#` anchors |
| [`images`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-core#images) | 1,304 bytes | `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `vitepress` | Inline `![alt](src "title")` images |
| [`emojis`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-extensions#emojis) | 1,385 bytes | `vitepress` | GitHub `:shortcode:` emojis (117 built-in + custom map) |
| [`blockquotes`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-core#blockquotes) | 1,437 bytes | `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `vitepress` | Nested `>` blockquotes |
| [`toc`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-extensions#toc) | 1.64 KB | `vitepress` | Nested `<nav>` Table of Contents for `[[toc]]` / `[TOC]` |
| [`safeOutput`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-core#safeoutput) | 1.67 KB | — | Opt-in final HTML post-processing hardening (Phase-6b: `rel`, `targetBlank`, `referrerPolicy`, `lazyImages`, `idPrefix`) |
| [`htmlWhitelist`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-core#htmlwhitelist) | 1.73 KB | `qa`, `gfmSafe` | Allowlist for safe HTML tags and attributes |
| [`htmlUnrestricted`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-core#htmlunrestricted) | 1.92 KB | `gfm`, `commonmark`, `vitepress` | Raw HTML blocks and inline tags (trusted input only) |
| [`codeAnnotations`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-extensions#codeannotations) | 2.36 KB | `vitepress` | VitePress fenced code annotations (`{1,4-6}`, `:line-numbers`, `[title]`, magic comments) |
| [`lists`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-core#lists) | 2.38 KB | `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `vitepress` | Ordered, unordered, nested, tight, and loose lists |
| [`markdownInHtml`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-core#markdowninhtml) | 2.68 KB | — | Safe `<div markdown="1">` / `<span markdown="span">` containers |
| [`referenceLinks`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-core#referencelinks) | 3.11 KB | `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `vitepress` | Reference links & images (`[text][id]`, `[id][]`, `[id]`, `![alt][id]`) |
| [`completePartialMarkdown`](https://simoneast.github.io/TinyMarkdown/docs/reference/streaming#completepartialmarkdown) | 3.24 KB | — | `tinymkdown/streaming` partial/truncated Markdown cleaner for LLM UIs |
| [`attrs`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-extensions#attrs) | 3.27 KB | `vitepress` | Allowlisted `{.class #id key=val}` attributes (incl. `classes()`) |
| [`htmlEntities`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-extensions#htmlentities) | 7.67 KB | — | Strictly opt-in CommonMark §2.5 decoder for numeric and all 2,125 HTML5 named entities |
| [`commonmarkSpec`](https://simoneast.github.io/TinyMarkdown/docs/reference/modules-extensions#commonmarkspec) | 8.88 KB | — | Opt-in composable CommonMark 0.31.2 parser (`652 / 652` = `100.0%` parity, secure by default) |

</details>

Each module's JSDoc lists what syntax it supports and what it leaves out (pointing to the companion module that handles it), so you can check the exact rules right in your editor.

---

## CommonMark 0.31.2 test coverage

Tested against all **652** examples in `commonmark-spec@0.31.2` (`npm run conformance`):

| Modules enabled | Passing | Rate |
| :--- | :--- | :--- |
| `commonmarkSpec({ allowRawHtml: true, allowAnyScheme: true, allowEntityInfoString: true })` + `htmlEntities` *(opt-in spec parser, trusted input)* | **652 / 652** | **100.0%** |
| `commonmarkSpec({ allowRawHtml: true })` + `htmlEntities` *(opt-in spec parser, URL & info-string security gates active)* | **646 / 652** | **99.1%** |
| `commonmark` + `tables`, `htmlEntities` *(modular, trusted input)* | **622 / 652** | **95.4%** |
| `standard` + `tables`, `headerlessTables`, `indentedCodeBlocks`, `footnotes`, `autolink()`, `htmlWhitelist()` *(XSS-safe)* | **506 / 652** | **77.6%** |
| `standard` *(minimal default preset)* | **455 / 652** | **69.8%** |

Lighter modular presets (`basic`, `standard`, `gfmSafe`, `commonmark`) intentionally omit raw HTML or the 7.67 KB HTML5 entity table to stay compact and safe. For full **100.0%** CommonMark 0.31.2 conformance with composable IR output, use `tinyMarkdown(commonmarkSpec(...), htmlEntities)` — extension plugins (`frontmatter`, `tables`, `taskLists`, `headingIds`, `toc`, `codeHighlight`, `strikethrough`, `math`, `emojis`, `typography`, `footnotes`, `safeOutput`) compose directly on top, while redundant core plugins emit a runtime `console.warn`.

---

## Reporting bugs and security issues

- **Bugs and feature requests:** Open an issue on [GitHub Issues](https://github.com/SimonEast/TinyMarkdown/issues) with a small Markdown example, the modules you enabled, what HTML you expected, and what you got instead.
- **Security issues:** Please **do not** open a public issue for XSS or DoS bugs. Report them privately through [GitHub Security Advisories](https://github.com/SimonEast/TinyMarkdown/security/advisories/new). See [Security & Threat Models](https://simoneast.github.io/TinyMarkdown/docs/learn/security) for an overview, or [`docs/SECURITY.md`](docs/SECURITY.md) for TinyMarkdown's full security checklist and past audit fixes.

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
