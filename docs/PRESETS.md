# TinyMarkdown Presets Reference

TinyMarkdown ships **7 tree-shakable presets** from `tinymarkdown/presets` (also re-exported from `tinymarkdown`). Each preset is available both as:

- A **plugin array** (e.g. `gfmSafePreset`) that you can spread into `tinyMarkdown(...gfmSafePreset, footnotes)` to customize.
- A **pre-configured parser instance** (e.g. `tinyMarkdownGfmSafe`) ready to call directly.

Because the package sets `"sideEffects": false` and marks preset initializers as `/*#__PURE__*/`, modern bundlers (Vite, Rollup, esbuild, webpack) drop every preset and module you don't import.

---

## Quick Comparison

| Preset array | Ready-to-use parser | Best for | HTML policy | Min + Gzip *(tree-shaken)* |
| :--- | :--- | :--- | :--- | :--- |
| `basicPreset` | `tinyMarkdownBasic` | Chat, comments, notifications | Escaped (safe) | **2.50 KB** (2,558 B) |
| `standardPreset` | `tinyMarkdownStandard` | Articles, docs, blogs | Escaped (safe) | **6.07 KB** (6,216 B) |
| `qaPreset` | `tinyMarkdownQa` | Stack Overflow / Q&A / forums | `htmlWhitelist()` (safe) | **8.62 KB** (8,828 B) |
| `gfmSafePreset` | `tinyMarkdownGfmSafe` | **GitHub Issues & Pull Requests**, untrusted user docs | `htmlWhitelist()` (safe) | **9.23 KB** (9,452 B) |
| `gfmPreset` | `tinyMarkdownGfm` | Trusted GitHub READMEs & static sites | `htmlUnrestricted` *(trusted only)* | **9.67 KB** (9,901 B) |
| `commonmarkPreset` | `tinyMarkdownCommonmark` | Spec-aligned CommonMark (without 11 KB entity table) | `htmlUnrestricted` *(trusted only)* | **9.06 KB** (9,282 B) |
| `commonmarkWithFullEntitiesPreset` | `tinyMarkdownCommonmarkWithFullEntities` | Full CommonMark parity incl. §2.5 HTML5 entities | `htmlUnrestricted` *(trusted only)* | **20.30 KB** (20,783 B) |

*Measured by bundling each single preset export with Vite + `terser` (3 passes) + gzip. Only `commonmarkWithFullEntitiesPreset` includes the ~11 KB `htmlEntities` table.*

---

## Safe Presets (Untrusted User Input)

All four presets below are safe for untrusted user-authored Markdown: dangerous tags (`<script>`, `<iframe>`, `<svg>`, `<style>`), `on*` event handlers, and unsafe URL schemes (`javascript:`, `vbscript:`, `data:`, `file:`) are neutralized.

### `basicPreset` / `tinyMarkdownBasic`

Minimal formatting for chat messages, short comments, and notifications.

- **Modules:** `headings`, `bold`, `italics`, `links`, `inlineCode`
- **HTML policy:** Raw HTML is escaped as plain text.

```js
import { tinyMarkdownBasic } from 'tinymarkdown/presets';

const html = tinyMarkdownBasic('Hello **world**! See [docs](https://example.com).').html();
```

### `standardPreset` / `tinyMarkdownStandard`

Balanced Markdown for articles, documentation, and general user content without raw HTML.

- **Modules:** `...basicPreset`, `lists`, `codeBlocks`, `blockquotes`, `images`, `referenceLinks`, `hr`, `brs`
- **HTML policy:** Raw HTML is escaped as plain text.

```js
import { tinyMarkdownStandard } from 'tinymarkdown/presets';

const html = tinyMarkdownStandard('# Title\n\n- Item 1\n- Item 2').html();
```

### `qaPreset` / `tinyMarkdownQa`

Stack Overflow / Q&A / forum style Markdown for technical communities and discussion boards.

- **Modules:** `...standardPreset`, `tables`, `strikethrough`, `indentedCodeBlocks`, `autolink()`, `typography`, `htmlWhitelist()`
- **HTML policy:** `htmlWhitelist()` — allows safe formatting tags (`<kbd>`, `<details>`, `<summary>`, `<sub>`, `<sup>`, `<mark>`, etc.) while escaping unlisted tags and stripping `on*` handlers and unsafe URLs.

```js
import { tinyMarkdownQa } from 'tinymarkdown/presets';

const html = tinyMarkdownQa('Press <kbd>Ctrl+C</kbd> --- see https://example.com').html();
```

### `gfmSafePreset` / `tinyMarkdownGfmSafe`

Built specifically for **GitHub Issues & Pull Requests**, user comments, wikis, and untrusted user-authored documentation. Gives developers the familiar GitHub Issues/PRs trust model: tables, task list checklists, strikethrough, autolinks, indented & fenced code blocks, full CommonMark nested emphasis, and a safe HTML allowlist — never arbitrary raw HTML.

- **Modules:** `headings`, `emphasis` *(replaces `bold` + `italics`)*, `links`, `inlineCode`, `lists`, `codeBlocks`, `blockquotes`, `images`, `referenceLinks`, `hr`, `brs`, `tables`, `strikethrough`, `taskLists`, `autolink()`, `indentedCodeBlocks`, `htmlWhitelist()`
- **HTML policy:** `htmlWhitelist()` — safe for untrusted user input.

