---
title: "HTML Entities: When You Need Them & Trade-Offs"
description: Learn why default TinyMarkdown leaves HTML entities escaped, when to add htmlEntities or htmlEntitiesLite, and the bundle-size and security trade-offs.
---

# HTML Entities: When You Need Them & Trade-Offs

**TL;DR:** If your authors write HTML entities like `&copy;` or `&mdash;` (or import Markdown from a CMS that uses them), add `htmlEntitiesLite` (or `htmlEntities` for full HTML5 coverage). If your authors type Unicode characters directly (`©`, `—`, `😀`), you don't need an entity decoder — keep the default zero-extra-size setup.

## Why default TinyMarkdown prints literal `&copy;`

With default settings, TinyMarkdown escapes every `&` into `&amp;` in Phase 4 so raw HTML can never sneak through. Here is the difference between what you pass in, what `.html()` returns, and what the browser shows on screen:

- **Markdown input:** `&copy; 2026 &mdash; &#x1F600;`
- **HTML source:** `<p>&amp;copy; 2026 &amp;mdash; &amp;#x1F600;</p>`
- **Browser displays:** `&copy; 2026 &mdash; &#x1F600;`

Because the browser receives `&amp;copy;` instead of `&copy;`, it treats the ampersand as a literal character and prints the exact entity code on screen instead of `©`.

## Why TinyMarkdown encodes *every* `&`

A common question is: *why doesn't TinyMarkdown just encode spaced ` & ` and leave anything that looks like `&something;` alone?*

Because skipping `&...;` without decoding and validating it first creates security holes:

1. **Tag and `javascript:` link bypasses.** If a parser passed `&...;` straight through to the browser, an attacker could write:
   - **Markdown input:** `&#60;script&#62;alert(1)&#60;/script&#62;`
   - **What a naive skip emits:** `&#60;script&#62;alert(1)&#60;/script&#62;` (which slips past simple checks for `<script>`)
   - **What TinyMarkdown emits by default (HTML source):** `<p>&amp;#60;script&amp;#62;alert(1)&amp;#60;/script&amp;#62;</p>`
   - **Browser displays:** `&#60;script&#62;alert(1)&#60;/script&#62;` (harmless text)

   The same trick works in link URLs. With `[click](javascript&colon;alert(1))`, a naive parser that ignores `&colon;` lets an executable `javascript:` link sneak past a URL check, whereas TinyMarkdown blocks it by encoding `&` by default — or decoding and rejecting it when an entity decoder is enabled.

2. **Attribute-breaking quotes.** Inside HTML attributes such as `href="..."` or `title="..."`, an unescaped `&quot;` can close the attribute early and inject event handlers if downstream code double-decodes or re-inserts the string into another attribute context:
   - **Markdown input:** `[hi](https://example.com "a &quot; onclick=alert(1)")`
   - **HTML source (default):** `<p><a href="https://example.com" title="a &amp;quot; onclick=alert(1)">hi</a></p>`
   - **Browser displays:** link `hi` with tooltip text `a &quot; onclick=alert(1)`

When you opt into `htmlEntitiesLite` or `htmlEntities`, TinyMarkdown stays just as safe because it **decodes entities *before* URL protocol allowlist checks** and **immediately re-escapes `<`, `>`, and `"`** before outputting HTML.

## HTML Entity Decoder options {#html-entity-decoder}

To turn HTML5 **named entities** (word codes like `&copy;` → `©`) and **numeric character references** (number codes like `&#x1F600;` → `😀`) into real characters, add an **HTML Entity Decoder** plugin:

- **`htmlEntitiesLite`** (around 1 KB gzipped) — the smallest built-in decoder. It decodes all numeric decimal/hex references (`&#35;`, `&#x1F600;`), 37 security/URL syntax entities (`&amp;`, `&colon;`, `&Tab;`, `&sol;`, `&quot;`, and more), and 43 everyday publishing entities (`&copy;`, `&mdash;`, `&nbsp;`, `&trade;`, arrows, fractions, currency). Any other valid-syntax named entity (like `&eacute;`) passes through safely in body text so the browser still renders it natively.
- **`htmlEntities`** (several KB gzipped) — includes the complete official HTML5 entity list (the **WHATWG table** of all **2,125** named entities) alongside all numeric references.

::: tip Only need a handful of entities?
Today `htmlEntitiesLite` (80 curated entities) is the smallest built-in decoder. If you only want 3–5 specific entities such as `&copy;` and `&mdash;`, you can either use `htmlEntitiesLite` or write a tiny Phase-3 inline plugin — see [Writing a Custom Plugin](/guides/writing-a-custom-plugin). A built-in custom-subset option is also planned for a future release.
:::

## When you actually need one

You don't need entity decoding if your authors type UTF-8 characters directly (`©`, `—`, `😀`). Reach for `htmlEntitiesLite` or `htmlEntities` when you hit one of these three cases:

