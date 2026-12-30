# Ticket #105 — Polish Streaming Demo (Speed, Height, Auto-Scroll), Minimise Jargon (`/docs` Tone), & Fix Playground Default Rendering

- **Status:** resolved
- **Type:** polish
- **Priority:** high
- **Review:** auto
- **Created:** 2026-12-30

## Executive Summary & Action Steps
Polish the live showcase website (`index.html`, `demo/showcase.ts`, `demo/styles.css`, `demo/app.ts`) based on CEO review of the v1.2.0 streaming demo:
1. Slow the streaming demo animation by ~10% so incoming words are more comfortable to read.
2. Make both streaming demo boxes 30% taller and auto-scroll both containers as new text arrives so newly added words at the bottom stay visible.
3. Minimise technical jargon across the showcase page and streaming demo copy, following `../.agents/skills/docs/SKILL.md` and `../.agents/skills/docs-craft-simon/SKILL.md`.
4. Ensure every Markdown syntax used in the Playground's default message (`SAMPLES.standard`) has its module enabled by default and renders cleanly with no broken elements or stale-cookie regressions.

### Action Steps
1. **Slow streaming animation by ~10% (`demo/showcase.ts`)**:
   - Increase `TICK_MS` from `38` to `42` (keeping `CHUNK_SIZE = 3`, ~10.5% slower).
2. **30% taller streaming boxes + auto-scroll (`demo/styles.css`, `demo/showcase.ts`)**:
   - Increase `.stream-raw-view` and `.stream-rendered-view` heights by 30%:
     - Desktop: `min-height: 380px; max-height: 468px;` (up from `290px` / `360px`).
     - Mobile (`@media (max-width: 900px)`): `min-height: 286px; max-height: 390px;` (up from `220px` / `300px`).
   - In `demo/showcase.ts`, capture both scroll containers (`rawViewEl` = `.stream-raw-view` `<pre>` and `renderedViewEl` = `#stream-rendered-output`). Whenever new streamed content is rendered during streaming (in `syncDomFromStream`), auto-scroll both containers to the bottom (`el.scrollTop = el.scrollHeight`) so newly added words at the bottom remain in view. Reset `scrollTop = 0` on `resetStreamState()`.
3. **Minimise jargon & match `/docs` + `/docs-craft-simon` tone (`index.html`, `demo/showcase.ts`)**:
   - Read `../.agents/skills/docs/SKILL.md` and `../.agents/skills/docs-craft-simon/SKILL.md` verbatim before editing copy.
   - Replace specialist jargon in `./index.html` (hero, features, `#streaming`, `#compare`) and `demo/showcase.ts` (`STREAM_SAMPLE`, status labels) with clear, warm, everyday wording while keeping API names, bundle sizes, and technical facts accurate:
     - Replace `O(N)` / `linear O(N) time` / `O(N) scanning across newline boundaries` with everyday phrasing (e.g., *"scans each new line once"* / *"fast single-pass scanning"*).
     - Replace `Live Rendered DOM`, `stable DOM nodes`, `Committed + Active`, `Committed blocks: 0` with intuitive labels (e.g., `Live Preview`, `Finished + Typing` or `Locked + Live`, `Finished blocks: 0`) while keeping element IDs (`#stream-committed-count`, `#stream-committed`, `#stream-active`) intact.
     - Replace `Incoming Token Stream` with `Incoming Markdown` (or `Incoming Text`), `ReDoS freezes` with `freezes on crafted input`, and remove browser-spec jargon (`prefers-reduced-motion`) from the visible footer note (keep the actual CSS/JS reduced-motion support).
     - Sync any stale static HTML fallback stats in `./index.html` hero (`43` → `44`, `92.5%` → `94.2%`).
     - Never write the phrase `"Plain English"`.
4. **Playground default rendering & modules (`demo/app.ts`, `public/` if needed, `demo/tests/ui.test.ts`)**:
   - Audit every Markdown feature in `SAMPLES.standard` against `DEFAULT_DEMO_MODULE_IDS` in `demo/app.ts` to confirm 100% of syntax used in the default message is enabled and renders properly (including checking for any syntax that fails to transform or renders broken).
   - Fix the broken image in `SAMPLES.standard` (`![TinyMarkdown badge](#tinymarkdown-badge "TinyMarkdown")` produces a broken `<img src="#tinymarkdown-badge">` icon): add a lightweight static SVG badge in `public/tinymarkdown-badge.svg` (or equivalent Vite-copied asset referenced by relative path `./tinymarkdown-badge.svg`) so `images` renders a real crisp badge with `naturalWidth > 0`.
   - Prevent stale pre-v1.2 cookies from breaking returning visitors' default Playground view by bumping `COOKIE_MODULES_KEY` to `'tinymd_modules_v2'` (so returning visitors get the complete default module set matching `SAMPLES.standard`, while any new toggles they make still persist cleanly).
