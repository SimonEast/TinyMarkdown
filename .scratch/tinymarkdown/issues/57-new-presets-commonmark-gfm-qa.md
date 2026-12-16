# Ticket #57: New Tree-Shakable Presets (`qa`, `gfmSafe`, `gfm`, `commonmark`, `commonmarkWithFullEntities`)

- **Status:** ready-for-review
- **Type:** feat
- **Priority:** high
- **Review:** batch
- **Created:** 2026-12-16

## Executive Summary & Action Steps
Expand `src/presets/index.ts` (and `tinymarkdown/presets`) beyond `basicPreset` and `standardPreset` with five tree-shakable, real-world presets so developers can pick an exact safety/spec profile in one import without bundling unused modules:
- **`qaPreset` / `tinyMarkdownQa`** (Stack Overflow / Q&A / forum style): `standardPreset` + `tables`, `strikethrough`, `indentedCodeBlocks`, `autolink()`, `typography`, `htmlWhitelist()`.
- **`gfmSafePreset` / `tinyMarkdownGfmSafe`** (**GitHub Issues & Pull Requests** / untrusted user docs — specially call out GitHub Issues/PRs in JSDoc, `docs/PRESETS.md`, `README.md`, and `index.html` since developers immediately recognize that trust model: tables, checklists, strikethrough, autolinks, code blocks, and safe HTML allowlist, never arbitrary raw HTML): `standardPreset` (swapping `bold`+`italics` → `emphasis`) + `tables`, `strikethrough`, `taskLists`, `autolink()`, `indentedCodeBlocks`, `htmlWhitelist()`.
- **`gfmPreset` / `tinyMarkdownGfm`** (Trusted GitHub READMEs & static sites): same as `gfmSafePreset` but with `htmlUnrestricted` (explicit security warning in JSDoc).
- **`commonmarkPreset` / `tinyMarkdownCommonmark`** (Spec-aligned CommonMark without 11 KB entity table): `standardPreset` (swapping `bold`+`italics` → `emphasis`) + `indentedCodeBlocks`, `autolink()`, `htmlUnrestricted`.
- **`commonmarkWithFullEntitiesPreset` / `tinyMarkdownCommonmarkWithFullEntities`** (Full CommonMark parity including §2.5 HTML5 entities for easy spec comparison): `[...commonmarkPreset, htmlEntities]`.

## Scope & Acceptance Criteria
1. **`src/presets/index.ts` & `src/index.ts`**:
   - Export all five new preset arrays and pre-configured `tinyMarkdown*` instances from `src/presets/index.ts` (and re-export from `src/index.ts` if existing presets are re-exported there).
   - Ensure `basicPreset` and `standardPreset` remain completely unchanged (`+0 B` Core Engine).
   - Explicitly highlight **GitHub Issues & Pull Requests** in `gfmSafePreset` / `tinyMarkdownGfmSafe` JSDoc and docs.
   - Add clear JSDoc security warnings on `gfmPreset`, `commonmarkPreset`, and `commonmarkWithFullEntitiesPreset` noting they include `htmlUnrestricted` (trusted input only) and pointing untrusted-input users to `gfmSafePreset` / `qaPreset`.
   - Ensure `htmlEntities` is ONLY included in `commonmarkWithFullEntitiesPreset` (never in `basic`, `standard`, `qa`, `gfmSafe`, `gfm`, or `commonmark`).
2. **Documentation Split (CEO Requirement — Keep `README.md` Concise)**:
   - Create a dedicated **`docs/PRESETS.md`** containing the full preset reference (exact module lists, security/HTML policy, gzipped sizes, and code examples for all 7 presets).
   - Keep **`README.md`** concise with only a brief summary list of presets (calling out `gfmSafePreset` for GitHub Issues & PRs) and a direct link out to `docs/PRESETS.md` (and update `index.html` Quickstart / Presets section per `AGENTS.md`).
3. **Conformance, Demo & Tests**:
   - Update `tests/conformance/profiles.mjs` so `fullCommonMark` (and/or `commonmarkPreset` vs `commonmarkWithFullEntitiesPreset`) compares cleanly against the new presets.
   - Add preset buttons/support in `demo/app.ts` and update `scripts/dump-docs-stats.mjs` preset membership parsing if needed.
   - Add unit & security tests in `src/presets/tests/presets.test.ts` verifying XSS safety of `qaPreset` and `gfmSafePreset` (blocking `<script>`, `javascript:` links, etc.) and expected feature coverage of all 7 presets.
4. **Verification Gates**:
   - `npm run typecheck`, `npx vitest run --no-color`, `npm run build`, `npm run build:site`, `npm run size:check` (Core Engine `<= 1,024 B` gzip) all pass.

## Completion checklist (do not skip)
- [x] All acceptance criteria verified
- [x] Typecheck passes (`npm run typecheck`)
- [x] Full test suite passes (`npx vitest run --no-color`)
- [x] Bundle size check passes (`npm run size:check`, Core Engine `<= 1,024 B` gzip)
- [x] Full preset details placed in `docs/PRESETS.md` with brief summary + link in `README.md` (explicitly noting `gfmSafePreset` for GitHub Issues & PRs)
- [x] Fresh `/verify-simon` subagent returned `PASS`

