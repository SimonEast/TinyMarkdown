# Ticket #70: `headingIds` & `toc` (Table of Contents) Modules

- **Status:** resolved
- **Type:** feature
- **Target:** v1.1
- **Priority:** medium
- **Review:** batch
- **Created:** 2026-12-17

## Executive Summary + Action Steps
Add two strictly opt-in, composable modules — `headingIds(options?)` and `toc(options?)` — on the `v1.1` branch with zero changes to `src/engine.ts` (preserving the `912 bytes` Core Engine gzip budget).

Action steps:
1. Create a tiny shared internal slug/heading helper (`src/internal/headingSlug.ts`) for linear-time `<h1..h6>` scanning, GitHub-style URL-safe `[a-z0-9-]` slugification, unique duplicate suffixing (`-1`, `-2`), and `context.data` coordination between `headingIds` and `toc`.
2. Implement `src/modules/headingIds.ts` (`headingIds(options?)` factory) with `prefix`, custom `slugify`, optional `anchor` links (`before` / `after`, escaped `symbol` & `className`), and mandatory `Supported syntax` / `Not supported` JSDoc.
3. Implement `src/modules/toc.ts` (`toc(options?)` factory) supporting both `[[toc]]` and `[TOC]` markers (case-insensitive, own line/paragraph, never inside code blocks), configurable `minLevel` / `maxLevel` (default `2`–`3`), `listType` (`'ul' | 'ol'`), `className` (default `'table-of-contents'`), standalone auto-ID assignment, seamless composition with `headingIds()`, and mandatory JSDoc.
4. Export `headingIds`, `HeadingIdsOptions`, `HeadingAnchorOptions`, `toc`, `TocOptions` from `src/index.ts` (strictly opt-in; not added to `basicPreset`/`standardPreset`) and register both in `demo/modules-registry.ts`.
5. Write comprehensive unit, composition, XSS security, and ReDoS timing tests in `src/modules/tests/headingIds.test.ts` and `src/modules/tests/toc.test.ts`.
6. Run `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage`, `npm run build`, and `npm run size:check`.

## Acceptance Criteria
1. `src/engine.ts` is untouched and Core Engine gzip size remains `<= 1,024 bytes` (`912 bytes`).
2. `headingIds(options?)` generates clean, unique, GitHub-style URL-safe `[a-z0-9-]` slug `id="..."` attributes on `h1`–`h6` headings, suffixes duplicates (`-1`, `-2`), strips inline HTML/Markdown before slugifying, supports sanitized `prefix` and `slugify`, and supports optional `anchor` links with strictly escaped `symbol`, `className`, and `href`.
3. `toc(options?)` supports both `[[toc]]` and `[TOC]` (case-insensitive) on their own paragraph/line, ignores markers inside fenced/indented code blocks and inline text, defaults to `minLevel: 2, maxLevel: 3`, `listType: 'ul'`, `className: 'table-of-contents'`, builds valid nested HTML5 `<nav class="..."><ul>...</ul></nav>`, reuses `headingIds()` IDs when composed, and auto-assigns matching `id`s when used standalone.
4. Both modules are exported from `src/index.ts` (strictly opt-in, not in `basicPreset`/`standardPreset`), registered in `demo/modules-registry.ts`, and include mandatory `Supported syntax` + `Not supported` JSDoc.
5. Comprehensive unit, edge-case, XSS injection, and ReDoS (`< 150ms`) tests pass under `npx vitest run --no-color` and `npm run test:coverage`.
6. `npm run typecheck`, `npm run build`, and `npm run size:check` all pass cleanly.

## Changes made [2026-12-17]
- **Shared linear-time heading scanner & slug helper (`src/internal/headingSlug.ts`)**:
  - Implemented `defaultSlugify()` (NFKD accent folding, punctuation stripping, `[a-z0-9-]` normalization, `'section'` fallback), `sanitizeSlug()`, `sanitizePrefix()`, `extractHeadingText()` (O(N) tag stripping + single-pass basic entity decode), `escapeSafeAttr()` (`escapeHtml` before `escapeAttr` to avoid double-encoding `&quot;`), `allocateUniqueId()` (`Set`/`Map` deduplication immune to prototype keys and explicit-number collisions), and `transformHeadings()` (strict O(N) `<h1..h6>` scanner with `[^<>]*` opening attribute match and per-level `noClose` short-circuit).
- **`headingIds` module (`src/modules/headingIds.ts`)**:
  - Implemented `headingIds(options?)` factory (`prefix`, `slugify`, `anchor: boolean | { symbol?, className?, position? }`) running as a Phase-6b render hook at priority `30` (before `lists` 50, `footnotes` 60, `toc` 70, `htmlUnrestricted` 90).
  - Publishes clean heading entries (`{ level, id, text }` before anchor injection) to `context.data` under `HEADING_IDS_KEY` for seamless `toc()` composition.
  - Preserves existing `id="..."` attributes without duplicating them and strictly escapes `symbol`, `className`, and `href`.
