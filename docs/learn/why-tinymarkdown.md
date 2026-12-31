---
title: "Why TinyMarkdown?"
description: Three real problems with monolithic Markdown parsers — bundle bloat, XSS defaults, and streaming flicker — and how TinyMarkdown solves them.
---

# Why TinyMarkdown?

If you just want a comment box, a chat bubble, or a live AI reply, most Markdown libraries hand you far more than you asked for: tens of kilobytes of syntax rules you'll never use, raw HTML turned on by default, and a parser that expects the entire message up front.

TinyMarkdown exists to fix those three problems without asking you to learn a plugin framework.

## 1. Bundle bloat: you pay for syntax you never turn on

Drop a traditional all-in-one Markdown library into a client app and you ship its whole parser (tables, footnotes, HTML entities, reference links, and smart quotes), even when your users only type `**bold**` and links.

TinyMarkdown flips that around. The **Core Engine** weighs **982 bytes** gzipped (minified + gzipped). Every bit of Markdown syntax lives in a separate tree-shakable **Plugin**, so a chat input ships only the rules you import, not a `13–50+ KB` monolith.

## 2. XSS by default: safe rendering shouldn't be an afterthought {#xss-by-default}

Many parsers assume the author is you. Pass untrusted user text containing `<script>alert(1)</script>` or `[click](javascript:alert(1))` and you can end up injecting live JavaScript unless you bolt on a separate HTML sanitizer and configure it right.

TinyMarkdown runs in **Safe Mode** by default:

- Raw HTML renders as escaped plain text (`&lt;script&gt;alert(1)&lt;/script&gt;`).
- Dangerous URL schemes (`javascript:`, `vbscript:`, `data:`, `file:`, and protocol-relative `//`) are blocked.
- Event handlers (`on*` attributes) and inline `style` attributes are stripped unless you explicitly opt in.

When you *do* need safe formatting HTML like `<kbd>` or `<details>`, you can opt in to `htmlWhitelist()`. And when you're rendering trusted repository READMEs, trusted-input presets like `gfm` and `vitepress` let raw HTML through on purpose.

## 3. Streaming flicker: AI output arrives one token at a time

Standard parsers were built for finished files. Feed them an LLM reply mid-sentence (like `Here is **bold`) and the raw asterisks flash on screen until the closing `**` arrives, while re-rendering the entire message on every token breaks text selection.

TinyMarkdown ships a separate zero-dependency **Streaming Buffer** at `tinymkdown/streaming`:

- `createMarkdownStream` (**1,008 bytes** gzipped) splits incoming chunks into locked `committed` blocks and one live `active` tail block, so earlier paragraphs stay put while users highlight text.
- `completePartialMarkdown` (**4.38 KB** gzipped combined with `createMarkdownStream`) temporarily closes unclosed bold, inline code, links, and code fences during streaming so formatting doesn't jump around.

## At a glance

Every number below is measured on the minified + gzipped library build:

| Metric | Value |
| :--- | :--- |
| **Core Engine** (`tinyMarkdown` + utils) | **982 bytes** gzipped |
| **Streaming** (`createMarkdownStream`) | **1,008 bytes** gzipped |
| **Streaming subpath combined** (with `completePartialMarkdown`) | **4.38 KB** gzipped |
| **Presets bundle** (all 7 presets combined, pre-tree-shaking) | **25.16 KB** gzipped |
| **Full library** (all 44 modules, incl. opt-in `htmlEntities`) | **50.72 KB** gzipped |
| **Modular plugins** | **44** modules |
| **Presets** | **7** presets |
| **Runtime dependencies** | **0** |

::: details Why is `htmlEntities` opt-in?
Decoding all 2,125 HTML5 named entities (like `&amp;` or `&copy;`) requires a lookup table that weighs **7.67 KB** gzipped — nearly eight times the size of the **Core Engine**. Keeping it opt-in (alongside the lighter `htmlEntitiesLite` at **1,056 bytes** gzipped) means apps that rely on UTF-8 and browser entity rendering don't pay for a giant table they don't need.
:::

## When to reach for something else

TinyMarkdown isn't the right tool for every job. You'll be happier elsewhere if you need:

- **Full AST plugin ecosystems (like `remark` / `unified`):** if your build pipeline already relies on dozens of existing remark plugins to rewrite Markdown syntax trees, stay with `remark`.
- **Executable JSX inside Markdown (MDX):** TinyMarkdown compiles Markdown to static HTML strings. It doesn't compile React/Vue components embedded inside documents.
- **Zero-configuration 100% CommonMark spec parity out of the box:** TinyMarkdown's smaller presets trade rare CommonMark edge cases for bundle size. You *can* opt in to `commonmarkSpec({ allowRawHtml: true, allowAnyScheme: true, allowEntityInfoString: true })` + `htmlEntities` (for trusted input only) to reach **652 / 652 (100%)** parity, or `commonmarkSpec({ allowRawHtml: true })` + `htmlEntities` for **646 / 652 (99.1%)** with default URL and info-string security gates intact. If you always want full spec compliance without configuring plugins, a monolithic CommonMark library is simpler.

Next, see how the **Core Engine** and individual plugins snap together: [Core Engine & Modular Plugins](/learn/core-and-plugins).
