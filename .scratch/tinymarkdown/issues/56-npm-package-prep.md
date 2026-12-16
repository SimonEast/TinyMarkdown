# Ticket #56: npm Package Prep & Publish Readiness

- **Status:** ready-for-review
- **Type:** chore
- **Priority:** high
- **Review:** batch
- **Created:** 2026-12-16

## Executive Summary & Action Steps
Prepare TinyMarkdown's `package.json`, `LICENSE`, `.npmignore` / `files` whitelist, TypeScript declarations, dual ESM/CJS exports, and `sideEffects: false` tree-shaking verification so the package is clean, complete, and ready for `npm publish` (without actually publishing yet).

## Scope & Acceptance Criteria
1. **`package.json` Metadata & Packaging Audit**:
   - Populate `description` (clear, concise summary matching `README.md`), `author` (`Simon East`), `repository` (`https://github.com/SimonEast/TinyMarkdown.git`), `homepage` (`https://simoneast.github.io/TinyMarkdown/`), `bugs` (`https://github.com/SimonEast/TinyMarkdown/issues`), `engines` (`node >= 18`), and rich `keywords`.
   - Ensure `files` includes `["dist", "README.md", "LICENSE"]` so the published tarball is ultra-clean (no tests, demo, `.scratch`, `.agents`, or dev configs).
   - Add `"prepublishOnly": "npm run typecheck && npm test && npm run size:check && npm run build"` so broken builds can never be published accidentally.
   - Verify `exports` (`"."` and `"./presets"`), `main`, `module`, `types`, and `sideEffects: false` work cleanly for both ESM `import` and CommonJS `require` consumers, including TypeScript declaration resolution (`dist/index.d.ts` and `dist/presets/index.d.ts`).
2. **`LICENSE` File**:
   - Add a root `LICENSE` file (MIT License, matching `package.json` `"license": "MIT"`, per CEO decision).
3. **Tarball & Consumer Smoke Verification**:
   - Run `npm run build` and `npm pack --dry-run` (and inspect exact tarball file list + packed size) and verify zero stray files (`tests/`, `demo/`, `.scratch/`, `.agents/`) leak into the npm package.
   - Add an automated packaging/exports verification test (e.g., `src/tests/package-exports.test.ts` or script) confirming ESM import, CJS require, `tinymarkdown/presets` subpath export, and `.d.ts` existence after build.
   - `npm run typecheck`, `npx vitest run --no-color`, and `npm run size:check` (`+0 B` Core Engine impact) all pass.

## Changes made [2026-12-16]
- **`package.json`**:
  - Populated complete npm publish metadata: `description`, `author` (`"Simon East"`), `"license": "MIT"`, `repository`, `homepage`, `bugs`, `engines` (`{ "node": ">=18" }`), and expanded `keywords` (12 keywords).
  - Updated `files` whitelist to `["dist", "README.md", "LICENSE"]`.
  - Added `"prepublishOnly": "npm run typecheck && npm test && npm run size:check && npm run build"`.
  - Preserved `exports` (`"."` and `"./presets"` with `types` first), `main`, `module`, `types`, `type: "module"`, and `sideEffects: false`.
- **`LICENSE`**:
  - Added canonical root MIT License file (`Copyright (c) 2026 Simon East`), matching `"license": "MIT"` in `package.json` (switched from ISC to MIT per CEO decision).
- **`src/tests/package-exports.test.ts`**:
  - Added 13 automated tests verifying `package.json` metadata, `files`, `sideEffects: false`, `prepublishOnly`, `exports` order and artifact existence, `LICENSE` contents (MIT), `dist/index.d.ts` & `dist/presets/index.d.ts` public symbol declarations, and dual ESM/CJS consumer imports (both direct `dist/` paths and Node package self-references `tinymarkdown` / `tinymarkdown/presets`). Automatically builds `dist/` in `beforeAll` if missing on a fresh checkout.
- **Verification checks run**:
  - `npm run typecheck` — passed.
  - `npm run size:check` — passed (`Core Engine: 847 B` gzip, `+0 B` impact; `demo/build-stats.json` unmodified).
  - `npm run build && npm pack --dry-run` — passed (`71` files; contains only `dist/`, `README.md`, `LICENSE`, `package.json`).
  - `npx vitest run --no-color` — passed (`29` test files, `1550` tests including headless Chrome `demo/tests/ui.test.ts`).

## Steps to verify
1. **Tarball cleanliness**: Run `npm run build && npm pack --dry-run` and confirm the file list contains ONLY `dist/*`, `README.md`, `LICENSE`, and `package.json` (no `tests/`, `demo/`, `.scratch/`, `.agents/`, `docs/`, `scripts/`, or `index.html`).
2. **Metadata & license inspection**: Inspect `package.json` (`description`, `author`, `"license": "MIT"`, `repository`, `homepage`, `bugs`, `engines`, `keywords`, `files`, `prepublishOnly`, `sideEffects: false`, `exports`) and root `LICENSE` (MIT, 2026 Simon East).
3. **Dual ESM/CJS & types smoke test**: Run `npx vitest run --no-color src/tests/package-exports.test.ts` (also try removing `dist/` first to verify the fresh-checkout auto-build fallback).
4. **Full suite & budgets**: Run `npm run typecheck`, `npx vitest run --no-color`, and `npm run size:check` (confirm Core Engine remains `847 B` gzip).

## Verification brake
- **2026-12-16 — PASS** (Fresh `/verify-simon` subagent `c_489a96732845571c`): 29/29 test files (1,550/1,550 tests), `npm run typecheck` PASS, `npm run size:check` PASS (`+0 B` Core Engine), `npm pack --dry-run` 71 files clean. License subsequently switched from ISC to MIT per CEO approval and re-verified on `main` post-merge.

## Code improvement opportunities
- **Source maps in published tarball**: Currently `dist/*.map` (`index.js.map`, `index.cjs.map`, `presets-*.map`) account for ~480 kB of the `635.1 kB` unpacked tarball (`190.0 kB` packed). Decide before v1.0 publish whether to keep source maps for debugging or exclude `*.map` / disable `declarationMap` to make the npm install footprint much smaller.
- **TypeScript `rollupTypes` vs. per-module `.d.ts` files**: `vite-plugin-dts` with `rollupTypes: true` still emitted individual `dist/modules/*.d.ts` and `dist/internal/*.d.ts` files alongside `dist/index.d.ts` (likely due to Vite 8 / `vite-plugin-dts` behavior). Consider auditing whether a single rolled-up `dist/index.d.ts` + `dist/presets/index.d.ts` is preferred.
- **CPU-contention flakiness in `src/modules/tests/lists.test.ts`**: The 5,000-line ReDoS budget (`100ms`) occasionally blips to ~120ms when all 29 Vitest workers + headless Chrome launch concurrently. Consider raising the CI-safe threshold slightly (e.g. `250ms`) or testing scaling ratio (`O(N)` vs `O(N^2)`) rather than a tight wall-clock ceiling.

## Completion checklist (do not skip)
- [x] All acceptance criteria verified
- [x] `npm pack --dry-run` verified clean (only `dist/`, `README.md`, `LICENSE`, `package.json`)
- [x] Typecheck passes (`npm run typecheck`)
- [x] Full test suite passes (`npx vitest run --no-color`)
- [x] Bundle size check passes (`npm run size:check`)
- [x] Fresh `/verify-simon` subagent returned `PASS`
