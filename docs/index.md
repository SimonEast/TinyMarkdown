---
title: TinyMarkdown Documentation
sidebar: false
outline: [2, 3]
---

# TinyMarkdown Documentation

TinyMarkdown turns Markdown text into HTML for JavaScript and TypeScript apps. It needs no other libraries, protects against malicious scripts in user text (XSS) by default, and stays very small: its **Core Engine** is under 1 KB after download compression (gzip) and only wraps paragraphs in `<p>` tags. You add headings, bold text, links, tables, math, or live AI **Streaming Buffer** support only when you need them, and your build tool drops unused plugins automatically (tree-shaking). See the [live showcase Sizes & Parity panel](https://simoneast.github.io/TinyMarkdown/#stats) for exact build-time measurements.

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

Pick a **Quick Start** for your environment:

- **[Browser & Bundlers](/quick-start/browser):** Vite, Webpack, esbuild, or Rollup.
- **[LLM & Chat Streaming](/quick-start/streaming):** flicker-free incremental output with `tinymkdown/streaming`.
- **[Node.js, Deno, Bun & SSR](/quick-start/node-ssr):** synchronous server rendering with ESM or CommonJS.

<LiveMarkdownExample
  title="Try TinyMarkdown live"
  preset="gfmSafe"
  :markdown="'# Hello **TinyMarkdown**\n\n- Safe by default (`<script>alert(1)</script>` is escaped)\n- Try editing this text or switching to **HTML** and **Code**'"
/>

## Learn {#learn}

Start here to understand how TinyMarkdown works without bloat or surprises:

- **[Why TinyMarkdown?](/learn/why-tinymarkdown):** why you don't need to ship unused syntax, how **Safe Mode** stops script injection by default, and how streaming avoids flicker — plus when to pick another tool.
- **[Core Engine & Modular Plugins](/learn/core-and-plugins):** how the minimal **Core Engine** combines with individual **Plugins** and configurable **Factory Plugins**.
- **[Presets & Overriding Options](/learn/presets-and-options):** how to choose from the 7 **Presets**, separate safe user-input bundles from trusted-input ones, and override a single option.
- **[6-Phase Pipeline & IR](/learn/pipeline-and-ir):** how parsing runs in ordered steps using **IR Tuples** (internal document nodes) and **Sentinel Stashes** (temporary placeholders) to keep plugins from breaking each other or leaking unsafe HTML.
- **[CommonMark Parity](/learn/commonmark-parity):** how closely TinyMarkdown follows the standard Markdown spec (CommonMark 0.31.2) with the `commonmark` preset vs. `commonmarkSpec()`.
- **[HTML Entities](/learn/html-entities):** how to turn codes like `&copy;` into symbols (`©`) with `htmlEntitiesLite` or the full `htmlEntities` table without weakening escaping.
- **[LLM Streaming & Auto-Healing](/learn/streaming):** how **Streaming Buffers** render AI replies piece by piece while `completePartialMarkdown()` hides half-finished syntax.
- **[Security & Threat Models](/learn/security):** how TinyMarkdown defends against script injection (XSS), slow regex backtracking (ReDoS), oversized inputs, unsafe links, and HTML attacks on both client and server.

## Guides {#guides}

Step-by-step recipes for common real-world apps:

- **[User comments, chat & Q&A](/guides/user-comments-and-chat):** limit user formatting, turn Enter into a line break, and harden external links with `basic`, `standard`, or `qa`.
- **[LLM & AI streaming chat](/guides/llm-streaming-chat):** display AI replies smoothly as they arrive from a `fetch()` stream using `tinymkdown/streaming`.
- **[Syntax highlighting & math](/guides/syntax-highlighting-and-math):** colorize code blocks with Prism or Shiki, add line highlights with `codeAnnotations`, and render safe KaTeX math equations.
- **[Docs site & blog](/guides/docs-site-and-blog):** add page metadata (frontmatter), tables, checkboxes, heading links, a table of contents, callout boxes, footnotes, and tabbed code blocks.
- **[Custom components without MDX](/guides/custom-components-without-mdx):** embed allowlisted custom HTML elements safely with `markdownInHtml` and `htmlWhitelist`, with no runtime code execution (`eval`).
- **[Node.js, SSR & `rehype`](/guides/node-ssr-and-rehype):** transform rendered HTML on the server with `RenderHook` or async tools like `rehype`, and safely embed HTML during server-side rendering.
- **[Write a custom plugin](/guides/writing-a-custom-plugin):** add your own Markdown rules with block hooks, inline hooks, and configurable **Factory Plugins**.
- **[Migrating to TinyMarkdown](/guides/migrating-to-tinymarkdown):** move step by step from `marked`, `markdown-it`, or TinyMarkdown v1 to v2.

## Reference {#reference}

Exact function signatures, option defaults, and syntax rules for every export in `tinymkdown`, `tinymkdown/presets`, and `tinymkdown/streaming`:

- **[Core API Reference](/reference/core):** look up `tinyMarkdown()`, escaping and URL-safety helpers (`escapeHtml()`, `escapeAttr()`, `isSafeUrl()`), and TypeScript types.
- **[Presets Reference](/reference/presets):** compare all 7 **Presets**, which plugins each includes, security rules, and deprecated v1.1 aliases.
- **[Streaming API Reference](/reference/streaming):** look up `createMarkdownStream()`, `completePartialMarkdown()`, and all streaming options and types.
- **[Core Syntax & Security Modules](/reference/modules-core):** look up standard formatting plugins, HTML allowlists, the compact entity decoder, and output-hardening options.
- **[Extension, CommonMark & Utility Modules](/reference/modules-extensions):** look up tables, docs extras, code helpers, the full HTML5 entity table (`htmlEntities`), and `commonmarkSpec()`.

For exact build-time bundle sizes, see the [live showcase Sizes & Parity panel](https://simoneast.github.io/TinyMarkdown/#stats). For canonical terms used across these docs, check [`GLOSSARY.md`](https://github.com/SimonEast/TinyMarkdown/blob/main/GLOSSARY.md) in the repository root.
