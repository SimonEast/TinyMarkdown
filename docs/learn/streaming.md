---
title: "LLM Streaming & Auto-Healing"
description: Render token-by-token AI responses smoothly with createMarkdownStream and completePartialMarkdown — without flicker, lost text selection, or quadratic re-parsing.
---

# LLM Streaming & Auto-Healing

Streaming an LLM response token by token breaks naive Markdown rendering in two ways. First, re-parsing the entire message on every new chunk gets slower as the answer grows and wipes out the user's text selection. Second, half-finished tokens like `**bo` or `[docs](https://ex` flash ugly raw punctuation until the closing characters arrive.

TinyMarkdown solves both from a standalone subpath, `tinymkdown/streaming`, with zero dependency on the **Core Engine** (around 1 KB gzipped for `createMarkdownStream` alone, or a few KB combined with `completePartialMarkdown` — see the [live showcase Sizes & Parity panel](https://simoneast.github.io/TinyMarkdown/#stats)).

## Streaming Buffer {#streaming-buffer}

A **Streaming Buffer** (returned by `createMarkdownStream()`) splits incoming chunks into two buckets:

- **`committed`** — finished top-level blocks (like a completed heading or paragraph). They're parsed once and locked in place, so earlier DOM nodes never flicker or lose text selection.
- **`active`** — the single trailing block still receiving tokens. Only this tiny tail is re-parsed as chunks arrive, keeping work per token steady as the message grows.

```ts
import { gfmSafe } from 'tinymkdown/presets';
import { createMarkdownStream, completePartialMarkdown } from 'tinymkdown/streaming';

const stream = createMarkdownStream(gfmSafe, {
  heal: completePartialMarkdown,
});

stream.append('# Title\n\nFirst para.\n\nWriting **bo');

console.log(stream.blocks());
// {
//   committed: ["<h1>Title</h1>"],
//   active: "<p>First para.</p>\n<p>Writing <strong>bo</strong></p>"
// }

stream.append('ld** now.');
console.log(stream.flush());
// <h1>Title</h1>
// <p>First para.</p>
// <p>Writing <strong>bold</strong> now.</p>
```

When the stream finishes, `flush()` commits the remaining text *without* applying `heal` so intentionally unclosed markers stay honest, and clears `active` to `""`.

## Auto-healing with `completePartialMarkdown()`

Passing `heal: completePartialMarkdown` closes or hides half-typed syntax on the `active` block during live streaming:

```ts
import { completePartialMarkdown } from 'tinymkdown/streaming';

completePartialMarkdown('Hello **wor');
// "Hello **wor**"

completePartialMarkdown('See [docs](https://ex');
// "See docs"

completePartialMarkdown('See [docs](https://ex', { incompleteLinks: 'strip' });
// "See "
```

Key options on `completePartialMarkdown(markdown, options?)`:

| Option | Default | What it does |
| :--- | :--- | :--- |
| `inlineCode` | `true` | Auto-closes unclosed inline code spans (`` ` ``, ``` `` ```) |
| `emphasis` | `true` | Auto-closes unclosed `**`, `__`, `*`, `_`, and `***` markers |
| `strikethrough` | `true` | Auto-closes unclosed `~~` markers |
| `incompleteLinks` | `'text'` *(via `links: true`)* | `'text'` unwraps `[label](url` to `label`; `'strip'` holds it back until closing `)`; `'keep'` leaves it untouched |
| `incompleteHtml` | `true` | Strips trailing raw HTML fragments (`<scr`, `<a href="...`) instead of closing them with `>` |
| `stripTrailing` | `false` | Strips bare EOF tokens that flash mid-stream (lone `<`, partial entities `&amp`, partial emoji `:smi`, lone `\`, unclosed `[text][ref`) and defaults the five block options below to `'strip'` |
| `incompleteTables` | `'strip'` when `stripTrailing: true`, else `'keep'` | Holds back an incomplete pipe table header + partial separator row |
| `incompleteHeadings` | `'strip'` when `stripTrailing: true`, else `'keep'` | Strips bare trailing `#`, `##`, `###` markers with no heading text yet |
| `incompleteTaskLists` | `'strip'` when `stripTrailing: true`, else `'keep'` | Holds back partial checkbox prefixes (`- [`, `- [x`) until `]` arrives |
| `incompleteAlerts` | `'strip'` when `stripTrailing: true`, else `'keep'` | Holds back partial `> [!NOTE` alert and `:::` container markers |
| `incompleteSetext` | `'strip'` when `stripTrailing: true`, else `'keep'` | Holds back trailing `-`/`=` lines under paragraphs so headings don't flip mid-line |
| `mark` | `false` | Auto-closes unclosed `==mark` highlights |
| `math` | `false` | Auto-closes unclosed `$...$` and `$$...$$` math delimiters |

Note that `completePartialMarkdown()` leaves unclosed fenced code blocks open (`"```js\nconst x = 1;"`) because TinyMarkdown's fence parser already handles open trailing fences cleanly during streaming.

## Try streaming live

Press **Play** or **Step** below, then toggle **Auto-heal** off and replay to feel the difference on partial `**bold**`, `` `code` ``, and `[links](...)`:

<LiveStreamExample
  title="Streaming Buffer with auto-heal"
  preset="gfmSafe"
  :markdown="'# Release Notes\n\nStreaming renders **smoothly** with `createMarkdownStream()`.\n\nRead the [documentation](https://example.com/docs) for details.'"
  :chunk-size="3"
  :interval-ms="55"
/>

::: details Edge case: late-arriving `[id]:` reference links and `[^1]:` footnotes
In Markdown, a reference link definition (`[docs]: https://example.com`) or footnote definition (`[^1]: note`) can appear at the very bottom of a response. Rather than re-rendering the whole document on every single chunk, `createMarkdownStream` sets an internal dirty flag and performs one clean full-document pass on `flush()` to wire those late definitions into place.
:::

::: details Edge case: bounding stream memory on servers
Because `createMarkdownStream` retains the raw buffer in case a late definition arrives, enforce a maximum byte or chunk limit per stream on server routes. When a client disconnects or aborts early, call `reset()` or `flush()` so abandoned streams don't stay pinned in memory.
:::

Next: review TinyMarkdown's full security posture and server-side guardrails in [Security & Threat Models](/learn/security).
