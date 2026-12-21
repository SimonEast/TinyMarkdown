# TinyMarkdown Presets Reference

TinyMarkdown ships **8 tree-shakable presets** from `tinymkdown/presets` (also re-exported from `tinymkdown`). Under the unified single-name API, **every preset is both callable and composable**:

- **Call directly:** `gfmSafe('# Hello').html()`
- **Compose with extra plugins:** `tinyMarkdown(gfmSafe, footnotes, math())` *(unpacks `.plugins` automatically)*

Because the package sets `"sideEffects": false` and marks preset initializers as `/*#__PURE__*/`, modern bundlers (Vite, Rollup, esbuild, webpack) drop every preset and module you don't import.

> **Backward compatibility:** All 14 legacy v1.1 names (`basicPreset`..`commonmarkWithFullEntitiesPreset`, `tinyMarkdownBasic`..`tinyMarkdownCommonmarkWithFullEntities`) remain exported as `@deprecated` aliases.

For syntax examples, rendered HTML output, options, and bundle sizes for every individual module (including opt-in extensions and `tinymkdown/streaming`), see **[`docs/MODULES.md`](./MODULES.md)**.

---

## Quick Comparison

| Preset | Best for | HTML policy |
| :--- | :--- | :--- |
| `basic` | Chat, comments, notifications | Escaped (safe) |
| `standard` | Articles, docs, blogs | Escaped (safe) |
| `qa` | Stack Overflow / Q&A / forums | [`htmlWhitelist()`](./MODULES.md#htmlwhitelist) (safe) |
| `gfmSafe` | **GitHub Issues & Pull Requests**, untrusted user docs | [`htmlWhitelist()`](./MODULES.md#htmlwhitelist) (safe) |
| `gfm` | Trusted GitHub READMEs & static sites | [`htmlUnrestricted`](./MODULES.md#htmlunrestricted) *(trusted only)* |
| `commonmark` | Spec-aligned CommonMark (without full HTML5 entity table) | [`htmlUnrestricted`](./MODULES.md#htmlunrestricted) *(trusted only)* |
| `commonmarkFull` | Full CommonMark parity incl. §2.5 HTML5 entities | [`htmlUnrestricted`](./MODULES.md#htmlunrestricted) *(trusted only)* |
| `vitepress` | VitePress-compatible technical docs & guides | [`htmlUnrestricted`](./MODULES.md#htmlunrestricted) *(trusted only)* |

*Only `commonmarkFull` includes the full `htmlEntities` table.*

---

## Safe Presets (Untrusted User Input)

All four presets below are safe for untrusted user-authored Markdown: dangerous tags (`<script>`, `<iframe>`, `<svg>`, `<style>`), `on*` event handlers, and unsafe URL schemes (`javascript:`, `vbscript:`, `data:`, `file:`) are neutralized.

### `basic`

Minimal formatting for chat messages, short comments, and notifications where you want the smallest possible bundle with basic inline styling and links.

- **Modules:** [`headings`](./MODULES.md#headings), [`bold`](./MODULES.md#bold), [`italics`](./MODULES.md#italics), [`links`](./MODULES.md#links), [`inlineCode`](./MODULES.md#inlinecode)
- **HTML policy:** Raw HTML is escaped as plain text.

```js
import { basic } from 'tinymkdown/presets';

const html = basic('Hello **world**! See [docs](https://example.com).').html();
```

### `standard`

Balanced Markdown for articles, documentation, blogs, and general user-authored content without raw HTML.

- **Modules:** all `basic` modules plus [`lists`](./MODULES.md#lists), [`codeBlocks`](./MODULES.md#codeblocks), [`blockquotes`](./MODULES.md#blockquotes), [`images`](./MODULES.md#images), [`referenceLinks`](./MODULES.md#referencelinks), [`hr`](./MODULES.md#hr), [`brs`](./MODULES.md#brs)
- **HTML policy:** Raw HTML is escaped as plain text.

```js
import { standard } from 'tinymkdown/presets';

const html = standard('# Title\n\n- Item 1\n- Item 2').html();
```

### `qa`

Stack Overflow / Q&A / forum style Markdown for technical communities, support portals, and discussion boards that benefit from tables, autolinks, smart typography, and safe inline HTML like `<kbd>` or `<details>`.

- **Modules:** all `standard` modules plus [`tables`](./MODULES.md#tables), [`strikethrough`](./MODULES.md#strikethrough), [`indentedCodeBlocks`](./MODULES.md#indentedcodeblocks), [`autolink()`](./MODULES.md#autolink), [`typography`](./MODULES.md#typography), [`htmlWhitelist()`](./MODULES.md#htmlwhitelist)
- **HTML policy:** [`htmlWhitelist()`](./MODULES.md#htmlwhitelist) — allows safe formatting tags (`<kbd>`, `<details>`, `<summary>`, `<sub>`, `<sup>`, `<mark>`, etc.) while escaping unlisted tags and stripping `on*` handlers and unsafe URLs.

```js
import { qa } from 'tinymkdown/presets';

const html = qa('Press <kbd>Ctrl+C</kbd> --- see https://example.com').html();
```

### `gfmSafe`

Built specifically for **GitHub Issues & Pull Requests**, user comments, wikis, and untrusted user-authored documentation: tables, task list checklists, strikethrough, autolinks, indented & fenced code blocks, full CommonMark nested emphasis, and a safe HTML allowlist — never arbitrary raw HTML.

- **Modules:** [`headings`](./MODULES.md#headings), [`emphasis`](./MODULES.md#emphasis) *(replaces [`bold`](./MODULES.md#bold) + [`italics`](./MODULES.md#italics))*, [`links`](./MODULES.md#links), [`inlineCode`](./MODULES.md#inlinecode), [`lists`](./MODULES.md#lists), [`codeBlocks`](./MODULES.md#codeblocks), [`blockquotes`](./MODULES.md#blockquotes), [`images`](./MODULES.md#images), [`referenceLinks`](./MODULES.md#referencelinks), [`hr`](./MODULES.md#hr), [`brs`](./MODULES.md#brs), [`tables`](./MODULES.md#tables), [`strikethrough`](./MODULES.md#strikethrough), [`taskLists`](./MODULES.md#tasklists), [`autolink()`](./MODULES.md#autolink), [`indentedCodeBlocks`](./MODULES.md#indentedcodeblocks), [`htmlWhitelist()`](./MODULES.md#htmlwhitelist)
- **HTML policy:** [`htmlWhitelist()`](./MODULES.md#htmlwhitelist) — safe for untrusted user input.

```js
import { gfmSafe } from 'tinymkdown/presets';

const html = gfmSafe([
  '- [x] Fix ***nested emphasis*** in PR #42',
  '- [ ] Add <details><summary>Details</summary>Logs here</details>',
].join('\n')).html();
```

---

## Trusted-Input Presets (`htmlUnrestricted`)

> ⚠️ **Security Warning:** `gfm`, `commonmark`, `commonmarkFull`, and `vitepress` include [`htmlUnrestricted`](./MODULES.md#htmlunrestricted), which passes raw HTML (including `<script>` tags and event handlers) through verbatim. **Only use these presets with trusted input** (such as your own repository READMEs or static site Markdown files). For untrusted user input, use `gfmSafe`, `qa`, or `standard` instead (or swap `htmlUnrestricted` for `htmlWhitelist()`).

### `gfm`

Full GitHub Flavored Markdown for trusted GitHub READMEs, static sites, and developer-authored documentation. Same modules as `gfmSafe`, swapping [`htmlWhitelist()`](./MODULES.md#htmlwhitelist) for [`htmlUnrestricted`](./MODULES.md#htmlunrestricted).

```js
import { gfm } from 'tinymkdown/presets';

const html = gfm('<div align="center"><h1>My Project</h1></div>').html();
```

### `commonmark`

Spec-aligned CommonMark 0.31.2 preset without the full HTML5 named entity lookup table. Omits GFM extensions ([`tables`](./MODULES.md#tables), [`strikethrough`](./MODULES.md#strikethrough), [`taskLists`](./MODULES.md#tasklists)).

```js
import { commonmark } from 'tinymkdown/presets';

const html = commonmark('***Nested emphasis*** and <https://example.com>').html();
```

### `commonmarkFull`

Full CommonMark 0.31.2 parity preset including CommonMark §2.5 numeric and HTML5 named entity decoding ([`htmlEntities`](./MODULES.md#htmlentities), 2,125 named entities).

```js
import { commonmarkFull } from 'tinymkdown/presets';

const html = commonmarkFull('&copy; 2026 &mdash; TinyMarkdown').html();
```

### `vitepress`

VitePress-compatible documentation preset enabling everything VitePress includes by default:

- **Core / GFM:** `headings`, `emphasis`, `links`, `referenceLinks`, `images`, `lists`, `taskLists`, `blockquotes`, `tables`, `strikethrough`, `hr`, `brs`, `inlineCode`, `codeBlocks`, `indentedCodeBlocks`, `autolink()`, `htmlUnrestricted`
- **VitePress Extensions:** `frontmatter()`, `footnotes`, `emojis()`, `headingIds({ anchor: { position: 'after' } })`, `toc()`, `containers()`, `alerts()`, `attrs()`, `codeAnnotations()`, `codeGroups()`, `safeOutput({ targetBlank: true, noreferrer: true })`

```js
import { tinyMarkdown, vitepress, math, codeHighlight } from 'tinymkdown';

// Direct usage
const html = vitepress('::: tip\nHello VitePress!\n:::').html();

// Composed with opt-in math() or syntax highlighting
const docs = tinyMarkdown(vitepress, math(), codeHighlight({ highlight: myFn }));
```

---

## Module Membership Matrix

| Module | `basic` | `standard` | `qa` | `gfmSafe` | `gfm` | `commonmark` | `commonmarkFull` | `vitepress` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| [`headings`](./MODULES.md#headings) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`links`](./MODULES.md#links) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`inlineCode`](./MODULES.md#inlinecode) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`bold`](./MODULES.md#bold) + [`italics`](./MODULES.md#italics) | ✓ | ✓ | ✓ | — | — | — | — | — |
| [`emphasis`](./MODULES.md#emphasis) *(CommonMark)* | — | — | — | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`lists`](./MODULES.md#lists) | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`codeBlocks`](./MODULES.md#codeblocks) | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`blockquotes`](./MODULES.md#blockquotes) | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`images`](./MODULES.md#images) | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`referenceLinks`](./MODULES.md#referencelinks) | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`hr`](./MODULES.md#hr) | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`brs`](./MODULES.md#brs) | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`indentedCodeBlocks`](./MODULES.md#indentedcodeblocks) | — | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`autolink()`](./MODULES.md#autolink) | — | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`tables`](./MODULES.md#tables) | — | — | ✓ | ✓ | ✓ | — | — | ✓ |
| [`strikethrough`](./MODULES.md#strikethrough) | — | — | ✓ | ✓ | ✓ | — | — | ✓ |
| [`taskLists`](./MODULES.md#tasklists) | — | — | — | ✓ | ✓ | — | — | ✓ |
| [`typography`](./MODULES.md#typography) | — | — | ✓ | — | — | — | — | — |
| [`htmlWhitelist()`](./MODULES.md#htmlwhitelist) | — | — | ✓ | ✓ | — | — | — | — |
| [`htmlUnrestricted`](./MODULES.md#htmlunrestricted) | — | — | — | — | ✓ | ✓ | ✓ | ✓ |
| [`htmlEntities`](./MODULES.md#htmlentities) | — | — | — | — | — | — | ✓ | — |
| [`frontmatter()`](./MODULES.md#frontmatter) | — | — | — | — | — | — | — | ✓ |
| [`footnotes`](./MODULES.md#footnotes) | — | — | — | — | — | — | — | ✓ |
| [`emojis()`](./MODULES.md#emojis) | — | — | — | — | — | — | — | ✓ |
| [`headingIds()`](./MODULES.md#headingids) | — | — | — | — | — | — | — | ✓ |
| [`toc()`](./MODULES.md#toc) | — | — | — | — | — | — | — | ✓ |
| [`containers()`](./MODULES.md#containers) | — | — | — | — | — | — | — | ✓ |
| [`alerts()`](./MODULES.md#alerts) | — | — | — | — | — | — | — | ✓ |
| [`attrs()`](./MODULES.md#attrs) | — | — | — | — | — | — | — | ✓ |
| [`codeAnnotations()`](./MODULES.md#codeannotations) | — | — | — | — | — | — | — | ✓ |
| [`codeGroups()`](./MODULES.md#codegroups) | — | — | — | — | — | — | — | ✓ |
| [`safeOutput()`](./MODULES.md#safeoutput) | — | — | — | — | — | — | — | ✓ |

---

## Extending a Preset

Pass any preset directly into `tinyMarkdown(...)` alongside extra opt-in modules — no spreading required:

```js
import { tinyMarkdown, gfmSafe, footnotes, headerlessTables } from 'tinymkdown';

const md = tinyMarkdown(gfmSafe, footnotes, headerlessTables);
const html = md('Shipped in v1.2[^1].\n\n[^1]: Safe for untrusted user docs.').html();
```

---

## Deprecated v1.1 Aliases

| Legacy Name | Replacement |
| :--- | :--- |
| `basicPreset`, `tinyMarkdownBasic` | `basic` |
| `standardPreset`, `tinyMarkdownStandard` | `standard` |
| `qaPreset`, `tinyMarkdownQa` | `qa` |
| `gfmSafePreset`, `tinyMarkdownGfmSafe` | `gfmSafe` |
| `gfmPreset`, `tinyMarkdownGfm` | `gfm` |
| `commonmarkPreset`, `tinyMarkdownCommonmark` | `commonmark` |
| `commonmarkWithFullEntitiesPreset`, `tinyMarkdownCommonmarkWithFullEntities` | `commonmarkFull` |
