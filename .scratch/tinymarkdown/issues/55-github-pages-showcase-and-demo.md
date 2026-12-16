# Ticket #55: GitHub Pages Showcase Site + Embedded Interactive Demo

- **Status:** ready-for-review
- **Type:** feat
- **Priority:** high
- **Review:** batch
- **Created:** 2026-12-16

## Executive Summary & Action Steps
Create a polished, fast, static GitHub Pages one-pager showcase website for TinyMarkdown that mirrors `README.md`'s clarity with visual flair and embeds the live interactive playground demo directly on the page (so visitors can test Markdown, toggle individual plugins, inspect live gzipped bundle size, and compare presets right in the browser).

## Scope & Acceptance Criteria
1. **Showcase + Interactive Demo (`index.html` / `demo/`)**:
   - Inspect existing `index.html`, `demo/`, and `vite.config.ts` first to build cleanly on top of the existing interactive demo (preserving all existing demo functionality, IR inspector, and `demo/tests/ui.test.ts` tests!).
   - Add a crisp, modern showcase layout around/above the interactive playground:
     - **Hero section**: Headline, value prop (**847 bytes** gzipped core, zero dependencies, XSS-safe by default), quick `npm install tinymarkdown` copy-to-clipboard command, GitHub link, and jump-to-playground CTA.
     - **Live Interactive Playground**: The existing module-toggling Markdown→HTML + live bundle-size calculator + IR inspector, cleanly integrated and responsive.
     - **Why TinyMarkdown / Feature Highlights**: Tree-shakable 23 modules, security-first defaults, two-tier emphasis, MultiMarkdown extras.
     - **Quickstart Code Examples**: Tabs or clean cards showing Presets, Custom Minimal Bundle, Safe HTML (`htmlWhitelist` with defaults), and CommonMark opt-in.
     - **Honest Comparison Table**: TinyMarkdown vs `marked` vs `markdown-it` (matching `README.md`).
     - **Live Bundle Size & CommonMark 0.31.2 Parity Section**: Driven dynamically from `demo/build-stats.json` (and `tests/conformance/baseline.json` if imported) so sizes stay in sync automatically on rebuild!
     - **Footer**: GitHub repo, Issues, Security Advisories, MIT License.
2. **GitHub Pages Build & Deployment Config**:
   - Add a dedicated static site Vite config (e.g. `vite.site.config.ts`) and npm script `"build:site": "vite build --config vite.site.config.ts"` outputting a self-contained static bundle to `dist-site/` with `base: './'` (works both on `https://simoneast.github.io/TinyMarkdown/` and custom domains / local preview).
   - Add `.github/workflows/deploy-pages.yml` using official `actions/configure-pages`, `actions/upload-pages-artifact`, and `actions/deploy-pages` triggered on push to `main` (and `workflow_dispatch`), running `npm ci` + `npm run build:site`.
   - Ensure `dist-site/` is gitignored and `npm run build` (library build) + `npm run size:check` have **+0 B** library impact.
3. **Headless Browser Verification (`demo/tests/ui.test.ts`)**:
   - Keep all existing `demo/tests/ui.test.ts` tests passing, and add headless Chromium checks verifying computed styles, zero console/page errors, showcase sections rendered, and interactive playground working cleanly on desktop and mobile widths.
   - `npm run typecheck`, `npx vitest run --no-color`, `npm run build:site`, and `npm run size:check` all pass.

## Completion checklist (do not skip)
- [x] All acceptance criteria verified
- [x] Typecheck passes (`npm run typecheck`)
- [x] Full test suite passes (`npx vitest run --no-color`, including headless Chrome `demo/tests/ui.test.ts`)
- [x] Site build passes (`npm run build:site`)
- [x] Bundle size check passes (`npm run size:check`, `+0 B` library impact)
- [x] Fresh `/verify-simon` subagent returned `PASS`

## Changes made [2026-12-16]
- **Showcase & Embedded Interactive Playground (`index.html`, `demo/styles.css`, `demo/showcase.ts`, `demo/app.ts`)**:
  - Built a responsive, editorial showcase one-pager around the existing interactive playground: sticky navigation bar (brand, version & live core size pills, anchor links, GitHub link, light/dark theme toggle), Hero section (`npm install tinymarkdown` copy button, GitHub & playground CTAs, dynamic 4-metric strip), embedded Interactive Playground & Pipeline Inspector, Why TinyMarkdown feature grid, 4-tab Quickstart code examples (Presets, Custom Minimal, Safe HTML with full `autolink()`/`htmlWhitelist()` defaults, CommonMark opt-in with security warning), Honest Comparison Table vs `marked` & `markdown-it`, Live Bundle Sizes & CommonMark 0.31.2 Parity section, and Footer (updated to MIT License per CEO approval).
  - Added `demo/showcase.ts` to hydrate all sizes, module counts, bundle summary rows, 23 individual module rows, and CommonMark 0.31.2 profile bars/high-coverage chips dynamically from `demo/build-stats.json` and `tests/conformance/baseline.json` (no hardcoded drift).
  - Extracted and extended styles into `demo/styles.css` with full light/dark theme support and responsive grid rules (`min-width: 0` on grid children to prevent mobile overflow).
  - Added an inline SVG favicon in `index.html` and replaced the defunct `via.placeholder.com` sample image URL in `demo/app.ts` to ensure zero console/network errors; added `referenceLinks` to `STANDARD_MODULE_IDS` in `demo/app.ts` to match `src/presets/index.ts`.
