---
title: Streaming API Reference
description: API reference for createMarkdownStream(), completePartialMarkdown(), and streaming TypeScript types from tinymkdown/streaming.
outline: [2, 3]
---

# Streaming API Reference

Standalone zero-dependency streaming helpers exported from `tinymkdown/streaming` (also re-exported from `tinymkdown`). For bundle sizes, see the [live showcase Sizes & Parity panel](https://simoneast.github.io/TinyMarkdown/#stats).

## `createMarkdownStream`

Creates a stateful block-buffered **Streaming Buffer** wrapping any [`ParserInstance`](/reference/core#parserinstance). Completed top-level blocks stay locked in `committed` while only the active trailing block re-renders as chunks arrive.

```ts
function createMarkdownStream(
  parser: ParserInstance,
  options?: MarkdownStreamOptions
): MarkdownStream
```

- **Parameters:**
  - `parser: ParserInstance` — any configured TinyMarkdown parser or **Preset** (such as `gfmSafe`).
  - `options?: MarkdownStreamOptions` — optional configuration object.
- **Returns:** [`MarkdownStream`](#markdownstream).

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `heal` | `(markdown: string) => string` | `undefined` | Preprocessor applied only to the active trailing block during live streaming (never to committed blocks or on `flush()`). Pass `completePartialMarkdown` or a wrapper configuring it. |

- **Behavior:**
  - Normalizes `\r\n` and split `\r` + `\n` across chunk boundaries.
  - Defers committing indented code continuations, loose list continuations, and multi-paragraph footnote definitions.
  - Calls a full-document `parser.render(buffer)` pass on `flush()` if a late `[id]:` or `[^id]:` definition arrived after an earlier block was committed.
- **Learn more:** [LLM Streaming & Auto-Healing](/learn/streaming), [LLM & AI Streaming Chat](/guides/llm-streaming-chat).

## `completePartialMarkdown`

Stateless linear-time preprocessor that heals partial or truncated Markdown at EOF so raw syntax does not flash during token-by-token streaming.

```ts
function completePartialMarkdown(
  markdown: string,
  options?: CompletePartialMarkdownOptions
): string
```

- **Parameters:**
  - `markdown: string` — active trailing Markdown fragment.
  - `options?: CompletePartialMarkdownOptions` — optional healing controls.
- **Returns:** `string` — healed Markdown safe to pass to a parser during live streaming.

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `inlineCode` | `boolean` | `true` | Auto-closes unclosed inline code spans (`` ` ``, `` `` ``). |
| `emphasis` | `boolean` | `true` | Auto-closes unclosed `*`, `_`, `**`, `__`, and `***` delimiters (including partial closers like `**bold*` → `**bold**`). |
| `strikethrough` | `boolean` | `true` | Auto-closes unclosed `~~` strikethrough (including `~~del~` → `~~del~~`). |
| `links` | `boolean` | `true` | Unwraps partial links (`[label](url` → `label`) and strips partial images (`![alt](url` → `""`). Overridden by `incompleteLinks`. |
| `incompleteLinks` | `'text' \| 'strip' \| 'keep'` | Derived from `links` (`'text'` if `true`, `'keep'` if `false`) | `'text'` unwraps to `label`; `'strip'` holds back the entire partial link until closed; `'keep'` leaves it untouched. Images are always stripped unless `'keep'`. |
| `incompleteHtml` | `boolean` | `true` | Strips incomplete trailing raw HTML tag fragments (`<scr`, `<a href="..."`) instead of auto-closing `>`. |
| `stripTrailing` | `boolean` | `false` | Strips incomplete trailing EOF tokens (bare `<`, trailing `\`, partial entities, emoji shortcodes, attribute blocks, footnote refs, bare openers, partial `[text][ref` tails, and partial closing fences). Also sets the five block-level options below to `'strip'` when omitted. |
| `incompleteTables` | `'strip' \| 'keep'` | `'strip'` if `stripTrailing`, else `'keep'` | Holds pipe-table headers and partial separator rows until a complete separator row arrives. |
| `incompleteHeadings` | `'strip' \| 'keep'` | `'strip'` if `stripTrailing`, else `'keep'` | Strips bare trailing `#` / `##` heading markers with no text yet. |
| `incompleteTaskLists` | `'strip' \| 'keep'` | `'strip'` if `stripTrailing`, else `'keep'` | Strips partial `- [` / `- [x` task-list prefixes until `]` closes. |
| `incompleteAlerts` | `'strip' \| 'keep'` | `'strip'` if `stripTrailing`, else `'keep'` | Strips partial `> [!` alert markers and `:::` container openers or closers. |
| `incompleteSetext` | `'strip' \| 'keep'` | `'strip'` if `stripTrailing`, else `'keep'` | Strips trailing `-` / `--` / `=` / `==` lines directly under a paragraph to prevent mid-line heading flips. |
| `mark` | `boolean` | `false` | Auto-closes unclosed `==mark` highlights (pair with [`mark`](/reference/modules-extensions#mark)). |
| `math` | `boolean` | `false` | Auto-closes unclosed `$$...` display math blocks and `$...` inline math spans while shielding TeX internals (pair with [`math`](/reference/modules-extensions#math)). |

- **Notes:** Always closes open fenced code blocks (```` ``` ```` and `~~~`). Never auto-closes `)` on partial URLs or `>` on partial HTML tags.
- **Learn more:** [LLM Streaming & Auto-Healing](/learn/streaming), [LLM & Chat Streaming Quick Start](/quick-start/streaming).

## Streaming Types

### `MarkdownStream`

```ts
interface MarkdownStream {
  append(chunk: string): void;
  html(): string;
  blocks(): MarkdownStreamBlocks;
  flush(): string;
  reset(): void;
}
```

- `append(chunk)` — ingests the next text fragment (empty string is a no-op) and marks the active block dirty.
- `html()` — returns `committed` + `active` joined by `"\n"`, rendering lazily and caching until the next mutation.
- `blocks()` — returns [`MarkdownStreamBlocks`](#markdownstreamblocks) for incremental DOM updates.
- `flush()` — commits remaining active text without calling `heal`, resolves late reference/footnote definitions, sets `active` to `""`, and returns the final HTML. Idempotent.
- `reset()` — clears all buffered state so the instance can be reused.
- **Learn more:** [LLM Streaming & Auto-Healing](/learn/streaming).

### `MarkdownStreamBlocks`

```ts
interface MarkdownStreamBlocks {
  readonly committed: readonly string[];
  readonly active: string;
}
```

- `committed` — immutable HTML strings for completed top-level blocks (replaced with a single re-rendered entry if a late definition arrives on `flush()`).
- `active` — rendered HTML for the mutable trailing block (`""` after `flush()` or `reset()`).
- **Learn more:** [LLM & AI Streaming Chat](/guides/llm-streaming-chat).

### `MarkdownStreamOptions`

Configuration interface accepted by [`createMarkdownStream`](#createmarkdownstream). Contains optional `heal?: (markdown: string) => string`.

### `CompletePartialMarkdownOptions`

Configuration interface accepted by [`completePartialMarkdown`](#completepartialmarkdown). All fields are optional and listed in the options table above.