## Changes made 2026-12-16
- **`src/presets/index.ts` & `src/index.ts`**:
  - Added 5 new tree-shakable preset arrays (`qaPreset`, `gfmSafePreset`, `gfmPreset`, `commonmarkPreset`, `commonmarkWithFullEntitiesPreset`) and 5 pre-configured parser instances (`tinyMarkdownQa`, `tinyMarkdownGfmSafe`, `tinyMarkdownGfm`, `tinyMarkdownCommonmark`, `tinyMarkdownCommonmarkWithFullEntities`), annotated with `/*#__PURE__*/` so bundlers drop unused presets (including the ~11 KB `htmlEntities` table).
  - Kept `basicPreset` and `standardPreset` unchanged (`847 B` gzip Core Engine, `+0 B`).
  - Explicitly highlighted **GitHub Issues & Pull Requests** in `gfmSafePreset` / `tinyMarkdownGfmSafe` JSDoc, and added `@security` warnings on `gfmPreset`, `commonmarkPreset`, and `commonmarkWithFullEntitiesPreset` pointing untrusted-input users to `gfmSafePreset` / `qaPreset`.
  - Re-exported all 10 new symbols from `src/index.ts`.
- **Documentation (`docs/PRESETS.md`, `README.md`, `index.html`)**:
  - Created `docs/PRESETS.md` with the complete preset reference: quick comparison table with verified tree-shaken min+gzip sizes, per-preset module lists, security/HTML policies, code examples, module membership matrix, and extension guide.
  - Updated `README.md` Quickstart with a concise 7-preset summary (calling out `gfmSafePreset` for GitHub Issues & PRs) and a link to `docs/PRESETS.md`.
  - Updated `index.html` Quickstart Presets tab, Features card, footer, and Playground Modules popover with preset buttons (`Q&A`, `GFM Safe`, `GFM`, `CommonMark`).
- **Demo, Conformance & Tests**:
  - Updated `demo/modules-registry.ts` (`EXCLUDED_KEYS`) so the 10 new preset/parser exports are excluded from auto-discovered module checkboxes.
  - Updated `demo/app.ts` and `demo/styles.css` to wire up the new playground preset buttons with wrapping `.presets-row` layout.
  - Added `commonmark` (542/652, 83.1%) and `commonmarkWithFullEntities` (551/652, 84.5%) profiles to `tests/conformance/profiles.mjs` without modifying `demo/build-stats.json` or `tests/conformance/baseline.json`.
  - Expanded `src/presets/tests/presets.test.ts` (94 tests) covering composition invariants (`htmlEntities` & `htmlUnrestricted` guardrails), functional coverage across all 7 presets, and live-tag XSS safety across all 4 safe presets.
  - Expanded `src/tests/package-exports.test.ts` to verify all 7 presets and instances across `dist/index.d.ts`, `dist/presets/index.d.ts`, ESM, and CJS.

## Steps to verify
1. Run `npm run typecheck`, `npm run build`, `npm run build:site`, `npm run size:check`, and `npx vitest run --no-color` — confirm all pass with Core Engine at `847 B` gzip and `demo/build-stats.json` / `tests/conformance/baseline.json` unmodified.
2. Run `node tests/conformance/run.mjs --profile=commonmark` and `node tests/conformance/run.mjs --profile=commonmarkWithFullEntities` — confirm both run cleanly and show the §2.5 entity delta (`542/652` vs `551/652`).
3. Open the interactive demo (`npm run dev`), open the **Modules** dropdown, and click **Q&A**, **GFM Safe**, **GFM**, and **CommonMark** to verify the exact expected modules toggle and active button highlighting updates cleanly.
4. In the **GFM Safe** preset, paste `<script>alert(1)</script>`, `<img src="x" onerror="alert(1)">`, `- [x] Task`, and `<kbd>Ctrl+C</kbd>` — confirm `<script>` and `onerror` are neutralized while task lists and `<kbd>` render.
5. Review `README.md` (concise preset summary + link), `docs/PRESETS.md` (full matrix & security warnings), and `index.html` Quickstart Presets tab.

## Verification brake
- **2026-12-16 — PASS** (Fresh `/verify-simon` Subagent ID: `c_ca76f2c509ae63d5`): Audited all 5 axes. Confirmed `npm run typecheck` (0 errors), `npm run build` + `npm run build:site`, `npm run size:check` (Core Engine `847 B` gzip `<= 1,024 B`), `npx vitest run --no-color` (31/31 files, 1,729/1,729 tests incl. 94 preset tests and 10 UI tests), real Vite+Terser tree-shaking (`hasHtmlEntities=false` on all 6 other presets), headless Chrome smoke test on `#preset-qa`, `#preset-gfm-safe`, `#preset-gfm`, `#preset-commonmark`, concise `README.md` + full `docs/PRESETS.md`, and **GitHub Issues & Pull Requests** callout for `gfmSafePreset`.

## Code improvement opportunities
- **Update `scripts/dump-docs-stats.mjs` for 7 presets** (from `/verify-simon` `c_ca76f2c509ae63d5`): `parsePresetMemberships()` currently only parses `basicPreset` and `standardPreset`, and the `Presets Bundle` row label still reads ``(`basicPreset` + `standardPreset`)``.
- **Tree-shaking regression test**: Add an automated Vite/Rollup tree-shaking test (e.g. in `src/tests/package-exports.test.ts` or a dedicated script) asserting that importing `tinyMarkdownGfmSafe` or `tinyMarkdownBasic` from `dist/presets.js` never bundles the ~11 KB `htmlEntities` lookup table.
- **Per-preset size tracking in `scripts/verify-size.mjs`**: Consider measuring individual tree-shaken preset sizes alongside `core`/`presets`/`full` in `verify-size.mjs` (and surfacing them in `dump-docs-stats.mjs`) so `docs/PRESETS.md` sizes can be refreshed automatically.
- **UI test coverage for new playground preset buttons**: Add a Puppeteer check in `demo/tests/ui.test.ts` clicking `#preset-gfm-safe` and verifying `emphasis`, `tables`, `taskLists`, and `htmlWhitelist` are checked while `htmlUnrestricted` and `htmlEntities` remain unchecked.
