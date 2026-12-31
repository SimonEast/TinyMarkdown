---
title: Presets Reference
description: Reference for all 7 unified TinyMarkdown presets, their module memberships, security policies, and deprecated v1.1 aliases.
outline: [2, 3]
---

# Presets Reference

TinyMarkdown exports 7 unified **Presets** from `tinymkdown/presets` (also re-exported from `tinymkdown`). Every preset is a [`PresetInstance`](/reference/core#presetinstance): call it directly (`gfmSafe(md).html()`) or pass it to [`tinyMarkdown`](/reference/core#tinymarkdown) (`tinyMarkdown(gfmSafe, extraPlugin)`).

For exact build-time sizes of each preset and module, see the [live showcase Sizes & Parity panel](https://simoneast.github.io/TinyMarkdown/#stats).

## Safe Presets (Untrusted User Input)

These four presets enforce **Safe Mode**: dangerous tags (`<script>`, `<iframe>`, `<svg>`, `<style>`), `on*` handlers, `style`, `srcdoc`, and unsafe URL schemes are neutralized.

## `basic`

Minimal formatting for chat messages, short comments, and notifications.

- **Modules:** [`headings`](/reference/modules-core#headings), [`bold`](/reference/modules-core#bold), [`italics`](/reference/modules-core#italics), [`links`](/reference/modules-core#links), [`inlineCode`](/reference/modules-core#inlinecode).
- **HTML policy:** Raw HTML is escaped as plain text.
- **Usage:** `basic('Hello **world**').html()` or `tinyMarkdown(basic, brs({ breaks: true }))`.
- **Learn more:** [Presets & Overriding Options](/learn/presets-and-options), [User Comments, Chat & Q&A](/guides/user-comments-and-chat).

## `standard`

Balanced Markdown for articles, documentation, and blogs without raw HTML.

- **Modules:** All `basic` modules plus [`lists`](/reference/modules-core#lists), [`codeBlocks`](/reference/modules-core#codeblocks), [`blockquotes`](/reference/modules-core#blockquotes), [`images`](/reference/modules-core#images), [`referenceLinks`](/reference/modules-core#referencelinks), [`hr`](/reference/modules-core#hr), [`brs`](/reference/modules-core#brs).
- **HTML policy:** Raw HTML is escaped as plain text.
- **Usage:** `standard('# Title\n\n- Item 1').html()` or `tinyMarkdown(standard, tables)`.
- **Learn more:** [Presets & Overriding Options](/learn/presets-and-options), [Security & Threat Models](/learn/security).

## `qa`

Q&A and forum preset (Stack Overflow style) for untrusted technical posts.

- **Modules:** All `standard` modules plus [`tables`](/reference/modules-extensions#tables), [`strikethrough`](/reference/modules-extensions#strikethrough), [`indentedCodeBlocks`](/reference/modules-core#indentedcodeblocks), [`autolink`](/reference/modules-core#autolink)`()`, [`typography`](/reference/modules-extensions#typography), [`htmlWhitelist`](/reference/modules-core#htmlwhitelist)`()`.
- **HTML policy:** [`htmlWhitelist`](/reference/modules-core#htmlwhitelist)`()` — allows safe formatting tags (`<kbd>`, `<details>`, `<summary>`, `<sub>`, `<sup>`, `<mark>`, etc.), escapes unlisted tags, and strips `on*` handlers and unsafe URLs.
- **Usage:** `qa('Press <kbd>Ctrl+C</kbd> --- https://example.com').html()`.
- **Learn more:** [Presets & Overriding Options](/learn/presets-and-options), [User Comments, Chat & Q&A](/guides/user-comments-and-chat).

## `gfmSafe`

Safe GitHub Flavored Markdown designed for **GitHub Issues & Pull Requests**, wikis, and untrusted user docs.

- **Modules:** [`headings`](/reference/modules-core#headings), [`emphasis`](/reference/modules-core#emphasis) *(replaces `bold` + `italics`)*, [`links`](/reference/modules-core#links), [`inlineCode`](/reference/modules-core#inlinecode), [`lists`](/reference/modules-core#lists), [`codeBlocks`](/reference/modules-core#codeblocks), [`blockquotes`](/reference/modules-core#blockquotes), [`images`](/reference/modules-core#images), [`referenceLinks`](/reference/modules-core#referencelinks), [`hr`](/reference/modules-core#hr), [`brs`](/reference/modules-core#brs), [`tables`](/reference/modules-extensions#tables), [`strikethrough`](/reference/modules-extensions#strikethrough), [`taskLists`](/reference/modules-extensions#tasklists), [`autolink`](/reference/modules-core#autolink)`()`, [`indentedCodeBlocks`](/reference/modules-core#indentedcodeblocks), [`htmlWhitelist`](/reference/modules-core#htmlwhitelist)`()`.
- **HTML policy:** [`htmlWhitelist`](/reference/modules-core#htmlwhitelist)`()` — safe for untrusted user input.
- **Usage:** `gfmSafe('- [x] Done with <kbd>Cmd+K</kbd>').html()`.
- **Learn more:** [Presets & Overriding Options](/learn/presets-and-options), [Security & Threat Models](/learn/security).

## Trusted-Input Presets (`htmlUnrestricted`)

::: warning Trusted input only
`gfm`, `commonmark`, and `vitepress` include [`htmlUnrestricted`](/reference/modules-core#htmlunrestricted), which passes raw HTML (including `<script>` tags and event handlers) through verbatim. Use these presets only with trusted content. For untrusted input, use `gfmSafe`, `qa`, or `standard`.
:::

## `gfm`

Full GitHub Flavored Markdown for trusted repository READMEs and static sites.

- **Modules:** Same as `gfmSafe`, swapping [`htmlWhitelist`](/reference/modules-core#htmlwhitelist)`()` for [`htmlUnrestricted`](/reference/modules-core#htmlunrestricted).
- **HTML policy:** Raw HTML passes through verbatim (trusted input only).
- **Usage:** `gfm('<div align="center"><h1>Title</h1></div>').html()`.
- **Learn more:** [Presets & Overriding Options](/learn/presets-and-options), [Security & Threat Models](/learn/security).

## `commonmark`

Modular CommonMark-aligned preset without GFM extensions or the opt-in **HTML Entity Decoder** table.

- **Modules:** [`headings`](/reference/modules-core#headings), [`emphasis`](/reference/modules-core#emphasis), [`links`](/reference/modules-core#links), [`inlineCode`](/reference/modules-core#inlinecode), [`lists`](/reference/modules-core#lists), [`codeBlocks`](/reference/modules-core#codeblocks), [`blockquotes`](/reference/modules-core#blockquotes), [`images`](/reference/modules-core#images), [`referenceLinks`](/reference/modules-core#referencelinks), [`hr`](/reference/modules-core#hr), [`brs`](/reference/modules-core#brs), [`indentedCodeBlocks`](/reference/modules-core#indentedcodeblocks), [`autolink`](/reference/modules-core#autolink)`({ emails: true, bareUrls: false })`, [`htmlUnrestricted`](/reference/modules-core#htmlunrestricted).
- **HTML policy:** Raw HTML passes through verbatim (trusted input only).
- **Entities:** Compose with [`htmlEntities`](/reference/modules-extensions#htmlentities) for full §2.5 named and numeric references, or [`htmlEntitiesLite`](/reference/modules-core#htmlentitieslite) for a compact subset.
- **Usage:** `commonmark('***Nested*** and <https://example.com>').html()`.
- **Learn more:** [CommonMark Parity](/learn/commonmark-parity), [HTML Entities](/learn/html-entities).

## `vitepress`

VitePress-compatible documentation preset for developer-authored docs and guides.

- **Core / GFM modules:** [`headings`](/reference/modules-core#headings), [`emphasis`](/reference/modules-core#emphasis), [`links`](/reference/modules-core#links), [`referenceLinks`](/reference/modules-core#referencelinks), [`images`](/reference/modules-core#images), [`lists`](/reference/modules-core#lists), [`taskLists`](/reference/modules-extensions#tasklists), [`blockquotes`](/reference/modules-core#blockquotes), [`tables`](/reference/modules-extensions#tables), [`strikethrough`](/reference/modules-extensions#strikethrough), [`hr`](/reference/modules-core#hr), [`brs`](/reference/modules-core#brs), [`inlineCode`](/reference/modules-core#inlinecode), [`codeBlocks`](/reference/modules-core#codeblocks), [`indentedCodeBlocks`](/reference/modules-core#indentedcodeblocks), [`autolink`](/reference/modules-core#autolink)`()`, [`htmlUnrestricted`](/reference/modules-core#htmlunrestricted).
- **Extension modules:** [`frontmatter`](/reference/modules-extensions#frontmatter)`()`, [`footnotes`](/reference/modules-extensions#footnotes), [`emojis`](/reference/modules-extensions#emojis)`()`, [`headingIds`](/reference/modules-extensions#headingids)`({ anchor: { position: 'after' } })`, [`toc`](/reference/modules-extensions#toc)`()`, [`containers`](/reference/modules-extensions#containers)`()`, [`alerts`](/reference/modules-extensions#alerts)`()`, [`attrs`](/reference/modules-extensions#attrs)`()`, [`codeAnnotations`](/reference/modules-extensions#codeannotations)`()`, [`codeGroups`](/reference/modules-extensions#codegroups)`()`, [`safeOutput`](/reference/modules-core#safeoutput)`({ targetBlank: true, noreferrer: true })`.
- **HTML policy:** Raw HTML passes through verbatim (trusted input only).
- **Usage:** `tinyMarkdown(vitepress, math(), codeHighlight({ highlight: myFn }))`.
- **Learn more:** [Docs Site & Blog](/guides/docs-site-and-blog), [Presets & Overriding Options](/learn/presets-and-options).

## Module Membership Matrix

| Module | `basic` | `standard` | `qa` | `gfmSafe` | `gfm` | `commonmark` | `vitepress` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| [`headings`](/reference/modules-core#headings) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`links`](/reference/modules-core#links) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`inlineCode`](/reference/modules-core#inlinecode) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`bold`](/reference/modules-core#bold) + [`italics`](/reference/modules-core#italics) | ✓ | ✓ | ✓ | — | — | — | — |
| [`emphasis`](/reference/modules-core#emphasis) | — | — | — | ✓ | ✓ | ✓ | ✓ |
| [`lists`](/reference/modules-core#lists) | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`codeBlocks`](/reference/modules-core#codeblocks) | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`blockquotes`](/reference/modules-core#blockquotes) | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`images`](/reference/modules-core#images) | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`referenceLinks`](/reference/modules-core#referencelinks) | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`hr`](/reference/modules-core#hr) | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`brs`](/reference/modules-core#brs) | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`indentedCodeBlocks`](/reference/modules-core#indentedcodeblocks) | — | — | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`autolink`](/reference/modules-core#autolink)`()` | — | — | ✓ | ✓ | ✓ | ✓* | ✓ |
| [`tables`](/reference/modules-extensions#tables) | — | — | ✓ | ✓ | ✓ | — | ✓ |
| [`strikethrough`](/reference/modules-extensions#strikethrough) | — | — | ✓ | ✓ | ✓ | — | ✓ |
| [`taskLists`](/reference/modules-extensions#tasklists) | — | — | — | ✓ | ✓ | — | ✓ |
| [`typography`](/reference/modules-extensions#typography) | — | — | ✓ | — | — | — | — |
| [`htmlWhitelist`](/reference/modules-core#htmlwhitelist)`()` | — | — | ✓ | ✓ | — | — | — |
| [`htmlUnrestricted`](/reference/modules-core#htmlunrestricted) | — | — | — | — | ✓ | ✓ | ✓ |
| [`frontmatter`](/reference/modules-extensions#frontmatter)`()` | — | — | — | — | — | — | ✓ |
| [`footnotes`](/reference/modules-extensions#footnotes) | — | — | — | — | — | — | ✓ |
| [`emojis`](/reference/modules-extensions#emojis)`()` | — | — | — | — | — | — | ✓ |
| [`headingIds`](/reference/modules-extensions#headingids)`()` | — | — | — | — | — | — | ✓ |
| [`toc`](/reference/modules-extensions#toc)`()` | — | — | — | — | — | — | ✓ |
| [`containers`](/reference/modules-extensions#containers)`()` | — | — | — | — | — | — | ✓ |
| [`alerts`](/reference/modules-extensions#alerts)`()` | — | — | — | — | — | — | ✓ |
| [`attrs`](/reference/modules-extensions#attrs)`()` | — | — | — | — | — | — | ✓ |
| [`codeAnnotations`](/reference/modules-extensions#codeannotations)`()` | — | — | — | — | — | — | ✓ |
| [`codeGroups`](/reference/modules-extensions#codegroups)`()` | — | — | — | — | — | — | ✓ |
| [`safeOutput`](/reference/modules-core#safeoutput)`()` | — | — | — | — | — | — | ✓ |

*\*`commonmark` configures `autolink({ emails: true, bareUrls: false })`.*

## Overriding Preset Options

Pass a reconfigured **Factory Plugin** after the preset in [`tinyMarkdown`](/reference/core#tinymarkdown); last plugin wins by hook `id`:

```ts
import { tinyMarkdown, standard, brs } from 'tinymkdown';

const chat = tinyMarkdown(standard, brs({ breaks: true }));
```

## Deprecated v1.1 Aliases

These 12 legacy names remain exported as `@deprecated` aliases for zero breaking changes:

| Legacy Name | Replacement |
| :--- | :--- |
| `basicPreset`, `tinyMarkdownBasic` | [`basic`](#basic) |
| `standardPreset`, `tinyMarkdownStandard` | [`standard`](#standard) |
| `qaPreset`, `tinyMarkdownQa` | [`qa`](#qa) |
| `gfmSafePreset`, `tinyMarkdownGfmSafe` | [`gfmSafe`](#gfmsafe) |
| `gfmPreset`, `tinyMarkdownGfm` | [`gfm`](#gfm) |
| `commonmarkPreset`, `tinyMarkdownCommonmark` | [`commonmark`](#commonmark) |
