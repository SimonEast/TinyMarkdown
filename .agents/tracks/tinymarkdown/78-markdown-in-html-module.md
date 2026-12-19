# Ticket #78: Markdown Inside HTML Blocks (`markdownInHtml` module: `<div markdown="1">`)

- **Status:** resolved
- **Type:** feature
- **Target:** v1.1
- **Priority:** medium
- **Review:** batch
- **Created:** 2026-12-17

## Executive Summary + Action Steps
Add an opt-in `markdownInHtml(options?)` plugin module (`src/modules/markdownInHtml.ts`) supporting standard PHP Markdown Extra / Kramdown / MultiMarkdown / Jekyll `<tag ... markdown="1"|"block"|"span">` containers without modifying Core Engine (`src/engine.ts`).

Action steps:
1. Write failing TDD tests in `src/modules/tests/markdownInHtml.test.ts` covering `markdown="1"` / `"block"` / `"span"`, nesting, fenced/indented code block shielding, `htmlUnrestricted`/`htmlWhitelist`/`codeBlocks` coexistence, XSS/security hardening, and ReDoS `< 150ms` timing.
2. Implement `src/modules/markdownInHtml.ts` with iterative stack nesting, strict default safe tag/attribute allowlists, hard-blocked dangerous tags/event handlers, entity-decoded URL validation for any opted-in URL attributes, linear $O(N)$ scanning, and mandatory `Supported syntax` / `Not supported` JSDoc.
3. Export `markdownInHtml` and `MarkdownInHtmlOptions` from `src/index.ts` (opt-in only — not in `basicPreset` / `standardPreset`), register in `demo/modules-registry.ts`, and update `demo/build-stats.json` via `npm run size`.
4. Run `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage -- --no-color`, `npm run build`, and `npm run size:check`.
5. Update this ticket log and commit cleanly on `agent/v1.1-t78-md-in-html` without pushing or self-verifying (hand back to Overseer for `/verify-simon`).

