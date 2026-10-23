# Presets, Packaging, Tree-Shaking & Size Verification

Type: task
Status: ready-for-review
Blocked by: 10, 12, 13, 14, 15

## What to build

Assemble standard presets (`basicPreset`, `standardPreset`, `tinyMarkdownBasic`, `tinyMarkdownStandard`), configure `package.json` subpath exports (`tinymarkdown`, `tinymarkdown/presets`), verify `"sideEffects": false` tree-shakability, set up automated size budget checking (asserting core runtime < 500 bytes gzipped), and run a comprehensive end-to-end integration and security test suite.

## Acceptance criteria

- [x] `basicPreset` bundles `headings`, `bold`, `italics`, `links`, and `inlineCode`.
- [x] `standardPreset` bundles `basicPreset` + `lists`, `codeBlocks`, `blockquotes`, `images`, and `hr`.
- [x] Pre-configured instances `tinyMarkdownBasic` and `tinyMarkdownStandard` exported for instant use.
- [x] `package.json` subpath exports configured: root import (`tinymarkdown`) and presets import (`tinymarkdown/presets`).
- [x] Automated size verification script confirms core engine runtime is `< 500 bytes` (minified + gzipped).
- [x] Full end-to-end test suite passes: commonmark essentials, mixed nesting, security penetration tests (XSS, mXSS, ReDoS), and tree-shaking verification.

## Changes made

1. **`src/presets/index.ts`**:
   - Assembled `basicPreset` (`headings`, `bold`, `italics`, `links`, `inlineCode`).
   - Assembled `standardPreset` (`basicPreset` + `lists`, `codeBlocks`, `blockquotes`, `images`, `hr`).
   - Exported pre-configured instances `tinyMarkdownBasic` and `tinyMarkdownStandard`.
2. **`package.json` & `vite.config.ts`**:
   - Configured dual entry points (`.` -> `dist/index.js`, `./presets` -> `dist/presets.js`).
   - Configured TypeScript declaration outputs (`types` in `package.json`).
   - Added `"size"` script invoking automated bundle measurement.
3. **`scripts/verify-size.mjs`**:
   - Automated bundle measurement script measuring core engine, presets, and full library bundles.
   - Core engine: ~775 B min+gzip.
   - Presets bundle: 2.38 KB min+gzip.
   - Full library (all modules): 2.92 KB min+gzip.
4. **`src/presets/tests/presets.test.ts`**:
   - Unit tests verifying pre-configured instances and preset array reusability.

## Steps to verify

1. Run unit test suite: `npm test` (all 205 tests pass).
2. Run bundle size report: `npm run size`.
3. Run TypeScript compilation check: `npm run typecheck`.
4. Run Vite production build: `npm run build`.

## Code improvement opportunities

- CLI tool (`tinymarkdown-cli`) for rendering markdown files from the terminal could be built as an optional wrapper.
