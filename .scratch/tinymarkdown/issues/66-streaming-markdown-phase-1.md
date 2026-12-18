# Ticket #66: Streaming Markdown Phase 1 (`completePartialMarkdown`)

- **Status:** resolved
- **Type:** feature
- **Priority:** high
- **Target:** v1.1
- **Review:** batch
- **Created:** 2026-12-17

## Executive Summary + Action Steps

Implement Phase 1 of TinyMarkdown's opt-in streaming Markdown architecture (from Ticket `#65` research, Option C): a zero-dependency, strictly linear $O(N)$ stateless string healer `completePartialMarkdown(markdown, options?)` under `src/streaming/`, exported via both the new `"tinymarkdown/streaming"` subpath and tree-shakable root re-export, with **zero modifications to `src/engine.ts`** (`+0 bytes` to the Core Engine `<= 1,024 bytes` budget).

### Action Steps
1. Create internal shared fence-tracking helper `src/streaming/fenceState.ts` (`isFenceOpen`) so Phase 2 (`createMarkdownStream`) can reuse it without duplicating logic.
2. Implement `src/streaming/completePartialMarkdown.ts` and `src/streaming/index.ts`, re-exporting `completePartialMarkdown` and `CompletePartialMarkdownOptions` from `src/index.ts`.
3. Add the `"./streaming"` subpath export in `package.json`, add `streaming` to `vite.config.ts` entries so `scripts/bundle-dts.ts` emits rolled-up `dist/streaming.d.ts` and `dist/streaming.d.cts`, and extend `src/tests/package-exports.test.ts` to verify consumer `tsc --noEmit` across `bundler`, `node16` ESM, and `node16` CJS.
4. Write comprehensive unit, prefix-streaming, security/XSS, and ReDoS timing (`< 150 ms` ceiling) tests in `src/streaming/tests/completePartialMarkdown.test.ts`.
5. Run `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage`, `npm run build`, `npm run size:check`, and measure standalone gzip size of `completePartialMarkdown`.

## Acceptance Criteria

- [x] `src/engine.ts` is completely untouched (`+0 bytes` Core Engine, `912 bytes` gzipped `<= 1,024 bytes`).
- [x] `completePartialMarkdown(markdown: string, options?: CompletePartialMarkdownOptions): string` is exported from `src/streaming/index.ts`, re-exported from `src/index.ts` (tree-shakable), and exposed via `"./streaming"` in `package.json` with rolled-up `dist/streaming.d.ts` and `dist/streaming.d.cts`.
- [x] Consumer `tsc --noEmit` tests pass for both `'tinymarkdown'` and `'tinymarkdown/streaming'` under `bundler`, `node16` ESM, and `node16` CJS.
- [x] Healing is scoped linearly $O(N)$ to the active trailing block (after the last blank line) and never mutates content inside open fenced code blocks (```` ``` ```` or `~~~`).
- [x] Heals unclosed inline code spans (`` ` ``, ``` `` ```, respecting run length, escapes, and trailing backticks), bold/italic (`**`, `__`, `*`, `_`, `***`, including `**bold*` → `**bold**` and trailing whitespace before closing), and strikethrough (`~~`, including `~~strike~` → `~~strike~~`), while respecting word-internal `_` (`snake_case`) and list markers (`* `).
- [x] **Security invariants enforced**:
  - Never appends `)` to partial `[label](url` — neutralizes incomplete link syntax to plain `label` so neither broken relative links (`href="java"`) nor partial-URL `autolink` leaks occur.
  - Never auto-closes partial `![alt](url` (or `![alt` / `![alt]`) — strips incomplete image syntax cleanly until `)` arrives so no broken HTTP image requests fire mid-stream.
  - Never auto-closes partial raw HTML tags (`<scr`, `<a href="..."`) — strips trailing incomplete tag fragments by default (opt-outable, never appends `>`).
  - Preserves `SEC-02` sentinel safety (`\u001A`) and strict linear $O(N)$ runtime (no overlapping regex quantifiers; ReDoS timing assertions `< 150 ms` pass under `npm run test:coverage`).
- [x] Top-level JSDoc includes `Supported syntax` and `Not supported` bullets.
- [x] `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage`, `npm run build`, and `npm run size:check` all pass.

## Completion checklist (do not skip)

- [x] `src/streaming/fenceState.ts`, `src/streaming/completePartialMarkdown.ts`, and `src/streaming/index.ts` implemented with clean JSDoc (`Supported syntax` + `Not supported`)
- [x] `src/index.ts`, `package.json`, `vite.config.ts` updated for root + `"./streaming"` subpath exports and rolled-up `.d.ts`/`.d.cts`
- [x] `src/streaming/tests/completePartialMarkdown.test.ts` covers unit, streaming-prefix, security/XSS, and ReDoS timing tests
- [x] `src/tests/package-exports.test.ts` updated for `"./streaming"` runtime + consumer `tsc --noEmit` verification
- [x] `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage`, `npm run build`, and `npm run size:check` pass (`src/engine.ts` untouched)
- [x] Standalone gzip size of `completePartialMarkdown` measured and documented (`1,878 bytes` / `1.83 KB` min+gzip, `4,325 bytes` minified)
- [x] Ticket living audit log (`## Changes made`, `## Steps to verify`, `## Code improvement opportunities`) updated before handoff to Overseer for `/verify-simon`

