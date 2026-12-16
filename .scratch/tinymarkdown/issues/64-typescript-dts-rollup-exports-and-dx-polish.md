# Ticket #64: Fix `.d.ts`/`.d.cts` Declaration Rollup, Dual ESM/CJS `exports`, Type Ergonomics & JSDoc Polish

- **Status:** ready-for-review
- **Type:** fix
- **Priority:** high
- **Review:** batch
- **Created:** 2026-12-16

## Executive Summary & Action Steps
Resolve all High-, Medium-, and Low-severity TypeScript & IDE developer-experience findings from Ticket `#62` so external consumers get crisp, error-free types and hover docs across `moduleResolution: "bundler"`, `"node16"`/`"nodenext"` ESM, and `"node16"`/`"nodenext"` CJS `require()`.

## Scope & Acceptance Criteria
1. **Fix `.d.ts` + `.d.cts` Declaration Bundling & `package.json` `exports` (High — Launch Blocker)**:
   - Emit clean, self-contained rolled-up declarations: `dist/index.d.ts`, `dist/index.d.cts`, `dist/presets.d.ts`, and `dist/presets.d.cts` (eliminating `dist/presets/index.d.ts`, extensionless relative imports, dead `.d.ts.map` files, and leaked `dist/internal/` declarations).
   - Update `package.json` `exports` (and top-level `types`) to nested `"import": { "types": "./dist/index.d.ts", "default": "./dist/index.js" }` and `"require": { "types": "./dist/index.d.cts", "default": "./dist/index.cjs" }` (and same for `"./presets"`).
   - Add an automated consumer TypeScript verification test (in `src/tests/package-exports.test.ts` or a dedicated test) running `tsc --noEmit` against the built package under:
     - `moduleResolution: "bundler"` (verifying presets imported from `'tinymarkdown'` are strictly typed `ParserInstance`/`readonly Plugin[]`, NOT `any`!)
     - `moduleResolution: "node16"` ESM (`import ... from 'tinymarkdown'` and `'tinymarkdown/presets'`)
     - `moduleResolution: "node16"` CJS (`import tmd = require('tinymarkdown')` and `require('tinymarkdown/presets')`).
2. **Tighten Public Type Ergonomics & Clean Root Exports (Medium)**:
   - Add `export type PluginInput = Plugin | Hook | readonly PluginInput[];` in `src/types.ts` and update `tinyMarkdown(...plugins: PluginInput[])` so `as const` tuples and nested preset arrays (`tinyMarkdown([basicPreset, tables])`) type-check cleanly.
   - Type all 7 preset arrays as `readonly Plugin[]` (preventing accidental mutation of shared preset singletons).
   - Remove internal `TABLES_ACTIVE` from `src/index.ts` (keep internal between `tables.ts` and `headerlessTables.ts`).
   - Keep `isEscaped` / `formatTitleAttr` clean (internal or intentionally exported and documented — no half-exposed dead exports).
3. **JSDoc & IntelliSense Hover Polish (Low)**:
   - Fix obsolete `fullSafe` reference in `src/modules/htmlUnrestricted.ts` JSDoc → `gfmSafePreset` / `qaPreset` and use `@security` tag.
   - Move the internal regex `Subpattern breakdown` out of `autolink`'s exported JSDoc into a regular `//` comment, and add `@param`/`@returns` to `autolink`, `htmlWhitelist`, and exported `src/utils.ts` helpers.
   - Add `@deprecated Use \`globalAttributes\` instead.` to `HtmlWhitelistOptions.attributes` and document default values on `HtmlWhitelistOptions` fields.
4. **Verification Gates**:
   - `npm run typecheck`, `npm run build`, `npx vitest run --no-color`, `npm run size:check` (Core Engine `847 B` gzip `<= 1,024 B`, `+0 B` runtime impact) all pass.

## Completion checklist (do not skip)
- [x] Rolled-up `dist/index.d.ts`, `dist/index.d.cts`, `dist/presets.d.ts`, `dist/presets.d.cts` emitted cleanly (zero extensionless relative imports, zero dead `.d.ts.map`, zero `dist/internal/` leak)
- [x] `package.json` `exports` updated with nested `import`/`require` `types` conditions
- [x] Automated consumer `tsc --noEmit` tests pass for `bundler`, `node16` ESM, and `node16` CJS
- [x] `PluginInput` (`readonly` + nested), `readonly Plugin[]` presets, `TABLES_ACTIVE` removed from root export, and JSDoc hover polish complete
- [x] Typecheck, full test suite, build, and `size:check` (`847 B` Core Engine) pass
- [x] Fresh `/verify-simon` subagent returned `PASS`