- **`toc` module (`src/modules/toc.ts`)**:
  - Implemented `toc(options?)` factory (`minLevel: 2`, `maxLevel: 3`, `listType: 'ul' | 'ol'`, `className: 'table-of-contents'`) with a Phase-2 block hook at priority `56` (after `codeBlocks` 20/28, `headings` 30, `lists` 50, `indentedCodeBlocks` 55) converting standalone `[[toc]]` / `[TOC]` lines into raw `['x-toc', '', undefined, true]` placeholders, and a Phase-6b render hook at priority `70`.
  - Builds valid nested HTML5 `<nav><ul|ol>...</ul|ol></nav>` via an explicit O(H) level stack (handling skipped levels and documents starting deeper than later headings).
  - Reuses `headingIds()` IDs & clean text when composed (regardless of registration order) or auto-assigns matching `id`s to matched headings when used standalone.
- **Exports & demo registry (`src/index.ts`, `demo/modules-registry.ts`, `demo/tests/app-check.test.ts`)**:
  - Exported `headingIds`, `HeadingIdsOptions`, `HeadingAnchorOptions`, `toc`, and `TocOptions` from `src/index.ts` (strictly opt-in; presets untouched).
  - Registered `headingIds` and `toc` in `FACTORY_MODULES`, `FRIENDLY_NAMES`, and `MODULE_DESCRIPTIONS` in `demo/modules-registry.ts`, and updated `demo/tests/app-check.test.ts` to assert `<h1 id="heading">Heading</h1>` when all discovered modules are enabled.
- **Test suites (`src/modules/tests/headingIds.test.ts`, `src/modules/tests/toc.test.ts`)**:
  - Added 51 tests (28 for `headingIds`, 23 for `toc`) achieving **100% Stmts / 100% Branch / 100% Funcs / 100% Lines** on both `headingIds.ts` and `toc.ts`, covering GitHub-style slugification, inline formatting stripping, deduplication, prototype-key safety, anchor links, `[[toc]]`/`[TOC]` markers, code-block/inline exclusion, nested/skipped/inverted heading levels, standalone & composed modes, XSS injection matrices, and ReDoS `< 150ms` timing verified under `npm run test:coverage`.

## Steps to verify
1. Run `npm run typecheck && npm run build && npm run size:check` and confirm:
   - Typecheck and build succeed cleanly (including rolled-up `dist/index.d.ts` and `dist/index.d.cts`).
   - `Core Engine` remains `912 bytes` gzipped (`<= 1,024 bytes`, `src/engine.ts` untouched).
2. Run `npx vitest run --no-color` and `npm run test:coverage` and confirm all 37 test files (2,316 tests) pass, including `headingIds.test.ts`, `toc.test.ts`, `demo/tests/modules-registry.test.ts`, `demo/tests/app-check.test.ts`, `demo/tests/ui.test.ts`, and `src/tests/package-exports.test.ts`.
3. Functional spot-checks:
   - `tinyMarkdown(headings, headingIds({ anchor: true })).render('## Hello\n\n## Hello')` emits `id="hello"` and `id="hello-1"` with `<a class="header-anchor" href="#..." aria-hidden="true">#</a>`.
   - `tinyMarkdown(headings, toc()).render('[[toc]]\n\n## A\n\n### B')` emits nested `<nav class="table-of-contents"><ul>...</ul></nav>` and auto-assigns `id="a"` / `id="b"`.
   - `tinyMarkdown(headings, headingIds({ prefix: 'doc-', anchor: true }), toc()).render('[TOC]\n\n## Intro')` reuses `#doc-intro` without `#` leaking into TOC link text.
   - Code blocks containing `[[toc]]` / `[TOC]` or `# Fake` remain untouched, and malicious HTML in headings or options is safely escaped/sanitized.

## Verification brake
*(Delegated to Overseer — awaiting fresh `/verify-simon` subagent pass)*

## Code improvement opportunities
- **Update `README.md` and `demo/build-stats.json` in a v1.1 docs/stats sync pass**: Run `npm run size` and `npm run docs:stats` once v1.1 feature tickets land so the demo sidebar displays live gzipped byte badges for `headingIds` (`1,195 bytes`) and `toc` (`1.60 KB`) and `README.md` lists the new opt-in modules.
- **Consider supporting explicit custom heading IDs (`# Title {#my-id}`) in a future opt-in option**: `headingIds()` intentionally leaves `{#custom-id}` out of scope for v1.1; adding an opt-in `customIds?: boolean` flag later can build cleanly on `src/internal/headingSlug.ts`.

## Completion checklist (do not skip)
- [x] `src/internal/headingSlug.ts` shared linear-time slug & heading scanner implemented
- [x] `src/modules/headingIds.ts` implemented with full options, XSS escaping, and mandatory JSDoc
- [x] `src/modules/toc.ts` implemented with `[[toc]]`/`[TOC]`, nesting, standalone/composed modes, and mandatory JSDoc
- [x] Exported from `src/index.ts` (opt-in only) and registered in `demo/modules-registry.ts`
- [x] Unit, composition, XSS, and ReDoS tests added in `src/modules/tests/headingIds.test.ts` and `src/modules/tests/toc.test.ts`
- [x] `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage`, `npm run build`, and `npm run size:check` all pass
- [x] `src/engine.ts` untouched (Core Engine remains `912 bytes`)
- [x] Committed cleanly on `agent/v1.1-t70-toc` (not pushed, not self-verified)

## Overseer Closeout [2026-12-18]
- Verified PASS by fresh /verify-simon subagent c_231262344b50dc23; merged to v1.1 & main.
