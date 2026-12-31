---
title: "Quick Start: LLM & Chat Streaming"
description: Render token-by-token AI Markdown output without flicker using tinymkdown/streaming.
---

# Quick Start: LLM & Chat Streaming

Stream partial LLM or chat chunks into HTML without flicker or jumping text selection using `createMarkdownStream` and `completePartialMarkdown` from `tinymkdown/streaming`.

## Prerequisites

- **Node.js `>= 18`** and a project with `tinymkdown` installed (`npm install tinymkdown`).
- Any parser instance to pass into the stream (for example, `gfmSafe` from `tinymkdown/presets` or a custom `tinyMarkdown(...)` instance).

## 1. Import the streaming helpers

Import `createMarkdownStream` and `completePartialMarkdown` from the dedicated `tinymkdown/streaming` subpath:

```ts
import { gfmSafe } from 'tinymkdown/presets';
import { createMarkdownStream, completePartialMarkdown } from 'tinymkdown/streaming';
```

`tinymkdown/streaming` has zero dependency on the **Core Engine**. You can tree-shake `createMarkdownStream` (around 1 KB gzipped) by itself, or include `completePartialMarkdown` (a few KB gzipped combined) to auto-heal unclosed inline formatting while chunks are still arriving. See the [live showcase Sizes & Parity panel](https://simoneast.github.io/TinyMarkdown/#stats) for exact build-time numbers.

## 2. Feed chunks and flush at the end

Pass your parser as the first argument, and pass `{ heal: completePartialMarkdown }` as the second argument so half-finished `**bold`, `` `code ``, or `[link](https://ex` tokens render cleanly mid-stream:

```ts
import { gfmSafe } from 'tinymkdown/presets';
import { createMarkdownStream, completePartialMarkdown } from 'tinymkdown/streaming';

const stream = createMarkdownStream(gfmSafe, { heal: completePartialMarkdown });

stream.append('Here is **bold');
stream.html();
// <p>Here is <strong>bold</strong></p>

stream.append(' text** and `code');
stream.html();
// <p>Here is <strong>bold text</strong> and <code>code</code></p>

stream.append('`.\n\nDone!');
const finalHtml = stream.flush();
// <p>Here is <strong>bold text</strong> and <code>code</code>.</p>
// <p>Done!</p>
```

For longer responses, call `stream.blocks()` instead of `stream.html()`. It returns `{ committed, active }`: append newly finalized strings in `committed` as permanent DOM nodes, and update only the trailing `active` node so users can highlight and copy earlier paragraphs without losing their selection.

```ts
const { committed, active } = stream.blocks();
```

When mounting the output in a browser, keep the `committed` HTML nodes untouched and only update the `active` tail element (using `innerHTML` in vanilla JS, or `dangerouslySetInnerHTML` on a single tail `<div>` in React). For a complete `fetch()` + React example, see [LLM & AI streaming chat](/guides/llm-streaming-chat).

## 3. Watch live auto-healing

Click **Play** (or **Step**) to see how `createMarkdownStream` heals unclosed bold text, links, and code fences chunk by chunk:

<LiveStreamExample
  title="Streaming LLM response with auto-healing"
  preset="gfmSafe"
  :chunk-size="5"
  :interval-ms="55"
  :markdown="'Here is **bold text** and `inline code`.\n\nCheck [the guide](https://example.com) for details:\n\n```js\nconsole.log(42);\n```'"
/>

::: tip Always flush at stream end and reset between messages
- **Call `stream.flush()`** when the response finishes. It commits the trailing block *without* running `heal` and resolves any late reference links (`[id]:`) or footnotes (`[^id]:`). Calling `flush()` twice in a row with no new chunks is safe.
- **Call `stream.reset()`** before reusing the same stream instance for the next chat message so leftover text and fence state are cleared.
:::

## Next steps

- Learn why TinyMarkdown splits parsing and streaming into separate zero-dependency pieces: [Why TinyMarkdown?](/learn/why-tinymarkdown).
- Choose the right **Safe Mode** preset for untrusted AI output: [Presets & Overriding Options](/learn/presets-and-options).
