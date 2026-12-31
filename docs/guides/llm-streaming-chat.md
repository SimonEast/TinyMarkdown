---
title: Build a Flicker-Free AI / LLM Streaming Chat
description: Stream Markdown chunks from fetch() ReadableStream or SSE endpoints into the DOM without re-parsing completed blocks or flashing raw syntax.
---

# Build a Flicker-Free AI / LLM Streaming Chat

Stream Markdown chunks from a browser `fetch()` `ReadableStream` (data arriving piece by piece) or Server-Sent Events (SSE, a one-way live HTTP event stream) endpoint into the DOM without flashing raw `**bold` or `[link](https://` syntax — and without breaking text selection on paragraphs that have already finished.

## Prerequisites

- **Node.js `>= 18`** or a modern browser with `fetch()` and `ReadableStream`.
- `tinymkdown` installed (`npm install tinymkdown`).
- Background on how the **Streaming Buffer** splits committed and active blocks: [LLM Streaming & Auto-Healing](/learn/streaming) and [Security & Threat Models](/learn/security).

## 1. Create a Streaming Buffer with auto-healing

Import `createMarkdownStream` and `completePartialMarkdown` from `tinymkdown/streaming`, then wrap any **Safe Mode** parser (like `gfmSafe`):

```ts
import { gfmSafe } from 'tinymkdown/presets';
import { createMarkdownStream, completePartialMarkdown } from 'tinymkdown/streaming';

const stream = createMarkdownStream(gfmSafe, {
  heal: (text) =>
    completePartialMarkdown(text, {
      stripTrailing: true,
      incompleteLinks: 'strip',
    }),
});
```

Passing `completePartialMarkdown` through the `heal` option keeps `createMarkdownStream` independently tree-shakable. Here are the options you'll tune most often for chat UIs:

| Option | Default | Effect during streaming |
| --- | --- | --- |
| `inlineCode` | `true` | Auto-closes unclosed `` ` `` spans |
| `emphasis` | `true` | Auto-closes `**`, `__`, `*`, `_`, `***` |
| `strikethrough` | `true` | Auto-closes `~~` spans |
| `incompleteLinks` | `'text'` (when `links: true`) | `'text'` shows label only, `'strip'` holds back partial links until `)` arrives, `'keep'` leaves raw syntax |
| `incompleteHtml` | `true` | Strips trailing incomplete HTML tags (`<scr`, `<a href="..."`) instead of auto-closing `>` |
| `stripTrailing` | `false` | Strips bare trailing openers (`#`, `*`, `:smi`, `&amp`, partial table headers, partial alerts/containers, partial task checkboxes, partial underline-style "setext" heading lines) |
| `math` | `false` | Opt-in auto-closing for unclosed `$$...$$` and `$...$` math (off by default to avoid currency `$` collisions) |

## 2. Inspect `committed` vs `active` blocks

Call `stream.blocks()` after each chunk instead of replacing the entire message container with `stream.html()`. Append newly finalized strings in `committed` once as stable DOM nodes, and update only the trailing `active` node:

```ts
stream.append('# Summary\n\nChecking **bold');
stream.blocks();
// {
//   committed: [],
//   active: '<h1>Summary</h1>\n<p>Checking <strong>bold</strong></p>'
// }

stream.append('** and [the guide](https://ex');
stream.blocks();
// {
//   committed: [],
//   active: '<h1>Summary</h1>\n<p>Checking <strong>bold</strong> and</p>'
// }

stream.append('ample.com) `code');
stream.blocks();
// {
//   committed: [],
//   active: '<h1>Summary</h1>\n<p>Checking <strong>bold</strong> and <a href="https://example.com">the guide</a> <code>code</code></p>'
// }

