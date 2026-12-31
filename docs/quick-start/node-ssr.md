---
title: "Quick Start: Node.js, Deno, Bun & SSR"
description: Render Markdown synchronously on the server with zero runtime dependencies using ESM or CommonJS.
---

# Quick Start: Node.js, Deno, Bun & SSR

Render Markdown synchronously to an HTML string during **server-side rendering (SSR)** in Node.js, Deno, Bun, or Edge Workers — with zero runtime dependencies and both modern `import` (ESM) and `require()` (CommonJS) exports.

## Prerequisites

- **Node.js `>= 18`** (or Deno, Bun, or a Web-standard Edge runtime).
- `tinymkdown` installed (`npm install tinymkdown`).

## 1. Import using ESM or CommonJS

Pick the import style that matches your project. Both return the exact same output.

::: code-group

```ts [ESM (TypeScript / JS)]
import { standard } from 'tinymkdown/presets';

const html = standard('# Server Render\n\n- Zero dependencies\n- Safe by default').html();
```

```js [CommonJS]
const { standard } = require('tinymkdown/presets');

const html = standard('# Server Render\n\n- Zero dependencies\n- Safe by default').html();
```

:::

## 2. Check the synchronous output

Both snippets above return this HTML string synchronously, with no async setup or DOM emulation required:

```html
<h1>Server Render</h1>
<ul>
<li>Zero dependencies</li>
<li>Safe by default</li>
</ul>
```

Need a smaller server bundle? Import only the plugins you use from `'tinymkdown'` instead of a full preset — see [Core Engine & Modular Plugins](/learn/core-and-plugins).

## 3. Server-side guardrails

TinyMarkdown escapes raw HTML and blocks dangerous URL schemes in [Safe Mode](/learn/why-tinymarkdown#xss-by-default), which handles XSS inside the rendered Markdown. Add three quick guardrails around untrusted HTTP request bodies:

1. **Validate the input type.** Confirm `typeof input === 'string'` before parsing so malformed JSON payloads fail fast instead of throwing deeper inside your route.
2. **Cap untrusted input length.** Reject or truncate oversized payloads (for example, `64–256 KB`) so one huge request doesn't tie up memory or CPU.
3. **Escape `<` inside inline `<script>` JSON.** If you embed rendered HTML inside a `<script>` tag for **hydration** (when the browser picks up server-rendered HTML and makes it interactive), replace `<` with `\u003c` so a literal `</script>` string can never close the outer script tag early.

```ts
import { gfmSafe } from 'tinymkdown/presets';

const MAX_BYTES = 128 * 1024; // 128 KB

export function renderComment(input: unknown): string {
  if (typeof input !== 'string') {
    throw new TypeError('Markdown input must be a string.');
  }
  if (input.length > MAX_BYTES) {
    throw new RangeError('Markdown input exceeds maximum length.');
  }
  return gfmSafe(input).html();
}

export function toInlineScriptJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}
```

## Next steps

- Understand which presets are safe for untrusted user input vs. trusted repo files: [Presets & Overriding Options](/learn/presets-and-options).
- Building an interactive client alongside SSR? Jump to [Quick Start: Browser & Bundlers](/quick-start/browser).
