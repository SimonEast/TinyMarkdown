# Ticket #96: Unified Preset Naming (Option 1), `vitepress` Preset, Demo & Docs Sync

- **ID:** 96
- **Type:** feature
- **Status:** ready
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
     - Also export `vitepressPreset` / `tinyMarkdownVitepress`? No — only old v1.1 names need `@deprecated` aliases; `vitepress` is new and uses the clean single name directly!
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
- [ ] `tinyMarkdown()` unpacks `.plugins`-carrying presets cleanly; Core Engine remains `<= 1,024 bytes` gzipped.
- [ ] All 8 unified presets (`basic`, `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `commonmarkFull`, `vitepress`) exported from `src/presets/index.ts` and `src/index.ts` with `/*#__PURE__*/` tree-shaking annotations and clear `@security` JSDoc; all 14 legacy v1.1 names preserved as `@deprecated` aliases.
- [ ] `vitepress` preset works both directly (`vitepress(md).html()`) and composably (`tinyMarkdown(vitepress, math(), codeHighlight(...))`); tested in `presets.test.ts` and `package-exports.test.ts` (with `15_000`ms timeouts on consumer `tsc` tests).
- [ ] `demo/modules-registry.ts` excludes preset & adapter helper names cleanly; `#preset-vitepress` button wired in demo; headless Chromium UI tests verify real computed styles & interactive tab switching for `.vp-code-group` and `.vp-code-block` in Light & Dark modes.
- [ ] `docs/MODULES.md`, `docs/PRESETS.md`, `README.md`, `index.html`, and `demo/build-stats.json` updated cleanly (8 presets, 43 modules).
- [ ] Full suite (`typecheck`, `vitest run`, `size:check`, `test:ui`, `conformance`, `build`, `build:site`) passes with zero failures.

## Executive Summary + Action Steps
- **Scope:** Unified single-name preset API (Option 1), new `vitepress` preset, demo/UI tests, and full docs/stats refresh.
- **Action Steps:** Implement in isolated worktree `agent/t96-vitepress-preset-and-docs`, verify via fresh `/verify-simon`, merge to `main` via `--no-ff`, and batch-push `main`.

## Completion checklist (do not skip)
- [ ] Implementation complete and self-tested (`typecheck`, `vitest run`, `size:check`, `test:ui`, `conformance`, `build`, `build:site`)
- [ ] Fresh `/verify-simon` subagent returned `PASS`
- [ ] Merged to `main` and pushed
