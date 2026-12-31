---
title: TinyMarkdown Documentation
sidebar: false
outline: [2, 3]
---

# TinyMarkdown Documentation

TinyMarkdown is a tiny, zero-dependency, XSS-safe Markdown-to-HTML parser for JavaScript and TypeScript. Its **Core Engine** weighs under 1 KB gzipped and turns paragraphs into `<p>` tags; you opt in to headings, emphasis, links, tables, math, and **Streaming Buffer** rendering through tree-shakable plugins and presets. See the [live showcase Sizes & Parity panel](https://simoneast.github.io/TinyMarkdown/#stats) for exact build-time measurements.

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

Start here for the mental model behind how TinyMarkdown parses Markdown without bloat or surprises:

- **[Why TinyMarkdown?](/learn/why-tinymarkdown):** bundle bloat, XSS defaults, and streaming flicker — plus when to reach for another tool.
- **[Core Engine & Modular Plugins](/learn/core-and-plugins):** how a sub-1 KB **Core Engine** composes with tree-shakable plugins and **Factory Plugins**.
- **[Presets & Overriding Options](/learn/presets-and-options):** the 7 presets, the **Safe Mode** vs. trusted-input split, and last-plugin-wins option overrides.
- **[6-Phase Pipeline & IR](/learn/pipeline-and-ir):** how **IR Tuples**, **Sentinel Stashes**, and Phase 4 escaping prevent cross-plugin XSS.
- **[CommonMark Parity](/learn/commonmark-parity):** modular `commonmark` vs. composable `commonmarkSpec()` across the 652-example spec ladder.
- **[HTML Entities](/learn/html-entities):** when to add `htmlEntitiesLite` (a compact subset) or `htmlEntities` (the full HTML5 table) and how escaping stays intact.
- **[LLM Streaming & Auto-Healing](/learn/streaming):** incremental **Streaming Buffers** and `completePartialMarkdown()` options.
- **[Security & Threat Models](/learn/security):** XSS sandbox, ReDoS, amplification limits, tabnabbing, DOM clobbering, and client vs. server guardrails.

## Guides {#guides}

Task-focused recipes for common real-world apps:

- **[User comments, chat & Q&A](/guides/user-comments-and-chat):** strict formatting limits, Enter-key line breaks, and hardened external links with `basic`, `standard`, or `qa`.
- **[LLM & AI streaming chat](/guides/llm-streaming-chat):** flicker-free incremental rendering from `fetch()` streams with `tinymkdown/streaming`.
- **[Syntax highlighting & math](/guides/syntax-highlighting-and-math):** synchronous Prism/Shiki hooks, `codeAnnotations`, and safe KaTeX equations.
- **[Docs site & blog](/guides/docs-site-and-blog):** frontmatter, tables, task lists, heading anchors, TOCs, callout alerts, footnotes, and tabbed code groups.
- **[Custom components without MDX](/guides/custom-components-without-mdx):** allowlisted Web Components via `markdownInHtml` and `htmlWhitelist` with zero `eval`.
- **[Node.js, SSR & `rehype`](/guides/node-ssr-and-rehype):** synchronous `RenderHook` transforms, async post-processing, and SSR hydration escaping.
- **[Write a custom plugin](/guides/writing-a-custom-plugin):** block hooks, inline hooks, and dual-callable **Factory Plugins** with `id` overrides.
- **[Migrating to TinyMarkdown](/guides/migrating-to-tinymarkdown):** side-by-side moves from `marked`, `markdown-it`, and TinyMarkdown v1 to v2.

## Reference {#reference}

API contracts, option defaults, and syntax notes for every export across `tinymkdown`, `tinymkdown/presets`, and `tinymkdown/streaming`:

- **[Core API Reference](/reference/core):** `tinyMarkdown()`, `escapeHtml()`, `escapeAttr()`, `isSafeUrl()`, and core TypeScript types.
- **[Presets Reference](/reference/presets):** all 7 unified presets, module membership matrix, security posture, and deprecated v1.1 aliases.
- **[Streaming API Reference](/reference/streaming):** `createMarkdownStream()`, `completePartialMarkdown()`, and streaming options/types.
- **[Core Syntax & Security Modules](/reference/modules-core):** standard block, inline, HTML allowlist, entity-lite, and output-hardening plugins.
- **[Extension, CommonMark & Utility Modules](/reference/modules-extensions):** tables, inline extensions, docs extensions, code helpers, `htmlEntities`, and `commonmarkSpec()`.

For exact build-time bundle sizes, see the [live showcase Sizes & Parity panel](https://simoneast.github.io/TinyMarkdown/#stats). For canonical terms used across these docs, check [`GLOSSARY.md`](https://github.com/SimonEast/TinyMarkdown/blob/main/GLOSSARY.md) in the repository root.
