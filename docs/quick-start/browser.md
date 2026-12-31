---
title: "Quick Start: Browser & Bundlers"
description: Install TinyMarkdown, pick a few plugins or a preset, and render safe HTML in Vite, Webpack, esbuild, or Rollup.
---

# Quick Start: Browser & Bundlers

Install `tinymkdown`, assemble a minimal parser, and render untrusted Markdown into safe HTML inside any ESM bundler (Vite, Webpack, esbuild, or Rollup).

## Prerequisites

- **Node.js `>= 18`** (or a compatible package manager runtime).
- A JavaScript or TypeScript project with an ESM-capable bundler (Vite, Webpack, esbuild, or Rollup).

## 1. Install the package

Install `tinymkdown` from npm:

```bash
npm install tinymkdown
```

## 2. Create a parser and render HTML

Import [`tinyMarkdown`](/learn/core-and-plugins#core-engine) alongside only the [plugins](/learn/core-and-plugins#plugins) you need, then call `.html()` on the result. This example enables headings, bold, italics, and links:

```ts
import { tinyMarkdown, headings, bold, italics, links } from 'tinymkdown';

const render = tinyMarkdown(headings, bold, italics, links);
const html = render('# Hello **world**\n\nRead the [docs](https://example.com).').html();

console.log(html);
// <h1>Hello <strong>world</strong></h1>
// <p>Read the <a href="https://example.com">docs</a>.</p>
```

Want batteries included instead of cherry-picking? Import a [Preset](/learn/presets-and-options#presets) from `tinymkdown/presets` and call it directly:

```ts
import { standard } from 'tinymkdown/presets';

const html = standard('# Hello **world**\n\nRead the [docs](https://example.com).').html();
```

## 3. Try it live

Edit the Markdown below to inspect the rendered preview, exact HTML output, and generated code:

<LiveMarkdownExample
  title="Minimal browser parser"
  :modules="['headings', 'bold', 'italics', 'links']"
  :markdown="'# Hello **world**\n\nRead the [docs](https://example.com).'"
/>

::: warning Two defaults that surprise first-time users
1. **Raw HTML is escaped as text.** Rendering `<script>alert(1)</script>` produces `<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>` because [Safe Mode](/learn/why-tinymarkdown#xss-by-default) is on by default.
2. **Single newlines stay on one line.** `"Line one\nLine two"` renders as `<p>Line one\nLine two</p>`. Add `brs({ breaks: true })` to turn single newlines into `<br>\n` (chat-style line breaks).
:::

```ts
import { tinyMarkdown, headings, bold, italics, links, brs } from 'tinymkdown';

const render = tinyMarkdown(headings, bold, italics, links, brs({ breaks: true }));

render('Line one\nLine two').html();
// <p>Line one<br>\nLine two</p>
```

## Next steps

- Understand how the **Core Engine** and tree-shakable plugins fit together: [Core Engine & Modular Plugins](/learn/core-and-plugins).
- Compare all 7 presets and override default options: [Presets & Overriding Options](/learn/presets-and-options).
- Rendering token-by-token AI output? Jump to [Quick Start: LLM & Chat Streaming](/quick-start/streaming).
