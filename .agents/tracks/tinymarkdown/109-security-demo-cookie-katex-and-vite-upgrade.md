# Ticket #109 — Security Fix: Demo Cookie Safety, Pipeline DOM Hardening, KaTeX `maxSize`, & Dev `vite` Upgrade (`VULN-010`, `D-01`, `D-04`, `D-07a`)

- **Status:** resolved
- **Type:** bugfix
- **Priority:** medium
- **Review:** auto
- **Created:** 2026-12-30

## Executive Summary & Action Steps
Patch the demo-side and dev-dependency findings from the 2026-12-30 full security audit without touching `src/`:
1. **`D-01` (`package.json`, `package-lock.json`):** Upgrade dev-only `vite` (`8.3.5` → `>= 8.3.7`) via `npm audit fix` to clear `GHSA-p4f5-76q4-ffq7` (`npm audit` reports `0 vulnerabilities`).
2. **`VULN-010` (`demo/app.ts:390-393`):** Wrap `decodeURIComponent(match[1])` inside `try/catch` in `getCookie()` returning `null` on malformed percent-encoding so a corrupted `tinymd_modules_v2` cookie never crashes Playground initialization.
3. **`D-04` (`demo/app.ts:625-631`):** Replace `header.innerHTML` template interpolation in `renderPipeline()` with `document.createElement` + `textContent`.
4. **`D-07a` (`demo/modules-registry.ts:173-180`):** Add `maxSize: 20` to `katex.renderToString` options alongside `trust: false, throwOnError: false`.
5. **Headless UI Regression Test (`demo/tests/ui.test.ts`):** Add a test setting a malformed `tinymd_modules_v2=%E0%A4%A` cookie before loading the page and confirming the Playground initializes cleanly with defaults and zero console/page errors.
6. **Full Verification:** Run `npm audit --audit-level=moderate`, `npm run typecheck`, `npm run build`, `npm run build:site`, `npm run size:check`, and `npx vitest run --no-color`.

## Acceptance Criteria
- [ ] `npm audit --audit-level=moderate` reports `0 vulnerabilities` (and `dependencies` remains absent in `package.json`).
- [ ] `getCookie()` safely catches `URIError` on malformed percent-encoded cookies and falls back to defaults.
- [ ] `renderPipeline()` builds its header using DOM APIs (`createElement` / `textContent`) rather than `innerHTML` string interpolation.
- [ ] KaTeX in `demo/modules-registry.ts` sets `trust: false, throwOnError: false, maxSize: 20`.
- [ ] `demo/tests/ui.test.ts` verifies malformed-cookie resilience, and all build/typecheck/size/test gates pass.

## Changes made [2026-12-30]
- **Model:** unknown
- **Why:** Remediate demo-side and dev-dependency security findings (`VULN-010`, `D-01`, `D-04`, `D-07a`) from the 2026-12-30 full security audit without modifying `src/`.
- **Special things to note:**
  - `npm audit fix` resolved `vite` to `8.4.6` in `package-lock.json` (clearing `GHSA-p4f5-76q4-ffq7`); `package.json` `devDependencies.vite` was also bumped from `^8.3.5` to `^8.3.7` so fresh installs without the lockfile cannot resolve a vulnerable version. No runtime `dependencies` were added.
  - `src/` was not touched.
  - `Status` remains `claimed` pending independent `/verify-simon` verification by a fresh subagent (unavailable to spawn directly from this subagent).
- **Change outline:**
  - `package.json`, `package-lock.json` (`D-01`): Upgraded dev-only `vite` to `8.4.6` (`^8.3.7` floor in `package.json`).
  - `demo/app.ts` (`VULN-010`): Wrapped `decodeURIComponent(match[1])` inside `try/catch` in `getCookie()`, returning `null` on malformed percent-encoding.
  - `demo/app.ts` (`D-04`): Replaced `header.innerHTML` template interpolation in `renderPipeline()` with `document.createElement` + `textContent`.
  - `demo/modules-registry.ts` (`D-07a`): Added `maxSize: 20` to `katex.renderToString` options alongside `trust: false, throwOnError: false`.
  - `demo/tests/ui.test.ts`: Added headless Chromium regression test verifying clean initialization with defaults and zero console/page errors when `tinymd_modules_v2=%E0%A4%A` is set.

## Steps to verify
1. Run `npm audit --audit-level=moderate` → confirm `found 0 vulnerabilities`.
2. Check `package.json` → confirm no `dependencies` field exists and `devDependencies.vite` is `^8.3.7` (resolved to `8.4.6` in `package-lock.json`).
3. Run `npm run typecheck`, `npm run build`, `npm run build:site`, `npm run size:check`, and `npx vitest run --no-color` → confirm all pass.
4. Manual / UI check: open the Playground with DevTools, set `document.cookie = 'tinymd_modules_v2=%E0%A4%A;path=/'`, reload the page → confirm default demo content renders cleanly (headings, tables, KaTeX math) with zero console/page errors.
5. Manual / UI check: open the Pipeline Inspector tab → confirm step headers (`Step N`, phase name, badge) render identically without raw HTML interpolation.

## Verification brake
- 2026-12-30: Fresh `/verify-simon` subagent returned **PASS** on `afbbad0..da49267` (`npm audit`: 0 vulnerabilities, `npm run typecheck`, `npm run build`, `npm run build:site`, `npm run size:check`: Core `957 B` gz / Streaming `1,010 B` gz, `npx vitest run`: `60/60` files, `3,879/3,879` tests, `18/18` UI tests).

## Code improvement opportunities
- `demo/app.ts:615`: `pipelineContainerEl.innerHTML = '<div class="empty-state">No phase snapshots captured</div>'` is static markup (not interpolated), so it is safe, though it could use `replaceChildren()` for consistency.

## Completion checklist (do not skip)
- [x] Changes implemented and verified
- [x] Fresh `/verify-simon` subagent returned `PASS`
- [x] Merged to `main` (pending end-of-round push)
