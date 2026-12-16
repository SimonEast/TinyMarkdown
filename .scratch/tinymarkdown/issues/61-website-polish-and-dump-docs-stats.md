# Ticket #61: Website Polish, Human-Readable Size Formatting & `dump-docs-stats.mjs` 7-Preset Update

- **Status:** ready-for-review
- **Type:** chore
- **Priority:** high
- **Review:** batch
- **Created:** 2026-12-16

## Executive Summary & Action Steps
Apply CEO feedback to the public GitHub Pages showcase site (`index.html`), documentation (`README.md`, `docs/PRESETS.md`), and the `scripts/dump-docs-stats.mjs` CLI stats generator so all public-facing numbers are fresh, readable, and free of internal repo notes.

## Scope & Acceptance Criteria
1. **Website Copy & Fresh Stats (`index.html`)**:
   - Remove the internal note *"Populated automatically from `demo/build-stats.json` and `tests/conformance/baseline.json` so every metric stays in sync with the repository."* (and any similar internal file-path sync note) from public-facing copy on `index.html`.
   - Sync `index.html` with the latest verified `main` numbers (`1,819` automated tests, `99.38%` line / `95.57%` branch / `100%` function coverage, `90.5%` CommonMark 0.31.2 `590/652`, 7 tree-shakable presets, 24 modules).
2. **Human-Readable Size Formatting (`index.html`, `demo/app.ts` if rendered dynamically, `scripts/dump-docs-stats.mjs`, `README.md`, `docs/PRESETS.md`)**:
   - Write **`bytes`** instead of **`B`** (specifically update `"Core: 847 B min+gzip"` → `"Core: 847 bytes gzipped"`, and apply consistently across hero badges, cards, tables, and `dump-docs-stats.mjs`).
   - Format sizes in **`KB`** once they exceed **`1.5 KB`** (`> 1,536` bytes, e.g., `1.88 KB`, `2.50 KB`, `23.69 KB`), and keep sizes `<= 1,536` bytes in **`bytes`** (e.g., `847 bytes`, `1,254 bytes`).
3. **Update `scripts/dump-docs-stats.mjs` & Tests (`scripts/tests/dump-docs-stats.test.ts`)**:
   - Extend `parsePresetMemberships()` to parse all **7 presets** (`basicPreset`, `standardPreset`, `qaPreset`, `gfmSafePreset`, `gfmPreset`, `commonmarkPreset`, `commonmarkWithFullEntitiesPreset`) instead of only `basicPreset` and `standardPreset`.
   - Update the `Presets Bundle` label so it accurately reflects all 7 presets combined before tree-shaking (not just `basicPreset + standardPreset`).
   - Use the new `bytes` / `KB (> 1.5 KB)` size formatter in `dump-docs-stats.mjs` output, and update `scripts/tests/dump-docs-stats.test.ts` to cover 7-preset parsing and the `1.5 KB` threshold boundary (`1536` → `1,536 bytes`, `1537` → `1.50 KB`).
4. **Verification Gates**:
   - `npm run typecheck`, `npx vitest run --no-color` (including `demo/tests/ui.test.ts` and `scripts/tests/dump-docs-stats.test.ts`), `npm run build:site`, `npm run docs:stats`, and `npm run size:check` (Core Engine `847 B` gzip `<= 1,024 B`) all pass.
   - Verify `index.html` in headless Chromium (`demo/tests/ui.test.ts` + quick DOM text check confirming no `build-stats.json` note and `"847 bytes gzipped"` visible).

## Completion checklist (do not skip)
- [x] Internal `build-stats.json` / `baseline.json` note removed from public `index.html`
- [x] All sizes formatted with `bytes` (not `B`) and `KB` above `1.5 KB` (`> 1,536` bytes), including `"Core: 847 bytes gzipped"`
- [x] `scripts/dump-docs-stats.mjs` updated for all 7 presets + updated unit tests
- [x] `index.html` stats refreshed with latest `main` numbers (`90.5%` CommonMark, `1,819` tests, `99.38%` line coverage)
- [x] Typecheck, full test suite (incl. UI), `build:site`, and `size:check` pass
- [x] Fresh `/verify-simon` subagent returned `PASS`

## Changes made [2026-12-16]
- **`scripts/dump-docs-stats.mjs` & `scripts/tests/dump-docs-stats.test.ts`**:
  - Added and exported `formatSize(bytes)` (`<= 1,536 bytes` → `X,XXX bytes`; `> 1,536 bytes` → `X.XX KB`) and applied it across headline metrics, bundle summary rows, and individual module rows.
  - Extended `parsePresetMemberships()` to parse all 7 presets (`basicPreset`, `standardPreset`, `qaPreset`, `gfmSafePreset`, `gfmPreset`, `commonmarkPreset`, `commonmarkWithFullEntitiesPreset`), recursively expanding internal/exported spreads (including `standardWithEmphasis`) and normalizing factory calls (`autolink()`, `htmlWhitelist()`).
  - Updated the `Presets Bundle` label to `(all 7 presets combined, pre-tree-shaking)`, added `htmlEntities` to `MODULE_SUMMARIES`, and updated the `fullCommonMark` profile label.
  - Expanded `scripts/tests/dump-docs-stats.test.ts` with `test.each()` boundary tests for `formatSize()` (`1536` → `1,536 bytes`, `1537` → `1.50 KB`) and 7-preset parsing/CLI checks.
