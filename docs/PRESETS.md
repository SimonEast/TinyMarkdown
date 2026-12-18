# TinyMarkdown Presets Reference

TinyMarkdown ships **7 tree-shakable presets** from `tinymkdown/presets` (also re-exported from `tinymkdown`). Each preset is available both as:

- A **plugin array** (e.g. `gfmSafePreset`) that you can spread into `tinyMarkdown(...gfmSafePreset, footnotes)` to customize.
- A **pre-configured parser instance** (e.g. `tinyMarkdownGfmSafe`) ready to call directly.

Because the package sets `"sideEffects": false` and marks preset initializers as `/*#__PURE__*/`, modern bundlers (Vite, Rollup, esbuild, webpack) drop every preset and module you don't import.

For syntax examples, rendered HTML output, options, and bundle sizes for every individual module (including opt-in extensions and `tinymkdown/streaming`), see **[`docs/MODULES.md`](./MODULES.md)**.

---

## Quick Comparison

| Preset array | Ready-to-use parser | Best for | HTML policy | Min + Gzip *(tree-shaken)* |
| :--- | :--- | :--- | :--- | :--- |
| `basicPreset` | `tinyMarkdownBasic` | Chat, comments, notifications | Escaped (safe) | **2.50 KB** |
| `standardPreset` | `tinyMarkdownStandard` | Articles, docs, blogs | Escaped (safe) | **6.07 KB** |
| `qaPreset` | `tinyMarkdownQa` | Stack Overflow / Q&A / forums | [`htmlWhitelist()`](./MODULES.md#htmlwhitelist) (safe) | **8.62 KB** |
| `gfmSafePreset` | `tinyMarkdownGfmSafe` | **GitHub Issues & Pull Requests**, untrusted user docs | [`htmlWhitelist()`](./MODULES.md#htmlwhitelist) (safe) | **9.23 KB** |
| `gfmPreset` | `tinyMarkdownGfm` | Trusted GitHub READMEs & static sites | [`htmlUnrestricted`](./MODULES.md#htmlunrestricted) *(trusted only)* | **9.67 KB** |
| `commonmarkPreset` | `tinyMarkdownCommonmark` | Spec-aligned CommonMark (without full HTML5 entity table) | [`htmlUnrestricted`](./MODULES.md#htmlunrestricted) *(trusted only)* | **9.06 KB** |
| `commonmarkWithFullEntitiesPreset` | `tinyMarkdownCommonmarkWithFullEntities` | Full CommonMark parity incl. §2.5 HTML5 entities | [`htmlUnrestricted`](./MODULES.md#htmlunrestricted) *(trusted only)* | **20.30 KB** |

*Measured by bundling each single preset export with Vite + `terser` (3 passes) + gzip. Only `commonmarkWithFullEntitiesPreset` includes the full `htmlEntities` table.*

---

## Safe Presets (Untrusted User Input)

All four presets below are safe for untrusted user-authored Markdown: dangerous tags (`<script>`, `<iframe>`, `<svg>`, `<style>`), `on*` event handlers, and unsafe URL schemes (`javascript:`, `vbscript:`, `data:`, `file:`) are neutralized.

### `basicPreset` / `tinyMarkdownBasic`

Minimal formatting for chat messages, short comments, and notifications where you want the smallest possible bundle with basic inline styling and links.

- **Modules:** [`headings`](./MODULES.md#headings), [`bold`](./MODULES.md#bold), [`italics`](./MODULES.md#italics), [`links`](./MODULES.md#links), [`inlineCode`](./MODULES.md#inlinecode)
- **HTML policy:** Raw HTML is escaped as plain text.

```js
import { tinyMarkdownBasic } from 'tinymkdown/presets';

const html = tinyMarkdownBasic('Hello **world**! See [docs](https://example.com).').html();
```

### `standardPreset` / `tinyMarkdownStandard`

Balanced Markdown for articles, documentation, blogs, and general user-authored content without raw HTML.

- **Modules:** all `basicPreset` modules ([`headings`](./MODULES.md#headings), [`bold`](./MODULES.md#bold), [`italics`](./MODULES.md#italics), [`links`](./MODULES.md#links), [`inlineCode`](./MODULES.md#inlinecode)) plus [`lists`](./MODULES.md#lists), [`codeBlocks`](./MODULES.md#codeblocks), [`blockquotes`](./MODULES.md#blockquotes), [`images`](./MODULES.md#images), [`referenceLinks`](./MODULES.md#referencelinks), [`hr`](./MODULES.md#hr), [`brs`](./MODULES.md#brs)
- **HTML policy:** Raw HTML is escaped as plain text.

```js
import { tinyMarkdownStandard } from 'tinymkdown/presets';

const html = tinyMarkdownStandard('# Title\n\n- Item 1\n- Item 2').html();
```

### `qaPreset` / `tinyMarkdownQa`

Stack Overflow / Q&A / forum style Markdown for technical communities, support portals, and discussion boards that benefit from tables, autolinks, smart typography, and safe inline HTML like `<kbd>` or `<details>`.

- **Modules:** all `standardPreset` modules ([`headings`](./MODULES.md#headings), [`bold`](./MODULES.md#bold), [`italics`](./MODULES.md#italics), [`links`](./MODULES.md#links), [`inlineCode`](./MODULES.md#inlinecode), [`lists`](./MODULES.md#lists), [`codeBlocks`](./MODULES.md#codeblocks), [`blockquotes`](./MODULES.md#blockquotes), [`images`](./MODULES.md#images), [`referenceLinks`](./MODULES.md#referencelinks), [`hr`](./MODULES.md#hr), [`brs`](./MODULES.md#brs)) plus [`tables`](./MODULES.md#tables), [`strikethrough`](./MODULES.md#strikethrough), [`indentedCodeBlocks`](./MODULES.md#indentedcodeblocks), [`autolink()`](./MODULES.md#autolink), [`typography`](./MODULES.md#typography), [`htmlWhitelist()`](./MODULES.md#htmlwhitelist)
- **HTML policy:** [`htmlWhitelist()`](./MODULES.md#htmlwhitelist) — allows safe formatting tags (`<kbd>`, `<details>`, `<summary>`, `<sub>`, `<sup>`, `<mark>`, etc.) while escaping unlisted tags and stripping `on*` handlers and unsafe URLs.

```js
import { tinyMarkdownQa } from 'tinymkdown/presets';

const html = tinyMarkdownQa('Press <kbd>Ctrl+C</kbd> --- see https://example.com').html();
```

### `gfmSafePreset` / `tinyMarkdownGfmSafe`

Built specifically for **GitHub Issues & Pull Requests**, user comments, wikis, and untrusted user-authored documentation. Gives developers the familiar GitHub Issues/PRs trust model: tables, task list checklists, strikethrough, autolinks, indented & fenced code blocks, full CommonMark nested emphasis, and a safe HTML allowlist — never arbitrary raw HTML.

- **Modules:** [`headings`](./MODULES.md#headings), [`emphasis`](./MODULES.md#emphasis) *(replaces [`bold`](./MODULES.md#bold) + [`italics`](./MODULES.md#italics))*, [`links`](./MODULES.md#links), [`inlineCode`](./MODULES.md#inlinecode), [`lists`](./MODULES.md#lists), [`codeBlocks`](./MODULES.md#codeblocks), [`blockquotes`](./MODULES.md#blockquotes), [`images`](./MODULES.md#images), [`referenceLinks`](./MODULES.md#referencelinks), [`hr`](./MODULES.md#hr), [`brs`](./MODULES.md#brs), [`tables`](./MODULES.md#tables), [`strikethrough`](./MODULES.md#strikethrough), [`taskLists`](./MODULES.md#tasklists), [`autolink()`](./MODULES.md#autolink), [`indentedCodeBlocks`](./MODULES.md#indentedcodeblocks), [`htmlWhitelist()`](./MODULES.md#htmlwhitelist)
- **HTML policy:** [`htmlWhitelist()`](./MODULES.md#htmlwhitelist) — safe for untrusted user input.

```js
import { tinyMarkdownGfmSafe } from 'tinymkdown/presets';

const html = tinyMarkdownGfmSafe([
  '- [x] Fix ***nested emphasis*** in PR #42',
  '- [ ] Add <details><summary>Details</summary>Logs here</details>',
].join('\n')).html();
```

---

## Trusted-Input Presets (`htmlUnrestricted`)

> ⚠️ **Security Warning:** `gfmPreset`, `commonmarkPreset`, and `commonmarkWithFullEntitiesPreset` include [`htmlUnrestricted`](./MODULES.md#htmlunrestricted), which passes raw HTML (including `<script>` tags and event handlers) through verbatim. **Only use these presets with trusted input** (such as your own repository READMEs or static site Markdown files). For untrusted user input (such as GitHub Issues & Pull Requests, comments, or forums), use `gfmSafePreset`, `qaPreset`, or `standardPreset` instead.

### `gfmPreset` / `tinyMarkdownGfm`

Full GitHub Flavored Markdown for trusted GitHub READMEs, static sites, and developer-authored documentation. Same modules as `gfmSafePreset`, swapping [`htmlWhitelist()`](./MODULES.md#htmlwhitelist) for [`htmlUnrestricted`](./MODULES.md#htmlunrestricted).

- **Modules:** [`headings`](./MODULES.md#headings), [`emphasis`](./MODULES.md#emphasis), [`links`](./MODULES.md#links), [`inlineCode`](./MODULES.md#inlinecode), [`lists`](./MODULES.md#lists), [`codeBlocks`](./MODULES.md#codeblocks), [`blockquotes`](./MODULES.md#blockquotes), [`images`](./MODULES.md#images), [`referenceLinks`](./MODULES.md#referencelinks), [`hr`](./MODULES.md#hr), [`brs`](./MODULES.md#brs), [`tables`](./MODULES.md#tables), [`strikethrough`](./MODULES.md#strikethrough), [`taskLists`](./MODULES.md#tasklists), [`autolink()`](./MODULES.md#autolink), [`indentedCodeBlocks`](./MODULES.md#indentedcodeblocks), [`htmlUnrestricted`](./MODULES.md#htmlunrestricted)
- **HTML policy:** [`htmlUnrestricted`](./MODULES.md#htmlunrestricted) *(trusted input only)*.

```js
import { tinyMarkdownGfm } from 'tinymkdown/presets';

const html = tinyMarkdownGfm('<div align="center"><h1>My Project</h1></div>').html();
```

### `commonmarkPreset` / `tinyMarkdownCommonmark`

Spec-aligned CommonMark 0.31.2 preset without the full HTML5 named entity lookup table. Omits GFM extensions ([`tables`](./MODULES.md#tables), [`strikethrough`](./MODULES.md#strikethrough), [`taskLists`](./MODULES.md#tasklists)).

- **Modules:** [`headings`](./MODULES.md#headings), [`emphasis`](./MODULES.md#emphasis), [`links`](./MODULES.md#links), [`inlineCode`](./MODULES.md#inlinecode), [`lists`](./MODULES.md#lists), [`codeBlocks`](./MODULES.md#codeblocks), [`blockquotes`](./MODULES.md#blockquotes), [`images`](./MODULES.md#images), [`referenceLinks`](./MODULES.md#referencelinks), [`hr`](./MODULES.md#hr), [`brs`](./MODULES.md#brs), [`indentedCodeBlocks`](./MODULES.md#indentedcodeblocks), [`autolink()`](./MODULES.md#autolink), [`htmlUnrestricted`](./MODULES.md#htmlunrestricted)
- **HTML policy:** [`htmlUnrestricted`](./MODULES.md#htmlunrestricted) *(trusted input only)*.

```js
import { tinyMarkdownCommonmark } from 'tinymkdown/presets';

const html = tinyMarkdownCommonmark('***Nested emphasis*** and <https://example.com>').html();
```

### `commonmarkWithFullEntitiesPreset` / `tinyMarkdownCommonmarkWithFullEntities`

Full CommonMark 0.31.2 parity preset including CommonMark §2.5 numeric and HTML5 named entity decoding ([`htmlEntities`](./MODULES.md#htmlentities), 2,125 named entities). Ideal for spec conformance comparisons and benchmarks; for production apps that don't need full HTML5 named entity decoding, prefer `commonmarkPreset` (or pair with [`htmlEntitiesLite`](./MODULES.md#htmlentitieslite)).

- **Modules:** all `commonmarkPreset` modules ([`headings`](./MODULES.md#headings), [`emphasis`](./MODULES.md#emphasis), [`links`](./MODULES.md#links), [`inlineCode`](./MODULES.md#inlinecode), [`lists`](./MODULES.md#lists), [`codeBlocks`](./MODULES.md#codeblocks), [`blockquotes`](./MODULES.md#blockquotes), [`images`](./MODULES.md#images), [`referenceLinks`](./MODULES.md#referencelinks), [`hr`](./MODULES.md#hr), [`brs`](./MODULES.md#brs), [`indentedCodeBlocks`](./MODULES.md#indentedcodeblocks), [`autolink()`](./MODULES.md#autolink), [`htmlUnrestricted`](./MODULES.md#htmlunrestricted)) plus [`htmlEntities`](./MODULES.md#htmlentities)
- **HTML policy:** [`htmlUnrestricted`](./MODULES.md#htmlunrestricted) *(trusted input only)*.

```js
import { tinyMarkdownCommonmarkWithFullEntities } from 'tinymkdown/presets';

const html = tinyMarkdownCommonmarkWithFullEntities('&copy; 2026 &mdash; TinyMarkdown').html();
```

---

## Module Membership Matrix

| Module | `basic` | `standard` | `qa` | `gfmSafe` | `gfm` | `commonmark` | `commonmarkWithFullEntities` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| [`headings`](./MODULES.md#headings) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`links`](./MODULES.md#links) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`inlineCode`](./MODULES.md#inlinecode) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`bold`](./MODULES.md#bold) + [`italics`](./MODULES.md#italics) | ✓ | ✓ | ✓ | — | — | — | — |
| [`emphasis`](./MODULES.md#emphasis) *(CommonMark)* | — | — | — | ✓ | ✓ | ✓ | ✓ |
| [`lists`](./MODULES.md#lists) | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`codeBlocks`](./MODULES.md#codeblocks) | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`blockquotes`](./MODULES.md#blockquotes) | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`images`](./MODULES.md#images) | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`referenceLinks`](./MODULES.md#referencelinks) | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`hr`](./MODULES.md#hr) | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`brs`](./MODULES.md#brs) | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`indentedCodeBlocks`](./MODULES.md#indentedcodeblocks) | — | — | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`autolink()`](./MODULES.md#autolink) | — | — | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`tables`](./MODULES.md#tables) | — | — | ✓ | ✓ | ✓ | — | — |
| [`strikethrough`](./MODULES.md#strikethrough) | — | — | ✓ | ✓ | ✓ | — | — |
| [`taskLists`](./MODULES.md#tasklists) | — | — | — | ✓ | ✓ | — | — |
| [`typography`](./MODULES.md#typography) | — | — | ✓ | — | — | — | — |
| [`htmlWhitelist()`](./MODULES.md#htmlwhitelist) | — | — | ✓ | ✓ | — | — | — |
| [`htmlUnrestricted`](./MODULES.md#htmlunrestricted) | — | — | — | — | ✓ | ✓ | ✓ |
| [`htmlEntities`](./MODULES.md#htmlentities) | — | — | — | — | — | — | ✓ |

---

## Extending a Preset

Every preset array can be spread into `tinyMarkdown(...)` to add extra opt-in modules (such as [`footnotes`](./MODULES.md#footnotes), [`headerlessTables`](./MODULES.md#headerlesstables), [`alerts`](./MODULES.md#alerts), [`math`](./MODULES.md#math), [`ins`](./MODULES.md#ins), or [`abbreviations`](./MODULES.md#abbreviations) — see [`docs/MODULES.md`](./MODULES.md) for the complete list):

```js
import { tinyMarkdown, gfmSafePreset, footnotes, headerlessTables } from 'tinymkdown';

const md = tinyMarkdown(...gfmSafePreset, footnotes, headerlessTables);
const html = md('Shipped in v1.1[^1].\n\n[^1]: Safe for untrusted user docs.').html();
```