stream.flush();
// '<h1>Summary</h1>\n<p>Checking <strong>bold</strong> and <a href="https://example.com">the guide</a> `code</p>'
```

Notice two details from that run:

- With `incompleteLinks: 'strip'`, `[the guide](https://ex` stays hidden until the closing `)` arrives, avoiding a flash of unlinked text or partial URLs.
- Calling `stream.flush()` at stream end skips `heal`. Because the backtick before `code` never closed, `flush()` emits literal `` `code `` instead of pretending it was a complete code span.

A block only moves into `committed` once a complete blank line is followed by at least one newline-terminated (`\n`) line of the next block. Because none of the chunks above end with `\n` after `Checking **bold`, `# Summary` stays in `active` until a later line finishes (or `flush()` runs). That guarantees lists, indented code blocks, and multi-paragraph footnotes never split mid-block.

## 3. Wire a `fetch()` `ReadableStream` loop with abort support

Use an `AbortController` so users can cancel a generation cleanly, flush on completion, and call `stream.reset()` before starting the next message:

```ts
import { gfmSafe } from 'tinymkdown/presets';
import { createMarkdownStream, completePartialMarkdown } from 'tinymkdown/streaming';

const MAX_STREAM_BYTES = 256 * 1024;

export async function renderStreamingReply(
  url: string,
  container: HTMLElement,
  signal: AbortSignal,
): Promise<void> {
  const stream = createMarkdownStream(gfmSafe, {
    heal: (text) => completePartialMarkdown(text, { stripTrailing: true }),
  });

  const committedNodes: HTMLElement[] = [];
  const activeNode = document.createElement('div');
  container.replaceChildren(activeNode);

  const syncDom = (committed: readonly string[], active: string) => {
    // Late [id]: or [^id]: definitions can replace `committed` with a shorter single-element array.
    if (committed.length < committedNodes.length) {
      committedNodes.length = 0;
      container.replaceChildren(activeNode);
    }
    for (let i = committedNodes.length; i < committed.length; i++) {
      const node = document.createElement('div');
      node.innerHTML = committed[i];
      container.insertBefore(node, activeNode);
      committedNodes.push(node);
    }
    activeNode.innerHTML = active;
  };

  try {
    const response = await fetch(url, { signal });
    if (!response.body) return;

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let totalBytes = 0;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_STREAM_BYTES) {
        await reader.cancel('Stream byte limit exceeded');
        break;
      }
      stream.append(decoder.decode(value, { stream: true }));
      const { committed, active } = stream.blocks();
      syncDom(committed, active);
    }

    stream.append(decoder.decode());
    stream.flush();
    const { committed, active } = stream.blocks();
    syncDom(committed, active);
  } finally {
    stream.reset();
  }
}
```

## Watch it stream live

Click **Play** or **Step**, then toggle **Auto-heal** off and replay to compare raw syntax flicker against healed streaming output:

<LiveStreamExample
  title="AI streaming response with headings, links, and fenced code"
  preset="gfmSafe"
  :chunk-size="5"
  :interval-ms="50"
  :markdown="'## Deploy steps\n\nRun **npm run build** and check `dist/index.js`.\n\nSee [the checklist](https://example.com/deploy) before shipping:\n\n```ts\nconsole.log(200);\n```'"
/>

## Edge cases & gotchas

- **Late `[id]:` reference definitions replace `committed`:** If a model writes `[the docs][1]` early and defines `[1]: https://example.com` at the very bottom, `flush()` re-renders the whole document so the link resolves:

```ts
import { gfmSafe } from 'tinymkdown/presets';
import { createMarkdownStream, completePartialMarkdown } from 'tinymkdown/streaming';

const refStream = createMarkdownStream(gfmSafe, { heal: completePartialMarkdown });
refStream.append('Read [the docs][1].\n\nSecond paragraph.');
refStream.blocks();
// { committed: [], active: '<p>Read [the docs][1].</p>\n<p>Second paragraph.</p>' }

refStream.append('\n\n[1]: https://example.com');
refStream.flush();
// '<p>Read <a href="https://example.com">the docs</a>.</p>\n<p>Second paragraph.</p>'
```

  In your DOM sync function, handle the case where `committed.length` shrinks after `flush()` (as `syncDom` above does by clearing `committedNodes`).

- **Fenced code blocks stay open while streaming:** While inside ```` ``` ```` or `~~~`, `createMarkdownStream` holds the block in `active` and skips inline emphasis/link healing inside it so your code lines stay intact until the closing fence arrives.
- **Cancel and clean up cleanly:** Always pass `{ signal }` from an `AbortController` to `fetch()` and call `stream.reset()` inside `finally` (or before starting the next turn) so leftover fence state never carries over into the next message.
- **Cap total stream bytes on server relays:** Enforce a maximum byte ceiling (for example `256 KB` per assistant message) both on your proxy/relay server and in the client reader loop to protect memory against runaway or malicious streams.
- **Pass `{ stream: true }` to `TextDecoder.decode()`:** Multi-byte UTF-8 characters (like emoji or accented letters) can split across `ReadableStream` chunk boundaries; `{ stream: true }` buffers incomplete byte sequences until the next chunk arrives.

::: tip Next steps
- Read how `createMarkdownStream` tracks fence state and Windows line endings (`\r\n`) split across chunks in [LLM Streaming & Auto-Healing](/learn/streaming).
- Review **Safe Mode** guarantees for untrusted LLM responses in [Security & Threat Models](/learn/security).
:::
