# TinyMarkdown

**A tiny, safe Markdown-to-HTML parser for JavaScript and TypeScript — import only the syntax you need.**

Most Markdown parsers ship every feature at once, even if your app only needs bold, italics, and links. TinyMarkdown starts with an **847 bytes** (minified + gzipped) core and lets you pick the exact plugins you want. Anything you don't import gets dropped by your bundler.

It's built to handle untrusted user input safely out of the box: raw HTML is escaped by default, dangerous links (`javascript:`, `vbscript:`, `data:`, `file:`) are blocked, and parsing runs in linear time so crafted input can't freeze your page.

---

## Why TinyMarkdown?

- **847 bytes gzipped core** — Zero dependencies, works in JavaScript and TypeScript (ESM, CommonJS, and built-in types), and tree-shakes cleanly (`sideEffects: false`).
- **Only ship what you use** — 23 small plugins for headings, lists, tables, footnotes, safe HTML, and more. You pay zero bytes for features you don't import.
- **Safe by default** — Escapes raw HTML, blocks unsafe URLs, and avoids slow regex backtracking (see [`docs/SECURITY.md`](docs/SECURITY.md)).
- **Simple or full bold and italics** — Use the tiny `bold` + `italics` plugins (`440 bytes` combined) for simple UIs, or swap in `emphasis` (`1.19 KB`) when you need nested formatting and stricter CommonMark rules.
- **MultiMarkdown extras** — Features outside standard Markdown (like headerless tables and footnotes) follow [MultiMarkdown](https://fletcherpenney.net/multimarkdown/) syntax.

---

## Quickstart

All examples below work in both JavaScript and TypeScript.

### 1. Install

```bash
npm install tinymarkdown
```

### 2. Start fast with a preset

```js
import { tinyMarkdownBasic, tinyMarkdownStandard } from 'tinymarkdown/presets';

// Chat, comments, notifications (headings, bold, italics, links, inlineCode)
const commentHtml = tinyMarkdownBasic('Hello **world**! [Docs](https://example.com)').html();

// Articles, READMEs, docs (+ lists, codeBlocks, blockquotes, images, referenceLinks, hr, brs)
const docHtml = tinyMarkdownStandard('# Title\n\n- Item 1\n- Item 2').html();
```

### 3. Build your own minimal parser

Import only the plugins your UI needs so your bundler drops the rest:

```js
import { tinyMarkdown, bold, italics, links, inlineCode } from 'tinymarkdown';

const md = tinyMarkdown(bold, italics, links, inlineCode);

const html = md('Check **this** out: `npm i tinymarkdown`').html();
// <p>Check <strong>this</strong> out: <code>npm i tinymarkdown</code></p>
```

### 4. Add tables, footnotes, autolinks, and safe HTML

Call `autolink()` or `htmlWhitelist()` with no arguments to use their defaults, or pass options to customize them:

```js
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

const md = tinyMarkdown(
  ...standardPreset,
  tables,
  headerlessTables,
  taskLists,
  strikethrough,
  footnotes,
  // Turn URLs, email addresses, and bare domains (like example.com) into links
  autolink({ emails: true, bareDomains: true }),
  // Allow only specific HTML tags and attributes; strips onclick/style and unsafe URLs
  htmlWhitelist({
    tags: ['a', 'b', 'i', 'kbd', 'details', 'summary'],
    globalAttributes: ['class', 'title'],
    tagAttributes: { a: ['href', 'target'] },
  }),
);

const html = md('- [x] Ship **v1** with <kbd>Ctrl+C</kbd> support — see example.com').html();
```

### 5. Stricter CommonMark (trusted input only for raw HTML)

If you need full nested emphasis rules or unrestricted raw HTML, swap `bold` + `italics` for `emphasis` and opt into `htmlUnrestricted`:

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
  emphasis, // Full CommonMark bold & italic nesting (replaces bold + italics)
  autolink,
  htmlUnrestricted, // WARNING: trusted input only — allows raw HTML tags and blocks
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

---

## How it compares

| Feature | TinyMarkdown | `marked` | `markdown-it` |
| :--- | :--- | :--- | :--- |
| **Size (minified + gzipped)** | **0.83 KB** core · **6.06 KB** presets · **11.80 KB** full | ~12–14 KB | ~28–33 KB |
| **Only bundle what you use** | **Yes** (23 individual plugins) | No (all-in-one core + extensions) | Partial (core rules + plugins) |
| **Dependencies** | **0** | 0 | 3 (`uc.micro`, `entities`, `linkify-it`, etc.) |
| **Escapes raw HTML by default** | **Yes** (raw HTML is escaped unless you opt in) | No (passes raw HTML through; needs DOMPurify) | Yes (`html: false` by default) |
| **URL sanitization** | **Yes** (blocks `javascript:`, `data:`, `vbscript:`, `file:` in links, images, autolinks, and `htmlWhitelist`) | No (allows `javascript:` links; needs DOMPurify) | Partial (blocks bad schemes in Markdown links, but not inside raw HTML when `html: true`) |
| **CommonMark 0.31.2 tests** | **60.9%** standard · **83.6%** fullCommonMark | ~95%+ | ~100% |
| **Best for** | Small client bundles, tight formatting control, untrusted user input | Fast full GFM rendering (pair with DOMPurify) | Full CommonMark support and a large plugin ecosystem |

*TinyMarkdown sizes come directly from `npm run size` (`terser` + gzip). `marked` and `markdown-it` sizes are typical published minified + gzipped ranges.*

---

## Bundle sizes and modules

Measured with `npm run size` (`terser` minified + gzipped):

| Bundle | Minified | Min + Gzip |
| :--- | :--- | :--- |
| **Core Engine** (`tinyMarkdown` + utils) | 1,643 bytes | **847 bytes** (0.83 KB) |
| **Presets Bundle** (`basicPreset` + `standardPreset`) | 16,964 bytes | **6,206 bytes** (6.06 KB) |
| **Full Library** (all 23 modules) | 32,981 bytes | **12,088 bytes** (11.80 KB) |

<details>
<summary>Individual module sizes (minified + gzipped)</summary>

| Module | Min + Gzip | What it adds |
| :--- | :--- | :--- |
| `strikethrough` | 174 bytes | `~~deleted~~` text |
| `italics` | 199 bytes | Simple `*italic*` / `_italic_` |
| `bold` | 241 bytes | Simple `**bold**` / `__bold__` |
| `taskLists` | 247 bytes | `- [ ]` / `- [x]` checkboxes |
| `brs` | 304 bytes | Hard line breaks (two trailing spaces or `\`) |
| `hr` | 315 bytes | `---` / `***` / `___` horizontal rules |
| `typography` | 410 bytes | Smart quotes, `--` en-dash, `---` em-dash, `...` |
| `blockquotes` | 439 bytes | Nested `>` blockquotes |
| `inlineCode` | 457 bytes | `` `code` `` and `` ``code`` `` spans |
| `headings` | 597 bytes | `# Headings` and underlined (`===` / `---`) headings |
| `indentedCodeBlocks` | 646 bytes | 4-space indented code blocks |
| `headerlessTables` | 712 bytes | MultiMarkdown tables without a header row |
| `tables` | 768 bytes | GFM pipe tables with column alignment |
| `codeBlocks` | 780 bytes | Fenced ```` ``` ```` and `~~~` code blocks |
| `links` | 886 bytes | Inline `[text](url "title")` links |
| `footnotes` | 962 bytes | MultiMarkdown `[^id]` footnotes |
| `images` | 1,037 bytes | Inline `![alt](src "title")` images |
| `autolink` | 1,146 bytes | `<https://...>`, `<email>`, and bare URLs/domains |
| `emphasis` | 1,220 bytes | Full CommonMark bold & italic nesting |
| `htmlWhitelist` | 1,254 bytes | Allowlist for safe HTML tags and attributes |
| `lists` | 1,544 bytes | Ordered, unordered, nested, tight, and loose lists |
| `htmlUnrestricted` | 1,717 bytes | Raw HTML blocks and inline tags (trusted input only) |
| `referenceLinks` | 2,501 bytes | Reference links & images (`[text][id]`, `[id][]`, `[id]`, `![alt][id]`) |

</details>

Each module's JSDoc lists what syntax it supports and what it leaves out (pointing to the companion module that handles it), so you can check the exact rules right in your editor.

---

## CommonMark 0.31.2 test coverage

Tested against all **652** examples in `commonmark-spec@0.31.2` (`npm run conformance`):

| Profile | Modules | Passing | Rate |
| :--- | :--- | :--- | :--- |
| `standard` | `tinyMarkdownStandard` | **397 / 652** | **60.9%** |
| `fullSafe` | `standardPreset` + `tables`, `headerlessTables`, `indentedCodeBlocks`, `footnotes`, `autolink`, `htmlWhitelist()` | **443 / 652** | **67.9%** |
| `fullCommonMark` | `standardPreset` (swapping `bold`+`italics` → `emphasis`) + `tables`, `indentedCodeBlocks`, `autolink`, `htmlUnrestricted` | **545 / 652** | **83.6%** |

High-coverage areas in `fullCommonMark` include **ATX headings (100%)**, **Hard line breaks (100%)**, **HTML blocks (97.7%)**, **Fenced code blocks (96.6%)**, **Emphasis & strong emphasis (95.5%)**, **Backslash escapes (92.3%)**, **Indented code blocks (91.7%)**, **Images (86.4% / 90.9% in `standard`)**, and **Lists (84.6%)**.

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
npm run size:check     # Check gzipped bundle size limits
npm run conformance    # Run CommonMark 0.31.2 spec tests
```

## License

ISC
