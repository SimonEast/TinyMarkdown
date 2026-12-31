# TinyMarkdown Glossary

Canonical terms used across TinyMarkdown's documentation, guides, and API reference. Use each term in one consistent sense.

## Core Engine

The minimal parser returned by `tinyMarkdown()`. Without plugins, the **Core Engine** wraps plain text in `<p>` tags, escapes raw HTML, and runs the registered plugin pipeline over each document.

## Plugin

A tree-shakable function or object that adds Markdown syntax, IR transforms, or output post-processing to a **Core Engine** instance. Examples include `bold`, `links`, `tables`, and `safeOutput`.

## Factory Plugin

A **Plugin** you call with optional configuration to return a configured plugin instance, such as `autolink({ emails: true })`, `htmlWhitelist({ tags: [...] })`, or `commonmarkSpec({ allowRawHtml: true })`.

## Preset

A curated bundle of plugins covering a common use case — such as `basic`, `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, or `vitepress`. Every preset is dual-callable: invoke it directly with Markdown (`gfmSafe(text)`) or pass it into `tinyMarkdown(gfmSafe, extraPlugin)` to compose further.

## IR Tuple

The lightweight intermediate representation emitted during parsing before HTML serialization. Each node describes a block or inline element as a compact tuple so extensions (such as `tables`, `taskLists`, or `footnotes`) can inspect or transform parsed content cleanly.

## Sentinel Stash

An internal placeholder mechanism that temporarily replaces protected spans (such as code blocks, inline code, or already-rendered HTML) with collision-free tokens during later parsing phases. This prevents later regex rules from corrupting code or injecting unsafe markup.

## Streaming Buffer

The incremental parser returned by `createMarkdownStream()` from `tinymkdown/streaming`. It splits incoming LLM or chat chunks into finished blocks (locked in place so text selection stays steady) and an active tail block healed with `completePartialMarkdown()`.

## Safe Mode

TinyMarkdown's default XSS-resistant posture: raw HTML is escaped as plain text, dangerous URL schemes (`javascript:`, `vbscript:`, `data:`, `file:`, and protocol-relative `//`) are blocked, and attributes like `on*` handlers and `style` are stripped unless you explicitly opt in.

## HTML Entity Decoder

The opt-in `htmlEntities` plugin that decodes HTML5 named and numeric character references (for example, `&amp;` or `&#x1F600;`). It stays separate from smaller presets so bundles that don't need the full entity table don't pay its size cost.
