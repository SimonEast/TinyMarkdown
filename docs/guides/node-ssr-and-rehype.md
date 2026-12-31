---
title: Use TinyMarkdown in Node.js, SSR & Edge Workers (with rehype)
description: Run TinyMarkdown synchronously on the server, attach synchronous rehype HTML transforms via RenderHook, and handle async post-processing and SSR escaping safely.
---

# Use TinyMarkdown in Node.js, SSR & Edge Workers (with `rehype`)

Run TinyMarkdown synchronously on the server (Node.js, Deno, Bun, or Cloudflare Workers), attach synchronous `rehype` HTML transforms (a plugin ecosystem that edits parsed HTML trees called `hast`) via `RenderHook`, and run async post-processors (like Shiki or Mermaid) cleanly after `.html()` returns.

Because TinyMarkdown has zero runtime dependencies and stays lightweight (see the [Sizes & Parity panel](https://simoneast.github.io/TinyMarkdown/#stats)), it starts fast in edge isolates and avoids nested inline AST overhead on every SSR (server-side rendering) request.

## Prerequisites

- **Node.js `>= 18`** (or Deno, Bun, or an edge runtime) with `tinymkdown` installed (`npm install tinymkdown`).
- Optional: `rehype` and any synchronous `rehype-*` plugins if you want HTML post-processing.
- Familiarity with the render lifecycle: [6-Phase Pipeline & IR](/learn/pipeline-and-ir) and [Security & Threat Models](/learn/security).

## 1. Attach a synchronous `RenderHook`

TinyMarkdown's `RenderHook` runs in Phase 6 over the serialized HTML string. Wrap a single hook object in an array so `tinyMarkdown(...)` accepts it as a **Plugin**:

```ts
import { tinyMarkdown, type RenderHook } from 'tinymkdown';
import { gfmSafe } from 'tinymkdown/presets';

const addRelHook: RenderHook = {
  phase: 'render',
  priority: 100,
  transform: (html) =>
    html.replaceAll('<a href="https://', '<a rel="noopener noreferrer" href="https://'),
};

const renderMarkdown = tinyMarkdown(gfmSafe, [addRelHook]);
renderMarkdown('Visit [example](https://example.com).').html();
// '<p>Visit <a rel="noopener noreferrer" href="https://example.com">example</a>.</p>'
```

The `RenderHook` type signature receives `(html: string, context: ParseContext)` and returns a `string`:

```ts
export interface RenderHook {
  id?: string | symbol;
  phase: 'render';
  priority: number;
  transform: (html: string, context: ParseContext) => string;
}
```

## 2. Run synchronous `rehype` plugins inside `RenderHook`

When you already use `unified` / `rehype` (for example in Node.js, Astro, or Next.js), call `.processSync(html)` inside a `RenderHook`:

```ts
import { tinyMarkdown, type RenderHook } from 'tinymkdown';
import { gfmSafe } from 'tinymkdown/presets';
import { rehype } from 'rehype';
import rehypeExternalLinks from 'rehype-external-links';

const rehypeHook: RenderHook = {
  id: 'rehype-external-links',
  phase: 'render',
  priority: 100,
  transform: (html) =>
    String(
      rehype()
        .data('settings', { fragment: true })
        .use(rehypeExternalLinks, { rel: ['noopener', 'noreferrer'] })
        .processSync(html),
    ),
};

const renderMarkdown = tinyMarkdown(gfmSafe, [rehypeHook]);
const html = renderMarkdown('Visit [example](https://example.com).').html();
```

Use `{ fragment: true }` so `rehype` returns an HTML fragment instead of wrapping the output in `<html><head></head><body>...</body></html>`.

## 3. Run async post-processors after `.html()`

TinyMarkdown's `.html()` render pipeline is strictly synchronous. Async plugins (such as `rehype-shiki` or `rehype-mermaid`) cannot run inside a `RenderHook`; await them immediately *after* `.html()` returns:

```ts
import { gfmSafe } from 'tinymkdown/presets';

export async function renderArticleAsync(
  markdown: string,
  highlightAsync: (html: string) => Promise<string>,
): Promise<string> {
  const safeHtml = gfmSafe(markdown).html();
  return highlightAsync(safeHtml);
}
```

If you only need syntax highlighting, prefer initializing Shiki once at startup and passing the synchronous `shikiHighlighter()` adapter from `tinymkdown` directly — see [Syntax Highlighting & Math](/guides/syntax-highlighting-and-math).

## 4. Validate inputs and escape SSR `<script>` payloads

Server routes receive untrusted bytes over the network. Guard the input boundary before parsing and escape `<` when embedding rendered HTML inside JSON `<script>` blocks used for client-side **hydration** (attaching JavaScript behavior to server-rendered HTML):

```ts
import { gfmSafe } from 'tinymkdown/presets';

const MAX_MARKDOWN_LENGTH = 200_000;

export function parseRequestMarkdown(input: unknown): string {
  if (typeof input !== 'string') {
    throw new TypeError('Markdown input must be a string.');
  }
  if (input.length > MAX_MARKDOWN_LENGTH) {
    throw new RangeError('Markdown input exceeds maximum allowed length.');
  }
  // Replace NUL bytes before parsing.
  const cleaned = input.replaceAll('\0', '\uFFFD');
  return gfmSafe(cleaned).html();
}

export function serializeForInlineScript(payload: unknown): string {
  return JSON.stringify(payload).replace(/</g, '\\u003c');
}
```

`serializeForInlineScript({ html: '<script>alert(1)</script>' })` returns:

```text
{"html":"\u003cscript>alert(1)\u003c/script>"}
```

Without replacing `<`, a closing `</script>` sequence inside the JSON string breaks out of the surrounding `<script>` tag and executes arbitrary JavaScript on hydration.

## Edge cases & security gotchas

::: warning Post-sanitization trust boundary
`RenderHook` runs *after* Phase 4 HTML escaping and `unstash()`. Only wire trusted `rehype` plugins, or follow them with `rehype-sanitize` if a plugin injects raw HTML or rewrites URLs.
:::

- **Wrap single hooks in an array:** Passing a bare `RenderHook` object (`tinyMarkdown(gfmSafe, rehypeHook)`) is ignored in TinyMarkdown v2. Always pass `[rehypeHook]`.
- **Keep event loops unblocked:** Reuse your compiled `tinyMarkdown(...)` parser instance across requests instead of reconstructing it on every call, and enforce a payload length limit before parsing.
- **Avoid double-escaping:** Don't call `escapeHtml()` on the output of `.html()` unless you intentionally want to display literal HTML tags. **Safe Mode** already escapes raw user HTML in Phase 4.
- **Lone surrogates and NUL bytes:** Strip or replace `\0` at the request boundary, and avoid calling raw `encodeURI()` on unvalidated strings inside custom hooks — TinyMarkdown's own URI encoding guards lone UTF-16 surrogates (unpaired half-emoji code units that make `encodeURI()` throw), so wrap any custom `encodeURI` calls in `try/catch` or use `encodeURIComponent` cautiously on sanitized strings.

Next: need custom Markdown syntax rather than HTML post-processing? Continue to [Write a Custom Plugin](/guides/writing-a-custom-plugin).
