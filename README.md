# TinyMarkdown

**A tiny, safe Markdown-to-HTML parser for JavaScript and TypeScript — import only the syntax you need.**

Most Markdown parsers ship every feature at once, even if your app only needs bold, italics, and links. TinyMarkdown starts with a **912 bytes** (minified + gzipped) core that intentionally only renders paragraphs (`<p>`) out of the box — you opt in to everything else (headings, bold/italics, links, lists, tables, etc.) via modular plugins. Anything you don't import gets dropped by your bundler.

It's built to handle untrusted user input safely out of the box: raw HTML is escaped by default, dangerous links (`javascript:`, `vbscript:`, `data:`, `file:`, protocol-relative `//`) are blocked, and parsing runs in linear time so crafted input can't freeze your page.

**[Try the live, interactive demo](https://simoneast.github.io/TinyMarkdown/)** on the [TinyMarkdown website](https://simoneast.github.io/TinyMarkdown/) (`https://simoneast.github.io/TinyMarkdown/`).

---

## Why TinyMarkdown?

- **912 bytes gzipped core** — Intentionally minimal: out of the box, the core only gives you paragraph (`<p>`) tags, so you opt in to all other syntax via plugins. Zero dependencies, works in JavaScript and TypeScript (ESM, CommonJS, and built-in types), and tree-shakes cleanly (`sideEffects: false`).
- **Only ship what you use** — 24 small plugins for headings, lists, tables, footnotes, safe HTML, and more. You pay zero bytes for features you don't import.
- **Safe by default** — Escapes raw HTML, blocks unsafe URLs, and avoids slow regex backtracking (see [`docs/SECURITY.md`](docs/SECURITY.md)).
- **Simple or full bold and italics** — Use the tiny `bold` + `italics` plugins (`515 bytes` combined) for simple UIs, or swap in `emphasis` (`1,143 bytes`) when you need nested formatting and stricter CommonMark rules.
- **MultiMarkdown extras** — Features outside standard Markdown (like headerless tables and footnotes) follow [MultiMarkdown](https://fletcherpenney.net/multimarkdown/) syntax.
- **Thoroughly tested** — 2,263 automated tests covering every module, cross-library adversarial XSS/mXSS/obfuscation vectors, ReDoS and deep-nesting guardrails, headless Chromium UI checks, and all 652 CommonMark 0.31.2 spec examples.

---

## Quickstart

All examples below work in both JavaScript and TypeScript.

### 1. Install

```bash
npm install tinymarkdown
```

### 2. Start fast with a preset

```js
import { tinyMarkdownBasic, tinyMarkdownGfmSafe } from 'tinymarkdown/presets';

// Minimal chat/comment preset (~2.6 KB gzipped)
const commentHtml = tinyMarkdownBasic('Hello **world**! [Docs](https://example.com)').html();

// GitHub Issues & Pull Requests preset — tables, task lists, autolinks, and safe HTML allowlist
const issueHtml = tinyMarkdownGfmSafe('- [x] Ship PR #42 with <kbd>Cmd+K</kbd>').html();
```

TinyMarkdown ships 7 tree-shakable presets from `tinymarkdown/presets`:

- **`basicPreset` / `tinyMarkdownBasic`** — Chat, comments, notifications *(raw HTML escaped)*
- **`standardPreset` / `tinyMarkdownStandard`** — Articles, blogs, docs *(raw HTML escaped)*
- **`qaPreset` / `tinyMarkdownQa`** — Stack Overflow / Q&A / forums *(adds tables, strikethrough, autolinks, smart typography, `htmlWhitelist()`)*
- **`gfmSafePreset` / `tinyMarkdownGfmSafe`** — **GitHub Issues & Pull Requests** and untrusted user docs *(CommonMark `emphasis`, tables, task lists, strikethrough, autolinks, `htmlWhitelist()`)*
- **`gfmPreset` / `tinyMarkdownGfm`** — Trusted GitHub READMEs & static sites *(same as `gfmSafePreset` with `htmlUnrestricted` — trusted input only)*
- **`commonmarkPreset` / `tinyMarkdownCommonmark`** — Spec-aligned CommonMark without the ~11 KB entity table *(trusted input only)*
- **`commonmarkWithFullEntitiesPreset` / `tinyMarkdownCommonmarkWithFullEntities`** — Full CommonMark parity including §2.5 HTML5 entities *(trusted input only)*

See **[`docs/PRESETS.md`](docs/PRESETS.md)** for the full module matrix, tree-shaken gzipped sizes, security policies, and examples.

### 3. Choose only the features you need

With no plugins, `tinyMarkdown()` only outputs paragraph (`<p>`) tags. Import only the plugins your UI needs (headings, bold/italics, links, lists, tables, etc.) so your bundler drops the rest:

```js
import { tinyMarkdown, bold, italics, links, inlineCode } from 'tinymarkdown';

// Pass in only the modules you want to use
const md = tinyMarkdown(bold, italics, links, inlineCode);

// Render Markdown to HTML
const html = md('Check **this** out: `npm i tinymarkdown`').html();
```

Result:

```html
<p>Check <strong>this</strong> out: <code>npm i tinymarkdown</code></p>
```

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
} from 'tinymarkdown';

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

In `htmlWhitelist()`, unlisted tags (like `<script>`, `<iframe>`, `<svg>`, `<style>`) are escaped and appear as plain text (e.g., `&lt;script&gt;`), and `on*` event handlers (like `onmouseover`), `style` and `srcdoc` attributes, and unsafe URLs (`javascript:`, `data:`, protocol-relative `//`, etc. — including inside `srcset`, `ping`, and custom URL attributes) are always stripped. Links with `target="_blank"` automatically receive `rel="noopener noreferrer"`.

### CommonMark

To get closer to full CommonMark 0.31.2 compliance, swap `bold` + `italics` for `emphasis` and add `autolink()` and `htmlUnrestricted`.

> ⚠️ **Warning:** `htmlUnrestricted` allows full raw HTML tags, so only use it with trusted input (like your own Markdown files). For most user input, use `htmlWhitelist()` instead.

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
} from 'tinymarkdown';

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
| **Size (minified + gzipped)** | **912 bytes** core · **20.18 KB** all 7 presets · **21.92 KB** full *(incl. opt-in `htmlEntities` & `htmlEntitiesLite`)* | ~14–15 KB core · ~22 KB w/ GFM | ~12–14 KB | ~28–33 KB |
| **Only bundle what you use** | **Yes** (25 individual plugins) | Partial (monolithic CommonMark core; GFM/MDX extensions are separate packages) | No (all-in-one core + extensions) | Partial (core rules + plugins) |
| **Dependencies** | **0** | 18 (`micromark-util-*`, `decode-named-character-reference`, etc.) | 0 | 3 (`uc.micro`, `entities`, `linkify-it`, etc.) |
| **Escapes raw HTML by default** | **Yes** (raw HTML is escaped unless you opt in) | Yes (`allowDangerousHtml: false` by default) | No (passes raw HTML through; needs [DOMPurify](https://github.com/cure53/DOMPurify)) | Yes (`html: false` by default) |
| **URL sanitization** | **Yes** (blocks `javascript:`, `data:`, `vbscript:`, `file:`, `//` in links, images, autolinks, and `htmlWhitelist`) | Partial (`allowDangerousProtocol: false` in Markdown links/images; not inside raw HTML when `allowDangerousHtml: true`) | No (allows `javascript:` links; needs [DOMPurify](https://github.com/cure53/DOMPurify)) | Partial (blocks bad schemes in Markdown links, but not inside raw HTML when `html: true`) |
| **CommonMark 0.31.2 tests** | **92.5%** (with CommonMark modules enabled) | **100%** | ~95%+ | ~100% |
| **Best for** | Small client bundles, tight formatting control, untrusted user input | 100% spec-compliant CommonMark/GFM or `remark` AST pipelines | Fast full GFM rendering (pair with [DOMPurify](https://github.com/cure53/DOMPurify)) | Full CommonMark support and a large plugin ecosystem |

*TinyMarkdown sizes come directly from `npm run size` (`terser` + gzip). [`micromark`](https://github.com/micromark/micromark), [`marked`](https://github.com/markedjs/marked), and [`markdown-it`](https://github.com/markdown-it/markdown-it) sizes are typical published minified + gzipped ranges.*

---

## Bundle sizes and modules

Measured with `npm run size` (`terser` minified + gzipped):

| Bundle | Minified | Min + Gzip |
| :--- | :--- | :--- |
| **Core Engine** (`tinyMarkdown` + utils) | 1.61 KB | **912 bytes** |
| **Presets Bundle** (all 7 presets combined, pre-tree-shaking) | 49.64 KB | **20.18 KB** |
| **Full Library** (all 25 modules, incl. opt-in `htmlEntities` & `htmlEntitiesLite`) | 53.86 KB | **21.92 KB** |

<details>
<summary>Individual module sizes (minified + gzipped)</summary>

| Module | Min + Gzip | Presets | What it adds |
| :--- | :--- | :--- | :--- |
| `strikethrough` | 174 bytes | `qa`, `gfmSafe`, `gfm` | `~~deleted~~` text |
| `italics` | 237 bytes | `basic`, `standard`, `qa` | Simple `*italic*` / `_italic_` |
| `brs` | 256 bytes | `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `commonmarkWithFullEntities` | Hard line breaks (two trailing spaces or `\`) |
| `taskLists` | 265 bytes | `gfmSafe`, `gfm` | `- [ ]` / `- [x]` checkboxes |
| `bold` | 278 bytes | `basic`, `standard`, `qa` | Simple `**bold**` / `__bold__` |
| `hr` | 285 bytes | `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `commonmarkWithFullEntities` | `---` / `***` / `___` horizontal rules |
| `typography` | 410 bytes | `qa` | Smart quotes, `--` en-dash, `---` em-dash, `...` |
| `inlineCode` | 472 bytes | `basic`, `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `commonmarkWithFullEntities` | `` `code` `` and `` ``code`` `` spans |
| `indentedCodeBlocks` | 706 bytes | `qa`, `gfmSafe`, `gfm`, `commonmark`, `commonmarkWithFullEntities` | 4-space indented code blocks |
| `headerlessTables` | 707 bytes | — | MultiMarkdown tables without a header row |
| `headings` | 750 bytes | `basic`, `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `commonmarkWithFullEntities` | `# Headings` and underlined (`===` / `---`) headings |
| `codeBlocks` | 761 bytes | `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `commonmarkWithFullEntities` | Fenced ```` ``` ```` and `~~~` code blocks |
| `tables` | 796 bytes | `qa`, `gfmSafe`, `gfm` | GFM pipe tables with column alignment |
| `links` | 884 bytes | `basic`, `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `commonmarkWithFullEntities` | Inline `[text](url "title")` links |
| `footnotes` | 929 bytes | — | MultiMarkdown `[^id]` footnotes |
| `images` | 1,001 bytes | `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `commonmarkWithFullEntities` | Inline `![alt](src "title")` images |
| `htmlEntitiesLite` | 1,022 bytes | — | Lightweight opt-in decoder for numeric + 80 security/publishing named entities with browser pass-through |
| `emphasis` | 1,143 bytes | `gfmSafe`, `gfm`, `commonmark`, `commonmarkWithFullEntities` | Full CommonMark bold & italic nesting |
| `autolink` | 1,171 bytes | `qa`, `gfmSafe`, `gfm`, `commonmark`, `commonmarkWithFullEntities` | `<https://...>`, `<email>`, and bare URLs/domains |
| `blockquotes` | 1,347 bytes | `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `commonmarkWithFullEntities` | Nested `>` blockquotes |
| `htmlWhitelist` | 1.56 KB | `qa`, `gfmSafe` | Allowlist for safe HTML tags and attributes |
| `lists` | 1.58 KB | `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `commonmarkWithFullEntities` | Ordered, unordered, nested, tight, and loose lists |
| `htmlUnrestricted` | 1.92 KB | `gfm`, `commonmark`, `commonmarkWithFullEntities` | Raw HTML blocks and inline tags (trusted input only) |
| `referenceLinks` | 2.44 KB | `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `commonmarkWithFullEntities` | Reference links & images (`[text][id]`, `[id][]`, `[id]`, `![alt][id]`) |
| `htmlEntities` | 7.63 KB | `commonmarkWithFullEntities` | Strictly opt-in CommonMark §2.5 decoder for numeric and all 2,125 HTML5 named entities |

</details>

Each module's JSDoc lists what syntax it supports and what it leaves out (pointing to the companion module that handles it), so you can check the exact rules right in your editor.

---

## CommonMark 0.31.2 test coverage

Tested against all **652** examples in `commonmark-spec@0.31.2` (`npm run conformance`):

| Modules enabled | Passing | Rate |
| :--- | :--- | :--- |
| `standardPreset` (swapping `bold` + `italics` → `emphasis`) + `tables`, `indentedCodeBlocks`, `autolink`, `htmlUnrestricted`, `htmlEntities` | **603 / 652** | **92.5%** |
| `standardPreset` + `tables`, `headerlessTables`, `indentedCodeBlocks`, `footnotes`, `autolink`, `htmlWhitelist()` *(XSS-safe)* | **490 / 652** | **75.2%** |
| `tinyMarkdownStandard` *(minimal default preset)* | **439 / 652** | **67.3%** |

Smaller setups score lower by design — `tinyMarkdownStandard` intentionally leaves out raw HTML, indented code blocks, autolinks, and complex nested emphasis to stay tiny and safe.

With the full CommonMark modules enabled, **17 spec sections pass at 100%** (including **Emphasis and strong emphasis**, **HTML blocks**, **Fenced code blocks**, **Setext headings**, **Block quotes**, **Images**, **Raw HTML**, **ATX headings**, **Hard line breaks**, **Backslash escapes**, **Indented code blocks**, and **Paragraphs**), alongside **Thematic breaks (94.7%)**, **Link reference definitions (92.6%)**, **Code spans (90.9%)**, **Lists (84.6%)**, **Links (83.3%)**, and **Entity and numeric character references (82.4%)**.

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