- **GitHub Pages Build & Deployment (`vite.site.config.ts`, `package.json`, `.gitignore`, `.github/workflows/deploy-pages.yml`)**:
  - Created `vite.site.config.ts` (`base: './'`, `outDir: 'dist-site'`) and added `"build:site": "vite build --config vite.site.config.ts"` in `package.json`.
  - Added `dist-site` to `.gitignore` and created `.github/workflows/deploy-pages.yml` using `actions/configure-pages@v5`, `actions/upload-pages-artifact@v3`, and `actions/deploy-pages@v4`.
- **Headless Browser Verification (`demo/tests/ui.test.ts`)**:
  - Preserved all 7 existing playground tests and added 3 new headless Chromium tests verifying showcase sections & dynamic stats hydration, Quickstart tab computed `display` switching, desktop (`1280x800`) and mobile (`390x844`) responsive grid layouts with zero horizontal overflow, and zero browser console or page errors.

## Steps to verify
1. Run `npm run typecheck && npx vitest run --no-color && npm run build && npm run build:site && npm run size:check` and confirm:
   - All 28 test files (1,540 tests, including 10 headless Chromium UI tests) pass.
   - `npm run size:check` reports Core Engine `847 B` gzip (+0 B impact) and `demo/build-stats.json` / `tests/conformance/baseline.json` remain unmodified.
   - `dist-site/index.html` references relative `./assets/...` paths.
2. Preview locally with `npx vite preview --config vite.site.config.ts` (or `npm run dev`) and verify in a browser:
   - **Hero**: Core size (`847 B`), module count (`23`), and CommonMark rate (`83.6%`) display; clicking **Copy** copies `npm install tinymarkdown` and shows `Copied!`.
   - **Playground**: Switching Samples, toggling individual modules or presets (`Core`, `Basic`, `Standard`, `All`), and switching tabs (`Rendered`, `HTML`, `IR Graph`, `Phase Pipeline`) all update live without console errors.
   - **Quickstart**: Clicking `Presets`, `Custom Minimal`, `Safe HTML & Extras`, and `CommonMark Opt-in` switches panels cleanly; `Copy` copies the active snippet.
   - **Stats & Parity**: Expanding `Individual module sizes (23 plugins, smallest first)` displays all 23 modules sorted by gzip size; CommonMark 0.31.2 bars show `83.6%`, `67.9%`, and `60.9%`.
   - **Theme & Mobile**: Toggling light/dark mode updates all surfaces/badges cleanly; resizing to `390px` width stacks the playground and feature cards to 1 column with no horizontal scrollbar.

## Verification brake
- **2026-12-16 — PASS** (Fresh `/verify-simon` subagent `c_a80a6a7f6a83ca34`): 28/28 test files (1,540/1,540 tests incl. 10 headless Chromium UI tests), `npm run typecheck` PASS, `npm run build` & `npm run build:site` PASS (relative `./assets/...` paths), `npm run size:check` PASS (`+0 B` Core/Presets/Full), safe DOM APIs verified.

## Code improvement opportunities
- **Add `demo/` to a separate `tsconfig.demo.json` check**: `npm run typecheck` currently checks `src/**/*` only; adding a lightweight typecheck script for `demo/` (and typing the 4 implicit-`any` parameters in `demo/inspector.ts`) would catch demo regressions at compile time.
- **Sync `MODULE_META` descriptions with module JSDoc or `npm run docs:stats`**: Once Ticket #54 (`npm run docs:stats`) lands, module descriptions/preset metadata could share a single source of truth so `README.md` and `demo/showcase.ts` never diverge when new modules are added.
- **Add a `preview:site` script**: Adding `"preview:site": "vite preview --config vite.site.config.ts"` in `package.json` would make local testing of the built `dist-site/` bundle a one-liner.
- **Prevent double-click Copy button label lock (`demo/showcase.ts`)**: Store fixed default button label or cancel active `setTimeout` when clicked rapidly within 1800ms.
- **Scope `pages: write` / `id-token: write` to `deploy` job in `.github/workflows/deploy-pages.yml`**.
