# Ticket #77 — Attributes & Classes (`attrs` + `classes` wrapper)

Type: feature
Target: v1.1
Review: batch
Status: resolved

## Executive Summary + Action Steps

Add an opt-in `attrs` plugin module (`src/modules/attrs.ts`) supporting Pandoc / Kramdown / `markdown-it-attrs` curly-brace attribute syntax (`{.class #id key=value}`) for both inline and block Markdown elements, along with an ergonomic `classes()` wrapper that restricts attributes strictly to `class`. Enforce strict security hardening per `docs/SECURITY.md` with an explicit allowlist, unconditional hard-blocking of dangerous attributes (`on*`, `style`, `srcdoc`, `href`, `src`, `action`, `formaction`, `xlink:href`, `xmlns`, and prototype keys), strict `class`/`id` token validation, full attribute escaping, and linear $O(N)$ scanning without ReDoS.

### Action Steps
1. Create `src/modules/tests/attrs.test.ts` with comprehensive unit, inline/block, class-merging, `classes()` wrapper, code/escape exclusion, XSS/security, and ReDoS tests (TDD).
2. Implement `src/modules/attrs.ts` exporting `attrs(options?: AttrsOptions): Plugin`, `classes(options?: Omit<AttrsOptions, 'allowed'>): Plugin`, and `AttrsOptions`, with mandatory `Supported syntax` + `Not supported` JSDoc and zero changes to `src/engine.ts`.
3. Export `attrs`, `classes`, and `AttrsOptions` from `src/index.ts` (strictly opt-in; excluded from `basicPreset`/`standardPreset`).
4. Register `attrs` in `demo/modules-registry.ts` (and exclude secondary wrapper `classes` from module discovery) and update `demo/build-stats.json` via `npm run size`.
5. Run `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage -- --no-color`, `npm run build`, and `npm run size:check`.
6. Update this ticket's audit log and commit on `agent/v1.1-t77-attrs` for Overseer verification.

## Acceptance Criteria

- [x] `src/modules/attrs.ts` exports `attrs(options?: AttrsOptions): Plugin`, `classes(options?: Omit<AttrsOptions, 'allowed'>): Plugin`, and `AttrsOptions`.
- [x] `classes(options)` wraps `attrs({ ...options, allowed: ['class'] })`.
- [x] Zero changes to `src/engine.ts` (Core Engine remains `<= 1024 B`, unchanged at `912 bytes` gzipped).
- [x] Supports `.class`, `#id`, `key=value`, `key="quoted"`, `key='single-quoted'` syntax inside `{...}`.
- [x] Supports inline elements immediately followed by `{...}` (`*em*{.lead}`, `**bold**{.hi #b1}`, `[link](https://example.com){.btn target="_blank"}`, `` `code`{.lang-js} ``, `![alt](url){.thumb}`).
- [x] Supports block elements: trailing `{...}` on headings (`## Title {.hero #intro}`) and standalone `{.callout}` line immediately after a block or at the end of a paragraph/blockquote/list/code block.
- [x] Never matches inside fenced code blocks, indented code blocks, or inline code spans, and respects backslash escapes (`\{.not-attr}`).
- [x] Merges `class` attributes cleanly when the target element already has a `class="..."` attribute (appending space-separated classes without emitting duplicate `class` attributes).
- [x] Default `allowed` is `['id', 'class']`; optional `allowDataAttributes` (default `false`) permits `data-[a-z0-9-]+`.
- [x] Unconditionally hard-blocks `on*`, `style`, `srcdoc`, `href`, `src`, `action`, `formaction`, `xlink:href`, `xmlns`, and prototype pollution keys even if passed in `allowed`.
- [x] Strictly validates `class` and `id` tokens (`/^[a-zA-Z0-9_-]+$/`) and escapes all attribute values with zero attribute breakout, tag injection, or prototype pollution.
- [x] Strictly linear $O(N)$ scanning with ReDoS adversarial inputs completing well under `< 150ms`.
- [x] Exported from `src/index.ts` (strictly opt-in, not in presets) and registered cleanly in `demo/modules-registry.ts` with updated `demo/build-stats.json`.
- [x] Mandatory `Supported syntax` and `Not supported` JSDoc present in `src/modules/attrs.ts`.
- [x] `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage -- --no-color`, `npm run build`, and `npm run size:check` all pass.

## Changes made [2026-12-17]

- Added `src/modules/attrs.ts` (`6,256 bytes` raw / `2,576 bytes` min+gzip) exporting `attrs(options?: AttrsOptions): Plugin`, `classes(options?: Omit<AttrsOptions, 'allowed'>): Plugin`, and `AttrsOptions` with full `Supported syntax` + `Not supported` JSDoc.
  - Block hook (`priority: 60`) parses trailing `{...}` on headings (`h1`–`h6`) and standalone `{...}` lines after paragraphs, headings, blockquotes, lists, tables, code blocks, and horizontal rules, cleanly merging `class` tokens and preserving existing attributes (such as `<ol start="3">`).
  - Inline hook (`priority: 88`, before `typography`/`brs` at `90`) runs a single-pass $O(N)$ tag/sentinel scanner supporting paired tags (`<em>`, `<strong>`, `<a>`, `<del>`), void tags (`<img>`, `<br />`), and Phase-3 stashed elements (`inlineCode`, `autolink`, `htmlWhitelist`), resolving Phase-3 sentinels before escaping (SEC-10) and stashing updated opening tags so `typography` never curls attribute quotes (SEC-12/SEC-13).
  - Security: `Set`-based allowlist (`['id', 'class']` default), opt-in `allowDataAttributes` (`/^data-[a-z0-9-]+$/`), unconditional hard-blocklist (`on*`, `style`, `srcdoc`, `href`, `src`, `action`, `formaction`, `xlink:href`, `xmlns`, `__proto__`, `constructor`, `prototype`), strict `class`/`id` token validation (`/^[a-zA-Z0-9_-]+$/`), and full attribute escaping.
