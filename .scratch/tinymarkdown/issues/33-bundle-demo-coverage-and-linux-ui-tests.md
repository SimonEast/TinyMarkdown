# Issue #33: Bundle, Demo UI & Test Coverage Audit Fixes (Focus c)

- **Type:** chore
- **Status:** ready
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
- [ ] Hardcoded macOS Chrome path removed from `demo/tests/ui.test.ts`; auto-discovers installed Chrome/Chromium and `npm run test:ui` passes on Linux VM.
- [ ] `modules-registry.test.ts` and `app-check.test.ts` validate all exported modules.
- [ ] `demo/app.ts` reflects accurate core size; `scripts/verify-size.mjs` supports read-only `--check` verification and enforces size budgets.
- [ ] Missing module-level XSS tests added; fresh `/verify-simon` returns `PASS`.

## Completion checklist (do not skip)
- [ ] Implementation matches acceptance criteria
- [ ] `npm run typecheck`, `npm test`, `npm run test:ui`, `npm run size` pass
- [ ] Fresh `/verify-simon` `PASS` recorded in `## Verification brake`
