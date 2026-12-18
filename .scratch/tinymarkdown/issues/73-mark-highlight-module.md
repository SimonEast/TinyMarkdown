# Ticket #73: Highlight / Mark Module (`mark`: `==text==` → `<mark>text</mark>`)

- **Status:** resolved
- **Type:** feature
- **Target:** v1.1
- **Priority:** medium
- **Review:** batch
- **Created:** 2026-12-17

## Executive Summary + Action Steps
Add an opt-in `mark` inline plugin module (`src/modules/mark.ts`) that renders `==highlighted text==` as `<mark>highlighted text</mark>` following `markdown-it-mark` / Obsidian / MultiMarkdown-adjacent conventions, with zero changes to `src/engine.ts` (preserving the `912 bytes` Core Engine gzip size).

Action steps:
1. Create TDD unit, composition, edge-case, XSS, and ReDoS timing tests in `src/modules/tests/mark.test.ts`.
2. Implement `src/modules/mark.ts` with linear-time O(N) scanning, tag/sentinel protection, and mandatory `Supported syntax` / `Not supported` JSDoc.
3. Export `mark` as a plain `Plugin` from `src/index.ts` (strictly opt-in; not added to `basicPreset` or `standardPreset`).
4. Register `mark` in `demo/modules-registry.ts` (`FRIENDLY_NAMES` and `MODULE_DESCRIPTIONS`).
5. Run `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage -- --no-color`, `npm run build`, and `npm run size:check`.
6. Commit cleanly on `agent/v1.1-t73-mark` and hand verification back to the parent Overseer.

## Acceptance Criteria
- `==highlighted text==` renders as `<mark>highlighted text</mark>` with inner single `=` allowed (`==a=b==`).
- Space-padded delimiters (`== text ==`, `== a==`, `==a ==`), single `=`, `===`, `====`, and unclosed `==` stay literal.
- Inline code spans (`` `==not mark==` ``), fenced code blocks, and backslash escapes (`\==not mark==`) are respected.
- Composes cleanly with `bold`, `italics`, `emphasis`, `strikethrough`, `links`, `images`, `autolink`, and `htmlWhitelist` without corrupting HTML attributes containing `==`.
- Security: Phase-4 `escapeHtml` escapes raw HTML inside `==<script>alert(1)</script>==`; forged `\u001A` sentinels are stripped; linear-time O(N) scanning completes well under `150ms` even under coverage instrumentation.
- Zero changes to `src/engine.ts` (Core Engine remains `912 bytes` gzipped).
- `mark` is exported as a plain `Plugin` from `src/index.ts` (strictly opt-in — excluded from `basicPreset` and `standardPreset`) and registered in `demo/modules-registry.ts`.
- Top-level JSDoc includes `Supported syntax` and `Not supported` bulleted lists per the Module Syntax Documentation Rule.
- `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage -- --no-color`, `npm run build`, and `npm run size:check` all pass.

## Changes made [2026-12-17]
- **New opt-in plugin (`src/modules/mark.ts`)**:
  - Implemented `mark: Plugin` as a Phase-5 inline hook (`priority: 69`, matching `strikethrough`) converting `==highlighted text==` → `<mark>highlighted text</mark>`.
  - Uses strictly disjoint, ReDoS-safe `MARK_REGEX` that skips existing Phase-5 HTML tags (`<[^<>]+>`) both outside and inside highlighted spans (so URLs like `==[link](https://example.com/?a==b)==` and `[text](https://example.com/==keep==)` never break tags), rejects space-padded delimiters (`== text ==`, `== a==`, `==a ==`) and 3+ `=` runs (`===`), and preserves Phase-3 stashed sentinels (`inlineCode`, `htmlWhitelist`, backslash escapes).
  - Documented full regex subpattern breakdown and mandatory `Supported syntax` / `Not supported` JSDoc sections.
  - Standalone bundle size: `191 bytes` minified / `168 bytes` gzipped; `src/engine.ts` untouched (`912 bytes` gzipped).
- **Exports & Demo Registry (`src/index.ts`, `demo/modules-registry.ts`, `demo/build-stats.json`)**:
  - Exported `mark` from `src/index.ts` as strictly opt-in (not added to `basicPreset` or `standardPreset`).
  - Added `mark: 'Highlight / Mark'` to `FRIENDLY_NAMES` and a description to `MODULE_DESCRIPTIONS` in `demo/modules-registry.ts`, and refreshed `demo/build-stats.json` via `npm run size`.
- **Test suite (`src/modules/tests/mark.test.ts`)**:
  - Added 65 tests covering valid syntax, rejected/space-padded/triple-`=`/comparison-operator edge cases, backslash escapes, inline code & fenced code blocks, composition with `bold`/`italics`/`emphasis` (both orders)/`strikethrough`/`links`/`images`/`autolink`/`htmlWhitelist`, opt-in preset exclusion, XSS escaping & sentinel isolation, and 5,000-char ReDoS timing checks (`< 150 ms`).
  - Verified `npm run typecheck`, `npm run build`, `npm run size:check`, `npx vitest run --no-color` (36 files / 2,330 tests passed), and `npm run test:coverage -- --no-color` (100% stmts/branches/funcs/lines on `src/modules/mark.ts`).

## Steps to verify
1. Run `npm run dev` and open the interactive demo playground.
2. Confirm **Highlight / Mark** appears in the inline module list with its size badge (`168 B` gzip) and is **off** by default in Basic and Standard presets.
3. Enable **Highlight / Mark** and enter:
   - `This is ==highlighted text== with ==a = b==.` → renders `<mark>highlighted text</mark>` and `<mark>a = b</mark>`.
   - `== text ==`, `==a ==`, `== a==`, `a === b`, `==unclosed` → all remain literal text.
   - `` `==not mark==` `` and `\==not mark==` → remain literal (not highlighted).
   - `==**bold**==`, `**==bold==**`, `[==link==](https://example.com)`, `==[link](https://example.com/?a==b)==` → compose cleanly without broken tags.
   - `==<script>alert(1)</script>==` → renders escaped text inside `<mark>`, no script execution.

## Verification brake
*(Handed back to parent Overseer for fresh `/verify-simon` subagent audit)*

## Code improvement opportunities
- Consider adding `=` to `ATTR_STASH_TRIGGER` in `src/utils.ts` only if a future Phase-5 plugin emits unskipped `=` syntax inside attributes (not needed today since `mark` skips `<[^<>]+>` tags atomically, and keeping `src/utils.ts` untouched preserves Core Engine at `912 bytes`).
- After the `v1.1` batch lands, update `README.md` and `index.html` module tables via `npm run docs:stats` per the README & Website Freshness Rule.

## Completion checklist (do not skip)
- [x] `src/modules/mark.ts` implemented with linear-time O(N) regex, HTML tag skipping, and mandatory `Supported syntax` / `Not supported` JSDoc
- [x] `src/engine.ts` untouched (Core Engine remains `912 bytes` gzipped)
- [x] `mark` exported from `src/index.ts` as strictly opt-in (not in `basicPreset` or `standardPreset`) and registered in `demo/modules-registry.ts`
- [x] Comprehensive tests in `src/modules/tests/mark.test.ts` (syntax, edge cases, composition, XSS, ReDoS `< 150ms`) pass under `vitest` and `test:coverage`
- [x] `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage -- --no-color`, `npm run build`, and `npm run size:check` all pass
- [ ] Fresh `/verify-simon` subagent returned `PASS`

## Overseer Closeout [2026-12-18]
- Verified PASS by fresh /verify-simon subagent c_e7dcf665214c3c0e; merged to v1.1 & main.