1. **Authoring workflows that rely on named entities** — writers or CMS exports producing `&mdash;`, `&nbsp;`, `&copy;`, `&trade;`, or math symbols instead of raw Unicode.
2. **Entities inside Markdown-parsed positions** — link URLs (`[site](https://example.com/?a=1&amp;b=2)`), link titles, image `alt` text, and reference definitions, where the parser itself must decode the entity before emitting HTML.
3. **CommonMark 0.31.2 conformance** — reaching `95.4%`–`100.0%` parity requires `htmlEntities` (decoupled on purpose so lighter apps don't pay for the table).

### Side-by-side comparison

**Markdown input:**

```md
Copyright &copy; 2026 &mdash; caf&eacute; &#x1F600; `&copy;`
```

```ts
import {
  tinyMarkdown,
  inlineCode,
  codeBlocks,
  links,
  htmlEntitiesLite,
  htmlEntities,
} from 'tinymkdown';

const sample = 'Copyright &copy; 2026 &mdash; caf&eacute; &#x1F600; `&copy;`';

// Default (no entity decoder)
tinyMarkdown(inlineCode, codeBlocks, links)(sample).html();
// HTML source:      <p>Copyright &amp;copy; 2026 &amp;mdash; caf&amp;eacute; &amp;#x1F600; <code>&amp;copy;</code></p>
// Browser displays: Copyright &copy; 2026 &mdash; caf&eacute; &#x1F600; &copy;

// htmlEntitiesLite (80 curated + all numeric + body pass-through)
tinyMarkdown(inlineCode, codeBlocks, links, htmlEntitiesLite)(sample).html();
// HTML source:      <p>Copyright © 2026 — caf&eacute; 😀 <code>&amp;copy;</code></p>
// Browser displays: Copyright © 2026 — café 😀 &copy;

// htmlEntities (all 2,125 HTML5 named + all numeric)
tinyMarkdown(inlineCode, codeBlocks, links, htmlEntities)(sample).html();
// HTML source:      <p>Copyright © 2026 — café 😀 <code>&amp;copy;</code></p>
// Browser displays: Copyright © 2026 — café 😀 &copy;
```

### Link URLs

**Markdown input:** `[site](https://example.com/?a=1&amp;b=2)`

```ts
tinyMarkdown(links)('[site](https://example.com/?a=1&amp;b=2)').html();
// HTML source:      <p><a href="https://example.com/?a=1&amp;amp;b=2">site</a></p>
// Browser displays: "site" linking to https://example.com/?a=1&amp;b=2

tinyMarkdown(links, htmlEntitiesLite)('[site](https://example.com/?a=1&amp;b=2)').html();
// HTML source:      <p><a href="https://example.com/?a=1&amp;b=2">site</a></p>
// Browser displays: "site" linking to https://example.com/?a=1&b=2

tinyMarkdown(links, htmlEntities)('[site](https://example.com/?a=1&amp;b=2)').html();
// HTML source:      <p><a href="https://example.com/?a=1&amp;b=2">site</a></p>
// Browser displays: "site" linking to https://example.com/?a=1&b=2
```

## The trade-offs: size, security, and code spans

### 1. Bundle size

| Plugin | Gzipped size | Named entities | Numeric entities |
| :--- | :--- | :--- | :--- |
| *(none)* | **Zero extra size** | Escaped as literal `&amp;...;` | Escaped as literal `&amp;#...;` |
| `htmlEntitiesLite` | **Around 1 KB gzipped** | 80 curated (passes others through in body text) | All decimal & hex |
| `htmlEntities` | **Several KB gzipped** | All 2,125 HTML5 named entities | All decimal & hex |

Full `htmlEntities` is many times larger than the sub-1 KB **Core Engine**. If you just want `&copy;`, `&mdash;`, `&nbsp;`, and emoji numeric codes, `htmlEntitiesLite` covers the common cases at a fraction of the size. See the [live showcase Sizes & Parity panel](https://simoneast.github.io/TinyMarkdown/#stats) for exact build-time measurements.

### 2. Security and escaping stay intact

Adding an **HTML Entity Decoder** does **not** weaken **Safe Mode**.

- Decoded `<`, `>`, and `"` characters are immediately re-escaped before hitting HTML output, so `&lt;script&gt;` renders as safe text, never a live tag.
- URLs inside links and reference definitions are decoded *before* protocol allowlist validation runs, so encoded `javascript:` URLs are caught and unwrapped to plain text:

**Markdown input:** `[click](javascript&colon;alert(1)) &#60;script&#62;alert(1)&#60;/script&#62;`

```ts
const parser = tinyMarkdown(links, htmlEntitiesLite);
parser('[click](javascript&colon;alert(1)) &#60;script&#62;alert(1)&#60;/script&#62;').html();
// HTML source:      <p>click &lt;script&gt;alert(1)&lt;/script&gt;</p>
// Browser displays: click <script>alert(1)</script>
```

The same protection applies to numeric decimal/hex tricks like `[click](&#106;avascript:alert(1)) &lt;script&gt;alert(1)&lt;/script&gt;`, which also outputs `<p>click &lt;script&gt;alert(1)&lt;/script&gt;</p>` and displays `click <script>alert(1)</script>`.

### 3. Code spans and code blocks are never decoded

Because `htmlEntities` and `htmlEntitiesLite` run in Phase 3 *after* `inlineCode` and `codeBlocks`, entities inside backticks stay literal:

- **Markdown input:** `` `&copy;` ``
- **HTML source:** `<p><code>&amp;copy;</code></p>`
- **Browser displays:** `&copy;` (literal code text, never `©`)

## Try `htmlEntitiesLite` live

Edit the sample below to test numeric emoji codes, named entities like `&copy;` and `&mdash;`, and a backtick code span side by side:

<LiveMarkdownExample
  title="standard + htmlEntitiesLite"
  preset="standard"
  :modules="['htmlEntitiesLite']"
  :markdown="'Copyright &copy; 2026 &mdash; caf&eacute; &#x1F600;\n\nInside code: `&copy;` stays literal.\n\nLink: [query](https://example.com/?a=1&amp;b=2)'"
/>

Next: see how TinyMarkdown streams token-by-token LLM output without flicker in [LLM Streaming & Auto-Healing](/learn/streaming).
