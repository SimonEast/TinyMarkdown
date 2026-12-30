# Ticket #106 — Demo KaTeX Math Rendering, `<dl>` Styling, and Editable Streaming Input

- **Status:** resolved
- **Type:** feature
- **Priority:** medium
- **Review:** auto
- **Created:** 2026-12-30

## Executive Summary & Action Steps
Three focused UX upgrades to the public Playground and Streaming Showcase (`demo/`, `index.html`, `package.json` `devDependencies` only — zero runtime dependencies added to `tinymkdown`):
1. **Live math rendering in the Playground (KaTeX dev-only):** Add `katex` + `@types/katex` as `devDependencies` (demo site only; `tinymkdown` remains 0 runtime dependencies) and wire `math({ render: (tex, displayMode) => katex.renderToString(tex, { displayMode, trust: false, throwOnError: false }) })` in `demo/modules-registry.ts` (plus `katex/dist/katex.min.css` in `demo/app.ts`) so both `$E = mc^2$` and display equations render crisply in the Playground.
2. **Definition list (`<dl>`, `<dt>`, `<dd>`) styling:** Add clean Light & Dark mode styles for `.rendered-content dl`, `.rendered-content dt`, and `.rendered-content dd` in `demo/styles.css` matching the site's typography and spacing tokens.
3. **Editable streaming demo input box:** Convert the left-hand streaming pane in `#streaming` from a read-only `<pre><code>` into an editable `<textarea>` so visitors can click in (during or after the animation), backspace or type characters, and experiment live with `createMarkdownStream` + **Auto-heal (`completePartialMarkdown`)** on/off.

### Action Steps
1. **Demo-only KaTeX math rendering (`package.json`, `demo/modules-registry.ts`, `demo/app.ts`, `demo/styles.css`)**:
   - Install `katex` and `@types/katex` strictly under `devDependencies` (`npm install -D katex @types/katex`) — never `dependencies` or `peerDependencies`.
   - In `demo/modules-registry.ts`, wire the `math` module factory with `katex.renderToString(tex, { displayMode, trust: false, throwOnError: false })` (`trust: false` is mandatory for XSS safety).
   - Import `katex/dist/katex.min.css` in `demo/app.ts` and ensure `.rendered-content .math-display` has clean vertical spacing and horizontal overflow handling on narrow screens.
   - Verify `npm run size:check` and `src/tests/package-exports.test.ts` remain completely unaffected (`dependencies` stays absent / 0, Core `957 bytes`, `createMarkdownStream` `1,010 bytes`).
2. **Definition list styling (`demo/styles.css`)**:
   - Style `.rendered-content dl`, `.rendered-content dt`, and `.rendered-content dd` cleanly for both Light and Dark themes (clear bold `<dt>` term, indented `<dd>` descriptions with subtle left accent or spacing, clean rhythm between multiple terms and multiple definitions).
