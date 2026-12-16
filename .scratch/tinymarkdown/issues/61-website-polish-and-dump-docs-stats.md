# Ticket #61: Website Polish, Human-Readable Size Formatting & `dump-docs-stats.mjs` 7-Preset Update

- **Status:** ready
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
- [ ] Internal `build-stats.json` / `baseline.json` note removed from public `index.html`
- [ ] All sizes formatted with `bytes` (not `B`) and `KB` above `1.5 KB` (`> 1,536` bytes), including `"Core: 847 bytes gzipped"`
- [ ] `scripts/dump-docs-stats.mjs` updated for all 7 presets + updated unit tests
- [ ] `index.html` stats refreshed with latest `main` numbers (`90.5%` CommonMark, `1,819` tests, `99.38%` line coverage)
- [ ] Typecheck, full test suite (incl. UI), `build:site`, and `size:check` pass
- [ ] Fresh `/verify-simon` subagent returned `PASS`
