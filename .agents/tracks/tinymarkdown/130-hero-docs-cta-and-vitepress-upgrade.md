# Ticket #130: Homepage Hero Docs CTA & VitePress `2.0.0-alpha.21` Upgrade

- **Track:** `tinymarkdown`
- **Status:** `resolved`
- **Priority:** `medium`
- **Type:** `chore`
- **Review:** `auto`

## Executive Summary + Action Steps
- **Goal:** Make the VitePress docs site immediately reachable from the homepage hero (including mobile viewports `< 960px` where `.nav-links` collapses) and upgrade dev-only `vitepress` from `1.6.4` to `2.0.0-alpha.21` (`next`) so `npm audit` reaches `0` vulnerabilities cleanly.
- **Action Steps:**
  1. **Homepage Hero Docs CTA & Footer Fix (`index.html`, `demo/styles.css` if needed):**
     - Add a prominent **Read the Docs** button (`<a href="./docs/" class="btn-secondary">Read the Docs</a>`) in `.hero-actions` right alongside **Try the Playground** and **Live Streaming Demo**.
     - Also keep a compact **Docs** link visible in `.nav-actions` on narrow viewports (`<= 960px`, hidden on desktop where `.nav-links` already shows `Docs`) so mobile/tablet visitors can reach `./docs/` from any scroll position.
     - Update the footer `Docs` link (`index.html` ~line 741) to point to `./docs/` (instead of `/docs/reference/modules-core`).
     - Update/add a headless UI check in `demo/tests/ui.test.ts` verifying the hero **Read the Docs** button is visible and points to `./docs/` (including on a mobile viewport `390x844`).
  2. **Upgrade `vitepress` to `2.0.0-alpha.21` (`package.json`, `package-lock.json`):**
     - Run `npm install -D vitepress@2.0.0-alpha.21` in the worktree (do NOT symlink `node_modules`).
     - Verify `npm audit --audit-level=low` reports **`0 vulnerabilities`** (clearing the `vitepress@1.6.4 -> vite@6.4.5 -> esbuild@0.24.2` dev-only chain).
     - Fix any VitePress v2 config/theme compatibility issues if encountered (keep changes minimal).
  3. **Verify everything:** Run `npm run typecheck`, `npm run build:site`, `npm run docs:check`, `npx vitest run --no-color` (including headless `demo/tests/ui.test.ts`), `npm run size:check`, and `npm pack --dry-run`.

## Acceptance Criteria
- [x] `index.html` hero `.hero-actions` includes a prominent **Read the Docs** button linking to `./docs/`, visible on both desktop and mobile viewports.
- [x] Narrow viewports (`<= 960px`) keep a visible `Docs` link in the top navigation bar without duplicating it on desktop (`> 960px`), and the footer `Docs` link points to `./docs/`.
- [x] `demo/tests/ui.test.ts` verifies the hero **Read the Docs** link is visible and has `href="./docs/"` (including on mobile viewport).
- [x] `vitepress` is upgraded to `2.0.0-alpha.21` in `package.json` and `package-lock.json`, and `npm audit --audit-level=low` reports `0 vulnerabilities`.
- [x] `npm run typecheck`, `npm run build:site`, `npm run docs:check` (`60/60` exports, `25` pages), `npx vitest run --no-color`, `npm run size:check` (Core `<= 1,024 B`, Streaming `<= 1,024 B`), and `npm pack --dry-run` all pass.

## Changes made 2027-01-01
- **Model:** unknown
- **Why:** Make the VitePress docs site immediately accessible from the homepage hero and mobile header (`<= 960px`), fix the footer Docs link to target `./docs/`, and upgrade dev-only `vitepress` to `2.0.0-alpha.21` to clear the `npm audit` vulnerability chain.
- **Special things to note:**
  - `vitepress@2.0.0-alpha.21` built cleanly with `vite@8.4.6` on the first run; **no** config or theme changes were needed in `docs/.vitepress/`.
  - `npm audit --audit-level=low` now reports **`0 vulnerabilities`**.
  - On desktop (`> 960px`), `.nav-mobile-docs` is `display: none` to avoid duplicating the `Docs` link in `.nav-links`. On `<= 960px`, `.nav-links` collapses and `.nav-mobile-docs` becomes `display: inline-flex`.
