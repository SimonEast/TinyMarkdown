---
title: "How the 6-Phase Pipeline & IR Work"
description: Understand TinyMarkdown's 6-phase parsing pipeline, IR tuples, and sentinel stashing — and why this flat design keeps the Core Engine under 1 KB gzipped and blocks cross-plugin XSS.
---

# How the 6-Phase Pipeline & IR Work

Running a handful of regexes one after another on raw Markdown sounds simple — until one plugin breaks another. A `bold` rule turns `**not bold**` inside backticks into `<strong>not bold</strong>`. A `links` rule mangles a raw HTML attribute. A quote-handling plugin breaks out of an `href` and opens an XSS hole.

TinyMarkdown avoids those collisions with a strict **6-phase pipeline** that separates *structure* (**IR Tuples**), *protected spans* (**Sentinel Stashes**), and *HTML escaping*.

## The 6-phase pipeline

Every call to your parser runs input through the same six phases in order, from raw Markdown text to final HTML:

<div class="tmd-diagram-wrap">
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 820 268" width="100%" role="img" aria-label="TinyMarkdown 6-phase parsing pipeline from pre-processing through block IR, pre-escape inline stashing, HTML escaping, post-escape inline formatting, and unstash with render hooks">
  <defs>
    <marker id="tmd-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--vp-c-text-3, #6b7280)"/>
    </marker>
  </defs>

  <!-- Row 1: Phases 1, 2, 3 -->
  <rect x="16" y="18" width="236" height="92" rx="10" fill="var(--vp-c-bg-soft, #f6f6f7)" stroke="var(--vp-c-divider, #d1d5db)" stroke-width="1.5"/>
  <text x="32" y="42" font-size="11" font-weight="700" fill="var(--vp-c-brand-1, #3451b2)" font-family="ui-sans-serif, system-ui, sans-serif">PHASE 1 · PRE-PROCESS</text>
  <text x="32" y="64" font-size="13" font-weight="600" fill="var(--vp-c-text-1, #1f2937)" font-family="ui-sans-serif, system-ui, sans-serif">Clean raw input</text>
  <text x="32" y="84" font-size="11.5" fill="var(--vp-c-text-2, #4b5563)" font-family="ui-sans-serif, system-ui, sans-serif">Normalize \r\n, strip user \u001A,</text>
  <text x="32" y="100" font-size="11.5" fill="var(--vp-c-text-2, #4b5563)" font-family="ui-sans-serif, system-ui, sans-serif">trim outer blank lines</text>

  <line x1="252" y1="64" x2="288" y2="64" stroke="var(--vp-c-text-3, #6b7280)" stroke-width="1.6" marker-end="url(#tmd-arrow)"/>

  <rect x="292" y="18" width="236" height="92" rx="10" fill="var(--vp-c-bg-soft, #f6f6f7)" stroke="var(--vp-c-divider, #d1d5db)" stroke-width="1.5"/>
  <text x="308" y="42" font-size="11" font-weight="700" fill="var(--vp-c-brand-1, #3451b2)" font-family="ui-sans-serif, system-ui, sans-serif">PHASE 2 · BLOCK PARSING</text>
  <text x="308" y="64" font-size="13" font-weight="600" fill="var(--vp-c-text-1, #1f2937)" font-family="ui-sans-serif, system-ui, sans-serif">Emit flat IR Tuples</text>
  <text x="308" y="84" font-size="11.5" fill="var(--vp-c-text-2, #4b5563)" font-family="ui-sans-serif, system-ui, sans-serif">[tag, content, attrs?] nodes</text>
  <text x="308" y="100" font-size="11.5" fill="var(--vp-c-text-2, #4b5563)" font-family="ui-sans-serif, system-ui, sans-serif">headings, lists, tables, code</text>

  <line x1="528" y1="64" x2="564" y2="64" stroke="var(--vp-c-text-3, #6b7280)" stroke-width="1.6" marker-end="url(#tmd-arrow)"/>

  <rect x="568" y="18" width="236" height="92" rx="10" fill="var(--vp-c-bg-soft, #f6f6f7)" stroke="var(--vp-c-divider, #d1d5db)" stroke-width="1.5"/>
  <text x="584" y="42" font-size="11" font-weight="700" fill="var(--vp-c-brand-1, #3451b2)" font-family="ui-sans-serif, system-ui, sans-serif">PHASE 3 · PRE-ESCAPE INLINE</text>
  <text x="584" y="64" font-size="13" font-weight="600" fill="var(--vp-c-text-1, #1f2937)" font-family="ui-sans-serif, system-ui, sans-serif">Stash protected spans</text>
  <text x="584" y="84" font-size="11.5" fill="var(--vp-c-text-2, #4b5563)" font-family="ui-sans-serif, system-ui, sans-serif">inlineCode, htmlWhitelist,</text>
  <text x="584" y="100" font-size="11.5" fill="var(--vp-c-text-2, #4b5563)" font-family="ui-sans-serif, system-ui, sans-serif">autolink, entities, escapes</text>

  <!-- Connector from Phase 3 down to Phase 4 -->
  <path d="M 686 110 L 686 134 L 134 134 L 134 154" fill="none" stroke="var(--vp-c-text-3, #6b7280)" stroke-width="1.6" stroke-dasharray="5 4" marker-end="url(#tmd-arrow)"/>

  <!-- Row 2: Phases 4, 5, 6 -->
  <rect x="16" y="158" width="236" height="92" rx="10" fill="var(--vp-c-bg-soft, #f6f6f7)" stroke="var(--vp-c-warning-1, #d97706)" stroke-width="1.8"/>
  <text x="32" y="182" font-size="11" font-weight="700" fill="var(--vp-c-warning-1, #b45309)" font-family="ui-sans-serif, system-ui, sans-serif">PHASE 4 · HTML ESCAPING</text>
  <text x="32" y="204" font-size="13" font-weight="600" fill="var(--vp-c-text-1, #1f2937)" font-family="ui-sans-serif, system-ui, sans-serif">Safe Mode boundary</text>
  <text x="32" y="224" font-size="11.5" fill="var(--vp-c-text-2, #4b5563)" font-family="ui-sans-serif, system-ui, sans-serif">Escape &amp;, &lt;, &gt; on all</text>
  <text x="32" y="240" font-size="11.5" fill="var(--vp-c-text-2, #4b5563)" font-family="ui-sans-serif, system-ui, sans-serif">unstashed text content</text>

  <line x1="252" y1="204" x2="288" y2="204" stroke="var(--vp-c-text-3, #6b7280)" stroke-width="1.6" marker-end="url(#tmd-arrow)"/>

  <rect x="292" y="158" width="236" height="92" rx="10" fill="var(--vp-c-bg-soft, #f6f6f7)" stroke="var(--vp-c-divider, #d1d5db)" stroke-width="1.5"/>
  <text x="308" y="182" font-size="11" font-weight="700" fill="var(--vp-c-brand-1, #3451b2)" font-family="ui-sans-serif, system-ui, sans-serif">PHASE 5 · POST-ESCAPE INLINE</text>
  <text x="308" y="204" font-size="13" font-weight="600" fill="var(--vp-c-text-1, #1f2937)" font-family="ui-sans-serif, system-ui, sans-serif">Format remaining text</text>
  <text x="308" y="224" font-size="11.5" fill="var(--vp-c-text-2, #4b5563)" font-family="ui-sans-serif, system-ui, sans-serif">bold, italics, links, images,</text>
  <text x="308" y="240" font-size="11.5" fill="var(--vp-c-text-2, #4b5563)" font-family="ui-sans-serif, system-ui, sans-serif">brs, typography, footnotes</text>

  <line x1="528" y1="204" x2="564" y2="204" stroke="var(--vp-c-text-3, #6b7280)" stroke-width="1.6" marker-end="url(#tmd-arrow)"/>

  <rect x="568" y="158" width="236" height="92" rx="10" fill="var(--vp-c-bg-soft, #f6f6f7)" stroke="var(--vp-c-divider, #d1d5db)" stroke-width="1.5"/>
  <text x="584" y="182" font-size="11" font-weight="700" fill="var(--vp-c-brand-1, #3451b2)" font-family="ui-sans-serif, system-ui, sans-serif">PHASE 6 · UNSTASH &amp; RENDER</text>
  <text x="584" y="204" font-size="13" font-weight="600" fill="var(--vp-c-text-1, #1f2937)" font-family="ui-sans-serif, system-ui, sans-serif">Restore &amp; post-process</text>
  <text x="584" y="224" font-size="11.5" fill="var(--vp-c-text-2, #4b5563)" font-family="ui-sans-serif, system-ui, sans-serif">Swap sentinels back, run</text>
  <text x="584" y="240" font-size="11.5" fill="var(--vp-c-text-2, #4b5563)" font-family="ui-sans-serif, system-ui, sans-serif">headingIds, toc, safeOutput</text>
