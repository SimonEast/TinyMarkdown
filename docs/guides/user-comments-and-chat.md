---
title: Render Untrusted User Comments, Chat & Q&A
description: Render user-submitted comments, chat messages, and Q&A posts with strict formatting limits, Enter-key line breaks, and safe external links.
---

# Render Untrusted User Comments, Chat & Q&A

Render untrusted comments, chat messages, or forum posts with strict formatting limits, Enter-key line breaks, and hardened external links — while keeping raw HTML escaped as plain text.

## Prerequisites

- **Node.js `>= 18`** or a browser bundler with `tinymkdown` installed (`npm install tinymkdown`).
- Background on how presets differ and what **Safe Mode** protects: [Presets & Overriding Options](/learn/presets-and-options) and [Security & Threat Models](/learn/security).

## 1. Pick a preset that matches your surface

Every preset in this table keeps TinyMarkdown in **Safe Mode** by default: unsafe URL schemes (`javascript:`, `vbscript:`, `data:`, `file:`, and protocol-relative `//`) are blocked, and dangerous tags like `<script>` or `<iframe>` are escaped as plain text.

| Preset | Best for | What it includes |
| --- | --- | --- |
| `basic` | Chat messages, notifications, tight inline replies | `headings`, `bold`, `italics`, `links`, `inlineCode` |
| `standard` | Blog comments, rich descriptions | `basic` plus `lists`, `codeBlocks`, `blockquotes`, `images`, `referenceLinks`, `hr`, `brs` |
| `qa` | Stack Overflow–style Q&A and forums | `standard` plus `tables`, `strikethrough`, `indentedCodeBlocks`, `autolink()`, `typography`, `htmlWhitelist()` |

If you want GitHub-style task lists and full CommonMark emphasis on untrusted input, step up to `gfmSafe`. Avoid `gfm`, `commonmark`, and `vitepress` for user-submitted content because they include `htmlUnrestricted`.

## 2. Turn Enter presses into line breaks

In standard Markdown, a single newline inside a paragraph collapses to plain whitespace in HTML:

```ts
import { basic } from 'tinymkdown/presets';

basic('First line\nSecond line').html();
// '<p>First line\nSecond line</p>'
```

Chat and comment authors expect pressing Enter once to start a new line. Add `brs({ breaks: true })` to turn soft line breaks into `<br>\n` without doubling up lines that already end with two spaces or `\`.

## 3. Harden links, images, and element IDs

Layer `safeOutput()` on top of your chosen preset to apply uniform link and DOM-safety rules across every rendered element:

- `targetBlank: true` opens external `http(s):` links in a new tab and automatically adds `rel="noopener"` (stops the new tab from redirecting your page, known as *reverse tabnabbing*, unless you pass `noopener: false` or `allowOpener: true`).
- `nofollow: true` and `ugc: true` tell search engines not to treat external links as endorsements (`ugc` means "user-generated content").
- `referrerPolicy: 'no-referrer'` limits referrer headers on both `<a>` and `<img>` tags (validated against the standard HTML referrer-policy token list).
- `idPrefix: 'comment-'` prefixes every `id` attribute so user headings can't collide with your page's CSS or overwrite browser globals like `window.location` (*DOM clobbering*).

If your comment form enables `headings`, pair `headingIds({ prefix: 'comment-', prefixExistingIds: true })` with `safeOutput()` so heading IDs and any permalink anchors stay synchronized with the same prefix.

## 4. Complete example

Combine `basic`, `brs({ breaks: true })`, `headingIds()`, and `safeOutput()` into one reusable parser:

```ts
import { tinyMarkdown, brs, headingIds, safeOutput } from 'tinymkdown';
import { basic } from 'tinymkdown/presets';

const MAX_COMMENT_BYTES = 64 * 1024;

const renderComment = tinyMarkdown(
  basic,
  brs({ breaks: true }),
  headingIds({ prefix: 'comment-', prefixExistingIds: true }),
  safeOutput({
    targetBlank: true,
    nofollow: true,
    ugc: true,
    referrerPolicy: 'no-referrer',
    idPrefix: 'comment-',
  }),
);

export function formatUserComment(raw: string): string {
  const bounded = raw.length > MAX_COMMENT_BYTES ? raw.slice(0, MAX_COMMENT_BYTES) : raw;
  return renderComment(bounded).html();
}

formatUserComment(
  '## Quick reply\nFirst line\nSecond line\nSee [docs](https://example.com) and <img src=x onerror=alert(1)>',
);
// '<h2 id="comment-quick-reply">Quick reply</h2>\n<p>First line<br>\nSecond line<br>\nSee <a href="https://example.com" target="_blank" rel="noopener nofollow ugc" referrerpolicy="no-referrer">docs</a> and &lt;img src=x onerror=alert(1)&gt;</p>'
```

Notice how `## Quick reply` gets `id="comment-quick-reply"`, single newlines become `<br>`, the external link receives `target="_blank" rel="noopener nofollow ugc" referrerpolicy="no-referrer"`, and `<img src=x onerror=alert(1)>` renders as harmless escaped text.

## Try it live

Edit the comment below to test single newlines, links, and an attempted `<img onerror=...>` injection. Switch to the **HTML** tab to inspect the exact emitted attributes:

<LiveMarkdownExample
  title="Untrusted comment renderer"
  preset="basic"
  :modules="['brs', 'headingIds', 'safeOutput']"
  :module-options="{
    brs: { breaks: true },
    headingIds: { prefix: 'comment-', prefixExistingIds: true },
    safeOutput: { targetBlank: true, nofollow: true, ugc: true, referrerPolicy: 'no-referrer', idPrefix: 'comment-' }
  }"
  :markdown="'## Quick reply\nFirst line\nSecond line\nSee [docs](https://example.com) and <img src=x onerror=alert(1)>'"
/>

## Edge cases & gotchas

- **Why single newlines collapse by default:** `basic` does not include `brs`, and `standard` / `qa` include `brs()` with `breaks: false` (CommonMark default). Pass `brs({ breaks: true })` explicitly when you want Enter-key line breaks.
- **Why raw HTML escapes instead of rendering:** In **Safe Mode**, TinyMarkdown escapes `<`, `>`, `&`, and quotes before emitting HTML. If you deliberately want safe formatting tags like `<kbd>` or `<details>`, use `qa` or `gfmSafe` (which add `htmlWhitelist()`).
- **Cap untrusted input length:** TinyMarkdown's parsers are linear-time, but accepting unbounded multi-megabyte comments can still strain browser layout and server memory. Capping input at `64 * 1024` characters (64 KB) is a practical default for comments and chat.
- **Prefix IDs on multi-comment pages:** Without `headingIds({ prefix: 'comment-', prefixExistingIds: true })` or `safeOutput({ idPrefix: 'comment-' })`, two comments containing `## Summary` produce duplicate `id="summary"` attributes — and a comment titled `## Location` can collide with `window.location`. Note that `headingIds` sanitizes `prefix` to `[a-z0-9-]`, while `safeOutput` sanitizes `idPrefix` to `[a-zA-Z0-9_-]`.

::: tip Next steps
- Read how **Safe Mode** handles URL schemes, tabnabbing, and DOM clobbering in [Security & Threat Models](/learn/security).
- See how last-plugin-wins option overrides work across presets in [Presets & Overriding Options](/learn/presets-and-options).
:::