## Changes made [2026-12-16]
- **Zero-dependency rolled-up `.d.ts` / `.d.cts` bundler (`scripts/bundle-dts.ts`, `vite.config.ts`, `tsconfig.json`)**:
  - Diagnosed why `vite-plugin-dts` v5 (`unplugin-dts`) silently ignored `rollupTypes: true`: v5 renamed the option to `bundleTypes` and requires `@microsoft/api-extractor` (not installed), leaving 30 unbundled `.d.ts` files with extensionless relative imports and dead `.d.ts.map` files.
  - Added `scripts/bundle-dts.ts` using the installed `typescript` compiler API (`ts.createProgram` in-memory emit + AST declaration extraction) and wired it into `vite.config.ts` via `bundleDtsPlugin()`.
  - Emits self-contained `dist/index.d.ts`, `dist/index.d.cts`, `dist/presets.d.ts`, and `dist/presets.d.cts` with zero relative imports, zero `.d.ts.map` files, and zero leaked `dist/internal/`, `dist/modules/`, or `dist/presets/` directories (also cutting `vite build` time from ~1.55s to ~270ms).
  - Set `"declarationMap": false` in `tsconfig.json`.
- **Dual ESM/CJS `package.json` `exports`**:
  - Updated `"."` and `"./presets"` in `package.json` to nested `"import": { "types": "./dist/*.d.ts", "default": "./dist/*.js" }` and `"require": { "types": "./dist/*.d.cts", "default": "./dist/*.cjs" }` (with `"types"` first in every condition block).
- **Consumer TypeScript verification suite (`src/tests/package-exports.test.ts`)**:
  - Updated export/declaration assertions for the 4 rolled-up declaration bundles, absence of dead `.d.ts.map` files / leaked internal directories / internal symbols (`TABLES_ACTIVE`, `splitCells`, `DELIMITER_CELL_REGEX`, `isEscaped`, `formatTitleAttr`), and JSDoc hover invariants.
  - Added isolated `tsc --noEmit` (`skipLibCheck: false`) consumer tests under `moduleResolution: "bundler"`, `moduleResolution: "node16"` (ESM), and `moduleResolution: "node16"` (CJS `require`), including `@ts-expect-error` assertions proving root and subpath presets are strictly typed `ParserInstance` and `readonly Plugin[]` (not `any`).
- **Public type ergonomics & clean root exports (`src/types.ts`, `src/engine.ts`, `src/index.ts`, `src/presets/index.ts`, `demo/modules-registry.ts`)**:
  - Added and exported `export type PluginInput = Plugin | Hook | readonly PluginInput[];` and updated `tinyMarkdown(...plugins: PluginInput[])` (with `(plugins as unknown[]).flat(Infinity)` to avoid TS2589 on recursive `FlatArray`).
  - Typed all 7 exported presets (and internal `standardWithEmphasis`) as `readonly Plugin[]`.
  - Removed internal `TABLES_ACTIVE` from `src/index.ts` and cleaned up its stale entry in `demo/modules-registry.ts` (kept internal between `src/modules/tables.ts` and `src/modules/headerlessTables.ts`).
  - `isEscaped` and `formatTitleAttr` remain cleanly internal to `src/utils.ts` with zero leaked declarations in `dist/`.
- **JSDoc & IntelliSense hover polish (`src/modules/htmlUnrestricted.ts`, `src/modules/autolink.ts`, `src/modules/htmlWhitelist.ts`, `src/utils.ts`)**:
  - Replaced obsolete `fullSafe` reference in `htmlUnrestricted.ts` with `qaPreset` / `gfmSafePreset` and switched the warning to `@security **TRUSTED INPUT ONLY.**`.
  - Moved the 12-line internal regex `Subpattern breakdown` out of `autolink`'s exported JSDoc into a `//` comment inside `autolink()`, and added `@param` / `@returns` tags.
  - Added `@deprecated Use \`globalAttributes\` instead.` to `HtmlWhitelistOptions.attributes`, documented default values on `HtmlWhitelistOptions` fields, and added `@param` / `@returns` to `htmlWhitelist()` and `src/utils.ts` helpers (`escapeHtml`, `escapeAttr`, `isEscaped`, `isSafeUrl`).