## Changes made [2026-12-17]
- **Internal fence-state helper (`src/streaming/fenceState.ts`)**:
  - Added linear $O(N)$ `isFenceOpen(markdown)` tracking CommonMark §4.5 fenced code blocks (```` ``` ```` and `~~~`, backtick-free info strings, matching closing fence lengths with trailing-whitespace-only check, and fences nested inside blockquotes). Designed to be shared with Phase 2 (`createMarkdownStream`) without leaking into public `.d.ts` bundles.
- **Stateless streaming Markdown healer (`src/streaming/completePartialMarkdown.ts`, `src/streaming/index.ts`)**:
  - Implemented `completePartialMarkdown(markdown, options?)` and `CompletePartialMarkdownOptions` (`inlineCode`, `emphasis`, `strikethrough`, `links`, `incompleteHtml`, all defaulting to `true`) with zero edits to `src/engine.ts`.
  - Scoped healing linearly to the active trailing block after the last blank line (`\n[ \t\r]*\n`), returning immediately when inside an open fenced code block.
  - Added strictly linear $O(N)$ inline code span scanner/closer (preserving run lengths, escapes, and inserting a separating space before closing ticks when content ends with `` ` ``), safe link/image neutralizer (`[label](url` → `label`, `![alt](url` / `![alt` / `![alt]` → `""`, never appending `)`), trailing partial HTML tag stripper (`<[a-zA-Z!/][^>]*$`, never appending `>`), and LIFO emphasis/strikethrough delimiter stack (supporting `**`, `__`, `*`, `_`, `***`, `~~`, partial closers like `**bold*` → `**bold**` and `~~old~` → `~~old~~`, right-flanking insertion before trailing whitespace, intraword `_` suppression, and link-URL exclusion).
  - Added complete JSDoc with `Supported syntax`, `Not supported`, usage example, `@param`, and `@returns`.
- **Exports, bundling & declarations (`src/index.ts`, `package.json`, `vite.config.ts`)**:
  - Re-exported `completePartialMarkdown` and `CompletePartialMarkdownOptions` from `src/index.ts` (tree-shakable).
  - Added `"./streaming"` subpath export in `package.json` with nested `"import"` / `"require"` `"types"` + `"default"` entries.
  - Added `streaming` entry to `vite.config.ts` so `scripts/bundle-dts.ts` emits self-contained `dist/streaming.d.ts` and `dist/streaming.d.cts` with zero leaked internals (`isFenceOpen` excluded).
- **Tests (`src/streaming/tests/completePartialMarkdown.test.ts`, `src/tests/package-exports.test.ts`)**:
  - Added 103 unit, block-scoping, option-toggle, character-by-character XSS/security (`javascript:` links, partial `https` autolink suppression, partial `<img>` suppression, partial HTML under `htmlWhitelist`/`htmlUnrestricted`, `SEC-02` `\u001A` safety), and ReDoS `< 150 ms` timing tests (`src/streaming` coverage: `92.04% Stmts / 93.33% Branch / 93.53% Lines`).
  - Extended `src/tests/package-exports.test.ts` to verify `dist/streaming.{js,cjs,d.ts,d.cts}`, JSDoc preservation, zero leaked `isFenceOpen`, dual ESM/CJS runtime imports, and isolated consumer `tsc --noEmit` across `bundler`, `node16` ESM, and `node16` CJS.
- **Measured sizes**:
  - Core Engine: `912 bytes` (`0.89 KB`) min+gzip (`+0 bytes`, `<= 1,024 bytes` PASS).
  - `completePartialMarkdown` standalone (`src/streaming/index.ts`, Terser + gzip): `4,325 bytes` minified, `1,878 bytes` (`1.83 KB`) min+gzip.

## Steps to verify
1. Run `npm run typecheck && npm run build && npx vitest run --no-color && npm run test:coverage && npm run size:check` and confirm:
   - `npm run typecheck` exits `0`.
   - `npm run build` emits `dist/streaming.js`, `dist/streaming.cjs`, `dist/streaming.d.ts`, `dist/streaming.d.cts` with no `dist/streaming/` directory leak.
   - All `36/36` test files (`2,374/2,374` tests, including `src/streaming/tests/completePartialMarkdown.test.ts` and consumer `tsc --noEmit` suites in `src/tests/package-exports.test.ts`) pass.
   - `npm run size:check` reports Core Engine `912 B` gzip (`<= 1,024 B`, `PASS`) and `git diff v1.1 -- src/engine.ts` is empty.
2. Spot-check streaming edge cases:
   - `completePartialMarkdown('Click [here](javascript:alert(1)')` → `'Click here'` (never emits `<a href="java"`).
   - `completePartialMarkdown('Look ![img](https://example.com/a.pn')` → `'Look '` (never emits `<img`).
   - `completePartialMarkdown('This is **bold*')` → `'This is **bold**'` (renders `<strong>bold</strong>` without italic flash).
   - `completePartialMarkdown('```ts\nconst x = "**not bold"')` → unchanged (open fence untouched).

## Verification brake
*(Pending independent `/verify-simon` run by Overseer)*

## Code improvement opportunities
- **Bundle size tightening (`1.83 KB` -> `~0.9–1.2 KB` gzipped)**: A follow-up pass (or alongside Phase 2 `createMarkdownStream`) can fold `isFenceOpen` line scanning and skip-span merging to trim ~400–600 bytes gzipped without sacrificing readability or linear $O(N)$ guarantees.
- **Docs & demo showcase**: Document `tinymarkdown/streaming` in `README.md` and add a live "Simulate LLM Stream" toggle to the interactive demo playground once Phase 2 (`createMarkdownStream`) lands.
- **Size tracking**: Add `src/streaming/index.ts` as an informational entry in `scripts/verify-size.mjs` so streaming bundle sizes are tracked automatically on every release.

## Overseer Closeout [2026-12-18]
- Verified PASS by fresh /verify-simon subagent c_7ce09efcb1807a37; merged to v1.1 & main.
