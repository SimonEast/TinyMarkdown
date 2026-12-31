---
title: Migrate from marked, markdown-it, or TinyMarkdown v1
description: Move an existing codebase from marked, markdown-it, or TinyMarkdown v1 to TinyMarkdown v2 with side-by-side before/after code and exact behavior differences.
---

# Migrate from `marked`, `markdown-it`, or TinyMarkdown v1

Move an existing codebase smoothly from `marked`, `markdown-it`, or TinyMarkdown v1 to TinyMarkdown v2 — with side-by-side code and clear notes on every behavioral difference.

TinyMarkdown doesn't emulate `marked` or `markdown-it` plugin ecosystems; instead, it pairs a minimal **Core Engine** with tree-shakable **Plugins** and **Presets** that default to **Safe Mode** (compare live bundle sizes on the [Sizes & Parity panel](https://simoneast.github.io/TinyMarkdown/#stats)).

## Prerequisites

- **Node.js `>= 18`** or a bundler with `tinymkdown` installed (`npm install tinymkdown`).
- Background on presets, CommonMark parity, and entity decoding: [Presets & Overriding Options](/learn/presets-and-options), [CommonMark Parity](/learn/commonmark-parity), and [HTML Entities](/learn/html-entities).

## 1. Migrate from `marked`

A typical `marked` setup enables GFM and soft line breaks, then passes output through DOMPurify to neutralize XSS:

```ts
// Before (marked + DOMPurify)
import { marked } from 'marked';
import DOMPurify from 'dompurify';

const rawHtml = marked.parse(input, { breaks: true, gfm: true }) as string;
const safeHtml = DOMPurify.sanitize(rawHtml);
```

Replace both calls with `gfmSafe` plus `brs({ breaks: true })`:

```ts
// After (TinyMarkdown v2)
import { tinyMarkdown, brs } from 'tinymkdown';
import { gfmSafe } from 'tinymkdown/presets';

const render = tinyMarkdown(gfmSafe, brs({ breaks: true }));
const safeHtml = render('Line 1\nLine 2\n\n<script>alert(1)</script>').html();
```

Exact output:

```html
<p>Line 1<br>
Line 2</p>
<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>
```

**Key differences from `marked`:**
- **Raw HTML is escaped by default.** You no longer need DOMPurify for standard untrusted Markdown because **Safe Mode** neutralizes raw HTML and blocks `javascript:`, `vbscript:`, `data:`, `file:`, and protocol-relative `//` URLs. (If you intentionally allow raw HTML via `htmlUnrestricted` or `gfm`, sanitize untrusted input yourself.)
- **Line breaks stay opt-in.** Omit `brs({ breaks: true })` if you want standard CommonMark soft breaks.

## 2. Migrate from `markdown-it`

A typical `markdown-it` setup turns off raw HTML and enables linkification and smart typography:

```ts
// Before (markdown-it)
import MarkdownIt from 'markdown-it';

const md = new MarkdownIt({ html: false, linkify: true, typographer: true });
const html = md.render(input);
```

Compose `gfmSafe` (which already includes `autolink()` and escapes raw HTML) with `typography`:

```ts
// After (TinyMarkdown v2)
import { tinyMarkdown, typography } from 'tinymkdown';
import { gfmSafe } from 'tinymkdown/presets';

const render = tinyMarkdown(gfmSafe, typography);
const html = render('Visit https://example.com -- "quoted"').html();
```

Exact output:

```html
<p>Visit <a href="https://example.com">https://example.com</a> – “quoted”</p>
```

**Key differences from `markdown-it`:**
- **HTML entities are opt-in.** Unlike `markdown-it`, TinyMarkdown leaves `&copy;` or `&#x1F600;` escaped as literal text unless you add the **HTML Entity Decoder** (`htmlEntities` or `htmlEntitiesLite`).
- **Interactive preview:** Edit the input below to compare `gfmSafe` + `typography` output live.

<LiveMarkdownExample
  title="markdown-it style setup (gfmSafe + typography)"
  preset="gfmSafe"
  :modules="['typography']"
  markdown="Visit https://example.com -- &quot;quoted&quot;&#10;&#10;Raw HTML is escaped: &lt;script&gt;alert(1)&lt;/script&gt;"
/>

## Option Mapping (`marked` & `markdown-it`)

Use this table to translate common `marked` and `markdown-it` options into TinyMarkdown plugins or presets:

