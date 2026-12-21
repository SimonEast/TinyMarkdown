# Ticket #96: Unified Preset Naming (Option 1), `vitepress` Preset, Demo & Docs Sync

- **ID:** 96
- **Type:** feature
- **Status:** resolved
- **Review:** auto
- **Target:** v1.2
- **Blocked by:** 92, 93, 94, 95 (all resolved & merged on `main`)

## Goal
Standardize preset naming under CEO-approved **Option 1** (single short name per preset that is both callable AND composable via `.plugins`-aware `tinyMarkdown()`), add the new **`vitepress`** preset (including everything VitePress enables by default), and wire all Wave 1 modules (`codeAnnotations`, `codeGroups`, `codeHighlight`) + `vitepress` into the interactive demo, stats, and docs:

1. **Unified Preset Naming (Option 1 — `.plugins`-Aware `tinyMarkdown()`)**:
   - In `src/types.ts` & `src/engine.ts`:
     - Add `PresetInstance` (a `ParserInstance` with `readonly plugins: readonly PluginInput[]`, or attach `readonly plugins` on `ParserInstance` / `PresetInstance`) and allow `PresetInstance` (any object/function with a `plugins` array) in `PluginInput`.
     - Update `tinyMarkdown(...plugins)` so any argument with an array `.plugins` property is unpacked alongside plain hook arrays (tiny ~15–25 byte change; Core Engine must stay `<= 1,024 bytes` gzipped!).
   - In `src/presets/index.ts` (and re-exported from `src/index.ts`):
     - Export 8 clean, single-name presets that work **both** directly (`gfm('# Hi').html()`) AND inside `tinyMarkdown(gfm, math())`:
       - `basic`
       - `standard`
       - `qa`
       - `gfmSafe`
       - `gfm`
       - `commonmark`
       - `commonmarkFull`
       - `vitepress`
     - Keep all 14 previous v1.1 names (`basicPreset`, `standardPreset`, `qaPreset`, `gfmSafePreset`, `gfmPreset`, `commonmarkPreset`, `commonmarkWithFullEntitiesPreset`, `tinyMarkdownBasic`, `tinyMarkdownStandard`, `tinyMarkdownQa`, `tinyMarkdownGfmSafe`, `tinyMarkdownGfm`, `tinyMarkdownCommonmark`, `tinyMarkdownCommonmarkWithFullEntities`) as `@deprecated` aliases (pointing to the new short names / `.plugins`) so v1.1 consumers have zero breaking changes.
     - Preserve `/*#__PURE__*/` annotations so every preset remains 100% tree-shakable.
     - Exclude all new short preset names (`basic`, `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `commonmarkFull`, `vitepress`) and helper exports (`shikiHighlighter`, `prismHighlighter`) from `EXCLUDED_KEYS` in `demo/modules-registry.ts` so they don't appear as stray module cards!
2. **`vitepress` Preset** (`src/presets/index.ts`):
   - Includes everything VitePress enables by default:
     - Core/GFM: `headings`, `emphasis`, `links`, `referenceLinks`, `images`, `lists`, `taskLists`, `blockquotes`, `tables`, `strikethrough`, `hr`, `brs`, `inlineCode`, `codeBlocks`, `indentedCodeBlocks`, `autolink()`, `htmlUnrestricted` *(trusted docs default, matching VitePress — clearly marked `@security TRUSTED INPUT ONLY` like `gfm`/`commonmark`, with a JSDoc note that users rendering untrusted input can swap `htmlUnrestricted` for `htmlWhitelist()`)*
     - VitePress Extensions: `frontmatter()`, `footnotes`, `emojis()`, `headingIds({ anchor: { position: 'after' } })`, `toc()`, `containers()`, `alerts()`, `attrs()`, `codeAnnotations()`, `codeGroups()`, `safeOutput({ targetBlank: true, noreferrer: true })`
   - Update `src/presets/tests/presets.test.ts` and `src/tests/package-exports.test.ts` to cover all 8 unified presets (both direct calls AND composition via `tinyMarkdown(preset, extraPlugin)`), `@deprecated` alias parity, and `vitepress` features.
   - Bump the 3 `consumer tsc --noEmit` tests in `src/tests/package-exports.test.ts` to an explicit `15_000`ms timeout so parallel full-suite runs never flake at 5,000ms.
3. **Interactive Demo & Showcase Site**:
   - Ensure `codeAnnotations`, `codeGroups`, and `codeHighlight` are cleanly registered in `demo/modules-registry.ts` (and new short preset names + `shikiHighlighter`/`prismHighlighter` are in `EXCLUDED_KEYS`).
   - Add a **VitePress** preset button (`#preset-vitepress`) in `index.html` / `demo/app.ts` and showcase VitePress features (alerts, containers with `{open}`/`{no-title}`, code annotations, code groups) in the demo.
   - Add headless Chromium computed-style tests in `demo/tests/ui.test.ts` verifying `.vp-code-group` tab clicking (`display: block`/`none` toggling) and `.vp-code-block` line highlighting/diffs render with real computed styles in Light & Dark modes.
4. **Docs & Stats Freshness**:
   - Update `docs/MODULES.md`, `docs/PRESETS.md`, `README.md`, `index.html`, and regenerate `demo/build-stats.json` via `npm run size` (and `npm run docs:stats` if applicable).
   - Follow `AGENTS.md` size formatting (`bytes` up to `1,536 bytes`, `KB` above `1.5 KB`; never `B`).
   - Verify `npm run typecheck`, `npx vitest run --no-color`, `npm run size:check`, `npm run test:ui`, `npm run conformance`, `npm run build`, and `npm run build:site` all pass.

## Acceptance Criteria
- [x] `tinyMarkdown()` unpacks `.plugins`-carrying presets cleanly; Core Engine remains `<= 1,024 bytes` gzipped.
- [x] All 8 unified presets (`basic`, `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `commonmarkFull`, `vitepress`) exported from `src/presets/index.ts` and `src/index.ts` with `/*#__PURE__*/` tree-shaking annotations and clear `@security` JSDoc; all 14 legacy v1.1 names preserved as `@deprecated` aliases.
- [x] `vitepress` preset works both directly (`vitepress(md).html()`) and composably (`tinyMarkdown(vitepress, math(), codeHighlight(...))`); tested in `presets.test.ts` and `package-exports.test.ts` (with `15_000`ms timeouts on consumer `tsc` tests).
- [x] `demo/modules-registry.ts` excludes preset & adapter helper names cleanly; `#preset-vitepress` button wired in demo; headless Chromium UI tests verify real computed styles & interactive tab switching for `.vp-code-group` and `.vp-code-block` in Light & Dark modes.
- [x] `docs/MODULES.md`, `docs/PRESETS.md`, `README.md`, `index.html`, and `demo/build-stats.json` updated cleanly (8 presets, 43 modules).
- [x] Full suite (`typecheck`, `vitest run`, `size:check`, `test:ui`, `conformance`, `build`, `build:site`) passes with zero failures.

## Executive Summary + Action Steps
- **Scope:** Unified single-name preset API (Option 1), new `vitepress` preset, demo/UI tests, and full docs/stats refresh.
- **Action Steps:** Implement in isolated worktree `agent/t96-vitepress-preset`, verify via fresh `/verify-simon`, merge to `main` via `--no-ff`, and batch-push `main`.

## Completion checklist (do not skip)
- [x] Implementation complete and self-tested (`typecheck`, `vitest run`, `size:check`, `test:ui`, `conformance`, `build`, `build:site`)
- [x] Fresh `/verify-simon` subagent returned `PASS`
- [x] Merged to `main` and pushed

## Changes made [2026-12-22]

**Why:** Standardize TinyMarkdown presets under Option 1 single-name callable+composable exports, add the `vitepress` preset (covering all default VitePress extensions), wire Wave 1 modules + `#preset-vitepress` into the interactive demo with real computed-style Chromium UI tests, stabilize `consumer tsc --noEmit` timeouts, and sync stats/docs.

**Special things to note:**
- `tinyMarkdown(...plugins)` now unpacks any argument with an array `.plugins` property via a tiny recursive `unpack()` helper in `src/engine.ts`, keeping the Core Engine at **`957 bytes` (`0.93 KB`)** min+gzip (`<= 1,024 bytes` budget PASS).
- `vitepress` uses `htmlUnrestricted` to match VitePress's trusted-docs default and carries `@security **TRUSTED INPUT ONLY.**` JSDoc noting the `htmlWhitelist()` swap for untrusted input; `headingIds({ anchor: { position: 'after' } })` and `safeOutput({ targetBlank: true, noreferrer: true })` are enabled.
- All 14 legacy v1.1 preset names (`basicPreset`..`commonmarkWithFullEntitiesPreset`, `tinyMarkdownBasic`..`tinyMarkdownCommonmarkWithFullEntities`) remain exported as `@deprecated` aliases for zero breaking changes.
- `scripts/dump-docs-stats.mjs` and its unit test were updated from `export const <name>Preset = [...]` matching to the internal `_<name>Plugins` arrays for all 8 presets (including `commonmarkFull` and `vitepress`).

**Change outline:**
- Core types & engine: `src/types.ts` (`PresetInstance` added to `PluginInput`), `src/engine.ts` (recursive `unpack()` supporting `.plugins`).
- Presets & package entry: `src/presets/index.ts` (8 unified `/*#__PURE__*/` presets + 14 `@deprecated` v1.1 aliases + `vitepress`), `src/index.ts` (re-exports of 8 short names & `PresetInstance`).
- Tests: `src/presets/tests/presets.test.ts` (Option 1 parity, composition, `vitepress` features), `src/tests/package-exports.test.ts` (8 short preset names in `ALL_PRESET_SYMBOLS`, consumer TS fixtures, `15_000`ms timeouts on the 3 `consumer tsc --noEmit` tests).
- Demo & UI tests: `demo/modules-registry.ts` (`EXCLUDED_KEYS` for 8 short preset names + `shikiHighlighter`/`prismHighlighter`), `demo/app.ts` (`vitepress` sample, `VITEPRESS_MODULE_IDS`, `preset-vitepress`), `demo/showcase.ts` (`all 8 presets combined, pre-tree-shaking`), `index.html` (`#preset-vitepress`, sample item, updated metrics & Option 1 Quickstart), `demo/tests/ui.test.ts` (Light & Dark mode computed-style checks for `.vp-code-group` tab toggling and `.vp-code-block` highlights/diffs).
- Stats & docs: `demo/build-stats.json` (regenerated via `npm run size`), `docs/PRESETS.md`, `docs/MODULES.md`, `README.md`, `scripts/dump-docs-stats.mjs`, `scripts/tests/dump-docs-stats.test.ts`.

## Steps to verify
1. **Happy path (unit + exports + conformance):** Run `npm run typecheck`, `npx vitest run --no-color` (56 files / 3,718 tests), and `npm run conformance` (0 delta vs baseline).
2. **Core budget & build:** Run `npm run size:check` (Core Engine `957 bytes` `<= 1,024 bytes`), `npm run build`, and `npm run build:site`.
3. **Unified preset API & edge cases:** Verify direct call (`vitepress(md).html()`), composition (`tinyMarkdown(vitepress, math(), codeHighlight({ highlight }))`), and all 14 `@deprecated` v1.1 aliases in `src/presets/tests/presets.test.ts`.
4. **Demo UI (Light & Dark):** Run `npm run test:ui` (16/16) and confirm `#preset-vitepress` renders `.vp-code-group` with interactive tab clicking (`display: block`/`none`) and `.vp-code-block` line highlights/diffs with distinct computed background colors in both Light and Dark modes.
5. **Docs/stats sync:** Check `README.md`, `docs/PRESETS.md`, `docs/MODULES.md`, `index.html`, and `demo/build-stats.json` agree on `8` presets, `43` modules, `957 bytes` core, `31.70 KB` presets bundle, `39.52 KB` full library.

## Verification brake
- **Pass 1 `/verify-simon` (`c_f570ccb25e123a59`):** Returned `FAIL` solely on incomplete docs/stats freshness in `README.md`, `docs/MODULES.md`, and `index.html`.
- **Pass 1 fix [2026-12-22]:** Synced `README.md`, `docs/MODULES.md`, and `index.html:576` against `npm run docs:stats` / `demo/build-stats.json`; confirmed 0 stale strings via `rg`.
- **Pass 2 `/verify-simon` (`c_a777114b6c7aef2b`): PASS**
  - `npm run typecheck`: exit 0
  - `npx vitest run --no-color`: 56/56 files, 3,718/3,718 tests passed (0 skipped)
  - `npm run size:check`: Core Engine `957 bytes` (`0.93 KB`, `<= 1,024 bytes` PASS), Presets `31.70 KB`, Full Library `39.52 KB`
  - `npm run test:ui`: 16/16 passed in headless Chrome (interactive `.vp-code-group` tab click + `.vp-code-block` Light/Dark computed styles)
  - `npm run conformance`: 0 delta vs baseline across all 5 configs
  - `npm run build` & `npm run build:site`: exit 0

## Code improvement opportunities
- `scripts/dump-docs-stats.mjs` couples preset membership parsing to internal source variable names (`_<name>Plugins`) via regex; consider deriving membership from runtime `.plugins` inspection so future refactors cannot break the docs-stats parser.
- Pre-existing per-module gzip size drift on 14 older modules in `docs/MODULES.md` (untouched by Ticket #96) and a few secondary example snippets using `@deprecated` v1.1 preset names (`README.md`, `docs/MODULES.md`, `index.html`) can be refreshed in a future docs polish pass.