- **Change outline:**
  - `index.html`: Added `<a href="./docs/" class="btn-secondary">Read the Docs</a>` inside `.hero-actions`, added `<a class="nav-github-link nav-mobile-docs" href="./docs/">Docs</a>` inside `.nav-actions`, and updated the footer `Docs` link from `https://simoneast.github.io/TinyMarkdown/docs/reference/modules-core` (with `target="_blank"`) to `./docs/`.
  - `demo/styles.css`: Added `.nav-mobile-docs { display: none; }` and revealed it with `display: inline-flex;` inside `@media (max-width: 960px)`.
  - `demo/tests/ui.test.ts`: Added headless browser test verifying hero **Read the Docs** visibility/`href="./docs/"`, desktop vs mobile (`390x844`) visibility toggling for `.nav-links a[href="./docs/"]` and `.nav-actions a.nav-mobile-docs`, and footer `Docs` link `href="./docs/"`.
  - `package.json`, `package-lock.json`: Upgraded `devDependencies.vitepress` from `1.6.4` to `2.0.0-alpha.21`.

## Steps to verify
1. Run `npm run typecheck`, `npm run build:site`, `npm run docs:check`, `npx vitest run --no-color`, `npm run size:check`, `npm pack --dry-run`, and `npm audit --audit-level=low`.
2. Open the homepage on desktop (`1280x800`):
   - Confirm **Read the Docs** appears in `.hero-actions` alongside **Try the Playground**, **Live Streaming Demo**, and **View on GitHub**, and links to `./docs/`.
   - Confirm `Docs` appears once in `.nav-links` and the mobile `.nav-mobile-docs` button is hidden.
   - Scroll to the footer and confirm `Docs` links to `./docs/` (same-tab relative navigation).
3. Resize the viewport to mobile (`390x844`):
   - Confirm the hero **Read the Docs** button remains visible and clickable.
   - Confirm `.nav-links` collapses and the compact `Docs` link appears in `.nav-actions`.
4. Confirm `vitepress 2.0.0-alpha.21` builds `docs/` cleanly and serves `./docs/` without broken assets or console errors.

## Verification brake
- **2027-01-01 — Fresh `/verify-simon` (`PASS`)**: Subagent ID `c_af8ef727939c49ee` (Model: `unknown`) independently audited `fd75550..HEAD` (`6` files, `+374 / -1069`), verified hero **Read the Docs** CTA, desktop/mobile (`<= 960px`) `.nav-mobile-docs` toggle, footer `./docs/` link, headless UI test (`1280x800` & `390x844`), zero non-dev lockfile changes, and `npm audit --audit-level=low` (`found 0 vulnerabilities`). All checks passed: `npm run typecheck`, `npm run build:site` (`vitepress 2.0.0-alpha.21`), `npm run docs:check` (`60/60` exports, `25` pages), `npx vitest run --no-color` (`63/63` files, `4,051/4,051` tests), `npm run size:check` (Core `982 B`, Streaming `1,008 B`), and `npm pack --dry-run` (`30` files).

## Code improvement opportunities
- Footer `Presets` link (`index.html` line 744) still uses an absolute `https://simoneast.github.io/TinyMarkdown/docs/reference/presets` URL with `target="_blank"`; consider converting it to `./docs/reference/presets` in a future docs polish pass for consistency with `./docs/`.
- `vitepress@2.0.0-alpha.21` is a pre-release (`next`) tag; monitor VitePress 2.x stable releases and bump when GA ships.
- Recommend follow-up `/security-audit-simon --delta-only` if desired before next release since `package-lock.json` updated dev-only `vitepress`.

## Completion checklist (do not skip)
- [x] All acceptance criteria verified against real commands and built output
- [x] Fresh `/verify-simon` `PASS` recorded in `## Verification brake`
- [x] Ticket status updated and committed
