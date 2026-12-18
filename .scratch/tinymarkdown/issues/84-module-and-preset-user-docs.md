# 84 — Comprehensive User Docs: All Modules, Linked Presets & LLM Streaming Mention (`v1.1`)

- **Type:** docs
- **Status:** resolved
- **Target:** v1.1
- **Review:** auto

## Executive Summary + Action Steps

**Goal:** Create thorough, user-friendly documentation covering every TinyMarkdown module in detail (syntax examples, rendered HTML output, options, security notes, and "not supported" cross-references), update `docs/PRESETS.md` so every preset links directly to each included module's detailed section, and add a brief mention in `README.md` and `index.html` explaining how `tinymkdown/streaming` cleans up partial/streaming Markdown (ideal for LLM output).

**Action Steps:**
1. Create `docs/MODULES.md` documenting all 39 `v1.1` modules (including `ins` and `abbreviations`, plus `./streaming`) grouped logically (Block, Inline, HTML & Entities, Extensions, Streaming), each with: import snippet, options (if factory), Markdown input example, rendered HTML output, bundle size, and anchor ID.
2. Update `docs/PRESETS.md` so each of the 7 presets lists its exact included modules as clickable anchor links into `docs/MODULES.md#<module>`.
3. Update `README.md` to link prominently to `docs/MODULES.md` and `docs/PRESETS.md`, and add a brief, punchy mention (with a 3-line snippet) of cleaning up partial/streaming Markdown via `tinymkdown/streaming` (`completePartialMarkdown` + `stripTrailing`) for LLM UIs.
4. Update `index.html` (showcase website) with a brief mention of partial/streaming Markdown cleanup for LLMs (and verify headless Chromium UI tests pass).
5. Verify all module names, options, and sizes match live `src/index.ts`, `src/presets/index.ts`, `src/streaming/index.ts`, and `demo/build-stats.json` via `/verify-simon`.

## Acceptance Criteria
- [x] `docs/MODULES.md` documents every exported module in `v1.1` with concrete Markdown input + HTML output examples and options.
- [x] `docs/PRESETS.md` links every preset's included modules directly to their anchor in `docs/MODULES.md`.
- [x] `README.md` and `index.html` both include a brief mention of cleaning up partial/streaming Markdown for LLM output (`tinymkdown/streaming`), and `README.md` links cleanly to `docs/MODULES.md` and `docs/PRESETS.md`.
- [x] `npm run build:site` and `demo/tests/ui.test.ts` pass cleanly.

## Completion checklist (do not skip)
- [x] `docs/MODULES.md` created and verified against live source
- [x] `docs/PRESETS.md`, `README.md`, and `index.html` updated
- [x] `/verify-simon` fresh subagent returns `PASS`
- [x] Merged to `v1.1`

## Changes made [2026-12-18]
- Created `docs/MODULES.md` documenting all 39 exported `src/modules/*.ts` plugins (including `ins`, `abbreviations`, `mark`, `math`, `attrs`/`classes`, `alerts`, `containers`, `definitionLists`, `emojis`, `frontmatter`, `headingIds`, `htmlEntitiesLite`, `markdownInHtml`, `subSup`, `toc`) plus `completePartialMarkdown` from `tinymkdown/streaming`, grouped into Block, Inline, HTML & Entities, Extensions, and Streaming sections with predictable lowercase GitHub anchor IDs, import snippets (`tinymkdown` / `tinymkdown/streaming`), Markdown input and rendered HTML examples, full options tables for every factory, preset memberships, and human-readable bundle sizes (`bytes` up to `1,536 bytes`, `KB` above `1.5 KB`).
- Updated `docs/PRESETS.md` to link prominently to `./MODULES.md` and linked all 146 module references across all 7 preset descriptions and the Module Membership Matrix directly to `./MODULES.md#<anchor>` (verified 0 broken anchors).
- Updated `README.md` to link prominently to `docs/MODULES.md` and `docs/PRESETS.md`, added Quickstart section `4. Streaming & partial Markdown (LLM UIs)` with a concise `tinymkdown/streaming` (`completePartialMarkdown(..., { stripTrailing: true })`) snippet, and updated the module count (`39`) and expandable module table to include all 39 modules (including `ins` and `abbreviations`) + `completePartialMarkdown` with live gzipped sizes and links to `docs/MODULES.md#<anchor>`.
- Updated `index.html` to mention `tinymkdown/streaming` (`completePartialMarkdown`) for LLM streaming UIs in the 4th feature card and added `docs/MODULES.md` links in the Quickstart note and footer without modifying lines 21 or 61 (`badge-pill` version badges reserved for parallel Ticket `#89`).
- Verified `npm run typecheck`, `npx vitest run --no-color` (52 files, 3,528 tests incl. headless Chromium `demo/tests/ui.test.ts`), `npm run build:site`, and `npm run size:check` all pass cleanly.

## Steps to verify
1. Open `docs/MODULES.md` and confirm all 39 `src/modules/*.ts` plugins plus `completePartialMarkdown` (`tinymkdown/streaming`) are documented with accurate syntax examples, rendered HTML, factory options, and `tinymkdown` import paths.
2. Open `docs/PRESETS.md` and click through module links in each of the 7 presets and the Module Membership Matrix to verify every `./MODULES.md#<anchor>` link resolves to the matching section in `docs/MODULES.md`.
3. Open `README.md` and confirm prominent links to `docs/MODULES.md` and `docs/PRESETS.md`, the `tinymkdown/streaming` LLM streaming snippet, and the full 39-module + streaming size table.
4. Open the built site (`npm run build:site` / `npm run dev`) and confirm the 4th feature card mentions `tinymkdown/streaming` cleanly in the 2×2 grid, `MODULES.md` links appear in Quickstart and the footer, and version badges on lines 21 and 61 remain untouched.
5. Run `npm run typecheck`, `npx vitest run --no-color`, `npm run build:site`, and `npm run size:check` and confirm all checks pass.

## Verification brake
- [x] Pass 1 (`c_6c79f2aa5ba4c687`): **PASS** — fresh `/verify-simon` verified all 39 modules + `completePartialMarkdown`, 146/146 `./MODULES.md#<anchor>` links (0 broken), `tinymkdown` naming, human-readable size formatting, LLM streaming mentions, `typecheck`, `3,528/3,528` tests, `build:site`, and `size:check` (Core `912 bytes` gzip).

## Code improvement opportunities
- Add a lightweight CI/test script (e.g., in `scripts/tests/`) that automatically validates all relative `#anchor` links between `docs/PRESETS.md`, `README.md`, and `docs/MODULES.md` and checks that every file in `src/modules/*.ts` has a corresponding `###` section in `docs/MODULES.md`.
- In `docs/MODULES.md` under `### ins`, add `strikethrough` to the import snippet so the paired `~~old~~` example is directly copy-pasteable.