- **Website (`index.html`, `demo/showcase.ts`, `demo/app.ts`, `demo/tests/ui.test.ts`)**:
  - Removed all public-facing references to `demo/build-stats.json` and `tests/conformance/baseline.json` from `index.html` (both the `#stats` section lead and the `#compare` table footnote).
  - Updated `"Core: 847 B min+gzip"` → `"Core: 847 bytes gzipped"` in `index.html` and `demo/app.ts`, exported `formatSize()` from `demo/showcase.ts`, and reused it across hero stats, comparison table, bundle summary table, individual module sizes table, playground module dropdown badges, and playground sample text.
  - Updated `MODULE_META` in `demo/showcase.ts` with `htmlEntities` and 7-preset memberships, updated `Presets Bundle` and `fullCommonMark` labels, and refreshed `index.html` with verified `main` numbers (`1,819` automated tests, `99.38%` line / `95.57%` branch / `100%` function coverage, `90.5%` CommonMark 0.31.2 `590 / 652`, 15 sections at 100%, 7 presets, 24 modules).
  - Updated headless Chromium assertions in `demo/tests/ui.test.ts` to verify `"Core: 847 bytes gzipped"`, absence of `build-stats.json` / `baseline.json` in `document.body.textContent`, and `bytes` / `KB (> 1.5 KB)` formatting across showcase tables.
- **Docs (`README.md`, `docs/PRESETS.md`)**:
  - Applied consistent `bytes` / `KB (> 1.5 KB)` formatting (removing `B` suffixes, changing `emphasis` from `1.19 KB` to `1,220 bytes`, and removing `(2,558 B)` style parentheticals in `docs/PRESETS.md`).
  - Refreshed `README.md` comparison, bundle size, 24-module 7-preset table, and CommonMark 0.31.2 coverage tables (`590 / 652` / `90.5%`, 15 sections at 100%) to match `npm run docs:stats`.

## Steps to verify
1. Run `npm run docs:stats` and verify:
   - `Core Engine` shows `1.60 KB` minified / `847 bytes` gzipped; `Presets Bundle` is labeled `(all 7 presets combined, pre-tree-shaking)` at `22.49 KB`; `Full Library` is `23.69 KB`.
   - Modules `<= 1,536 bytes` show `bytes` (e.g., `htmlWhitelist` = `1,254 bytes`), while `> 1,536 bytes` show `KB` (`lists` = `1.51 KB`, `htmlUnrestricted` = `1.88 KB`, `referenceLinks` = `2.44 KB`, `htmlEntities` = `10.87 KB`), and all 7 presets appear in the `Presets` column.
2. Start the showcase site (`npm run dev` or build via `npm run build:site`) and check in a browser:
   - Top nav pill displays `Core: 847 bytes gzipped` (no `B min+gzip`).
   - Hero stats show `847 bytes`, `24`, `0`, `90.5%`.
   - Neither `build-stats.json` nor `baseline.json` appears anywhere in visible page text.
   - Open the Playground `Modules` dropdown and verify individual plugin badges and the estimated gzipped footer use `bytes` (`<= 1,536`) and `KB` (`> 1,536`) with no `B` suffix (e.g., click `Core` preset to verify `~847 bytes gzipped`).
   - Expand `Individual module sizes (24 plugins, smallest first)` in `#stats` and verify `htmlEntities` (`10.87 KB`) and 7-preset tags render cleanly.
3. Run `npm run typecheck`, `npx vitest run --no-color`, `npm run build:site`, and `npm run size:check` — all should pass with Core Engine at `847 B` (`+0 B`) and `demo/build-stats.json` / `tests/conformance/baseline.json` unchanged.

## Verification brake
- **2026-12-16 — PASS** (Fresh `/verify-simon` Subagent ID: `c_39bbada8fd2bdeaa`): Audited all 9 modified files. Confirmed zero `build-stats.json` / `baseline.json` references on `index.html`, zero `B` / `min+gzip` suffixes across public/doc files, `"Core: 847 bytes gzipped"`, 7-preset parsing + `1,536`/`1,537` byte boundary tests in `scripts/dump-docs-stats.mjs`, `npm run typecheck` (exit 0), `npx vitest run --no-color` (33/33 files, 1,828/1,828 tests incl. 10 headless Chromium UI tests and 22 docs-stats tests), `npm run build:site`, `npm run docs:stats`, and `npm run size:check` (`847 B` gzip PASS, `+0 B`).

## Code improvement opportunities
- **`demo/showcase.ts` `MODULE_META` preset drift**: `demo/showcase.ts` currently maintains a static `MODULE_META` table of 7-preset memberships and descriptions that mirrors `src/presets/index.ts` and `scripts/dump-docs-stats.mjs`. Consider importing `src/presets/index.ts` directly (or generating a tiny build-time metadata JSON) so preset tags on the website can never drift from `src/presets/index.ts`.
- **Shared `formatSize()` helper**: `scripts/dump-docs-stats.mjs` (Node ESM `.mjs`) and `demo/showcase.ts` (browser TypeScript) both define the same `1,536`-byte `formatSize()` helper. If more scripts/UI modules need it, a tiny shared utility (outside `src/` so core bundle stays untouched) could deduplicate the threshold constant.
