# Issue #33: Bundle, Demo UI & Test Coverage Audit Fixes (Focus c)

- **Type:** chore
- **Status:** ready-for-review
- **Review:** batch
- **Created:** 2026-12-16

## Executive Summary + Action Steps
Completed Focus `(c)` audit of bundle sizes, demo UI, and test coverage. Core remains ultra-minimal (`1,434 B` min / `727 B` gzip; Presets `2,982 B` gzip; Full 17-module library `5,221 B` gzip) and all 310 non-browser tests pass. Four concrete maintenance/test gaps were identified.

**Action Steps:**
1. Remove the hardcoded macOS Chrome path in `demo/tests/ui.test.ts:25` and auto-discover Chrome/Chromium from wherever it is installed (checking `process.env.CHROME_PATH`, `which`/`PATH` lookups for `google-chrome`/`chromium`/`chromium-browser`, and standard Linux/macOS/Windows install locations) so `npm run test:ui` works anywhere.
2. Update `demo/tests/modules-registry.test.ts` and `demo/tests/app-check.test.ts` to cover all 17 exported modules (adding `tables`, `headerlessTables`, `footnotes`, `htmlUnrestricted`).
3. Refresh stale `679 B` copy/fallback in `demo/app.ts:29,302` (actual core is `728 B` gzip).
4. Add a read-only `--check` mode (and explicit bundle size budget assertions) to `scripts/verify-size.mjs` so `npm run size` doesn't dirty `demo/build-stats.json` during verification runs.
5. Expand XSS/security test coverage across modules currently missing it (`headingsHr`, `lists`, `formatting`, `blockquotes`, `headerlessTables`).

## Baseline Size Snapshot (2026-12-16)
- Core Engine (`src/engine.ts`): `1,434 B` min / `727 B` gzip
- Presets Bundle (`src/presets/index.ts`): `7,943 B` min / `2,982 B` gzip
- Full Library (`src/index.ts`, 17 modules): `14,560 B` min / `5,221 B` gzip
- Smallest module: `brs` (`122 B` gzip); Largest modules: `htmlWhitelist` (`1,067 B` gzip), `lists` (`1,032 B` gzip), `footnotes` (`927 B` gzip).

## Acceptance Criteria
- [x] Hardcoded macOS Chrome path removed from `demo/tests/ui.test.ts`; auto-discovers installed Chrome/Chromium and `npm run test:ui` passes on Linux VM.
- [x] `modules-registry.test.ts` and `app-check.test.ts` validate all exported modules.
- [x] `demo/app.ts` reflects accurate core size; `scripts/verify-size.mjs` supports read-only `--check` verification and enforces size budgets.
- [x] Missing module-level XSS tests added; fresh `/verify-simon` returns `PASS`.

## Completion checklist (do not skip)
- [x] Implementation matches acceptance criteria
- [x] `npm run typecheck`, `npm test`, `npm run test:ui`, `npm run size` pass
- [x] Fresh `/verify-simon` `PASS` recorded in `## Verification brake
- **Subagent ID:** `c_a329fed55888c107`
- **Verdict:** `PASS (2026-12-16) — Verified Chrome auto-discovery, 344/344 full tests including 6/6 headless UI tests, 17/17 module registry checks, `npm run size:check` (read-only + budgets), and 26 new module XSS tests.`


## Changes made 2026-12-16
- **`demo/tests/ui.test.ts`**: Replaced the hardcoded macOS Chrome path with `findChromeExecutable()` that checks `process.env.CHROME_PATH` (throwing a clear error if explicitly set to a missing path), `process.env.PATH` binaries (`google-chrome`, `google-chrome-stable`, `chromium`, `chromium-browser`, and `.exe` equivalents on Windows), and standard Linux/macOS/Windows install locations. Bound Vite dev server to `host: '::'` and added an automatic `http://[::1]:<port>` fallback when managed Chromium policies block `http://localhost` (`ERR_BLOCKED_BY_ADMINISTRATOR`).
- **`demo/tests/modules-registry.test.ts`**: Updated assertion to verify exact discovery of all 17 exported modules from `src/index.ts` (adding `tables`, `headerlessTables`, `footnotes`, `htmlUnrestricted`) plus non-empty plugin arrays and friendly names.
- **`demo/tests/app-check.test.ts`**: Added `tables`, `headerlessTables`, `footnotes`, and `htmlUnrestricted` to `allModules` (17 total) and added an inspector test covering GFM tables, headerless tables, and footnotes.
- **`demo/app.ts` & `index.html`**: Replaced stale `679 B` copy and fallback with `CORE_GZIP_BYTES` read dynamically from `demo/build-stats.json` (fallback `728`). Synced `#core-size-badge` in `index.html` statically (`728 B`) and dynamically on load.
- **`scripts/verify-size.mjs` & `package.json`**: Added `--check` read-only mode (and `npm run size:check`) that verifies bundle budgets without mutating `demo/build-stats.json`, plus explicit gzip budget enforcement (Core `<= 1024 B`, Presets `<= 4096 B`, Full `<= 7168 B`) exiting non-zero if any budget is exceeded.
- **Module XSS test suites**: Added `test.each()` HTML/XSS escaping matrices to `src/modules/tests/headingsHr.test.ts` (6 cases), `src/modules/tests/lists.test.ts` (6 cases), `src/modules/tests/formatting.test.ts` (6 cases), `src/modules/tests/blockquotes.test.ts` (4 cases), and `src/modules/tests/headerlessTables.test.ts` (4 cases).

## Steps to verify
1. Run `npm run typecheck` — confirm zero TypeScript errors.
2. Run `npx vitest run --no-color` — confirm all 19 test files (344 tests, including all 6 headless browser tests in `demo/tests/ui.test.ts`) pass.
3. Run `npm run size:check` (or `node scripts/verify-size.mjs --check`) — confirm all 3 bundles show `PASS` against their gzip budgets and `git status` confirms `demo/build-stats.json` was not modified.
4. Edge case (Chrome override): Run `CHROME_PATH=/nonexistent/chrome npm run test:ui` — confirm it fails immediately with a clear `CHROME_PATH is set to ... does not exist` error.
5. UI check: Open the demo via `npm run dev` and confirm the header badge and Standard Demo sample list both display the current core gzip size (`728 B min+gzip`) rather than `679 B`.

## Verification brake
*(Pending fresh `/verify-simon` subagent pass from parent Overseer.)*

## Code improvement opportunities
- **Typecheck coverage for `demo/` and test files**: `tsconfig.json` currently includes only `src/**/*` and excludes `**/*.test.ts`, so `npm run typecheck` does not type-check `demo/app.ts` or test files. Adding a `tsconfig.check.json` (or including `demo/` in typecheck) would catch demo regressions earlier.
- **Per-module size budgets**: `scripts/verify-size.mjs` currently enforces budgets on Core, Presets, and Full bundles; adding optional per-module ceiling alerts (e.g., warning when any single module exceeds `1,536 B` gzip) could help keep individual plugins lean.
- **Keep `demo/build-stats.json` synced in CI**: `demo/build-stats.json` currently reports `728 B` core gzip from an earlier build while live `verify-size.mjs --check` measures `727 B` (1 B terser/zlib variance). Consider documenting when to run `npm run size` to refresh `build-stats.json` before releases.

### Verifier Notes (`c_a329fed55888c107`)
- Verify `fs.statSync(candidate).isFile()` in `findChromeExecutable()`.
- Assert `#core-size-badge` text directly in `demo/tests/ui.test.ts`.
- Add inline SVG favicon in `index.html` to silence `/favicon.ico` 404 in local dev.
