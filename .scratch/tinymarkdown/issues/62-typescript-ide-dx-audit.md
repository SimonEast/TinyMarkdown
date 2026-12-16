# Ticket #62: TypeScript Types & IDE Developer Experience Audit

- **Status:** ready-for-review
- **Type:** research
- **Priority:** high
- **Review:** batch
- **Created:** 2026-12-16

## Executive Summary & Action Steps
TinyMarkdown's internal TypeScript source is strictly typed (`strict: true`, zero `any`) and module JSDoc is thorough, **but the published declaration surface in `dist/` and `package.json` has three High-severity consumer-facing breakages** verified with `tsc 6.0.3`:
1. **Silent `any` degradation for all 14 presets imported from `'tinymarkdown'` under `moduleResolution: "bundler"`**: `dist/index.d.ts:31` re-exports from `'./presets'`, colliding with `dist/presets.js` instead of `dist/presets/index.d.ts` (under `skipLibCheck: true`, presets silently become `any` with zero hover docs).
2. **29 `TS2834`/`TS2835` errors under `moduleResolution: "node16"`/`"nodenext"` ESM**: `vite-plugin-dts` emitted 30 unbundled `.d.ts` files with extensionless relative imports inside a `"type": "module"` package.
3. **Hard `TS1471` failures for CJS `require('tinymarkdown')` / `require('tinymarkdown/presets')` under `node16`/`nodenext`** (even with `skipLibCheck: true`): `package.json` uses a single top-level `"types": "*.d.ts"` instead of nested `import` (`.d.ts`) and `require` (`.d.cts`) conditions.

### Action Steps
- **Created Ticket `#64` (High — v1.0 launch blocker)**: Fix `.d.ts` + `.d.cts` bundling & dual ESM/CJS `package.json` `exports`, add an automated consumer `tsc --noEmit` check (`bundler`, `node16` ESM, `node16` CJS), remove dead `.d.ts.map` files and leaked `dist/internal/` / `TABLES_ACTIVE`, tighten `PluginInput` / `readonly` preset ergonomics, and polish JSDoc hover tooltips.

## Scope & Acceptance Criteria
1. **Public `.d.ts` & Export Surface Inspection** — Verified all 30 generated `.d.ts` files in `dist/`.
2. **IDE Autocomplete, Hover Docs & Consumer Type-Checking** — Verified with isolated `tsc 6.0.3 --noEmit` runs under `bundler`, `node16` ESM, and `node16` CJS.
3. **Durable Report & Actionable Follow-Ups** — Documented below and tracked in Ticket `#64`.

## Completion checklist (do not skip)
- [x] All public `.d.ts` files and exported APIs inspected
- [x] `package.json` `exports` / `types` compatibility verified for `bundler` and `node16`
- [x] Concrete findings and prioritized fix recommendations documented in `## Findings`

## Findings (2026-12-16, Subagent `c_f1aea0f5a048a431`)

### What's Already Strong
- Strict zero-`any` source typing (`tsconfig.json:9-22`).
- Clean core types (`dist/types.d.ts:10-119`): named-tuple `IRTuple`, discriminated `Hook` union, callable `ParserInstance` with `.render()`, `ParserResult` with `.html()`, `.toString()`, and `readonly ir: readonly IRTuple[]`.
- All 23 syntax modules in `dist/modules/*.d.ts` preserve **Supported syntax** and **Not supported** JSDoc sections.
- Clear `@security **TRUSTED INPUT ONLY.**` warnings on `gfmPreset`, `commonmarkPreset`, and `commonmarkWithFullEntitiesPreset`.
- Option interfaces `AutolinkOptions` and `HtmlWhitelistOptions` cleanly exported from root entry point.

### Real Gaps & Friction

#### High Severity (v1.0 Launch Blockers)
1. **Silent `any` for all 14 presets from `'tinymarkdown'` under `bundler`**: `dist/index.d.ts:31` re-exports from `'./presets'`, resolving to `dist/presets.js` instead of `dist/presets/index.d.ts` (`TS7016` without `skipLibCheck`, silent `any` with `skipLibCheck: true`).
2. **29 `TS2834`/`TS2835` errors under `node16`/`nodenext` ESM**: `vite-plugin-dts` did not roll up types despite `rollupTypes: true` (`vite.config.ts:23`), emitting extensionless relative imports inside `"type": "module"`.
3. **Hard `TS1471` CJS `require()` failure under `node16`/`nodenext`**: `package.json` lacks `.d.cts` files and nested `"import": { "types", "default" }` / `"require": { "types", "default" }` conditions.

#### Medium Severity
4. **Dead `.d.ts.map` files** (30 files referencing `../src/...` which is not published in `package.json` `"files"`).
5. **Leaked internal exports/declarations**: `TABLES_ACTIVE` exported from `src/index.ts:10`, plus `dist/internal/inlineLinkParser.d.ts` and `dist/modules/tables.d.ts` (`splitCells`, `DELIMITER_CELL_REGEX`).
6. **`tinyMarkdown(...)` rejects `readonly` arrays & nested preset arrays; presets are mutable**: Runtime `plugins.flat(Infinity)` already handles arbitrary nesting, so `export type PluginInput = Plugin | Hook | readonly PluginInput[];` and `readonly Plugin[]` for presets prevent accidental mutation and improve ergonomics.
7. **Utility export mismatch**: `isEscaped` and `formatTitleAttr` are in `dist/utils.d.ts` but unreachable via `package.json` `exports`.

#### Low Severity (JSDoc Hover Polish)
8. `htmlUnrestricted` JSDoc references obsolete `fullSafe` instead of `gfmSafePreset`/`qaPreset` and lacks `@security` tag.
9. `autolink` JSDoc exposes a 12-line internal regex `Subpattern breakdown` in VS Code hover tooltips and lacks `@param`/`@returns`.
10. `HtmlWhitelistOptions.attributes` lacks `@deprecated Use \`globalAttributes\` instead.`, default values aren't noted on fields, and `htmlWhitelist()` lacks `@param`/`@returns`.
11. `utils.ts` functions lack `@param`/`@returns`; `ParseContext.unstash` and `.raw` are needlessly optional; `IRTuple` elements aren't `readonly`; `Example:` prose headers can be standard `@example` tags.
