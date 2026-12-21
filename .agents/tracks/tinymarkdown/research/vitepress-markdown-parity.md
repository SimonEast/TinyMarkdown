# VitePress Markdown Extensions — Parity & Gap Analysis

- **Date:** 2026-12-22
- **Reference:** [VitePress Markdown Extensions](https://vitepress.dev/guide/markdown) (VitePress 1.6.4 / 2.0.0-alpha.21, updated Nov 2026)
- **Baseline:** TinyMarkdown `v1.1.0` (`40` modules, `912 bytes` gzipped core)

## Executive Summary + Action Steps

**TinyMarkdown already covers 12 of VitePress's 20 Markdown Extensions out of the box** (header anchors, custom anchors, external link `target`/`rel`, YAML frontmatter, GFM tables, task lists, footnotes + inline footnotes, emojis, `[[toc]]`, GitHub-flavored alerts, TeX math, and image lazy loading).

Only **3 concrete pure-Markdown gaps** remain for full VitePress syntax parity, and all three can be added cleanly as zero-bloat opt-in features without touching the `912 bytes` core:

1. **Ticket A (Small enhancement to `containers`)**: Add `titles` default-label map, `{open}` (for `details`), `{no-title}` (omits title `<p>`), and `::: raw` (`<div class="vp-raw">`) support to `src/modules/containers.ts`.
2. **Ticket B (New opt-in `codeEnhancements` / `codeBlockMeta` module)**: Keep base `codeBlocks` tiny (`769 bytes`) and add an opt-in plugin for VitePress fenced-code syntax: line highlighting (` ```js{1,4-6} `), line numbers (`:line-numbers`, `:no-line-numbers`, `:line-numbers=2`), bracketed titles (` ```js [config.js] `), and magic comments (`// [!code highlight]`, `focus`, `focus:<n>`, `++`, `--`, `warning`, `error`).
3. **Ticket C (New opt-in `codeGroups` module)**: Support `::: code-group ... :::` wrapping multiple titled fenced code blocks into zero-JS CSS-tabbed HTML (`.vp-code-group` / radio-button tabs).
4. **Explicitly defer / keep out of scope** (unless an SSG/Node preset is desired later): Shiki syntax highlighting (external highlighter), filesystem-dependent `<<< @/filepath` snippets & `<!--@include: ...-->` file inclusion, SPA `.md` → `.html` link rewriting, and Vue/Vite-specific asset features.

---

## Feature-by-Feature Parity Matrix

| # | VitePress Feature | TinyMarkdown Status | Current Module / Notes |
| :-: | :--- | :--- | :--- |
| 1 | Header Anchors | **Supported** | `headingIds({ anchor: { ... } })` |
| 2 | Custom Anchors (`# Title {#my-anchor}`) | **Supported** | `attrs()` + `headingIds()` |
| 3 | External Links (`target="_blank" rel="noreferrer"`) | **Supported** | `safeOutput({ targetBlank: true, noreferrer: true })` |
| 4 | YAML Frontmatter (`--- ... ---`) | **Supported** | `frontmatter()` (YAML + TOML + `onFrontmatter`) |
| 5 | GitHub-Style Tables | **Supported** | `tables` |
| 6 | Task Lists (`- [ ]` / `- [x]`) | **Supported** | `taskLists` |
| 7 | Footnotes (`[^1]` & inline `^[...]`) | **Supported** | `footnotes` |
| 8 | Emoji (`:tada:`) | **Supported** | `emojis()` (116 curated + custom map) |
| 9 | Table of Contents (`[[toc]]`) | **Supported** | `toc()` (`[[toc]]` and `[TOC]`) |
| 10 | GitHub-Flavored Alerts (`> [!NOTE]` + custom title/types) | **Supported** | `alerts()` (also supports custom `types` & `titles`) |
| 11 | Math Equations (`$...$`, `$$...$$`) | **Supported** | `math()` (currency-safe + KaTeX/MathJax hook) |
| 12 | Image Lazy Loading (`loading="lazy"`) | **Supported** | `safeOutput({ lazyImages: true })` |
| 13 | Custom Containers (`::: info/tip/warning/danger/details`) | **Partial** | `containers()` has all 5 types, custom titles, nesting, `types`, `classPrefix`. Missing: `titles` map, `{open}`, `{no-title}`, and `::: raw`. |
| 14 | Code Block Line Highlighting (` ```js{1,4-6} `) | **Missing** | Base `codeBlocks` emits `<pre><code class="language-...">` only. |
| 15 | Code Block Magic Comments (`[!code highlight/focus/++/--/warning/error]`) | **Missing** | Not yet supported; ideal for an opt-in code-enhancements plugin. |
| 16 | Code Block Line Numbers (`:line-numbers`, `:no-line-numbers`, `:line-numbers=N`) | **Missing** | Not yet supported; pairs with #14/#15. |
| 17 | Code Groups (`::: code-group` + ```` ```js [title] ````) | **Missing** | Not yet supported; pure-CSS radio tabs work with zero JS. |
| 18 | Syntax Highlighting (Shiki) | **Out of scope** | External highlighter via `RenderHook` / client pass (keeps bundle tiny). |
| 19 | Import Code Snippets (`<<< @/filepath#region{...}`) | **Out of scope (FS)** | Build-time filesystem feature; could be an opt-in Node/SSG pre-processor with `resolveFile` callback if ever needed. |
| 20 | Markdown File Inclusion (`<!--@include: path#region{a,b}-->`) | **Out of scope (FS)** | Build-time filesystem feature; same optional `resolveFile` pre-processor path if ever needed. |
| 21 | Internal Links (`.md` → `.html` / SPA router) | **Out of scope (Router)** | Framework/router concern; trivial via `RenderHook`. |

---

## Proposed Implementation Breakdown (Keeping Core at `912 bytes`)

### 1. `containers` VitePress 2.0 Polish (Small, ~150–250 bytes added to `containers`)
- Add `titles?: Readonly<Record<string, string>>` option (mirrors `alerts()`, enabling global i18n/custom default labels like `{ tip: '提示', success: 'SUCCESS' }`).
- Support trailing `{open}` on `::: details ... {open}` → emits `<details class="custom-block details" open>`.
- Support trailing `{no-title}` on non-`details` containers (`::: tip {no-title}`) → omits `<p class="custom-block-title">`.
- Support `raw` container (`::: raw ... :::`) → emits `<div class="vp-raw">` (no title paragraph), opt-in or enabled by default in `DEFAULT_TYPES`.

### 2. Opt-In `codeBlocks` Enhancements Module (New opt-in plugin, `0 bytes` when unused)
- Keep `src/modules/codeBlocks.ts` untouched (`769 bytes`) for minimal bundles, or expose a tiny opt-in companion plugin (e.g. `codeAnnotations` / `codeBlockMeta`, ~1.2–1.8 KB gzipped) that enriches fenced code blocks with:
  - Info-string parser: language + `{1,4-6}` line highlights + `:line-numbers` / `:no-line-numbers` / `:line-numbers=<start>` + `[title]` label.
  - Magic comment scanner (stripped cleanly from rendered code text, line-wrapped in `<span class="line ...">`):
    - `[!code highlight]` → `.highlighted`
    - `[!code focus]` / `[!code focus:<N>]` → `.focused` (and `.has-focused-lines` on wrapper)
    - `[!code ++]` / `[!code --]` → `.diff.add` / `.diff.remove`
    - `[!code warning]` / `[!code error]` → `.highlighted.warning` / `.highlighted.error`
  - Strict security invariants: all titles/attrs escaped via `escapeHtml`, bounded line-range counts (DoS-safe against `{1-99999999}`), linear-time $O(N)$ line scanning.

### 3. Opt-In `codeGroups` Module (New opt-in plugin, `0 bytes` when unused)
- Supports `::: code-group ... :::` (including nested fences `::::`) containing 2+ fenced code blocks with `[title]` labels (falling back to language name or `Tab N`).
- Renders accessible, zero-JS CSS-tabbed HTML (`.vp-code-group` with scoped `<input type="radio">` + `<label>` tabs + `.blocks` panels, using unique document-scoped IDs safe against DOM clobbering) plus demo CSS in `demo/styles.css`.

### Optional (Only If SSG / Node Parity Desired)
- `fileIncludes({ resolveFile })` pre-processor supporting `<!--@include: path#region{a,b}-->` and `<<< @/path#region{...}` via a caller-supplied synchronous `resolveFile(path)` callback (zero `fs` dependency, safe in browser/edge runtimes, strict path-traversal & cycle/depth guards).