## Steps to verify
1. Run `npm run typecheck && npm run build && npx vitest run --no-color && npm run size:check` and confirm:
   - `npm run typecheck` exits `0`.
   - `dist/` contains `index.d.ts`, `index.d.cts`, `presets.d.ts`, `presets.d.cts` and zero `.d.ts.map` files or `dist/internal/` / `dist/modules/` / `dist/presets/` directories.
   - All 33 Vitest suites (1,826 tests), including the 3 consumer `tsc --noEmit` suites (`bundler`, `node16` ESM, `node16` CJS) in `src/tests/package-exports.test.ts`, pass.
   - `npm run size:check` reports Core Engine `847 B` gzip (`<= 1024 B`, `+0 B` runtime impact).
2. Inspect `dist/index.d.ts` in an IDE (or via `grep`):
   - Hovering `tinyMarkdownGfmSafe` imported from `'tinymarkdown'` shows `ParserInstance` with full JSDoc (and passing a number triggers a type error).
   - Hovering `htmlUnrestricted` shows `@security **TRUSTED INPUT ONLY.**` and references `gfmSafePreset` / `qaPreset` (no `fullSafe`).
   - Hovering `autolink` shows crisp `@param`/`@returns` docs without the internal regex `Subpattern breakdown`.
   - Hovering `HtmlWhitelistOptions.attributes` shows `@deprecated Use \`globalAttributes\` instead.`.
3. Edge cases:
   - Confirm `tinyMarkdown([basicPreset, tables] as const)` and `tinyMarkdown([basicPreset, tables])` type-check cleanly.
   - Confirm `basicPreset.push(tables)` is rejected by TypeScript (`readonly Plugin[]`).
   - Confirm `TABLES_ACTIVE` is undefined on both `dist/index.js` and `dist/index.cjs` while `tables` + `headerlessTables` still coordinate cleanly.

## Verification brake
- **Fresh `/verify-simon` Subagent ID**: `c_4aaff4fd15f4fb14` — **Verdict: `PASS`** (2026-12-16)
  - Verified all 4 rolled-up declaration bundles (`dist/index.d.ts`, `dist/index.d.cts`, `dist/presets.d.ts`, `dist/presets.d.cts`), zero extensionless relative imports, zero `.d.ts.map` files, zero leaked internal directories/symbols, and 100% export + JSDoc hover parity.
  - Verified `npm run typecheck`, `npm run build` (`326ms`), `npm run size:check` (Core Engine `847 B` gzip `<= 1,024 B`, `+0 B`), and `npx vitest run --no-color` (`33/33` files, `1,826/1,826` tests incl. isolated `tsc --noEmit` consumer tests under `bundler`, `node16` ESM, and `node16` CJS + 10 headless UI tests).
  - Verified `demo/build-stats.json` and `tests/conformance/baseline.json` untouched.

## Code improvement opportunities
- **Prune unused `vite-plugin-dts` devDependency**: Now that `vite.config.ts` uses the zero-dependency `scripts/bundle-dts.ts` declaration bundler, `vite-plugin-dts` (and its `unplugin-dts` dependency tree) can be removed from `package.json` the next time `npm install` is run in the main clone.
- **Fail-fast guards in `scripts/bundle-dts.ts`** *(from `/verify-simon`)*: Add explicit throw guards if a future `.d.ts` ever introduces aliased re-exports (`spec.propertyName` differing from `spec.name`), namespace imports (`ts.isNamespaceImport`), non-relative imports, or cyclic `(dtsPath, name)` visits so the bundler fails loudly instead of silently mis-emitting.
- **Tighten `ParseContext` & `IRTuple` mutability (follow-up DX polish)**: Ticket `#62` also noted making `ParseContext.unstash` / `.raw` non-optional and `IRTuple` elements `readonly` (`readonly [tag: TagName, ...]`), plus converting `Example:` prose headings to `@example` tags across modules. Worth a small follow-up ticket if desired before v1.0.