5. **Headless Browser UI Tests (`demo/tests/ui.test.ts`)**:
   - Update existing streaming UI test assertions for any renamed visible labels (e.g., `Finished blocks:`) and add assertions verifying:
     - Streaming box heights are taller (`max-height` >= `460px` desktop) and auto-scroll advances `scrollTop` as content overflows/streams in.
     - Fresh Playground load renders every feature in `SAMPLES.standard` cleanly (TOC `<nav>`, emoji, `<mark>`, `<ins>`, `<sub>`, `<sup>`, `<abbr>`, alert callout, custom container, `<table>`, task list checkbox, `<dl>`, `#code-math` heading id, math block, footnote links, and zero broken `<img>` elements) with zero raw unrendered markers and zero console/page errors.
6. **Full Verification**: Run `npm run typecheck`, `npm run build`, `npm run build:site`, `npx vitest run --no-color`, and `npm run size:check`.

## Acceptance Criteria
- [ ] `TICK_MS` in `demo/showcase.ts` is ~10% slower (`42` ms vs. `38` ms).
- [ ] Both `.stream-raw-view` and `.stream-rendered-view` are 30% taller (`min-height: 380px; max-height: 468px` desktop; `286px` / `390px` mobile) and auto-scroll to keep newly added words at the bottom visible as they stream in.
- [ ] Website copy (`index.html`, `demo/showcase.ts`) minimises jargon (no unexplained `O(N)`, `DOM`, `ReDoS`, or `prefers-reduced-motion` in visible prose) and follows `/docs` and `/docs-craft-simon` tone.
- [ ] Every Markdown feature in the Playground's default message (`SAMPLES.standard`) has its module enabled by default, renders cleanly with zero broken images/tokens, and bumps `COOKIE_MODULES_KEY` so stale cookies do not break returning visitors.
- [ ] Headless Chromium UI tests (`demo/tests/ui.test.ts`) cover the taller auto-scrolling streaming boxes and full default Playground rendering, and all tests (`npx vitest run --no-color`), `npm run typecheck`, `npm run build`, `npm run build:site`, and `npm run size:check` pass.

## Changes made [2026-12-30]
- **Model:** unknown
- **Why:** Polish the v1.2.0 showcase streaming demo (slower speed, taller auto-scrolling panes), minimise specialist jargon per `/docs` and `/docs-craft-simon`, sync stale hero/feature fallback stats, and ensure the default Playground sample renders every showcased feature cleanly with no broken image or stale-cookie regression.
- **Special things to note:**
  - `src/` was untouched; Core Engine remains `957 bytes` gzipped (`<= 1,024 B`) and `createMarkdownStream` remains `1,010 bytes` gzipped (`<= 1,024 B`).
  - `public/tinymarkdown-badge.svg` is copied to `dist-site/tinymarkdown-badge.svg` by Vite during `npm run build:site` and referenced relatively as `./tinymarkdown-badge.svg` for both dev server and GitHub Pages compatibility.
  - `COOKIE_MODULES_KEY` was bumped from `'tinymd_modules'` to `'tinymd_modules_v2'` so returning visitors with pre-v1.2 cookies receive the complete default module set matching `SAMPLES.standard`.
- **Change outline:**
  - `demo/showcase.ts`: `TICK_MS` `38` → `42`; auto-scroll `.stream-raw-view` and `#stream-rendered-output` to bottom in `syncDomFromStream` and reset `scrollTop = 0` in `resetStreamState()`; updated `STREAM_SAMPLE` bullets and status label (`Finished blocks:`).
  - `demo/styles.css`: Increased `.stream-raw-view` and `.stream-rendered-view` heights 30% (`min-height: 380px; max-height: 468px` desktop; `286px` / `390px` mobile `@media (max-width: 900px)`).
  - `index.html`: Synced stale fallback stats (`43` → `44`, `92.5%` → `94.2%`); replaced `O(N)`, `DOM`, `ReDoS`, `prefers-reduced-motion`, `Incoming Token Stream`, and `Committed blocks:` prose with everyday wording while keeping API names, numbers, and CSS/JS reduced-motion support intact.
  - `public/tinymarkdown-badge.svg` & `demo/app.ts`: Added static SVG badge asset, replaced `#tinymarkdown-badge` with `./tinymarkdown-badge.svg`, and bumped `COOKIE_MODULES_KEY` to `'tinymd_modules_v2'`.
  - `demo/tests/ui.test.ts`: Updated streaming label assertion (`Finished blocks:`), added assertions for desktop streaming pane `max-height >= 460px` and auto-scroll pinning, and added `<img>` (`complete && naturalWidth > 0`) and `id="code-math"` checks to the default Playground load test.

