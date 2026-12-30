# Ticket #103 — Fix `prepublishOnly` Build Order & Stale `dist/` Detection in `package-exports.test.ts`

- **Status:** ready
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
- [ ] `package.json` `prepublishOnly` is `"npm run typecheck && npm run build && npm test && npm run size:check"`.
- [ ] `docs/RELEASE.md` mirrors the updated `prepublishOnly` script.
- [ ] `src/tests/package-exports.test.ts` `beforeAll` automatically runs `npm run build` if any `dist/` artifact is missing OR older than any file in `src/` or `package.json`.
- [ ] `src/tests/package-exports.test.ts` explicitly asserts that `prepublishOnly` invokes `npm run build` before `npm test`.
- [ ] `npm run typecheck`, `npm run build`, `npx vitest run --no-color`, and `npm run size:check` all pass.

## Changes made
*(To be filled during implementation)*

## Verification brake
*(To be filled by fresh `/verify-simon` subagent)*

## Code improvement opportunities
*(To be filled during verification)*

## Completion checklist (do not skip)
- [ ] Changes implemented and verified
- [ ] Fresh `/verify-simon` subagent returned `PASS`
- [ ] Merged to `main` and pushed
