# TinyMarkdown

**An ultra-minimal, zero-dependency, tree-shakable TypeScript Markdown-to-HTML parser built for client-side web UIs and security-first rendering.**

Instead of shipping a monolithic parser for syntax your app never uses, TinyMarkdown gives you an **847 B** (minified + gzipped) core engine and lets you import only the exact Markdown plugins you want—paying zero bytes for everything else. Untrusted Markdown is safe by default: raw HTML is escaped, dangerous URL schemes (`javascript:`, `vbscript:`, `data:`, `file:`) are blocked, and all parsers run in linear time (`O(N)`).

---

## Features

- **847 B gzipped core engine** — Zero runtime dependencies, `sideEffects: false`, ESM + CJS + TypeScript declarations.
- **Pay-for-what-you-use modularity** — 22 tree-shakable plugins across block, inline, table, footnote, and HTML layers.
- **Security-first defaults** — Escapes HTML by default, sanitizes URLs and attributes, and prevents sentinel/ReDoS attacks (see [`docs/SECURITY.md`](docs/SECURITY.md)).
- **Two-tier CommonMark support** — Ultra-light regex `bold` + `italics` (`440 B` gzip combined) for simple UIs, or opt-in `emphasis` (`1.19 KB` gzip) for CommonMark §6.2 nesting and Rule of 3.
- **MultiMarkdown extensions** — Headerless tables and footnotes follow [MultiMarkdown](https://fletcherpenney.net/multimarkdown/) conventions.

---

## Quickstart

### 1. Install

```bash
npm install tinymarkdown
```

### 2. Use a preset (fastest setup)

```ts
import { tinyMarkdownBasic, tinyMarkdownStandard } from 'tinymarkdown/presets';

// Chat, comments, notifications (headings, bold, italics, links, inlineCode)
const commentHtml = tinyMarkdownBasic('Hello **world**! [Docs](https://example.com)').html();

// Articles, READMEs, docs (+ lists, codeBlocks, blockquotes, images, referenceLinks, hr, brs)
const docHtml = tinyMarkdownStandard('# Title\n\n- Item 1\n- Item 2').html();
```

### 3. Build a custom minimal parser (tree-shaken)

```ts
import { tinyMarkdown, bold, italics, links, inlineCode } from 'tinymarkdown';

const md = tinyMarkdown(bold, italics, links, inlineCode);

const html = md('Check **this** out: `npm i tinymarkdown`').html();
// <p>Check <strong>this</strong> out: <code>npm i tinymarkdown</code></p>
```

### 4. Opt into GFM / MultiMarkdown extensions & safe HTML

```ts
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
  autolink(),
  htmlWhitelist(), // allows safe tags (<b>, <a>, <img>, etc.) and strips on* / unsafe URLs
);

const html = md('- [x] Ship **v1** with <kbd>Ctrl+C</kbd> support').html();
```

### 5. Opt into stricter CommonMark (trusted input only for `htmlUnrestricted`)

```ts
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
  emphasis, // CommonMark §6.2 O(N) delimiter stack (replaces bold + italics)
  autolink,
  htmlUnrestricted, // WARNING: trusted Markdown only — permits raw HTML blocks & tags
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

## Comparison

| Feature | TinyMarkdown | `marked` | `markdown-it` |
| :--- | :--- | :--- | :--- |
| **Core / Default Size (min + gzip)** | **0.83 KB** core · **6.06 KB** presets · **11.80 KB** full | ~12–14 KB | ~28–33 KB |
| **Tree-shakable feature modules** | Yes (22 individual plugins) | No (monolithic core + extensions) | Partial (core rules + plugins) |
| **Runtime dependencies** | **0** | 0 | 3 (`uc.micro`, `entities`, `linkify-it`, etc.) |
| **Safe for untrusted input by default** | **Yes** (HTML escaped, safe URL allowlist) | No (deprecated `sanitize`; needs DOMPurify) | Yes (`html: false` default; no built-in URL sanitizer if `html: true`) |
| **CommonMark 0.31.2 parity** | **60.9%** standard · **83.6%** fullCommonMark | ~95%+ | ~100% |
| **Best fit** | Minimal client bundles, strict formatting control, XSS-safe UIs | Fast full-spec GFM rendering (pair with DOMPurify) | Full CommonMark spec compliance + rich plugin ecosystem |

*TinyMarkdown sizes are measured directly from `npm run size` (`terser` + gzip). `marked` and `markdown-it` sizes are typical published minified+gzipped ranges.*

---

## Bundle Sizes & Modules

Measured via `npm run size` (`terser` minified + gzipped):

| Bundle | Minified | Min + Gzip |
| :--- | :--- | :--- |
| **Core Engine** (`tinyMarkdown` + utils) | 1,643 B | **847 B** (0.83 KB) |
| **Presets Bundle** (`basicPreset` + `standardPreset`) | 16,964 B | **6,206 B** (6.06 KB) |
| **Full Library** (all 22 modules) | 32,981 B | **12,088 B** (11.80 KB) |

<details>
<summary>Individual module sizes (minified + gzipped)</summary>

| Module | Min + Gzip | Purpose |
| :--- | :--- | :--- |
| `strikethrough` | 174 B | `~~deleted~~` text |
| `italics` | 199 B | Regex `*italic*` / `_italic_` |
| `bold` | 241 B | Regex `**bold**` / `__bold__` |
| `taskLists` | 247 B | `- [ ]` / `- [x]` checkboxes |
| `brs` | 304 B | Trailing two-space / `\` hard line breaks |
| `hr` | 315 B | `---` / `***` / `___` thematic breaks |
| `typography` | 410 B | Smart quotes, `--` en-dash, `---` em-dash, `...` |
| `blockquotes` | 439 B | Nested `>` blockquotes |
| `inlineCode` | 457 B | `` `code` `` and `` ``code`` `` spans |
| `headings` | 597 B | `# ATX` and Setext (`===` / `---`) headings |
| `indentedCodeBlocks` | 646 B | 4-space indented code blocks |
| `headerlessTables` | 712 B | MultiMarkdown headerless tables |
| `tables` | 768 B | GFM pipe tables with column alignment |
| `codeBlocks` | 780 B | Fenced ```` ``` ```` and `~~~` code blocks |
| `links` | 886 B | Inline `[text](url "title")` links |
| `footnotes` | 962 B | MultiMarkdown `[^id]` footnotes |
| `images` | 1,037 B | Inline `![alt](src "title")` images |
| `autolink` | 1,146 B | `<https://...>`, `<email>`, and bare URLs |
| `emphasis` | 1,220 B | CommonMark §6.2 $O(N)$ emphasis/strong delimiter stack |
| `htmlWhitelist` | 1,254 B | Safe tag/attribute allowlist for untrusted HTML |
| `lists` | 1,544 B | Ordered/unordered, nested, tight/loose lists |
| `htmlUnrestricted` | 1,717 B | Raw HTML blocks & inline tags (trusted input only) |
| `referenceLinks` | 2,501 B | `[text][id]`, `[id][]`, `[id]`, `![alt][id]` definitions |

</details>

Every module's JSDoc includes explicit **Supported syntax** and **Not supported** examples (with pointers to companion modules) so you can see exact syntax boundaries right in your editor.

---

## CommonMark 0.31.2 Parity

Measured against all **652** examples in `commonmark-spec@0.31.2` (`npm run conformance`):

| Profile | Modules | Passing | Rate |
| :--- | :--- | :--- | :--- |
| `standard` | `tinyMarkdownStandard` | **397 / 652** | **60.9%** |
| `fullSafe` | `standardPreset` + `tables`, `headerlessTables`, `indentedCodeBlocks`, `footnotes`, `autolink`, `htmlWhitelist()` | **443 / 652** | **67.9%** |
| `fullCommonMark` | `standardPreset` (swapping `bold`+`italics` → `emphasis`) + `tables`, `indentedCodeBlocks`, `autolink`, `htmlUnrestricted` | **545 / 652** | **83.6%** |

High-coverage CommonMark sections in `fullCommonMark` include **ATX headings (100%)**, **Hard line breaks (100%)**, **HTML blocks (97.7%)**, **Fenced code blocks (96.6%)**, **Emphasis & strong emphasis (95.5%)**, **Backslash escapes (92.3%)**, **Indented code blocks (91.7%)**, **Images (86.4% / 90.9% in `standard`)**, and **Lists (84.6%)**.

---

## Issues & Security Vulnerabilities

- **Bugs & Feature Requests:** Please open an issue on [GitHub Issues](https://github.com/SimonEast/TinyMarkdown/issues) with a minimal Markdown input, enabled modules, expected HTML, and actual HTML.
- **Security Vulnerabilities:** Please **do not** open a public issue for XSS or DoS vulnerabilities. Report them privately via [GitHub Security Advisories](https://github.com/SimonEast/TinyMarkdown/security/advisories/new). See [`docs/SECURITY.md`](docs/SECURITY.md) for TinyMarkdown's security invariants and audit log.

---

## Development

```bash
npm ci
npm run typecheck      # TypeScript check
npm test               # Full Vitest suite (unit, security, headless Chromium UI)
npm run size:check     # Verify gzipped bundle budgets
npm run conformance    # Run CommonMark 0.31.2 conformance suite
```

## License

ISC
