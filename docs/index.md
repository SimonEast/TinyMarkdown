---
title: TinyMarkdown Documentation
sidebar: false
outline: [2, 3]
---

# TinyMarkdown Documentation

TinyMarkdown is a tiny, zero-dependency, XSS-safe Markdown-to-HTML parser for JavaScript and TypeScript. Its **Core Engine** weighs **982 bytes** gzipped and turns paragraphs into `<p>` tags; you opt in to headings, emphasis, links, tables, math, and **Streaming Buffer** rendering through tree-shakable plugins and presets.

[Open the Interactive Playground](https://simoneast.github.io/TinyMarkdown/#playground){.btn-primary} [View on GitHub](https://github.com/SimonEast/TinyMarkdown){.btn-secondary}

## Quick Start {#quick-start}

Install TinyMarkdown and render your first Markdown string with a preset or only the plugins you need:

```bash
npm install tinymkdown
```

```ts
import { tinyMarkdown, bold, italics, links } from 'tinymkdown';

const render = tinyMarkdown(bold, italics, links);
const html = render('Hello **world** — see [TinyMarkdown](https://github.com/SimonEast/TinyMarkdown).').html();
```

Use the **Quick Start** track for browser `<script>` imports, bundlers, Node.js, and streaming chat integrations.

<LiveMarkdownExample
  title="Try TinyMarkdown live"
  preset="gfmSafe"
  :markdown="'# Hello **TinyMarkdown**\n\n- Safe by default (`<script>alert(1)</script>` is escaped)\n- Try editing this text or switching to **HTML** and **Code**'"
/>

## Learn {#learn}

Start here if you want the mental model behind how TinyMarkdown parses Markdown without bloat or surprises:

- **Why TinyMarkdown:** why a modular **Core Engine** plus **Plugin** architecture beats monolithic parsers for small client bundles.
- **Presets & composition:** how each **Preset** doubles as a zero-argument renderer and a composable building block.
- **Security by default:** how raw HTML escaping, URL allowlists, and the **Sentinel Stash** block XSS and ReDoS.
- **Streaming Markdown:** how `createMarkdownStream` locks finished blocks in place while partial AI output keeps arriving.

## Guides {#guides}

Task-focused recipes for common real-world apps:

- **User comments & chat:** safe inline formatting with `basic`, `qa`, or `gfmSafe`.
- **LLM & AI streaming UIs:** flicker-free incremental rendering with `tinymkdown/streaming`.
- **Custom HTML allowlists:** configuring `htmlWhitelist()` without opening XSS holes.
- **Opt-in CommonMark parity:** combining `commonmarkSpec()` with `htmlEntities` and extension plugins.

## Reference {#reference}

Exact API contracts, option defaults, bundle sizes, and syntax notes for every export across `tinymkdown`, `tinymkdown/presets`, and `tinymkdown/streaming`.

For canonical terms used across these docs, check [`GLOSSARY.md`](https://github.com/SimonEast/TinyMarkdown/blob/main/GLOSSARY.md) in the repository root.