</svg>
</div>

Think of the pipeline like a print shop with a sealed locker. Everything that shouldn't be touched by later rules (inline code, escaped characters, allowlisted HTML tags) gets dropped into the locker in Phase 3 with a numbered claim ticket. Phase 4 washes every remaining character through HTML escaping. Phase 5 formats what's left. Phase 6 opens the locker, puts the protected pieces back, and runs final render hooks like `safeOutput`.

## IR Tuple {#ir-tuple}

Instead of building a heavy object-per-node AST, the **Core Engine** represents parsed blocks as compact arrays called **IR Tuples**: `[tag, content, attrs?]`.

- `tag` is the HTML element name (like `'p'`, `'h1'`, `'blockquote'`, or `'pre'`).
- `content` is the block's text string (ready for inline parsing in Phases 3–5).
- `attrs` is an optional object of element attributes (or omitted/`null` when there are none).

A flat tuple array gives extensions like `tables`, `taskLists`, and `footnotes` a clean place to inspect or reshape blocks — without the memory overhead or class boilerplate of a full AST. That's a major reason the **Core Engine** stays under 1 KB gzipped (see the [live showcase Sizes & Parity panel](https://simoneast.github.io/TinyMarkdown/#stats)).

## Sentinel Stash {#sentinel-stash}

