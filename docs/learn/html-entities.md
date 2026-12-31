---
title: "HTML Entities: When You Need Them & Trade-Offs"
description: Learn why default TinyMarkdown leaves HTML entities escaped, when to add htmlEntities or htmlEntitiesLite, and the bundle-size and security trade-offs.
---

# HTML Entities: When You Need Them & Trade-Offs

If you feed `&copy; 2026 &mdash; &#x1F600;` into TinyMarkdown with default settings, you might expect `© 2026 — 😀`. Instead, you get literal text:

```
&copy; 2026 &mdash; &#x1F600;
```

Nothing is broken — and it surprises almost everyone the first time. Here's why it happens, why the browser doesn't fix it for you, and how to pick between `htmlEntitiesLite` and `htmlEntities`.

## Why browsers don't decode it for you

In Phase 4 of TinyMarkdown's pipeline, the **Core Engine** escapes `&` into `&amp;` on every unstashed character so raw HTML can't sneak through.

That means the browser never receives `&copy;`. It receives `&amp;copy;`, which tells the browser: *"display the literal characters `&`, `c`, `o`, `p`, `y`, `;`."*

## HTML Entity Decoder {#html-entity-decoder}

To turn HTML5 **named entities** (word codes like `&copy;` → `©`) and **numeric character references** (number codes like `&#x1F600;` → `😀`) into real characters, add an **HTML Entity Decoder** plugin:

- **`htmlEntitiesLite`** (around 1 KB gzipped) — decodes all numeric decimal/hex references (`&#35;`, `&#x1F600;`), 37 security/URL syntax entities (`&amp;`, `&colon;`, `&Tab;`, `&sol;`, `&quot;`, and more), and 43 everyday publishing entities (`&copy;`, `&mdash;`, `&nbsp;`, `&trade;`, arrows, fractions, currency). Those URL syntax entities matter for security: attackers sometimes encode `javascript:` links with `&colon;` or `&Tab;` to slip past simple URL checks, so decoding them first lets TinyMarkdown block the attack. Any other valid-syntax named entity (like `&eacute;`) passes through safely so the browser still renders it natively in body text.
- **`htmlEntities`** (several KB gzipped) — includes the complete official HTML5 entity list (the **WHATWG table** of all **2,125** named entities) alongside all numeric references.

## When you actually need one

You don't need entity decoding if your authors type UTF-8 characters directly (`©`, `—`, `😀`). Reach for `htmlEntitiesLite` or `htmlEntities` when you hit one of these three cases:

1. **Authoring workflows that rely on named entities** — writers or CMS exports producing `&mdash;`, `&nbsp;`, `&copy;`, `&trade;`, or math symbols instead of raw Unicode.
2. **Entities inside Markdown-parsed positions** — link URLs (`[site](https://example.com/?a=1&amp;b=2)`), link titles, image `alt` text, and reference definitions, where the parser itself must decode the entity before emitting HTML.
3. **CommonMark 0.31.2 conformance** — reaching `95.4%`–`100.0%` parity requires `htmlEntities` (decoupled on purpose so lighter apps don't pay for the table).

Watch what changes on the exact same input across no decoder, `htmlEntitiesLite`, and `htmlEntities`:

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

tinyMarkdown(inlineCode, codeBlocks, links)(sample).html();
// <p>Copyright &amp;copy; 2026 &amp;mdash; caf&amp;eacute; &amp;#x1F600; <code>&amp;copy;</code></p>

tinyMarkdown(inlineCode, codeBlocks, links, htmlEntitiesLite)(sample).html();
// <p>Copyright © 2026 — caf&eacute; 😀 <code>&amp;copy;</code></p>

tinyMarkdown(inlineCode, codeBlocks, links, htmlEntities)(sample).html();
// <p>Copyright © 2026 — café 😀 <code>&amp;copy;</code></p>
```

Notice the link URL difference too:

```ts
tinyMarkdown(links)('[site](https://example.com/?a=1&amp;b=2)').html();
// <p><a href="https://example.com/?a=1&amp;amp;b=2">site</a></p>

tinyMarkdown(links, htmlEntities)('[site](https://example.com/?a=1&amp;b=2)').html();
// <p><a href="https://example.com/?a=1&amp;b=2">site</a></p>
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
- URLs inside links and reference definitions are decoded *before* protocol allowlist validation runs, so `[click](&#106;avascript:alert(1))` is recognized as `javascript:` and unwrapped to plain text:

```ts
const parser = tinyMarkdown(links, htmlEntitiesLite);
parser('[click](&#106;avascript:alert(1)) &lt;script&gt;alert(1)&lt;/script&gt;').html();
// <p>click &lt;script&gt;alert(1)&lt;/script&gt;</p>
```

### 3. Code spans and code blocks are never decoded

Because `htmlEntities` and `htmlEntitiesLite` run in Phase 3 *after* `inlineCode` and `codeBlocks`, entities inside backticks stay literal. Writing `` `&copy;` `` emits `<code>&amp;copy;</code>`, so your browser displays `&copy;` rather than `©`.

## Try `htmlEntitiesLite` live

Edit the sample below to test numeric emoji codes, named entities like `&copy;` and `&mdash;`, and a backtick code span side by side:

<LiveMarkdownExample
  title="standard + htmlEntitiesLite"
  preset="standard"
  :modules="['htmlEntitiesLite']"
  :markdown="'Copyright &copy; 2026 &mdash; caf&eacute; &#x1F600;\n\nInside code: `&copy;` stays literal.\n\nLink: [query](https://example.com/?a=1&amp;b=2)'"
/>

Next: see how TinyMarkdown streams token-by-token LLM output without flicker in [LLM Streaming & Auto-Healing](/learn/streaming).