## Steps to verify
1. Run `npm run typecheck`, `npm run build`, `npm run build:site`, `npx vitest run --no-color`, and `npm run size:check`.
2. Confirm `dist-site/tinymarkdown-badge.svg` exists in the static site build.
3. Open the site in a browser (`npx vite --config vite.site.config.ts` or `npx vite preview --config vite.site.config.ts`):
   - **Playground (fresh load / cleared cookies or legacy `tinymd_modules` cookie present):** Verify `SAMPLES.standard` renders all features cleanly — TOC `<nav>`, emojis, `<mark>`, `<ins>`, `<sub>`, `<sup>`, `<abbr>`, alert callout, custom container, `<table>`, task lists, `<dl>`, `#code-math` heading id, inline/display math, footnotes, and the crisp `TinyMarkdown | 957 bytes` badge SVG with zero broken images and zero console errors.
   - **Streaming demo (`#streaming`):** Verify both panes are visibly taller (desktop `380px–468px`), animation advances slightly slower (~10% slower than before), both panes auto-scroll to keep newly arriving text visible, `Replay` resets both panes to the top, `Pause`/`Play` and `Auto-heal` toggle work cleanly, and labels read `Incoming Markdown`, `Live Preview`, `Finished + Typing`, and `Finished blocks: N`.
   - **Copy & mobile:** Check hero/features/streaming/compare copy reads naturally without unexplained `O(N)`, `DOM`, `ReDoS`, or `prefers-reduced-motion` jargon; check mobile viewport (`390×844`) stacks cleanly with no horizontal overflow.

## Verification brake
- **2026-12-30 — Fresh `/verify-simon` PASS** (commit `3ae3e75` on `agent/t105-site-polish`, merged `--no-ff` onto `main`):
  - Verified `TICK_MS = 42` (~10.5% slower), 30% taller streaming boxes (`min-height: 380px; max-height: 468px` desktop; `286px / 390px` mobile), and auto-scrolling on both panes during streaming (with `scrollTop = 0` on replay).
  - Audited copy against `docs/SKILL.md` and `docs-craft-simon/SKILL.md`: verified zero unexplained `O(N)`, `DOM`, `ReDoS`, or `prefers-reduced-motion` in visible prose, zero occurrences of `"Plain English"`, and fallback hero stats synced (`44` plugins, `94.2%` CommonMark 0.31.2 opt-in).
  - Verified `public/tinymarkdown-badge.svg` is valid XML 1.0 SVG, copied to `dist-site/tinymarkdown-badge.svg`, and loaded cleanly (`naturalWidth > 0`) in headless Chromium; verified `COOKIE_MODULES_KEY = 'tinymd_modules_v2'`.
  - Post-merge full gates on `main`: `npm run typecheck`, `npm run build`, `npm run build:site`, `npm run size:check` (Core `957 bytes`, `createMarkdownStream` `1,010 bytes`), and `npx vitest run --no-color` (`60/60` files, `3,878/3,878` tests, `17/17` headless UI tests) all PASS.

## Code improvement opportunities
1. **Smart auto-scroll (respect user scroll position):** In `demo/showcase.ts`, only auto-scroll when the user is already near the bottom (`el.scrollHeight - el.clientHeight - el.scrollTop < 48`) so manual scrolling up mid-stream doesn't jump back down.
2. **Legacy cookie cleanup:** Optionally expire the old `'tinymd_modules'` cookie once on load (harmless to leave).
3. **Minor `lint-docs.py` polish (`index.html`):** Tighten two `"your own"` phrases and trim a couple of em dashes across `index.html` in a future copy pass.

## Completion checklist (do not skip)
- [x] Changes implemented and verified
- [x] Fresh `/verify-simon` subagent returned `PASS`
- [x] Merged to `main` and pushed
