---
title: Core API Reference
description: API reference for tinyMarkdown(), URL and HTML escaping helpers, and core TypeScript types.
outline: [2, 3]
---

# Core API Reference

Core parser factory, escaping helpers, and TypeScript interfaces exported from `tinymkdown`. For bundle sizes across builds, see the [live showcase Sizes & Parity panel](https://simoneast.github.io/TinyMarkdown/#stats).

## `tinyMarkdown`

Creates a configured parser instance from zero or more plugins, **Factory Plugins**, **Presets**, or nested arrays. With no arguments, returns the **Core Engine** that emits `<p>` blocks, escapes raw HTML, and processes backslash-escaped ASCII punctuation.

```ts
function tinyMarkdown(...plugins: PluginInput[]): ParserInstance
```

- **Parameters:** `plugins: PluginInput[]` — **Plugins**, zero-argument **Factory Plugins** (such as `brs`), callable **Presets** carrying `.plugins`, or nested readonly arrays. Bare single `Hook` objects and falsy values are ignored.
- **Returns:** `ParserInstance` — callable `(markdown: string) => ParserResult` with a `.render(markdown: string): string` convenience method.
- **Deduplication:** When two leaf `Plugin` arrays share a hook `id`, the last plugin wins.
- **Execution order:** Built-in backslash escaping runs at inline priority `20` (after `inlineCode` at `10` and HTML modules at `15`, before Phase 4 `escapeHtml`). Hooks sort ascending by `priority` within each phase.
- **Learn more:** [Core Engine & Modular Plugins](/learn/core-and-plugins), [6-Phase Pipeline & IR](/learn/pipeline-and-ir), [Write a Custom Plugin](/guides/writing-a-custom-plugin).

## `escapeHtml`

Escapes raw HTML syntax characters in untrusted text by converting `&`, `<`, and `>` into `&amp;`, `&lt;`, and `&gt;`.

```ts
function escapeHtml(str: string): string
```

- **Parameters:** `str: string` — untrusted text string.
- **Returns:** `string` — text safe for HTML element bodies.
- **Notes:** Does not escape quotes; pair with [`escapeAttr`](#escapeattr) for attribute values.
- **Learn more:** [Security & Threat Models](/learn/security), [6-Phase Pipeline & IR](/learn/pipeline-and-ir).

## `escapeAttr`

Escapes double quotes (`"`) into `&quot;` for double-quoted HTML attribute values.

```ts
function escapeAttr(str: string): string
```

- **Parameters:** `str: string` — attribute value string.
- **Returns:** `string` — string with `"` replaced by `&quot;`.
- **Notes:** Assumes `&`, `<`, and `>` are already escaped by Phase 4 or [`escapeHtml`](#escapehtml).
- **Learn more:** [Security & Threat Models](/learn/security), [Write a Custom Plugin](/guides/writing-a-custom-plugin).

## `isSafeUrl`

Checks whether a URL uses an allowlisted protocol (`http:`, `https:`, `mailto:`, `tel:`) or a safe relative destination.

```ts
function isSafeUrl(url: string): boolean
```

- **Parameters:** `url: string` — candidate URL or relative path.
- **Returns:** `boolean` — `true` if allowed; `false` otherwise.
- **Blocked inputs:** Rejects `javascript:`, `vbscript:`, `data:`, `file:`, other unknown schemes, protocol-relative URLs (`//`, `///`), and backslash-authority URLs (`\\`, `/\`, `\/`). Strips ASCII whitespace and control characters (`\u0000`–`\u001f`) before testing.
- **Learn more:** [Security & Threat Models](/learn/security).

## Core Types

Key TypeScript types exported from `tinymkdown`.

### `ParserResult`

```ts
interface ParserResult {
  html(): string;
  toString(): string;
  readonly ir: readonly IRTuple[];
}
```

- `html()` — returns the serialized HTML string.
- `toString()` — alias for `html()`.
- `ir` — frozen array of **IR Tuples** produced after inline processing.
- **Learn more:** [6-Phase Pipeline & IR](/learn/pipeline-and-ir).

### `ParserInstance`

```ts
interface ParserInstance {
  (markdown: string): ParserResult;
  render(markdown: string): string;
}
```

- Calling `parser(markdown)` returns a [`ParserResult`](#parserresult).
- Calling `parser.render(markdown)` returns the HTML string directly.
- **Learn more:** [Core Engine & Modular Plugins](/learn/core-and-plugins).

### `PresetInstance`

```ts
interface PresetInstance extends ParserInstance {
  readonly plugins: readonly PluginInput[];
}
```

- Extends [`ParserInstance`](#parserinstance) with `.plugins` so every **Preset** is both directly callable and composable inside [`tinyMarkdown`](#tinymarkdown).
- **Learn more:** [Presets & Overriding Options](/learn/presets-and-options).

### `IRTuple`

```ts
type TagName = string;
type BlockContent = string | undefined;
type TagAttributes = Record<string, string | number | boolean> | undefined;

type IRTuple = [
  tag: TagName,
  content?: BlockContent,
  attributes?: TagAttributes,
  raw?: boolean
];
```

- `[0]` `tag` — HTML tag name (`'p'`, `'h1'`–`'h6'`, `'ul'`, `'/ul'`, etc.). Tags starting with `'/'` emit closing tags.
- `[1]` `content` — inner text or `undefined` for opening container tags.
- `[2]` `attributes` — optional HTML attribute map; boolean `true` emits a valueless attribute.
- `[3]` `raw` — when `true`, skips Phases 3–5 escaping and inline processing for that block.

```ts
// Container opening, leaf block, and container closing:
['ul', undefined, undefined]
['li', 'First item', undefined]
['/ul']
```

- **Learn more:** [6-Phase Pipeline & IR](/learn/pipeline-and-ir).

### `HookPhase`, `BlockHook`, `InlineHook`, `RenderHook`, `Hook`

```ts
type HookPhase = 'block' | 'inline' | 'render';

interface BlockHook {
  id?: string | symbol;
  phase: 'block';
  priority: number;
  transform: (blocks: IRTuple[], context: ParseContext) => IRTuple[];
}

interface InlineHook {
  id?: string | symbol;
  phase: 'inline';
  priority: number;
  transform: (text: string, context: ParseContext) => string;
}

interface RenderHook {
  id?: string | symbol;
  phase: 'render';
  priority: number;
  transform: (html: string, context: ParseContext) => string;
}

type Hook = BlockHook | InlineHook | RenderHook;
```

- `priority < 50` inline hooks run in Phase 3 (before `escapeHtml`); `priority >= 50` inline hooks run in Phase 5 (after `escapeHtml`).
- `id` enables last-plugin-wins replacement when overriding a plugin in [`tinyMarkdown`](#tinymarkdown).
- **Learn more:** [6-Phase Pipeline & IR](/learn/pipeline-and-ir), [Write a Custom Plugin](/guides/writing-a-custom-plugin).

### `Plugin`, `PluginFactory`, `PluginInput`

```ts
type Plugin = Hook[];
type PluginFactory = () => Plugin;
type PluginInput =
  | Plugin
  | PluginFactory
  | PresetInstance
  | readonly PluginInput[];
```

- A **Plugin** is an array of one or more `Hook` objects.
- A `PluginFactory` is a zero-argument function returning a `Plugin` (allowing bare or called usage).
- **Learn more:** [Core Engine & Modular Plugins](/learn/core-and-plugins).

### `ParseContext`

```ts
interface ParseContext {
  stash(html: string): string;
  unstash?(text: string): string;
  readonly data: Map<string | symbol, unknown>;
  readonly raw?: string;
  readonly hooks?: readonly Hook[];
}
```

- `stash(html)` — stores protected HTML in the per-render **Sentinel Stash** and returns a `\u001A<index>\u001A` token.
- `unstash(text)` — resolves `\u001A<index>\u001A` sentinel tokens back to their stashed strings (used for URL validation before emission). Marked optional (`unstash?`) on the interface for minimal mock or test `ParseContext` objects; `tinyMarkdown()` always provides it at runtime.
- `data` — request-scoped `Map` for sharing state between hooks.
- `raw` — normalized input string (`CRLF` → `LF`, sentinel chars and outer blank lines removed).
- `hooks` — flattened hook list registered on the active parser instance.
- **Learn more:** [6-Phase Pipeline & IR](/learn/pipeline-and-ir).

## Built-in Hook Priority & ID Table

Hooks run in ascending `priority` order within each phase. Phase 6 serializes IR tuples into HTML and calls `unstash()`, then Phase 6b runs every `render` hook on the serialized HTML string. Inline hooks with `priority < 50` run in Phase 3 (before `escapeHtml`); `priority >= 50` run in Phase 5 (after `escapeHtml`).

| Module | Hook (`phase:priority`) | `id` |
| :--- | :--- | :--- |
| *(Core Engine)* | `inline:20` *(backslash escapes)* | *(none)* |
| `htmlEntities` / `htmlEntitiesLite` | `block:0`, `inline:25`, `block:29.5` | *(none)* |
| `frontmatter` | `block:5` | `'frontmatter'` |
| `commonmarkSpec` | `block:6`, `render:1` | `'commonmarkSpec'` |
| `inlineCode` | `inline:10` | `'inlineCode'` |
| `math` | `inline:12`, `block:28.5` | `'math'` |
| `htmlWhitelist` | `inline:15` | `'htmlWhitelist'` |
| `htmlUnrestricted` | `block:19` (`id`), `block:27.5`, `inline:15`, `render:90` | `'htmlUnrestricted'` *(first hook only)* |
| `codeGroups` | `block:16` | `'codeGroups'` |
| `markdownInHtml` | `block:18`, `block:27`, `block:99` | `'markdownInHtml'` |
| `autolink` | `inline:18`, `inline:72` | `'autolink'` |
| `codeAnnotations` | `block:19`, `block:27.5` | `'codeAnnotations'` |
| `codeBlocks` | `block:20`, `block:28` | `'codeBlocks'` |
| `containers` | `block:22`, `block:28.5`, `block:99` | `'containers'` |
| `blockquotes` | `block:25` | `'blockquotes'` |
| `alerts` | `block:28.5` | `'alerts'` |
| `abbreviations` | `block:29`, `inline:96` | *(none)* |
| `referenceLinks` | `block:29` (`id`), `inline:66`, `inline:68.5` | `'referenceLinks'` *(block hook only)* |
| `headings` | `block:30` | `'headings'` |
| `headingIds` | `render:30` | `'headingIds'` |
| `hr` | `block:35` | `'hr'` |
| `footnotes` | `block:35`, `inline:85`, `render:60` | *(none)* |
| `tables` | `block:40` | *(none)* |
| `headerlessTables` | `block:45` | *(none)* |
| `lists` | `block:50` (`id`), `render:50` | `'lists'` *(block hook only)* |
| `codeHighlight` | `render:50` | `'codeHighlight'` |
| `taskLists` | `block:52` | *(none)* |
| `definitionLists` | `block:53` | *(none)* |
| `indentedCodeBlocks` | `block:55` | `'indentedCodeBlocks'` |
| `toc` | `block:56`, `render:70` | `'toc'` |
| `attrs` / `classes` | `block:60`, `inline:88` | `'attrs'` |
| `images` | `inline:65` | `'images'` |
| `links` | `inline:68` | `'links'` |
| `emphasis` | `inline:69` | `'emphasis'` |
| `ins`, `mark`, `strikethrough` | `inline:69` | *(none)* |
| `bold` | `inline:70` | `'bold'` |
| `italics` | `inline:75` | `'italics'` |
| `subSup` | `inline:86` | *(none)* |
| `brs` | `inline:90` | `'brs'` |
| `typography` | `inline:90` | *(none)* |
| `emojis` | `inline:95` | `'emojis'` |
| `safeOutput` | `render:95` | `'safeOutput'` |

- **Deduplication note:** Only hooks with a matching truthy `id` are replaced on last-plugin-wins overrides in `tinyMarkdown(...)`. Hooks marked `*(none)*` always stack.
