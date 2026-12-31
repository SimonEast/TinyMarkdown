# Ticket #111: Dual-Callable Plugins, `breaks: true` Option, & Last-Plugin-Wins Preset Overrides (v2.0.0)

- **Track:** `tinymarkdown`
- **Type:** `feature`
- **Status:** `resolved`
- **Review:** `auto` (CEO explicitly approved the `v2.0.0` breaking changes, dual-callable pattern, `breaks: true`, `id`-based last-plugin-wins deduplication, and dropping bare `Hook` input on 2026-12-31)
- **Target Release:** `v2.0.0` (land on `main`; keep `package.json` at `1.2.1` until release prep, document `v2.0.0` breaking changes & migration guide under `## [Unreleased]` in `CHANGELOG.md`)

## Executive Summary & Action Steps
- **Goal:** Upgrade `tinyMarkdown(...)` so all configurable factory plugins work with or without `()` (dual-callable), add GitHub-style soft-to-hard line break support (`breaks: true`) on `brs` and `commonmarkSpec`, and support clean "last plugin wins" preset overrides (`tinyMarkdown(standard, brs({ breaks: true }))`) via optional hook `id` deduplication — while dropping unused bare single-`Hook` support to keep the Core Engine comfortably under `1,024 bytes` gzipped.
- **Action Steps:**
  1. Update `src/types.ts` and `src/engine.ts` for zero-arg factory unpacking, `id`-based last-plugin-wins leaf-plugin deduplication, and removing bare single-`Hook` support.
  2. Convert `brs` (`src/modules/brs.ts`) to a dual-callable factory `brs(options?: BrsOptions)` with `breaks?: boolean`, and add `breaks?: boolean` to `commonmarkSpec` (`src/modules/commonmarkSpec.ts` + `src/internal/commonmark/`).
  3. Add `id: '<name>'` tags to all 18 configurable factory modules so preset overrides work consistently everywhere.
  4. Update `src/presets/index.ts`, `src/index.ts`, `demo/` (if needed for types), `README.md`, `CHANGELOG.md` (with `v2.0.0` migration instructions), and comprehensive unit tests.
  5. Verify `npm run typecheck`, `npx vitest run --no-color`, `npm run build`, `npm run size:check` (Core `<= 1,024 bytes` gz), and `npm run test:ui` (if `demo/` touched).

## Detailed Scope & Acceptance Criteria

### 1. Core Engine & Types (`src/engine.ts`, `src/types.ts`)
- Add optional `id?: string | symbol` to `BlockHook`, `InlineHook`, and `RenderHook` in `src/types.ts`.
- Add `export type PluginFactory = () => Plugin;` (or `(() => Plugin)`) to `PluginInput` in `src/types.ts`, and **remove** bare `Hook` from `PluginInput` (`export type PluginInput = Plugin | PluginFactory | PresetInstance | readonly PluginInput[];`).
- Update `unpack` in `src/engine.ts` with clear inline comments (minification strips comments):
  - Check `Array.isArray(p)` (where `p = x && (x as { plugins?: unknown }).plugins`) **before** `typeof x === 'function'` so callable presets unpack their `.plugins` array rather than invoking the preset as a parser.
  - For `typeof x === 'function'`, call `unpack([x()])` so any zero-arg-capable factory plugin works without brackets (`tinyMarkdown(brs)`, `tinyMarkdown(autolink)`).
  - For `Array.isArray(x)`: if `x.length && x.every(isHook)`, collect non-empty `id`s from `x`, remove all previously collected hooks in `flattened` whose `id` is in that set (iterating backwards with `splice`), then `flattened.push(...x)`. Otherwise recurse `unpack(x)`.
  - Silently ignore bare single `Hook` objects and falsy values (`null`, `undefined`, `false`).
- **Guardrail:** Core Engine gzipped size MUST remain `<= 1,024 bytes` (`npm run size:check` MUST pass).

