---
ID: 116
Title: Website, Demo & README CommonMark Messaging + Stats Refresh (7 Presets, 100% Opt-In, Composable commonmarkSpec)
Status: resolved
Priority: high
Review: auto
Type: docs
Track: tinymarkdown
---

# Ticket #116: Website, Demo & README CommonMark Messaging + Stats Refresh

## Executive Summary + Action Steps
- **Goal**: Refresh the public showcase website (`index.html`, `demo/showcase.ts`), `README.md`, and docs (`docs/PRESETS.md`, `docs/MODULES.md`) to reflect the completed `v2.0.0` `main` state after Tickets `#111`–`#115`: **7 presets** (`commonmarkFull` dropped), decoupled `htmlEntities`, modular robustness (`commonmark` + `htmlEntities` `95.4%`), and **composable `commonmarkSpec` IR output** with incompatible-plugin warnings — using clear, newcomer-friendly CommonMark messaging.
- **Action Steps**:
  1. Run `npm run size` (or `node scripts/verify-size.mjs`) to refresh `demo/build-stats.json` with live post-`#115` numbers, and verify `npm run docs:stats`.
  2. Update `scripts/dump-docs-stats.mjs` (around line 184) and `scripts/tests/dump-docs-stats.test.ts` to reflect **7 presets** (no `commonmarkFull`) and accurate `commonmarkSpec` / `commonmark` descriptions.
  3. Update `index.html` and `demo/showcase.ts` per CEO-approved CommonMark messaging:
     - **Hero**: Show **`100%`** (`CommonMark 0.31.2 (opt-in)`), removing confusing `"94.2% modular · 100% opt-in"` phrasing.
     - **Comparison table**: Show **`100%`** *(via `commonmarkSpec`)*.
     - **Stats panel**: Show **only** the two `commonmarkSpec` bars: **`100.0%`** (`652/652`, full opt-in with `htmlEntities` + trusted-input options) and **`99.1%`** (`646/652`, XSS-safe default framed explicitly as an intentional security win, NOT a gap) + a concise 1-line note explaining that lighter modular presets (`basic`, `standard`, `gfmSafe`, `commonmark`) intentionally omit raw HTML or the 7.6 KB HTML5 entity table.
     - Remove the old `68.6%` / `76.4%` bars and stale v1.1 names (`standardPreset`, `tinyMarkdownStandard`, `commonmarkFull`).
     - **Quickstart "CommonMark Opt-in" tab**: Show clean `v2.0.0` usage (`tinyMarkdown(commonmarkSpec(), htmlEntities)`) and note that `commonmarkSpec` now emits real IR tuples and composes with extension plugins (`frontmatter`, `tables`, `taskLists`, `headingIds`, `toc`, `codeHighlight`, `strikethrough`, `math`, `emojis`, `typography`, `footnotes`, `safeOutput`).
  4. Update `README.md`, `docs/PRESETS.md`, and `docs/MODULES.md` so preset counts (**7 presets**), bundle sizes (human-readable per `AGENTS.md`: `bytes` up to `1,536 bytes`, `KB` above `1.5 KB`), test counts (**`3,996` tests across `61` files**), dual-callable factory plugin syntax, and CommonMark messaging match `index.html` and live code.
  5. Update `demo/tests/ui.test.ts` assertions where the old parity copy/bars changed, and verify the headless browser UI suite passes.

## Constraints & Guardrails
- **Human-readable sizes (`AGENTS.md`)**: Write **`bytes`** (not `B`) up to `1,536 bytes`, and **`KB`** above `1.5 KB` (e.g., `982 bytes`, `1,008 bytes`, `25.16 KB`, `50.72 KB`, `8.48 KB`).
- **No internal sync notes on website**: Do not mention `demo/build-stats.json` or `tests/conformance/baseline.json` in public-facing website copy.
- **No `"Plain English"` phrase** anywhere in docs/copy.
- **Keep `package.json` at `1.2.1`** (release version bump happens separately during `v2.0.0` release prep).
- **Use `edit-file`** for surgical edits on existing files.

## Acceptance Criteria
- [x] `index.html` hero shows `100%` (`CommonMark 0.31.2 (opt-in)`), comparison table shows `100%` *(via `commonmarkSpec`)*, and stats panel shows only the two `commonmarkSpec` bars (`100.0%` + `99.1%` framed as intentional XSS-safe default) plus a 1-line note explaining lighter presets.
- [x] Stale references removed across `index.html`, `demo/showcase.ts`, `README.md`, `docs/PRESETS.md`, `docs/MODULES.md`, and `scripts/dump-docs-stats.mjs`: zero `commonmarkFull`, zero `"94.2% modular"`, and zero `68.6%`/`76.4%` stats bars (with `standardPreset` / `tinyMarkdownStandard` retained only in `docs/PRESETS.md` `## Deprecated v1.1 Aliases`).
- [x] Quickstart "CommonMark Opt-in" tab updated to show `tinyMarkdown(commonmarkSpec(), htmlEntities)` and composable extensions.
- [x] `demo/build-stats.json`, preset counts (**7 presets**), bundle sizes (human-readable `bytes`/`KB`), and test counts match live post-`#115` outputs.
- [x] `scripts/tests/dump-docs-stats.test.ts` and `demo/tests/ui.test.ts` updated and passing.
- [x] `npm run typecheck`, `npm run build`, `npm run size:check`, and `npx vitest run --no-color` all pass with 0 failures.

