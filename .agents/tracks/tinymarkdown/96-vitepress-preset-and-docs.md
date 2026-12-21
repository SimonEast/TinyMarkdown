# Ticket #96: `vitepressPreset` / `tinyMarkdownVitepress` + Demo, Registry & Docs Sync

- **ID:** 96
- **Type:** feature
- **Status:** ready
- **Review:** auto
- **Target:** v1.2
- **Blocked by:** 92, 93, 94, 95

## Goal
Add a new **`vitepressPreset`** and **`tinyMarkdownVitepress`** pre-configured parser to `src/presets/index.ts` (and re-exported from `src/index.ts`) that includes everything VitePress enables by default, and wire all new Wave 1 modules (`codeAnnotations`, `codeGroups`, `codeHighlight`) + `vitepressPreset` into the interactive demo, stats, and docs:

1. **`vitepressPreset` / `tinyMarkdownVitepress`** (`src/presets/index.ts`):
   - Includes everything VitePress enables by default:
     - Core/GFM: `headings`, `emphasis`, `links`, `referenceLinks`, `images`, `lists`, `taskLists`, `blockquotes`, `tables`, `strikethrough`, `hr`, `brs`, `inlineCode`, `codeBlocks`, `indentedCodeBlocks`, `autolink()`, `htmlUnrestricted` *(trusted docs default, matching VitePress — clearly marked `@security TRUSTED INPUT ONLY` like `gfmPreset`/`commonmarkPreset`, with a JSDoc note that users rendering untrusted input can swap `htmlUnrestricted` for `htmlWhitelist()`)*
     - VitePress Extensions: `frontmatter()`, `footnotes`, `emojis()`, `headingIds({ anchor: { position: 'after' } })`, `toc()`, `containers()`, `alerts()`, `attrs()`, `codeAnnotations()`, `codeGroups()`, `safeOutput({ targetBlank: true, noreferrer: true })`
   - Also check `src/presets/tests/presets.test.ts` and `src/tests/package-exports.test.ts` to cover `vitepressPreset` and `tinyMarkdownVitepress`.
2. **Interactive Demo & Showcase Site**:
   - Register `codeAnnotations`, `codeGroups`, and `codeHighlight` in `demo/modules-registry.ts` (so `demo/tests/ui.test.ts` module-card coverage stays 100% in sync).
   - Add a **VitePress** preset button (`#preset-vitepress`) in `index.html` / `demo/app.ts` and showcase a VitePress alert/container/code-annotations/code-group example in the demo.
   - Add headless Chromium computed-style tests in `demo/tests/ui.test.ts` verifying `.vp-code-group` tab switching and `.vp-code-block` line highlighting/diffs render with real computed styles in Light & Dark modes.
3. **Docs & Stats Freshness**:
   - Update `docs/MODULES.md`, `docs/PRESETS.md`, `README.md`, `index.html`, and regenerate `demo/build-stats.json` via `npm run size`.
   - Verify `npm run typecheck`, `npx vitest run --no-color`, `npm run size:check`, `npm run conformance`, `npm run build`, and `npm run build:site` all pass.

## Acceptance Criteria
- [ ] `vitepressPreset` and `tinyMarkdownVitepress` exported from `src/presets/index.ts` and `src/index.ts` with `/*#__PURE__*/` tree-shaking annotations and clear `@security` JSDoc.
- [ ] All 3 new modules registered in `demo/modules-registry.ts`; VitePress preset button wired in demo; headless Chromium UI tests verify computed styles for code annotations and code groups.
- [ ] `docs/MODULES.md`, `docs/PRESETS.md`, `README.md`, `index.html`, and `demo/build-stats.json` updated cleanly (8 presets, 43 modules).
- [ ] Full suite (`typecheck`, `vitest run`, `size:check`, `conformance`, `build`, `build:site`) passes with Core Engine `<= 1,024 bytes` gzipped.

## Executive Summary + Action Steps
- **Scope:** Integration & preset ticket wiring `#92`–`#95` into `vitepressPreset`, interactive demo, and full docs/stats.
- **Action Steps:** Execute after Wave 1 (`#92`–`#95`) merges to `main`, verify via fresh `/verify-simon`, merge to `main` and push.

## Completion checklist (do not skip)
- [ ] Implementation complete and self-tested (`typecheck`, `vitest run`, `size:check`, `conformance`, `build`, `build:site`)
- [ ] Fresh `/verify-simon` subagent returned `PASS`
- [ ] Merged to `main` and pushed