| Library | Option | TinyMarkdown equivalent |
| :--- | :--- | :--- |
| `marked` | `gfm: true` | `gfmSafe` (untrusted input) or `gfm` (trusted input) |
| `marked` | `breaks: true` | `brs({ breaks: true })` |
| `marked` | `pedantic: true` | No direct mode; use `commonmarkSpec()` for strict CommonMark 0.31.2 |
| `marked` | `renderer` | Custom `BlockHook` / `InlineHook` / `RenderHook` — see [Write a Custom Plugin](/guides/writing-a-custom-plugin) |
| `markdown-it` | `html: false` | Default **Safe Mode** (or `htmlWhitelist()` for safe subset tags) |
| `markdown-it` | `html: true` | `htmlUnrestricted` *(trusted input only)* |
| `markdown-it` | `breaks: true` | `brs({ breaks: true })` |
| `markdown-it` | `linkify: true` | `autolink()` (included in `qa`, `gfmSafe`, `gfm`, and `vitepress`) |
| `markdown-it` | `typographer: true` | `typography` (included in `qa`) |
| `markdown-it` | `langPrefix` | Fixed `'language-'` on `codeBlocks` / `codeAnnotations`; rewrite in a `RenderHook` if needed |
| `markdown-it` | `highlight` | `codeHighlight({ highlight })` with `shikiHighlighter()` or `prismHighlighter()` |
| `markdown-it` | `quotes` | No locale-override option; `typography` uses standard English curly quotes |

## 3. Upgrade from TinyMarkdown v1 to v2

TinyMarkdown v2 simplifies factory plugins, `id`-based preset overrides, and entity bundling. Check each breaking change below:

### Dual-callable `brs` factory
Passing `brs` directly (`tinyMarkdown(brs)`) still works. If you spread or index `brs` as an array, call it first:

```ts
// Before (v1)
const hooks = [...brs];
const firstHook = brs[0];

// After (v2)
const hooks = [...brs()];
const firstHook = brs()[0];
```

And overriding a preset's line-break behavior now uses a single call:

```ts
import { tinyMarkdown, brs } from 'tinymkdown';
import { standard } from 'tinymkdown/presets';

const renderChat = tinyMarkdown(standard, brs({ breaks: true }));
renderChat('Line 1\nLine 2').html();
// '<p>Line 1<br>\nLine 2</p>'
```

### Bare single `Hook` arguments removed
Passing a single hook object directly (`tinyMarkdown(myHook)`) is ignored in v2. Wrap it in an array (`Plugin`):

```ts
// Before (v1)
const render = tinyMarkdown(myHook);

// After (v2)
const render = tinyMarkdown([myHook]);
```

### `commonmarkFull` preset removed
The redundant `commonmarkFull` preset (and legacy aliases `commonmarkWithFullEntitiesPreset` and `tinyMarkdownCommonmarkWithFullEntities`) were removed so bundles that don't need the full HTML5 entity table don't pay for it. Compose `commonmark` with `htmlEntities` explicitly:

```ts
// Before (v1)
import { commonmarkFull } from 'tinymkdown/presets';
const html = commonmarkFull('&copy; 2026').html();

// After (v2)
import { tinyMarkdown, htmlEntities } from 'tinymkdown';
import { commonmark } from 'tinymkdown/presets';

const render = tinyMarkdown(commonmark, htmlEntities);
render('&copy; 2026').html();
// '<p>© 2026</p>'
```

### `commonmarkSpec` decouples `htmlEntities`
`commonmarkSpec()` no longer bundles `htmlEntities` by default. Without an entity plugin, character references are escaped as literal text (`&copy;` → `&amp;copy;`). Pass `htmlEntities` (or `htmlEntitiesLite`) explicitly when you want full CommonMark 0.31.2 §2.5 entity decoding:

```ts
import { tinyMarkdown, commonmarkSpec, htmlEntities } from 'tinymkdown';

const renderStrictCommonMark = tinyMarkdown(
  commonmarkSpec({ allowRawHtml: true, allowAnyScheme: true, allowEntityInfoString: true }),
  htmlEntities,
);
renderStrictCommonMark('&copy; 2026').html();
// '<p>© 2026</p>'
```

### `id`-based "last plugin wins" overrides
All configurable factory modules stamp a shared `id` on their hooks, so appending a reconfigured factory cleanly replaces earlier hooks from that same plugin (for example `tinyMarkdown(gfmSafe, autolink({ bareUrls: false }))` or `tinyMarkdown(vitepress, headingIds({ anchor: false }))`).

## Edge cases & gotchas

- **Don't expect `commonmark` without `htmlEntities` to decode `&copy;`:**
  ```ts
  import { commonmark } from 'tinymkdown/presets';

  commonmark('&copy; 2026').html();
  // '<p>&amp;copy; 2026</p>'
  ```
- **Check your `commonmarkSpec` trust flags:** `allowRawHtml`, `allowAnyScheme`, and `allowEntityInfoString` all default to `false` for **Safe Mode**. Only turn them on for trusted input.
- **`commonmarkSpec` emits composable IR Tuples:** Unlike a black-box CommonMark renderer, `commonmarkSpec()` runs through the pipeline cleanly so you can pair it with `safeOutput()` or custom `RenderHook` transforms.

Next: inspect every preset's included plugins and override behavior in [Presets & Overriding Options](/learn/presets-and-options).
