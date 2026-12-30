# Ticket #109 — Security Fix: Demo Cookie Safety, Pipeline DOM Hardening, KaTeX `maxSize`, & Dev `vite` Upgrade (`VULN-010`, `D-01`, `D-04`, `D-07a`)

- **Status:** ready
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

## Changes made
*(To be filled by implementer)*

## Steps to verify
*(To be filled by implementer)*

## Verification brake
*(To be filled by fresh `/verify-simon` subagent)*

## Code improvement opportunities
*(To be filled during verification)*

## Completion checklist (do not skip)
- [ ] Changes implemented and verified
- [ ] Fresh `/verify-simon` subagent returned `PASS`
- [ ] Merged to `main` and pushed
