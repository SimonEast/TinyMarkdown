# Ticket #64: Fix `.d.ts`/`.d.cts` Declaration Rollup, Dual ESM/CJS `exports`, Type Ergonomics & JSDoc Polish

- **Status:** ready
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
- [ ] Rolled-up `dist/index.d.ts`, `dist/index.d.cts`, `dist/presets.d.ts`, `dist/presets.d.cts` emitted cleanly (zero extensionless relative imports, zero dead `.d.ts.map`, zero `dist/internal/` leak)
- [ ] `package.json` `exports` updated with nested `import`/`require` `types` conditions
- [ ] Automated consumer `tsc --noEmit` tests pass for `bundler`, `node16` ESM, and `node16` CJS
- [ ] `PluginInput` (`readonly` + nested), `readonly Plugin[]` presets, `TABLES_ACTIVE` removed from root export, and JSDoc hover polish complete
- [ ] Typecheck, full test suite, build, and `size:check` (`847 B` Core Engine) pass
- [ ] Fresh `/verify-simon` subagent returned `PASS`