### 2. `brs({ breaks?: boolean })` & `commonmarkSpec({ breaks?: boolean })`
- In `src/modules/brs.ts`:
  - Export `export interface BrsOptions { breaks?: boolean; }`.
  - Change `export const brs` to `export function brs(options: BrsOptions = {}): Plugin`.
  - Default `breaks: false` (strict CommonMark §4.8 / §6.7–6.8 behaviour, identical to v1.2.1).
  - When `options?.breaks === true`: convert every soft line break (`\n` inside a paragraph/block) into `<br>\n` (while still trimming leading/trailing ASCII spaces on each line, stripping trailing `\` on backslash hard breaks, and never emitting double `<br><br>` when a line already has 2+ trailing spaces or trailing `\`).
  - Tag the hook with `id: 'brs'`.
  - Update JSDoc (`**Supported syntax:**` and `**Not supported:**` per `AGENTS.md`).
- Export `BrsOptions` from `src/index.ts`.
- In `src/modules/commonmarkSpec.ts` (and `src/internal/commonmark/`):
  - Add `breaks?: boolean` (default `false`, strict `opts.breaks === true` check) to `CommonMarkSpecOptions`.
  - When `breaks: true`, render soft line breaks as `<br>\n` (matching GitHub/GFM comment rendering) while keeping `breaks: false` at `652/652` CommonMark 0.31.2 conformance.
  - Tag the hook with `id: 'commonmarkSpec'`.

### 3. Consistent `id` Tags Across All 18 Configurable Factory Modules
- Stamp `id: '<exportName>'` on every hook returned by all 18 configurable factory modules:
  `alerts`, `attrs`, `autolink`, `brs`, `classes`, `codeAnnotations`, `codeGroups`, `codeHighlight`, `commonmarkSpec`, `containers`, `emojis`, `frontmatter`, `headingIds`, `htmlWhitelist`, `markdownInHtml`, `math`, `safeOutput`, `toc`.
- Ensure multi-hook factory plugins share the same `id` across their returned hooks so a later call to the same plugin (even if it returns fewer hooks, e.g., `headingIds({ anchor: false })` replacing `headingIds({ anchor: { position: 'after' } })`) cleanly removes all earlier hooks from that plugin.
- Update `src/presets/index.ts` internal plugin array types (`readonly PluginInput[]`) and `demo/` if any file assumes `brs` is a `Plugin` array.

### 4. Tests, README & `v2.0.0` Changelog Migration Guide
- Add/update tests in `src/tests/` and `src/modules/tests/` covering:
  - `brs` bare (`tinyMarkdown(brs)`), `brs()`, `brs({ breaks: false })`, `brs({ breaks: true })` (soft breaks, 2-space hard breaks, backslash hard breaks, no double `<br><br>`, single-line blocks, leading/trailing spaces).
  - `commonmarkSpec` bare (`tinyMarkdown(commonmarkSpec)`) and `commonmarkSpec({ breaks: true })`, plus confirming `652/652` CommonMark 0.31.2 conformance remains intact.
  - Bare factory plugins (`tinyMarkdown(autolink)`, `tinyMarkdown(attrs)`, `tinyMarkdown(headingIds)`, etc.) working identically with or without `()`.
  - Last-plugin-wins preset overrides: `tinyMarkdown(standard, brs({ breaks: true }))` (no double `<br><br>`!), `tinyMarkdown(gfmSafe, autolink({ target: '_blank' }))`, `tinyMarkdown(vitepress, headingIds({ anchor: false }))`, and multi-hook replacement where fewer hooks replace more hooks.
  - Bare single `Hook` object ignored (must pass `[hook]`).
  - Existing presets remain callable (`standard('# Hi').html()`) and composable (`tinyMarkdown(standard, tables)`).
- Update `CHANGELOG.md` under `## [Unreleased]` with:
  - `### Breaking Changes (Targeting v2.0.0)` with concrete before/after migration instructions for:
    1. `brs` changing from a `Plugin` array constant to a dual-callable factory function `brs(options?)` (`tinyMarkdown(brs)` still works; callers doing `[...brs]` or `brs[0]` should call `brs()`).
    2. Removing bare single-`Hook` arguments to `tinyMarkdown(hook)` (wrap in an array: `tinyMarkdown([hook])`).
  - `### Added` (`breaks: true` on `brs` & `commonmarkSpec`, bare factory plugin support without `()`, `id`-based last-plugin-wins preset overrides).
- Update `README.md` to document `brs({ breaks: true })`, calling factory plugins with or without `()`, and overriding preset defaults via `tinyMarkdown(standard, brs({ breaks: true }))`.

## Changes made [2026-12-31]
- **Model:** unknown
- **Why:** Enable dual-callable zero-arg factory plugins, GitHub-style `breaks: true` soft-to-hard line breaks on `brs` and `commonmarkSpec`, and `id`-based "last plugin wins" preset overrides while staying within the `<= 1,024 bytes` Core Engine gzip budget.
- **Special things to note:**
  - Core Engine gzip size is `1,016 bytes` (8 bytes under the `1,024 bytes` ceiling) using inline `flattened.filter((f) => !f.id || !x.some((h) => h.id === f.id)).concat(x)` inside `unpack`.
  - `classes()` in `src/modules/attrs.ts` delegates directly to `attrs(...)`, so it automatically inherits `id: 'attrs'`.
  - `brs` was registered in `FACTORY_MODULES` in `demo/modules-registry.ts` so the demo playground and UI tests discover it cleanly; `package.json` version remains `1.2.1`.
  - `commonmarkSpec({ breaks: true })` emits `<br>\n` for `softbreak` while keeping `linebreak` at `<br />\n` and default `breaks: false` at `652/652` CommonMark 0.31.2 parity.
- **Change outline:**
  - `src/types.ts`, `src/engine.ts`, `src/index.ts`: Added optional `id?: string | symbol` to hooks, added/exported `PluginFactory`, removed bare `Hook` from `PluginInput`, and updated `unpack` (Branch 1 presets `.plugins`, Branch 2 zero-arg factories, Branch 3 leaf `Plugin` `id` dedup vs. nested recursion, Branch 4 ignore bare `Hook`/falsy).
  - `src/modules/brs.ts`, `src/modules/commonmarkSpec.ts`, `src/internal/commonmark/{types,render}.ts`: Converted `brs` to dual-callable factory with `BrsOptions { breaks?: boolean }` (strict `=== true`), added `breaks?: boolean` (strict `=== true`) to `commonmarkSpec`, exported `BrsOptions`, and updated module JSDoc.
  - All 18 configurable factory modules (`alerts`, `attrs`/`classes`, `autolink`, `brs`, `codeAnnotations`, `codeGroups`, `codeHighlight`, `commonmarkSpec`, `containers`, `emojis`, `frontmatter`, `headingIds`, `htmlWhitelist`, `markdownInHtml`, `math`, `safeOutput`, `toc`): Stamped consistent `id: '<name>'` on every returned hook.
  - `src/presets/index.ts`: Changed bare `brs` to `/*#__PURE__*/ brs()` so deprecated `readonly Plugin[]` exports remain strictly typed.
  - `demo/modules-registry.ts`: Added `'brs'` to `FACTORY_MODULES`.
  - `src/tests/engine.test.ts`, `src/modules/tests/formatting.test.ts`, `src/modules/tests/commonmarkSpec.test.ts`: Added test coverage for bare factory plugins, `breaks: true`/`false`/non-boolean truthy rejection, last-plugin-wins preset overrides (`standard`+`brs`, `gfmSafe`+`autolink`, `vitepress`+`headingIds`), multi-hook replacement, and ignored bare `Hook`/falsy inputs.
  - `CHANGELOG.md`, `README.md`: Documented `v2.0.0` breaking changes + migration diffs under `## [Unreleased]`, and updated quickstart/module-table docs.

## Steps to verify
1. Run `npm run typecheck`, `npx vitest run --no-color`, `npm run build`, `npm run size:check`, and `node tests/conformance/run.mjs`.
2. Confirm `Core Engine` gzipped size is `<= 1,024 B` (`1,016 B`) and `createMarkdownStream` is `<= 1,024 B` (`1,008 B`).
3. Confirm `commonmarkSpecFull` remains `652/652 (100.0%)` and `commonmarkSpecSafe` remains `646/652 (99.1%)`.
4. Verify preset overrides: `tinyMarkdown(standard, brs({ breaks: true }))('a\nb').html()` → `'<p>a<br>\nb</p>'` (and `'a  \nb'` does not emit `<br><br>`), `tinyMarkdown(gfmSafe, autolink({ bareUrls: false }))('Visit https://example.com').html()` → `'<p>Visit https://example.com</p>'`, and `tinyMarkdown(vitepress, headingIds({ anchor: false }))('# Hello').html()` → `'<h1 id="hello">Hello</h1>'`.
5. Verify edge cases: bare `tinyMarkdown(brs)` works identically to `tinyMarkdown(brs())`, bare single `Hook` objects are ignored (while `[hook]` works), and truthy non-boolean `breaks` values (`'true'`, `1`) are ignored.

## Verification Brake
- **2026-12-31 — Fresh `/verify-simon` subagent (`c_7445cea82366b3dd`, Model: `unknown`): `PASS`** on diff `74ff979..8c1961b`.
  - `npm run typecheck`: PASS (`0` errors)
  - `npx vitest run --no-color`: PASS (`61/61` files, `3,961/3,961` tests, including `18/18` headless UI tests)
  - `npm run build`: PASS
  - `npm run size:check`: PASS (`Core Engine` `1,016 B` min+gz `<= 1,024 B`; `createMarkdownStream` `1,008 B` min+gz `<= 1,024 B`)
  - `node tests/conformance/run.mjs`: PASS (`commonmarkSpecFull` `652/652` = `100.0%`, `commonmarkSpecSafe` `646/652` = `99.1%`)
  - Module Syntax Docs (`**Supported syntax:**` / `**Not supported:**`), strict `=== true` checks, all 18 factory `id` tags, and `CHANGELOG.md` `v2.0.0` migration guide verified.

## Code Improvement Opportunities
- **Auto-discover factory modules in `demo/modules-registry.ts`:** With all 18 configurable factory modules now dual-callable and zero-arg safe, `demo/modules-registry.ts` could stop maintaining the hardcoded `FACTORY_MODULES` allowlist (or derive it from a shared list) so future factory conversions don't require updating two places.
- **Core Engine gzip headroom (`8 B` remaining):** At `1,016 / 1,024 bytes`, any future Core Engine feature will need careful budgeting or a deliberate v2.0 budget review.
- **Ticket draft option name check:** The ticket mentioned `autolink({ target: '_blank' })`, but `AutolinkOptions` actually exposes `{ emails?, bareDomains?, bareUrls? }` (tests and `CHANGELOG.md` use `bareUrls: false`).

## Completion checklist (do not skip)
- [x] `src/types.ts` and `src/engine.ts` updated and well-commented; Core Engine `<= 1,024 bytes` gzipped (`npm run size:check` passes)
- [x] `brs({ breaks?: boolean })` and `commonmarkSpec({ breaks?: boolean })` implemented with JSDoc syntax docs and exported types
- [x] All 18 configurable factory modules tagged with `id` and preset/demo types updated
- [x] Unit tests added and full suite passing (`npm run typecheck`, `npx vitest run --no-color`, `npm run build`, `npm run size:check`, plus `npm run test:ui` if `demo/` touched)
- [x] `CHANGELOG.md` updated with `v2.0.0` breaking changes & migration guide; `README.md` updated
- [x] Fresh `/verify-simon` subagent `PASS` recorded
