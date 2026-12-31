# Ticket #130: Homepage Hero Docs CTA & VitePress `2.0.0-alpha.21` Upgrade

- **Track:** `tinymarkdown`
- **Status:** `ready`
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
- [ ] `index.html` hero `.hero-actions` includes a prominent **Read the Docs** button linking to `./docs/`, visible on both desktop and mobile viewports.
- [ ] Narrow viewports (`<= 960px`) keep a visible `Docs` link in the top navigation bar without duplicating it on desktop (`> 960px`), and the footer `Docs` link points to `./docs/`.
- [ ] `demo/tests/ui.test.ts` verifies the hero **Read the Docs** link is visible and has `href="./docs/"` (including on mobile viewport).
- [ ] `vitepress` is upgraded to `2.0.0-alpha.21` in `package.json` and `package-lock.json`, and `npm audit --audit-level=low` reports `0 vulnerabilities`.
- [ ] `npm run typecheck`, `npm run build:site`, `npm run docs:check` (`60/60` exports, `25` pages), `npx vitest run --no-color`, `npm run size:check` (Core `<= 1,024 B`, Streaming `<= 1,024 B`), and `npm pack --dry-run` all pass.

## Completion checklist (do not skip)
- [ ] All acceptance criteria verified against real commands and built output
- [ ] Fresh `/verify-simon` `PASS` recorded in `## Verification brake`
- [ ] Ticket status updated and committed
