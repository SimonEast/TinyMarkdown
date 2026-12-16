# Ticket #54: CLI Docs Stats Dumper (`npm run docs:stats`)

- **Status:** ready-for-review
- **Type:** tooling
- **Priority:** high
- **Review:** batch
- **Created:** 2026-12-16

## Executive Summary & Action Steps
Maintaining accurate bundle sizes, module tables, preset memberships, and CommonMark 0.31.2 parity stats across `README.md` and the GitHub Pages showcase site is error-prone when done manually. Build a zero-dependency Node CLI script (`scripts/dump-docs-stats.mjs`, wired as `npm run docs:stats`) that outputs ready-to-paste Markdown tables (matching `README.md`'s exact format) and optional `--json` output directly from live build & conformance data.

## Scope & Acceptance Criteria
1. **`scripts/dump-docs-stats.mjs`**:
   - Reads `demo/build-stats.json` (or supports `--refresh` to run `npm run size` + `npm run conformance -- --write-baseline` first), `tests/conformance/baseline.json`, `src/presets/index.ts`, and `demo/modules-registry.ts`.
   - Prints ready-to-paste Markdown sections to stdout:
     - **Bundle sizes table** (`Core Engine`, `Presets Bundle`, `Full Library` with minified + gzipped bytes and KB).
     - **Individual module sizes table** sorted ascending by gzipped bytes, including `Module`, `Min + Gzip`, `Presets` (`basic`, `standard`, or `—`), and `What it adds` (derived from `demo/modules-registry.ts` / JSDoc).
     - **CommonMark 0.31.2 coverage table** (`fullCommonMark`, `fullSafe`, `standard`) + high-coverage sections list (`>= 80%`).
     - **Module count & headline metrics** summary block (exact module count, core gzip bytes, presets gzip KB, full gzip KB, test count).
   - Supports `--json` flag to emit structured JSON (for scripting or website consumption) and `--refresh` flag to rebuild stats/conformance first.
   - Zero external runtime dependencies; zero impact on library `dist/` bundles.
2. **`package.json`**:
   - Add `"docs:stats": "node scripts/dump-docs-stats.mjs"` to `scripts`.
3. **Tests & Verification Gates**:
   - Add a focused unit/smoke test (`scripts/tests/dump-docs-stats.test.ts` or under `src/tests/`) verifying `node scripts/dump-docs-stats.mjs` and `--json` exit 0 and match `demo/build-stats.json` & `tests/conformance/baseline.json` (all 23 modules present, accurate byte counts and conformance totals).
   - `npm run typecheck`, `npx vitest run --no-color`, and `npm run size:check` (`+0 B` across all bundles) all pass.

## Completion checklist (do not skip)
- [x] All acceptance criteria verified
- [x] Typecheck passes (`npm run typecheck`)
- [x] Full test suite passes (`npx vitest run --no-color`)
- [x] Bundle size check passes (`npm run size:check`)
- [x] Fresh `/verify-simon` subagent returned `PASS`

## Changes made [2026-12-16]
- Created zero-dependency Node CLI script `scripts/dump-docs-stats.mjs`:
  - Reads `demo/build-stats.json`, `tests/conformance/baseline.json`, `src/presets/index.ts` (dynamically expanding `...basicPreset`), and `demo/modules-registry.ts` (with JSDoc fallback in `src/modules/*.ts` for any future module).
  - Emits ready-to-paste Markdown matching `README.md`'s exact table format: Headline metrics summary, Bundle sizes table (`Core Engine`, `Presets Bundle`, `Full Library`), `<details>` Individual module sizes table sorted ascending by gzipped bytes (`Module`, `Min + Gzip`, `Presets`, `What it adds`), CommonMark 0.31.2 coverage table (`fullCommonMark`, `fullSafe`, `standard`), and high-coverage sections (`>= 80%`).
  - Supports `--json` for structured output, `--refresh` (runs `npm run size` and `npm run conformance -- --write-baseline` before dumping, redirecting refresh stdout to stderr when combined with `--json`), and `-h` / `--help`.
- Wired `"docs:stats": "node scripts/dump-docs-stats.mjs"` in `package.json`.
- Added 13 automated tests in `scripts/tests/dump-docs-stats.test.ts` covering Markdown output parity, `--json` schema & live fixture verification, `--help`/`-h`, unknown flag error handling, `parseArgs()`, and `parsePresetMemberships()`.
- Verified `npm run typecheck`, `npx vitest run --no-color` (29 test files / 1,550 tests), and `npm run size:check` (`+0 B` across all bundles), with `demo/build-stats.json` and `tests/conformance/baseline.json` left untouched.

## Steps to verify
1. **Happy path (Markdown):** Run `npm run docs:stats` and confirm stdout prints the Headline metrics block, Bundle sizes table, `<details>` Individual module sizes table (all 23 modules sorted ascending by gzipped bytes with `Presets` and `What it adds`), CommonMark 0.31.2 coverage table, and `>= 80%` high-coverage sections matching `README.md`.
2. **Structured JSON mode:** Run `npm run docs:stats -- --json` and verify valid JSON is emitted with `updatedAt`, `headline`, `bundles`, `modules` (length 23, ascending `gzipBytes`), and `conformance` (`profiles` + `highCoverageSections` all `>= 80`).
3. **Help & invalid flags:** Run `npm run docs:stats -- --help` (exits 0 with usage) and `npm run docs:stats -- --unknown` (exits 1 with `Unknown argument: --unknown`).
4. **Refresh flag (optional, modifies baseline/stats files):** Run `npm run docs:stats -- --refresh --json` in a scratch checkout and verify `npm run size` and `npm run conformance -- --write-baseline` run before emitting pure JSON to stdout (then `git checkout -- demo/build-stats.json tests/conformance/baseline.json` if not intending to update fixtures).
5. **Automated gates:** Run `npm run typecheck`, `npx vitest run --no-color`, and `npm run size:check` (confirm `+0 B` impact on Core, Presets, and Full bundles).

## Verification brake
- **2026-12-16 — PASS** (Fresh `/verify-simon` subagent `c_f1ccb4a3287eda9c`): 29/29 test files (1,550/1,550 tests), `npm run typecheck` PASS, `npm run size:check` PASS (`+0 B` across Core/Presets/Full), exact parity against `demo/build-stats.json` and `tests/conformance/baseline.json`.

## Code improvement opportunities
- Consider adding a `--check-readme` mode in a future ticket that compares `npm run docs:stats` tables against `README.md` in CI to catch doc drift automatically.
- Consider adding `npm run docs:stats` to the `## Development` snippet in `README.md` during the next docs/website update (e.g., Ticket #55).