## Changes made [2026-12-31]
- **Model**: `unknown`
- **Why**: Refresh public showcase website (`index.html`, `demo/showcase.ts`), `README.md`, `docs/PRESETS.md`, `docs/MODULES.md`, and `scripts/dump-docs-stats.mjs` to reflect post-`#115` `v2.0.0` `main` state (**7 presets**, decoupled `htmlEntities`, modular robustness `95.4%`, composable `commonmarkSpec` IR output, **`3,996` tests across `61` files**).
- **Files updated**:
  - `demo/build-stats.json` — refreshed via `npm run size` (Core `982 bytes`, Streaming `1,008 bytes`, Presets `25.16 KB`, Full `50.72 KB`, `htmlEntities` `7.67 KB`, `commonmarkSpec` `8.88 KB`).
  - `scripts/dump-docs-stats.mjs` & `scripts/tests/dump-docs-stats.test.ts` — updated 7-preset count and CommonMark conformance profile keys (`commonmarkSpecFull`, `commonmarkSpecSafe`, `fullCommonMark`, `fullSafe`, `standard`).
  - `demo/showcase.ts` — updated `MODULE_META` for 44 modules / 7 presets, replaced the 3 old conformance bars (`94.2%`/`76.4%`/`68.6%`) with only the 2 `commonmarkSpec` bars (`100.0%` full + `99.1%` XSS-safe default framed as an intentional security win).
  - `index.html` — hero updated to `100%` (`CommonMark 0.31.2 (opt-in)`), comparison table to `100%` *(via `commonmarkSpec`)*, stats section lead to `3,996 automated tests across 61 test files` / `7 tree-shakable presets` / `44 modules`, 1-line note explaining lighter modular presets, Quickstart "CommonMark Opt-in" tab updated to `tinyMarkdown(commonmarkSpec(), htmlEntities)` with composable extensions, legacy aliases corrected to `12`.
  - `README.md`, `docs/PRESETS.md`, `docs/MODULES.md` — synced 7 presets, 44 modules, 12 legacy aliases, human-readable sizes, CommonMark messaging, and added `### commonmarkSpec` section in `docs/MODULES.md`.
  - `demo/tests/ui.test.ts` — updated assertions for `all 7 presets combined, pre-tree-shaking`, `1,008 bytes`, and 2 `#conformance-profiles` rows.
- **Note**: `package.json` remains at `1.2.1` until `v2.0.0` release prep. Stale grep across all 6 target files returned 0 matches.

## Verification brake
- **2026-12-31 — Pass 1 (`/verify-simon`):** `FAIL` (2 Major: `autolink` dropped `commonmark` preset due to `parsePresetMemberships` comma-split bug in `scripts/dump-docs-stats.mjs`, and bulk replace corrupted the `standard` row in `docs/PRESETS.md` `## Deprecated v1.1 Aliases`). Both fixed in `67b438d`.
- **2026-12-31 — Pass 2 (fresh `/verify-simon`):** **`PASS`** (`596ddaf..67b438d`, Model: `unknown`). `npm run typecheck` (`0`), `npm run build` (`0`), `npm run size:check` (Core **`982 bytes`**, Streaming **`1,008 bytes`**), `npm run docs:stats` (`0`), `npx vitest run --no-color`: **`61/61` files, `3,996/3,996` tests** (incl. `18/18` headless UI tests). 0 Critical, 0 Major, 2 Minor non-blocking notes (`dump-docs-stats.mjs` counts 60 test files vs Vitest's 61; flat-paren regex in `parsePresetMemberships`).

## Code improvement opportunities
*(Non-blocking follow-ups)*

## Steps to verify
1. `export PATH="$HOME/.local/node22/bin:$HOME/.local/bin:$PATH"`
2. `npm run typecheck`
3. `npm run build`
4. `npm run size:check`
5. `npx vitest run --no-color`

## Completion checklist (do not skip)
- [x] Implementation complete and committed on worktree branch
- [x] Fresh `/verify-simon` subagent returned `PASS`
- [x] All acceptance criteria checked off individually
- [x] Merged `--no-ff` onto `main` and post-merge gates verified
