---
title: "Presets & Overriding Options"
description: Choose from TinyMarkdown's 7 presets, keep Safe Mode straight from trusted-input presets, and override individual plugin options cleanly.
---

# Presets & Overriding Options

Picking plugins one by one is great when you want the smallest possible bundle. Most of the time, though, you'd rather start from a sensible default ("give me GitHub-style Markdown that's safe for user comments") and tweak one or two options.

That's what a **Preset** is for.

## The problem: boilerplate lists and accidental XSS

Copying a 15-plugin import list into every project gets repetitive fast, and it's easy to mix up a setting — like enabling raw HTML on a public comment form when you meant to allow only `<kbd>` and `<details>`.

TinyMarkdown solves both by grouping plugins into **7 presets**, clearly split by whether they are safe for untrusted user input or meant only for trusted files you wrote yourself.

## Presets {#presets}

Every preset imported from `tinymkdown/presets` (or `tinymkdown` — both tree-shake identically) is **dual-callable**, meaning you can use it in two ways:

- **Call it directly** when you don't need any tweaks: `gfmSafe('# Hello').html()`.
- **Pass it into `tinyMarkdown(...)`** when you want to add plugins or override options: `tinyMarkdown(gfmSafe, brs({ breaks: true }))`.

### Safe Mode presets (untrusted user input)

All four presets below keep **Safe Mode** intact — dangerous tags (`<script>`, `<iframe>`, `<svg>`), `on*` event handlers, and unsafe URL schemes (`javascript:`, `vbscript:`, `data:`, `file:`) are neutralized:

| Preset | Best for | HTML policy |
| :--- | :--- | :--- |
| `basic` | Chat, short comments, notifications | Escaped as plain text |
| `standard` | Articles, docs, blogs | Escaped as plain text |
| `qa` | Q&A sites and technical forums | `htmlWhitelist()` (allows safe tags like `<kbd>`, `<details>`) |
| `gfmSafe` | GitHub Issues & PRs, user comments, wikis | `htmlWhitelist()` (allows safe tags, escapes dangerous ones) |

### Trusted-input presets (`htmlUnrestricted`)

These three presets include `htmlUnrestricted`, which passes raw HTML through verbatim:

| Preset | Best for | HTML policy |
| :--- | :--- | :--- |
| `gfm` | Trusted repository READMEs and static sites | `htmlUnrestricted` *(trusted input only)* |
| `commonmark` | Spec-aligned CommonMark (without full HTML5 entity table) | `htmlUnrestricted` *(trusted input only)* |
| `vitepress` | Technical docs and guides using VitePress extensions | `htmlUnrestricted` *(trusted input only)* |

::: warning Never pass untrusted user input to `gfm`, `commonmark`, or `vitepress`
Look at how `gfmSafe` and `gfm` handle the exact same `<script>` tag:

- `gfmSafe('<script>alert(1)</script>').html()` → `<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>`
- `gfm('<script>alert(1)</script>').html()` → `<script>alert(1)</script>`

If users can submit the Markdown, always pick `basic`, `standard`, `qa`, or `gfmSafe`.
:::

::: details How big are the presets?
All 7 presets combined are a fraction of a typical all-in-one parser — see the [live showcase Sizes & Parity panel](https://simoneast.github.io/TinyMarkdown/#stats) for exact build-time measurements. Because every preset initializer is marked `/*#__PURE__*/` (a hint that bundlers can safely remove it if unused) and `package.json` sets `"sideEffects": false`, build tools drop every preset you don't import — and if you only import individual plugins, you only pay for those modules.
:::

## Overriding preset options (last plugin wins)

You don't have to unpack or manually filter a preset just to change one option. Pass the preset first, then pass the configured **Factory Plugin** after it. Because plugins match by `id`, **the later plugin replaces the earlier one** cleanly without duplicating rules.

Here, a chat UI starts with `gfmSafe`, enables single-newline `<br>` breaks with `brs({ breaks: true })`, and adds external link attributes with `safeOutput({ targetBlank: true, nofollow: true })`:

```ts
import { tinyMarkdown, brs, safeOutput } from 'tinymkdown';
import { gfmSafe } from 'tinymkdown/presets';

const renderChat = tinyMarkdown(
  gfmSafe,
  brs({ breaks: true }),
  safeOutput({ targetBlank: true, nofollow: true }),
);

renderChat('Hi team!\nSee [status](https://example.com)').html();
// <p>Hi team!<br>\nSee <a href="https://example.com" target="_blank" rel="noopener nofollow">status</a></p>
```

Because `gfmSafe` already includes `brs()` with its default `{ breaks: false }`, passing `brs({ breaks: true })` after it simply swaps that module's behavior in place.

## Try `standard` + `brs({ breaks: true })` live

Edit the multi-line message below to see how single newlines turn into `<br>` tags without breaking paragraph spacing:

<LiveMarkdownExample
  title="standard preset with chat-style line breaks"
  preset="standard"
  :modules="['brs']"
  :module-options="{ brs: { breaks: true } }"
  :markdown="'Hi team!\nQuick reminder: deploys run at 3pm.\n\nSee [the checklist](https://example.com) before shipping.'"
/>

Pick your starting preset, override only the options you care about, and let tree-shaking drop the rest. Ready to wire TinyMarkdown into your app? Pick a Quick Start: [Browser & Bundlers](/quick-start/browser), [LLM & Chat Streaming](/quick-start/streaming), or [Node.js, Deno, Bun & SSR](/quick-start/node-ssr).