A **Sentinel Stash** is that numbered claim ticket: `\u001A<id>\u001A` (an invisible placeholder character, ASCII `SUB`, that normal text never uses).

Two rules keep it airtight:

1. **Phase 1 strips every literal `\u001A` from user input** before any plugin runs. Nobody can type a fake claim ticket to pull another plugin's protected HTML out of the locker.
2. **Phase 3 stashes protected spans before Phase 4 escapes the rest.** When `inlineCode` sees `` `**not bold**` ``, it renders `<code>**not bold**</code>`, stores it in the stash, and leaves `\u001A0\u001A` behind. Phase 5's `bold` rule only sees `\u001A0\u001A` — so it never touches the code span.

This example runs `bold` and `inlineCode` on one sentence and prints both the `.ir` array (before Phase 6 unstashes) and the final `.html()` output:

```ts
import { tinyMarkdown, bold, inlineCode } from 'tinymkdown';

const render = tinyMarkdown(bold, inlineCode);
const result = render('Hello **world** with `**not bold**`');

console.log(result.ir);
// [["p","Hello <strong>world</strong> with \u001a0\u001a",null]]

console.log(result.html());
// <p>Hello <strong>world</strong> with <code>**not bold**</code></p>
```

Notice the `\u001a0\u001a` sitting inside `result.ir` while `<strong>world</strong>` is already formatted. In Phase 6, TinyMarkdown replaces `\u001a0\u001a` with the original `<code>**not bold**</code>`.

## Why Phase 4 prevents cross-plugin XSS automatically

Without a central escaping phase, every single plugin author has to remember to escape raw `<script>` tags and quotes. One forgotten plugin breaks the entire parser.

In TinyMarkdown, Phase 4 runs once inside the **Core Engine** on *every* unstashed character (`&`, `<`, `>`). Unless a plugin explicitly runs in Phase 3 and stashes trusted or allowlisted HTML (like `htmlWhitelist` or `htmlUnrestricted`), raw markup never survives past Phase 4:

```ts
import { tinyMarkdown } from 'tinymkdown';

const core = tinyMarkdown();
core('<script>alert(1)</script>').html();
// <p>&lt;script&gt;alert(1)&lt;/script&gt;</p>
```

::: details Inspecting `.ir` directly in your code
The return value of every parser call (`render(markdown)`) exposes three members:

- `result.html()`: runs Phase 6 unstash and render hooks, returning the final HTML string.
- `result.toString()`: alias for `result.html()`.
- `result.ir`: the array of **IR Tuples** emitted after block and inline processing (read-only snapshot; stashed spans still hold `\u001A<id>\u001A` markers).

You can inspect `result.ir` when writing custom plugins or debugging why a block rule captured a line differently than expected.
:::

Now that you've seen how the **Core Engine** separates structure, protection, and escaping, check how TinyMarkdown handles strict CommonMark parsing on the next page: [CommonMark Parity: Modular vs. Spec Mode](/learn/commonmark-parity).