```js
import { tinyMarkdownGfmSafe } from 'tinymarkdown/presets';

const html = tinyMarkdownGfmSafe([
  '- [x] Fix ***nested emphasis*** in PR #42',
  '- [ ] Add <details><summary>Details</summary>Logs here</details>',
].join('\n')).html();
```

---

## Trusted-Input Presets (`htmlUnrestricted`)

> ⚠️ **Security Warning:** `gfmPreset`, `commonmarkPreset`, and `commonmarkWithFullEntitiesPreset` include `htmlUnrestricted`, which passes raw HTML (including `<script>` tags and event handlers) through verbatim. **Only use these presets with trusted input** (such as your own repository READMEs or static site Markdown files). For untrusted user input (such as GitHub Issues & Pull Requests, comments, or forums), use `gfmSafePreset`, `qaPreset`, or `standardPreset` instead.

### `gfmPreset` / `tinyMarkdownGfm`

Full GitHub Flavored Markdown for trusted GitHub READMEs, static sites, and developer-authored documentation. Same modules as `gfmSafePreset`, swapping `htmlWhitelist()` for `htmlUnrestricted`.

- **Modules:** `headings`, `emphasis`, `links`, `inlineCode`, `lists`, `codeBlocks`, `blockquotes`, `images`, `referenceLinks`, `hr`, `brs`, `tables`, `strikethrough`, `taskLists`, `autolink()`, `indentedCodeBlocks`, `htmlUnrestricted`
- **HTML policy:** `htmlUnrestricted` *(trusted input only)*.

```js
import { tinyMarkdownGfm } from 'tinymarkdown/presets';

const html = tinyMarkdownGfm('<div align="center"><h1>My Project</h1></div>').html();
```

### `commonmarkPreset` / `tinyMarkdownCommonmark`

Spec-aligned CommonMark 0.31.2 preset without the ~11 KB HTML5 named entity lookup table. Omits GFM extensions (`tables`, `strikethrough`, `taskLists`).

- **Modules:** `headings`, `emphasis`, `links`, `inlineCode`, `lists`, `codeBlocks`, `blockquotes`, `images`, `referenceLinks`, `hr`, `brs`, `indentedCodeBlocks`, `autolink()`, `htmlUnrestricted`
- **HTML policy:** `htmlUnrestricted` *(trusted input only)*.

```js
import { tinyMarkdownCommonmark } from 'tinymarkdown/presets';

const html = tinyMarkdownCommonmark('***Nested emphasis*** and <https://example.com>').html();
```

### `commonmarkWithFullEntitiesPreset` / `tinyMarkdownCommonmarkWithFullEntities`

Full CommonMark 0.31.2 parity preset including CommonMark §2.5 numeric and HTML5 named entity decoding (`htmlEntities`, 2,125 named entities, ~11 KB gzip). Ideal for spec conformance comparisons and benchmarks; for production apps that don't need full HTML5 named entity decoding, prefer `commonmarkPreset`.

- **Modules:** `...commonmarkPreset`, `htmlEntities`
- **HTML policy:** `htmlUnrestricted` *(trusted input only)*.

```js
import { tinyMarkdownCommonmarkWithFullEntities } from 'tinymarkdown/presets';

const html = tinyMarkdownCommonmarkWithFullEntities('&copy; 2026 &mdash; TinyMarkdown').html();
```

---

## Module Membership Matrix

| Module | `basic` | `standard` | `qa` | `gfmSafe` | `gfm` | `commonmark` | `commonmarkWithFullEntities` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `headings` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `links` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `inlineCode` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `bold` + `italics` | ✓ | ✓ | ✓ | — | — | — | — |
| `emphasis` *(CommonMark)* | — | — | — | ✓ | ✓ | ✓ | ✓ |
| `lists` | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `codeBlocks` | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `blockquotes` | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `images` | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `referenceLinks` | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `hr` | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `brs` | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `indentedCodeBlocks` | — | — | ✓ | ✓ | ✓ | ✓ | ✓ |
| `autolink()` | — | — | ✓ | ✓ | ✓ | ✓ | ✓ |
| `tables` | — | — | ✓ | ✓ | ✓ | — | — |
| `strikethrough` | — | — | ✓ | ✓ | ✓ | — | — |
| `taskLists` | — | — | — | ✓ | ✓ | — | — |
| `typography` | — | — | ✓ | — | — | — | — |
| `htmlWhitelist()` | — | — | ✓ | ✓ | — | — | — |
| `htmlUnrestricted` | — | — | — | — | ✓ | ✓ | ✓ |
| `htmlEntities` *(~11 KB)* | — | — | — | — | — | — | ✓ |

---

## Extending a Preset

Every preset array can be spread into `tinyMarkdown(...)` to add extra opt-in modules (such as MultiMarkdown `footnotes` or `headerlessTables`):

```js
import { tinyMarkdown, gfmSafePreset, footnotes, headerlessTables } from 'tinymarkdown';

const md = tinyMarkdown(...gfmSafePreset, footnotes, headerlessTables);
const html = md('Shipped in v1[^1].\n\n[^1]: Safe for untrusted user docs.').html();
```