- Exported `attrs`, `classes`, and `AttrsOptions` from `src/index.ts` (strictly opt-in; presets untouched; `src/engine.ts` untouched at `912 bytes` gzipped).
- Registered `attrs` in `demo/modules-registry.ts` (`FACTORY_MODULES`, `FRIENDLY_NAMES`, `MODULE_DESCRIPTIONS`; excluded secondary wrapper `classes` in `EXCLUDED_KEYS`) and refreshed `demo/build-stats.json` via `npm run size`.
- Added 85 unit, inline/block, class-merging, `classes()` wrapper, code/escape exclusion, XSS/security, embedded-sentinel, and ReDoS `< 150ms` tests in `src/modules/tests/attrs.test.ts` (`95.00%` statements, `100%` functions, `98.01%` lines on `attrs.ts`; full suite `36` files / `2,350` tests passing).
- Fixed Pass-1 `/verify-simon` finding: unstashed embedded Phase-5 attribute sentinels (from `links`/`images`/`referenceLinks` `escapeAndStashAttr`) via `context.unstash()` before re-stashing updated opening tags in `transformInlineAttrs()`, and applied `escapeAttr()` when normalizing single-quoted existing attributes to double quotes in `applyAttrsToOpeningTag()`.

## Steps to verify

1. Run `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage -- --no-color`, `npm run build`, and `npm run size:check` in `/home/spark/work/TinyMarkdown-t77-attrs-102722` and verify all checks pass with Core Engine at `912 B` gzipped.
2. Verify inline & block rendering:
   - `tinyMarkdown(headings, bold, italics, links, inlineCode, attrs())('## Title {.hero #intro}\n\n*em*{.lead} **bold**{.hi #b1} \`code\`{.lang-js}').html()`
   - `tinyMarkdown(blockquotes, lists, codeBlocks, attrs())('> quote\n\n{.callout}\n\n- a\n\n{.list}').html()`
3. Verify `classes()` wrapper strips `#id` and other non-`class` attributes while preserving `.class`.
4. Verify security edge cases: pass `allowed: ['onclick', 'style', 'href', 'src', 'srcdoc', '__proto__']` and confirm every blocked attribute is stripped and attribute-breakout payloads (`title="a \" onclick=\"alert(1)"` and SEC-10 `` title="`"onclick="alert(1)`" ``) are fully escaped.
5. Open the demo playground (`npm run dev`), toggle **Attributes & Classes** on, and test headings, emphasis, links, and callouts with `{.class #id}`.

## Verification brake

- Pass 1 (`c_6a36a2a00d86b3e0`): FAIL
  - [ ] `[security]` Re-stashing Phase-5 opening tags in `transformInlineAttrs()` without first calling `context.unstash()` created nested `\u001A` sentinels for `links`/`images`/`referenceLinks` URLs/titles stashed by `escapeAndStashAttr()`.

## Code improvement opportunities

- **README & Website stats refresh**: Once the `v1.1` module batch merges, run `npm run docs:stats` and add `attrs` / `classes` to the module catalog in `README.md` and `index.html`.
- **Optional `target="_blank"` tabnabbing guard**: If hosts opt into `allowed: ['class', 'target']`, consider adding an optional `rel="noopener noreferrer"` auto-enforcement (matching `htmlWhitelist` RT-07) in a follow-up ticket.
- **Size micro-optimization**: `attrs.ts` is `2.53 KB` min+gzip; sharing `EXISTING_ATTR_REGEX` or tag-parsing helpers with `htmlWhitelist.ts` could trim bundle size if both modules are imported together.

## Completion checklist (do not skip)

- [x] `src/modules/attrs.ts` implemented with `attrs`, `classes`, `AttrsOptions`, and mandatory `Supported syntax` / `Not supported` JSDoc
- [x] `src/engine.ts` untouched (Core Engine size unchanged at `912 bytes` gzipped)
- [x] `src/index.ts` exports `attrs`, `classes`, and `AttrsOptions` (opt-in only)
- [x] `demo/modules-registry.ts` updated and `demo/build-stats.json` refreshed via `npm run size`
- [x] `src/modules/tests/attrs.test.ts` covers inline, block, class merging, `classes()`, exclusions, security, and ReDoS
- [x] `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage -- --no-color`, `npm run build`, and `npm run size:check` all pass
- [ ] Independent `/verify-simon` pass completed (delegated to Overseer)

## Overseer Closeout [2026-12-18]
- Verified PASS by fresh /verify-simon subagent c_505878f0df87fd53; merged to v1.1 & main.
