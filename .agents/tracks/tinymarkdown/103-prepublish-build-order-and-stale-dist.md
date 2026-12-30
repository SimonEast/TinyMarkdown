# Ticket #103 — Fix `prepublishOnly` Build Order & Stale `dist/` Detection in `package-exports.test.ts`

- **Status:** resolved
- **Type:** bugfix
- **Priority:** high
- **Review:** auto
- **Created:** 2026-12-30

## Executive Summary & Action Steps
During the `v1.2.0` release, `npm publish --access public` ran `prepublishOnly` (`npm run typecheck && npm test && npm run size:check && npm run build`) where `npm test` executed **before** `npm run build`. Because `src/tests/package-exports.test.ts` only auto-built `dist/` when files were missing (not when stale), pulling new exports onto a machine with an existing `v1.1.0` `dist/` folder caused `package-exports.test.ts` to test stale artifacts and fail on `createMarkdownStream`.

### Action Steps
1. Reorder `prepublishOnly` in `package.json` (and mirror the update in `docs/RELEASE.md`) to run `npm run build` **before** `npm test`:
   `"npm run typecheck && npm run build && npm test && npm run size:check"`.
2. Update `src/tests/package-exports.test.ts` `beforeAll` so it rebuilds `dist/` whenever any required `dist/` file is missing **OR** any file under `src/` (or `package.json`) has a newer `mtimeMs` than the oldest required `dist/` artifact.
3. Add a unit test (or verify `package-exports.test.ts` metadata test) confirming `prepublishOnly` runs `npm run build` before `npm test`.
4. Run full verification (`npm run typecheck`, `npm run build`, `npx vitest run --no-color`, `npm run size:check`).

## Acceptance Criteria
- [x] `package.json` `prepublishOnly` is `"npm run typecheck && npm run build && npm test && npm run size:check"`.
- [x] `docs/RELEASE.md` mirrors the updated `prepublishOnly` script.
- [x] `src/tests/package-exports.test.ts` `beforeAll` automatically runs `npm run build` if any `dist/` artifact is missing OR older than any file in `src/` or `package.json`.
- [x] `src/tests/package-exports.test.ts` explicitly asserts that `prepublishOnly` invokes `npm run build` before `npm test`.
- [x] `npm run typecheck`, `npm run build`, `npx vitest run --no-color`, and `npm run size:check` all pass.

## Changes made 2026-12-30
- **Model:** unknown
- **Why:** Running `npm test` before `npm run build` in `prepublishOnly` combined with existence-only checks in `package-exports.test.ts` allowed stale `dist/` artifacts to be tested on release pulls.
- **Special things to note:**
  - `needsDistRebuild()` reuses the existing `listFilesRecursive()` helper and skips `*.test.ts` / `*.test.js` files under `src/` because test edits do not affect built `dist/` artifacts.
  - `Status:` intentionally left unchanged for parent-orchestrated `/verify-simon`.
- **Change outline:**
  - `package.json` — reordered `scripts.prepublishOnly` to `npm run typecheck && npm run build && npm test && npm run size:check`.
  - `docs/RELEASE.md` — updated the `prepublishOnly` snippet to match `package.json`.
  - `src/tests/package-exports.test.ts` — imported `statSync`, added `needsDistRebuild()` checking missing artifacts, `package.json` mtime, and non-test `src/` file mtimes against the oldest required `dist/` artifact, invoked it in `beforeAll`, and added an explicit `indexOf('npm run build') < indexOf('npm test')` assertion alongside the exact `prepublishOnly` string check.

## Steps to verify
1. **Happy path:** Run `npm run typecheck && npm run build && npx vitest run --no-color && npm run size:check` and confirm all pass (60 test files, 3,877 tests).
2. **Stale `dist/` detection:** `touch src/index.ts`, then run `npx vitest run src/tests/package-exports.test.ts --no-color` and verify `dist/` mtimes are updated by the automatic rebuild in `beforeAll`.
3. **Missing `dist/` artifact:** Remove one file from `dist/` (e.g., `rm dist/streaming.cjs`), run `npx vitest run src/tests/package-exports.test.ts --no-color`, and verify it rebuilds cleanly.
4. **Metadata order check:** Confirm `package.json` and `docs/RELEASE.md` both show `"prepublishOnly": "npm run typecheck && npm run build && npm test && npm run size:check"`.

## Verification brake
- **2026-12-30 — Fresh `/verify-simon` PASS** (commit `24f85a1` on `agent/t103-prepublish`, merged `--no-ff` at `abbef29`):
  - Verified `package.json` and `docs/RELEASE.md` both reorder `prepublishOnly` to `npm run typecheck && npm run build && npm test && npm run size:check`.
  - Verified `needsDistRebuild()` in `src/tests/package-exports.test.ts` rebuilds on missing `dist/` artifacts or newer `src/` / `package.json` mtimes, and verified the `indexOf('npm run build') < indexOf('npm test')` metadata assertion.
  - Post-merge full gates on `main`: `npm run typecheck`, `npm run build`, `npm run build:site`, `npx vitest run --no-color` (`60/60` files, `3,878/3,878` tests), and `npm run size:check` (Core `957 bytes`, `createMarkdownStream` `1,010 bytes`) all PASS.

## Code improvement opportunities
- None blocking; `needsDistRebuild()` reuses the existing `listFilesRecursive()` helper cleanly.

## Completion checklist (do not skip)
- [x] Changes implemented and verified
- [x] Fresh `/verify-simon` subagent returned `PASS`
- [x] Merged to `main` and pushed