3. **Editable streaming demo input (`index.html`, `demo/showcase.ts`, `demo/styles.css`)**:
   - Replace the static `<pre class="stream-raw-view"><code id="stream-raw-code">...</code>...</pre>` with an accessible editable `<textarea class="stream-raw-view" id="stream-raw-input" aria-label="Streaming Markdown input" spellcheck="false"></textarea>` (styled identically with monospace font, `380px`–`468px` height on desktop, `286px`–`390px` on mobile, `resize: none`, clean focus ring).
   - During the animation (`state === 'streaming'`), update `rawInputEl.value` chunk-by-chunk and auto-scroll both panes to the bottom.
   - On `input` (user typing or backspacing at any point — mid-stream, paused, or after completion):
     - Immediately stop the animation timer (`stopTimer()`).
     - Set a clean interactive status (e.g., pill text `Editing` with `is-paused` style, toggle button shows `Play` or `Replay` resets to sample).
     - Re-run `createMarkdownStream` on `rawInputEl.value` **without** calling `stream.flush()`, so trailing partial tokens (`**bold`, `` `code ``, `[link](`, ```` ```ts ````) remain in the live active block and respond immediately to both backspacing and toggling **Auto-heal** on/off!
   - When toggling **Auto-heal** while in `editing` (or `paused`) mode, re-parse `rawInputEl.value` without calling `stream.flush()`; when toggling in `complete` mode, preserve `stream.flush()` (or if the user has already edited, stay unflushed so healing stays interactive).
   - Update the pane header tag / footer note gently in `/docs` tone so visitors know they can click in and edit or backspace to test auto-healing live (e.g. `Editable — try backspacing`).
4. **Headless Browser UI Tests (`demo/tests/ui.test.ts`)**:
   - Update streaming test selectors from `#stream-raw-code` to `#stream-raw-input` (`.value`).
   - Add assertions verifying:
     - **KaTeX math rendering:** Fresh Playground load renders real KaTeX output (`.katex` / `.katex-display`) for both inline and display math in `SAMPLES.standard`.
     - **`<dl>` computed styles:** `<dt>` has bold font weight (`>= 600`) and `<dd>` has non-zero left padding/margin in `#view-rendered`.
     - **Interactive editable streaming + auto-heal:** After streaming finishes (or pauses), editing `#stream-raw-input` to end with an unclosed token (e.g., `\n\nTesting **unclosed bold`) renders `<strong>unclosed bold</strong>` with Auto-heal ON, and switches to literal `**unclosed bold` when Auto-heal is toggled OFF — with zero console/page errors.
5. **Full Verification**: Run `npm run typecheck`, `npm run build`, `npm run build:site`, `npm run size:check`, and `npx vitest run --no-color`.

## Acceptance Criteria
- [ ] `katex` and `@types/katex` are in `devDependencies` only (`tinymkdown` remains 0 runtime dependencies, `dist/` bundle sizes unchanged).
- [ ] Playground renders inline (`$E = mc^2$`) and display (`$$...$$`) math using KaTeX with `trust: false` and `throwOnError: false`.
- [ ] `<dl>`, `<dt>`, and `<dd>` have clean, readable Light & Dark mode styling in `.rendered-content`.
- [ ] The streaming demo's left pane is an editable `<textarea>` (`#stream-raw-input`) that auto-scrolls during animation, pauses cleanly on user edits, and lets users type/backspace to test live `createMarkdownStream` + `Auto-heal` without premature `flush()`.
- [ ] Headless Chromium UI tests (`demo/tests/ui.test.ts`) cover KaTeX math rendering, `<dl>` computed styles, and interactive editing/backspacing with Auto-heal ON vs. OFF, and all build/typecheck/size/test gates pass.

## Changes made [2026-12-30]
- Model: unknown
- **Why:** Upgrade the public Playground and Streaming Showcase with real KaTeX math rendering (dev-only), readable `<dl>`/`<dt>`/`<dd>` styling in Light & Dark modes, and an editable streaming Markdown `<textarea>` for live Auto-heal testing.
- **Special things to note:**
  - `katex` and `@types/katex` are installed strictly under `devDependencies` (`tinymkdown` remains 0 runtime dependencies, `src/` untouched, `Core Engine` stays `957 bytes` gz and `createMarkdownStream` stays `1,010 bytes` gz).
  - KaTeX runs with `trust: false` and `throwOnError: false` for XSS safety.
  - `input` events on `#stream-raw-input` stop the timer, switch status to `Editing` (`is-paused` style), and re-run `createMarkdownStream` without `stream.flush()` so trailing partial syntax responds immediately to backspacing and toggling **Auto-heal**.
- **Change outline:**
  - `package.json`, `package-lock.json` — Added `katex` and `@types/katex` to `devDependencies`.
  - `demo/modules-registry.ts` — Wired `TinyMD.math({ render })` using `katex.renderToString(tex, { displayMode, trust: false, throwOnError: false })`.
  - `demo/app.ts` — Imported `katex/dist/katex.min.css`.
  - `demo/styles.css` — Added Light/Dark `.rendered-content dl`, `dt`, `dd` styles and `.math-display` overflow/spacing; updated `.stream-raw-view` for `<textarea>` (`resize: none`, `:focus-visible` ring) and removed unused `.stream-cursor` rules.
  - `index.html` — Replaced `<pre class="stream-raw-view"><code id="stream-raw-code">...</code></pre>` with `<textarea class="stream-raw-view" id="stream-raw-input" aria-label="Streaming Markdown input" spellcheck="false"></textarea>` and updated the pane header tag and footer note.
  - `demo/showcase.ts` — Added `'editing'` to `StreamState`, switched streaming DOM updates to `#stream-raw-input` (`.value`), added `renderFromSource()` helper, stopped timer on user `input` without `flush()`, and preserved `flush()` on Auto-heal toggle only when `state === 'complete'`.
  - `demo/tests/ui.test.ts` — Updated `#stream-raw-code` check to `#stream-raw-input` (`.value`) and added headless Chromium assertions for KaTeX `.katex`/`.katex-display`, `<dl>` computed styles (`dt` weight >= 600, `dd` left indent > 0), and live editing with Auto-heal ON vs. OFF.

## Steps to verify
1. Open the Playground on a fresh load and inspect the **Code, Math & Attributes** section: verify `$E = mc^2$` and the display summation equation render as typeset KaTeX math in both Light and Dark modes (with horizontal scroll if narrow).
2. Inspect the **Tables, Task Lists & Definition Lists** section: verify `TinyMarkdown` (`<dt>`) renders bold and its definitions (`<dd>`) are indented with a subtle left border in both Light and Dark modes.
3. Scroll to the **Streaming Showcase** (`#streaming`):
   - Confirm it auto-plays into the editable `<textarea>` (`#stream-raw-input`) and auto-scrolls both panes.
   - Click into `#stream-raw-input`, append `\n\nTesting **unclosed bold`, and confirm the pill switches to `Editing` and the active block renders `<strong>unclosed bold</strong>` with **Auto-heal** ON.
   - Toggle **Auto-heal** OFF and confirm it switches to literal `**unclosed bold`.
   - Toggle **Auto-heal** ON again and confirm it heals back to bold.
   - Click **Play** or **Replay** and verify it resets and replays the sample cleanly.
4. Check `package.json` has zero `dependencies` / `peerDependencies` and run `npm run typecheck && npm run build && npm run build:site && npm run size:check && npx vitest run --no-color`.

## Verification brake
- **2026-12-30 — Fresh `/verify-simon` PASS** (commit `642bacc` on `agent/t106-demo-polish`, merged `--no-ff` onto `main`):
  - Verified `katex` (`^0.19.5`) and `@types/katex` (`^0.16.8`) are strictly in `devDependencies` (0 runtime dependencies, `src/` untouched).
  - Verified `katex.renderToString` uses `trust: false` and `throwOnError: false`, `katex/dist/katex.min.css` is bundled into `dist-site/`, and both `.math-inline .katex` and `.math-display .katex-display` render in headless Chromium.
  - Verified `<dl>`/`<dt>`/`<dd>` Light & Dark theme styling (`fontWeight >= 600` on `<dt>`, left padding/margin + subtle left border on `<dd>`).
  - Verified `#stream-raw-input` editable `<textarea>` stops animation on user input, re-parses without `stream.flush()`, and toggles live auto-healing (`<strong>unclosed bold</strong>` vs. literal `**unclosed bold`) cleanly with zero console/page errors.
  - Post-merge full gates on `main`: `npm ci`, `npm run typecheck`, `npm run build`, `npm run build:site`, `npm run size:check` (Core `957 bytes`, `createMarkdownStream` `1,010 bytes`), and `npx vitest run --no-color` (`60/60` files, `3,878/3,878` tests, `17/17` headless UI tests) all PASS.

## Code improvement opportunities
1. **Button label alignment in `editing` state (`demo/showcase.ts:618-622`):** Align visible button text (`Replay`) with `aria-label` (`Replay streaming demo`) when `state === 'editing'` so users aren't surprised that clicking it resets to the sample.
2. **Dark-mode `<dl>` & KaTeX UI test:** Add a quick Dark-mode computed-color assertion for `<dl>`/`<dt>`/`<dd>` in `demo/tests/ui.test.ts`.
3. **Minor copy polish (`index.html:352-353`):** Tighten *"half-finished syntax raw as it arrives"* to *"raw half-finished Markdown"* in a future copy pass.

## Completion checklist (do not skip)
- [x] Changes implemented and verified
- [x] Fresh `/verify-simon` subagent returned `PASS`
- [x] Merged to `main` and pushed
