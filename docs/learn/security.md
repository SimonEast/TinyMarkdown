---
title: "Security & Threat Models"
description: How TinyMarkdown defends against XSS, ReDoS, output amplification, tabnabbing, DOM clobbering, and server-side DoS — plus what you should still enforce at your app boundary.
---

# Security & Threat Models

Rendering user-supplied Markdown into HTML sits directly on a trust boundary. TinyMarkdown is built to handle untrusted Markdown safely out of the box — **Safe Mode** is the default, not an add-on.

This page walks through the six threat categories that matter in production, what TinyMarkdown blocks for you, and which guardrails belong in your app.

## 1. XSS & HTML injection

In **Safe Mode** (the **Core Engine**, `basic`, `standard`, `qa`, `gfmSafe`, and default `commonmarkSpec()`):

- Raw HTML is escaped as plain text (`<script>` becomes `&lt;script&gt;`).
- Dangerous URL schemes (`javascript:`, `vbscript:`, `data:`, `file:`, protocol-relative `//`, and backslash-authority variants like `\\` or `/\`) are blocked.
- Event handlers (`on*` attributes) and inline `style` attributes are stripped even inside `htmlWhitelist()`.
- **Sentinel Stash** tokens (`\u001A`) are stripped from user input in Phase 1 so nobody can forge placeholder IDs.

When you opt into **`htmlWhitelist()`** or **`markdownInHtml()`**, TinyMarkdown validates all 21 single-URL attributes (`href`, `src`, `poster`, `action`, `formaction`, `data`, `cite`, `xlink:href`, and more), validates every candidate URL inside list attributes (`srcset`, `imagesrcset`, `ping`) after decoding entities, and unconditionally strips `iframe srcdoc`.

::: warning Trusted-input danger zones
Three opt-in choices turn off **Safe Mode** by design:

- `htmlUnrestricted` — and presets that include it (`gfm`, `commonmark`, `vitepress`).
- `commonmarkSpec()` when you pass `allowRawHtml: true`, `allowAnyScheme: true`, or `allowEntityInfoString: true`.
- Adding dangerous tags (like `script` or `iframe`) to a custom `htmlWhitelist()` configuration.

Never feed untrusted user input to these modes unless you pass the final HTML through a dedicated sanitizer such as DOMPurify first.
:::

### Try the XSS sandbox

Inspect both the **Rendered** and **HTML** tabs below. Notice how `gfmSafe` escapes `<script>`, strips `onerror`, unwraps `javascript:`, and escapes `&` in `&#106;avascript:` into a harmless literal attribute value — and if you add `htmlEntities` or `htmlEntitiesLite`, it decodes `&#106;` *before* URL validation and unwraps that link too:

<LiveMarkdownExample
  title="Safe Mode XSS sandbox (gfmSafe)"
  preset="gfmSafe"
  :markdown="'<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\n[click](javascript:alert(1))\n\n[obfuscated](&#106;avascript:alert(1))'"
/>

## 2. ReDoS & algorithmic CPU DoS

A regular expression denial of service (**ReDoS**) happens when a slow regex retries millions of paths on crafted input. That and quadratic (`O(N²)`) loops — where doubling input size quadruples runtime — can freeze a browser tab or stall every concurrent request on a Node.js server.

TinyMarkdown guards against both internally:

- **Linear-time regexes:** patterns avoid overlapping choices and nested quantifiers (for example, outer blank-line trimming separates `\s` and `\n` so the engine doesn't backtrack).
- **Iterative block stacks:** deeply nested blockquotes (5,000+ levels) use an explicit loop stack instead of recursion, so they never crash with a stack overflow.
- **Fast exits & caching:** inactive link brackets stop matching early, and unclosed HTML comment or `CDATA` (raw XML/HTML data section) scans remember end-of-file misses so repeated openers don't re-scan the whole document.

**Your guardrail:** still cap incoming HTTP body or Markdown input size (for example, **64–256 KB** for user-generated content). Add request timeouts or worker isolation for large untrusted uploads.

## 3. Output amplification (heap OOM) & streaming DoS

A tiny input can expand into a huge HTML string — often called a "billion laughs" attack — using repeated reference link definitions or abbreviations. That can exhaust process memory (out-of-memory, or OOM).

TinyMarkdown limits those expansions per parse:

- Abbreviations cap individual title lengths at **`MAX_ABBR_TITLE_LEN = 512`**.
- Expansion budgets cap total output growth at **`Math.max(inputLen * 10, 65_536)`** across `abbreviations`, `referenceLinks`, and `commonmarkSpec`.

For **Streaming Buffers** (`createMarkdownStream`), enforce a total byte or chunk cap on your server. Call `flush()` or `reset()` when a client disconnects so abandoned streams can't stay pinned in memory.

## 4. Tabnabbing, DOM clobbering & UI redressing

- **Reverse tabnabbing:** When a link opens in a new tab (`target="_blank"`), older browsers could let the new page redirect the original tab to a phishing site. `htmlWhitelist`, `attrs`, `markdownInHtml`, and `safeOutput` automatically add `rel="noopener"` and strip `rel="opener"` unless you explicitly pass `allowOpener: true`.
- **Uniform output policy with `safeOutput()`** (opt-in — see the [live showcase Sizes & Parity panel](https://simoneast.github.io/TinyMarkdown/#stats)): apply `targetBlank`, `noopener`, `noreferrer`, `nofollow`, `ugc`, validated `referrerPolicy`, `lazyImages`, and global `idPrefix` across every plugin in one place:

```ts
import { tinyMarkdown, safeOutput } from 'tinymkdown';
import { gfmSafe } from 'tinymkdown/presets';

const render = tinyMarkdown(
  gfmSafe,
  safeOutput({
    targetBlank: true,
    nofollow: true,
    ugc: true,
    referrerPolicy: 'no-referrer',
    lazyImages: true,
    idPrefix: 'md-',
  }),
);

render('[Site](https://example.com) ![Pic](https://example.com/a.png)').html();
// <p><a href="https://example.com" target="_blank" rel="noopener nofollow ugc" referrerpolicy="no-referrer">Site</a> <img src="https://example.com/a.png" alt="Pic" loading="lazy" referrerpolicy="no-referrer" /></p>
```

- **DOM clobbering:** User-supplied `id` attributes can accidentally overwrite browser globals like `window.location` or collide with your page's CSS. `htmlWhitelist()` drops `id` and `class` by default to prevent that. When you enable `headingIds`, prefix both generated and explicit IDs:

```ts
import { tinyMarkdown, headings, headingIds } from 'tinymkdown';

const render = tinyMarkdown(headings, headingIds({ prefix: 'doc-', prefixExistingIds: true }));
render('# Location').html();
// <h1 id="doc-location">Location</h1>
```

## 5. Client-side vs. server-side (Node.js / SSR / Edge)

TinyMarkdown runs identically in browsers and server runtimes with **zero runtime dependencies** and no filesystem, network, or `eval` calls. Still, the impact of one bad input differs between environments:

| Threat vector | Browser | Node.js / SSR / Edge | Recommended caller guardrail |
| :--- | :--- | :--- | :--- |
| **Event-loop blocking (CPU DoS)** | Freezes one tab | Blocks all concurrent requests | Cap input size (64–256 KB) and set request timeouts |
| **Output amplification (heap OOM)** | Affects one tab | Can crash the shared process | Cap total Markdown length before parsing |
| **Stream buffer growth** | Bounded per tab | Can pin memory across connections | Cap bytes/chunks and call `flush()`/`reset()` on abort |
| **SSR `<script>` breakout** | Usually DOM-inserted | Raw `</script>` inside inline JSON/HTML closes the `<script>` tag early | Escape `<` as `\u003c` (and `\u2028`/`\u2029` if needed) when embedding in `<script>` |
| **Non-string payloads** | Usually UI-bound | JSON APIs may send objects, arrays, or `null` | Check `typeof input === 'string'` before calling your parser |
| **`\0` & lone UTF-16 surrogates** | Rarely fatal in DOM | Can throw `URIError` or cut strings short in C-based tools and databases | Strip `\0` bytes if passing HTML to native tools or databases |

## 6. Layered protection checklist

- **Set a strict Content Security Policy (CSP)** such as `script-src 'self'` so even a bug in downstream code can't run inline scripts.
- **Pair trusted-input modes with DOMPurify** whenever untrusted content might ever reach `htmlUnrestricted` or `commonmarkSpec({ allowRawHtml: true })`.
- **Keep dependencies patched** and never pass raw user HTML into `element.innerHTML` from unsafe presets.
- **Report security vulnerabilities privately** through [GitHub Security Advisories](https://github.com/SimonEast/TinyMarkdown/security/advisories) rather than opening a public issue.

You've now completed the entire Learn track — from the sub-1 KB **Core Engine** through **IR Tuples**, **CommonMark Parity**, **HTML Entities**, **Streaming Buffers**, and **Security**. Jump into a task-focused Quick Start: [Browser & Bundlers](/quick-start/browser), [LLM & Chat Streaming](/quick-start/streaming), or [Node.js, Deno, Bun & SSR](/quick-start/node-ssr).
