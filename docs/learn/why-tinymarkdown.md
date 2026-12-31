---
title: "Why TinyMarkdown?"
description: Three real problems with all-in-one Markdown parsers — bundle bloat, XSS defaults, and streaming flicker — and how TinyMarkdown solves them.
---

# Why TinyMarkdown?

If you just want a comment box, a chat bubble, or a live AI reply, most Markdown libraries hand you far more than you asked for: tens of kilobytes of syntax rules you'll never use, raw HTML turned on by default, and a parser that expects the entire message up front.

TinyMarkdown exists to fix those three problems without asking you to learn a plugin framework.

## 1. Bundle bloat: you pay for syntax you never turn on

Drop a traditional all-in-one Markdown library into a client app and you ship its whole parser (tables, footnotes, HTML entities, reference links, and smart quotes), even when your users only type `**bold**` and links.

TinyMarkdown flips that around. The **Core Engine** weighs under 1 KB after download compression (gzip). Every bit of Markdown syntax lives in a separate **Plugin** so your build tool drops anything you don't import (**tree-shaking**), instead of shipping a large all-in-one library.

## 2. XSS by default: safe rendering shouldn't be an afterthought {#xss-by-default}

Many parsers assume the author is you. Pass untrusted user text containing `<script>alert(1)</script>` or `[click](javascript:alert(1))` and you can end up with **XSS** (cross-site scripting — malicious code running in your user's browser) unless you add a separate HTML sanitizer and configure it right.

TinyMarkdown runs in **Safe Mode** by default:

- Raw HTML renders as escaped plain text (`&lt;script&gt;alert(1)&lt;/script&gt;`).
- Dangerous URL schemes (`javascript:`, `vbscript:`, `data:`, `file:`, and protocol-relative `//`) are blocked.
- Event handlers (`on*` attributes) and inline `style` attributes are stripped unless you explicitly opt in.

When you *do* need safe formatting HTML like `<kbd>` or `<details>`, you can opt in to `htmlWhitelist()`. And when you're rendering trusted repository READMEs, trusted-input presets like `gfm` and `vitepress` let raw HTML through on purpose.

## 3. Streaming flicker: AI output arrives one token at a time

Standard parsers were built for finished files. Feed them an AI / **LLM** (large language model) reply mid-sentence (like `Here is **bold`) and the raw asterisks flash on screen until the closing `**` arrives, while re-rendering the entire message on every token breaks text selection.

TinyMarkdown ships a separate zero-dependency **Streaming Buffer** at `tinymkdown/streaming`:

- `createMarkdownStream` (around 1 KB gzipped) splits incoming chunks into locked `committed` blocks and one live `active` tail block, so earlier paragraphs stay put while users highlight text.
- `completePartialMarkdown` (a few KB gzipped combined with `createMarkdownStream`) temporarily closes unclosed bold, inline code, links, and code fences during streaming so formatting doesn't jump around.

## At a glance

For exact build-time measurements, see the [live showcase Sizes & Parity panel](https://simoneast.github.io/TinyMarkdown/#stats):

| Metric | Value |
| :--- | :--- |
| **Core Engine** (`tinyMarkdown` + utils) | Under 1 KB gzipped |
| **Streaming** (`createMarkdownStream`) | Around 1 KB gzipped |
| **Streaming subpath combined** (with `completePartialMarkdown`) | A few KB gzipped |
| **Modular plugins** | **44** modules |
| **Presets** | **7** presets |
| **Runtime dependencies** | **0** |

::: details Why is `htmlEntities` opt-in?
Decoding all 2,125 HTML5 named **HTML entities** (codes like `&amp;` for `&` or `&copy;` for `©`) requires a lookup table many times larger than the **Core Engine**. Keeping it opt-in (alongside the compact `htmlEntitiesLite` subset) means apps that type symbols directly in UTF-8 don't pay for a giant table they don't need.
:::

## When to reach for something else

TinyMarkdown isn't the right tool for every job. You'll be happier elsewhere if you need:

- **Full AST plugin ecosystems (like `remark` / `unified`):** if your build pipeline already relies on dozens of existing remark plugins to rewrite Markdown syntax trees, stay with `remark`.
- **Executable JSX inside Markdown (MDX):** TinyMarkdown compiles Markdown to static HTML strings. It doesn't compile React/Vue components embedded inside documents.
- **Zero-configuration 100% CommonMark spec parity out of the box:** **CommonMark** is the standard specification for how Markdown should behave on tricky edge cases. TinyMarkdown's smaller presets trade rare CommonMark edge cases for bundle size. You *can* opt in to `commonmarkSpec({ allowRawHtml: true, allowAnyScheme: true, allowEntityInfoString: true })` + `htmlEntities` (for trusted input only) to reach **652 / 652 (100%)** parity, or `commonmarkSpec({ allowRawHtml: true })` + `htmlEntities` for **646 / 652 (99.1%)** with default URL and info-string security gates intact. If you always want full spec compliance without configuring plugins, an all-in-one CommonMark library is simpler.

Next, see how the **Core Engine** and individual plugins snap together: [Core Engine & Modular Plugins](/learn/core-and-plugins).