## Acceptance Criteria
1. **Syntax & Modes**:
   - Block containers with `markdown="1"`, `markdown=1`, `markdown='1'`, `markdown="block"` parse inner content as full block + inline Markdown (without requiring extra blank lines before/after the wrapper tags) and strip the `markdown` attribute from the emitted HTML tag.
   - Inline containers with `markdown="span"` parse inner content as inline Markdown only without wrapping in `<p>`.
   - `markdown="0"` is ignored (does not activate Markdown-in-HTML parsing).
   - Nested `<div markdown="1">` blocks (and plain same-tag inner elements) are handled via an iterative stack (zero call-stack overflow at deep nesting).
   - `<div markdown="1">` inside fenced (` ``` ` / `~~~`) or indented (4-space / tab) code blocks is never touched.
2. **Security (`docs/SECURITY.md`)**:
   - Default SAFE mode allows only a strict safe container tag allowlist (`div`, `section`, `article`, `aside`, `details`, `summary`, `figure`, `figcaption`, `header`, `footer`, `main`, `nav`, `blockquote`, `span`, `p`) and strict safe attribute allowlist (`id`, `class`, `title`, `dir`, `lang`, `role`, `open`, `aria-*`, `data-*`).
   - Configurable `allowedTags?: string[]` and `allowedAttributes?: string[]` still hard-block dangerous tags (`script`, `iframe`, `object`, `embed`, `style`, `svg`, `math`, `frame`, `frameset`, `applet`, `base`, `link`, `meta`) and dangerous attributes (`on*`, `style`, `srcdoc`), validate any opted-in URL-bearing attributes after entity decoding via `isSafeUrl()`, deduplicate repeated attributes (first-wins), and escape `<`, `>`, `"` in attribute values.
   - Inner Markdown flows through TinyMarkdown's normal block + Phase-4 `escapeHtml` + Phase-5 inline pipeline so inner `<script>` stays escaped.
   - Linear $O(N)$ scanning with zero ReDoS (`< 150ms` worst-case on adversarial inputs).
3. **Coexistence & Core Isolation**:
   - Zero changes to `src/engine.ts` (Core Engine size unchanged at `912 bytes` gzipped).
   - Runs at block priority `18` (and post-blockquote `27`) so `htmlUnrestricted` (`19` / `27.5`) does not swallow `<div markdown="1">` as an opaque raw HTML block, while coexisting cleanly with `htmlWhitelist()` and `codeBlocks`.
4. **Exports, Registry, Docs & Checks**:
   - Exported from `src/index.ts` as `markdownInHtml` and `MarkdownInHtmlOptions` (strictly opt-in; not added to `basicPreset` or `standardPreset`).
   - Registered in `demo/modules-registry.ts` (`FACTORY_MODULES`, `FRIENDLY_NAMES`, `MODULE_DESCRIPTIONS`) and measured in `demo/build-stats.json` via `npm run size`.
   - Top-level exported JSDoc includes mandatory `Supported syntax` and `Not supported` sections.
   - `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage -- --no-color`, `npm run build`, and `npm run size:check` all pass.

## Changes made [2026-12-17]
- **`src/modules/markdownInHtml.ts`**:
  - Implemented opt-in `markdownInHtml(options?: MarkdownInHtmlOptions)` factory module (`2.35 KB` / `2,409 bytes` min+gzip, `5,553 bytes` minified) with zero changes to `src/engine.ts` (Core Engine remains `912 bytes` gzipped).
  - Supports `markdown="1"` / `markdown=1` / `markdown='1'` / `markdown="block"` (block + inline Markdown without forcing blank lines around tags) and `markdown="span"` (inline-only Markdown without `<p>` wrapping, using a priority-99 placeholder restore for `<p markdown="span">` so downstream block hooks never mutate it), stripping the `markdown` attribute from emitted HTML and ignoring `markdown="0"` and self-closing tags.
  - Uses an explicit iterative container stack (`ContainerFrame[]`) supporting arbitrarily deep nesting (5,000+ levels tested) and linear-time same-tag depth tracking so plain inner `<div>...</div>` elements do not prematurely close outer `<div markdown="1">` containers.
  - Runs at block priority `18` (before `htmlUnrestricted` at `19` and `codeBlocks` at `20`), plus a fast-pathed post-blockquote pass at priority `27`, shielding fenced (` ``` ` / `~~~`) and indented (4-space / tab) code blocks.
  - Enforces strict default safe allowlists (`15` semantic container tags; `id`, `class`, `title`, `dir`, `lang`, `role`, `open`, `aria-*`, `data-*`), hard-blocks dangerous tags (`script`, `iframe`, `object`, `embed`, `style`, `svg`, `math`, `frame`, `frameset`, `applet`, `base`, `link`, `meta`) and attributes (`on*`, `style`, `srcdoc`, prototype keys, bare `*`), validates any opted-in URL attributes (`href`, `src`, `cite`, `srcset`, `imagesrcset`, `ping`, etc.) after entity decoding via `isSafeUrl()`, deduplicates attributes (HTML5 first-wins), escapes `<`/`>` (alongside Core `escapeAttr`), and includes mandatory `Supported syntax` / `Not supported` JSDoc.
- **`src/index.ts` & `demo/modules-registry.ts` & `demo/build-stats.json`**:
  - Exported `markdownInHtml` and `MarkdownInHtmlOptions` from `src/index.ts` (strictly opt-in; untouched presets).
  - Registered `markdownInHtml` in `demo/modules-registry.ts` (`FACTORY_MODULES`, `FRIENDLY_NAMES`, `MODULE_DESCRIPTIONS`) and updated `demo/build-stats.json` via `npm run size`.
- **`src/modules/tests/markdownInHtml.test.ts`**:
  - Added 65 tests covering `markdown="1"`/`"block"`/`"span"`, `markdown="0"`, nesting (incl. 5,000-level iterative stress), blockquotes, fenced/indented code block shielding, coexistence with `htmlUnrestricted` and `htmlWhitelist` in both registration orders, XSS/tag-blocklist/attribute-blocklist/URL-obfuscation security, and ReDoS `< 150ms` timing (`97.63%` statements, `92.61%` branches, `100%` functions, `99.15%` lines coverage on `src/modules/markdownInHtml.ts`).

## Steps to verify
1. Run `npm run typecheck && npm run build && npx vitest run --no-color && npm run size:check` and confirm:
   - `npm run typecheck` exits `0`.
   - `npx vitest run --no-color` passes all 36 suites (`2,330` tests, including `65/65` in `src/modules/tests/markdownInHtml.test.ts` and `12/12` headless UI tests).
   - `npm run size:check` reports Core Engine at `912 B` gzip (`<= 1024 B`, unchanged).
2. Run `npx vitest run --coverage --no-color src/modules/tests/markdownInHtml.test.ts` and verify high coverage on `src/modules/markdownInHtml.ts` (`> 97%` statements/lines, `100%` functions).
3. Manual / Demo playground checks:
   - Enable **Markdown in HTML** in the Demo playground and paste `<div class="callout" markdown="1">\n**Bold** and [a link](https://example.com)\n\n- List item 1\n- List item 2\n</div>`; verify `<div class="callout">` renders without `markdown="1"` and with parsed inner Markdown.
   - Test `<span class="badge" markdown="span">**New**</span>` and confirm inline rendering without `<p>` wrapping.
   - Test `<script markdown="1">alert(1)</script>` and `<div onclick="alert(1)" style="color:red" markdown="1">**Safe**</div>` and confirm `<script>` is escaped and `onclick`/`style` are stripped.
   - Enable both **Markdown in HTML** and **HTML Unrestricted** and confirm `<div markdown="1">` parses Markdown while plain `<div class="raw">**raw**</div>` remains untouched.

## Verification brake
*(Pending independent `/verify-simon` pass by Overseer)*

## Code improvement opportunities
- **Shared HTML attribute/URL sanitizer helper**: `src/modules/htmlWhitelist.ts` and `src/modules/markdownInHtml.ts` share `decodeUrlEntities()`, `isSafeUrlList()`, and `URL_ATTRIBUTES`. Extracting these into a small internal helper (`src/internal/htmlAttrSanitizer.ts`) when another HTML-aware module is added would eliminate duplication and trim ~300–400 bytes gzip from the Full Library bundle without affecting Core Engine size.
- **README & website stats sync**: Once Ticket `#78` merges into `v1.1` / `main`, run `npm run docs:stats` and add `markdownInHtml` to the opt-in modules table in `README.md` (and queue the website stats refresh).

## Completion checklist (do not skip)
- [x] `src/modules/markdownInHtml.ts` implemented with `markdown="1"` / `"block"` / `"span"`, iterative nesting, fence/indent shielding, safe defaults + hard-blocked tags/attrs, and mandatory JSDoc
- [x] Zero changes to `src/engine.ts` (Core Engine size unchanged at `912 bytes` gzipped)
- [x] Exported from `src/index.ts` (opt-in only) and registered in `demo/modules-registry.ts`
- [x] `demo/build-stats.json` updated via `npm run size`
- [x] Comprehensive unit, nesting, coexistence, XSS security, and ReDoS `< 150ms` tests in `src/modules/tests/markdownInHtml.test.ts`
- [x] `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage -- --no-color`, `npm run build`, and `npm run size:check` all pass
- [ ] Fresh `/verify-simon` subagent returned `PASS`

## Overseer Closeout [2026-12-18]
- Verified PASS by fresh /verify-simon subagent c_1a00d3c62d87c31f; merged to v1.1 & main.
