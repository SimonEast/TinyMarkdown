# Ticket #104 — Website Streaming Showcase (Header, Comparison Table & Animated Live Demo)

- **Status:** resolved
- **Type:** feature
- **Priority:** medium
- **Review:** auto
- **Created:** 2026-12-30

## Executive Summary & Action Steps
Feature TinyMarkdown's new **LLM & Chat Streaming** suite (`createMarkdownStream` + `completePartialMarkdown` from `tinymkdown/streaming`) prominently on the public showcase website (`index.html`, `demo/showcase.ts`, `demo/styles.css`) so developers evaluating parsers for LLM/chat UIs immediately see TinyMarkdown's four differentiators: **streamability, customisability, security hardening, and tiny bundle size**.

### Action Steps
1. **Hero / Header (`index.html`)**: Highlight LLM/chat streaming alongside tiny core size (`957 bytes`), customisable plugins, and XSS-safe defaults (e.g., concise hero badge/subtitle mention + stat or quick-jump link to the live streaming showcase).
2. **Comparison Table (`index.html`)**: Add a clear **LLM / Chat streaming** row comparing TinyMarkdown (**Yes** — opt-in `createMarkdownStream` `1,010 bytes` + `completePartialMarkdown` for flicker-free, selection-preserving O(N) streaming) against `micromark`, `marked`, and `markdown-it` (none ship a built-in stateful block-buffered streaming healer). Also ensure the "Best for" row highlights LLM/chat apps.
3. **Dedicated Feature Box + Interactive Animated Streaming Demo (`index.html`, `demo/showcase.ts`, `demo/styles.css`)**:
   - Add a dedicated **LLM / Chat Streaming** feature card / showcase section using the real `createMarkdownStream` and `completePartialMarkdown` APIs from `src/streaming/index.ts`.
   - Stream a realistic multi-block LLM response (heading, **bold**, inline `code`, fenced code block, link, and list) character-by-character onto the screen so visitors immediately see:
     - **Flicker-free live healing** (toggleable `completePartialMarkdown` on/off so visitors can compare raw vs. healed streaming!).
     - **Committed vs. active blocks** counter/indicator showing how finalized blocks freeze in the DOM (preserving user text selection) while only the active trailing block updates.
     - Clean **Play / Pause** and **Replay** controls, responsive layout, full **Light & Dark mode** styling, and `prefers-reduced-motion` respect (renders immediately or allows manual play when reduced motion is enabled).
4. **Headless Browser UI Tests (`demo/tests/ui.test.ts`)**:
   - Add real headless Chromium assertions verifying the new streaming comparison row, the animated streaming demo renders real formatted HTML (`<strong>`, `<pre><code>`, committed/active status), Replay/Heal controls work, and Light/Dark computed styles are clean with zero console errors.
5. **Full Verification**: Run `npm run typecheck`, `npm run build`, `npm run build:site`, `npx vitest run --no-color` (including `demo/tests/ui.test.ts`), and `npm run size:check`.

## Acceptance Criteria
- [x] Hero/header clearly highlights LLM/chat streaming alongside bundle size, customisability, and security.
- [x] Comparison table includes an honest, accurate **LLM / Chat streaming** row across TinyMarkdown, `micromark`, `marked`, and `markdown-it`.
- [x] Interactive animated streaming demo uses real `createMarkdownStream` + `completePartialMarkdown`, streams characters visibly onto the screen, supports Play/Pause + Replay + Heal toggle, works in Light & Dark mode, and respects `prefers-reduced-motion`.
- [x] `demo/tests/ui.test.ts` covers the new streaming UI and passes in headless Chromium with zero console/page errors.
- [x] `npm run typecheck`, `npm run build`, `npm run build:site`, `npx vitest run --no-color`, and `npm run size:check` all pass.

## Changes made [2026-12-30]
- **Model:** unknown
- **Why:** Prominently showcase TinyMarkdown's opt-in LLM & chat streaming utilities (`createMarkdownStream` + `completePartialMarkdown`) alongside core size, customisability, and XSS-safe defaults.
- **Special things to note:**
  - Committed blocks are appended as individual `.stream-block-node` elements inside `#stream-committed`, keeping earlier DOM nodes intact while `#stream-active` updates only the trailing active block.
  - Respects `prefers-reduced-motion: reduce` by rendering the full sample immediately with status `Complete`, while allowing manual `Replay`.
  - Section background alternation was adjusted across `#quickstart`, `#compare`, and `#stats` after inserting `#streaming` between `#features` and `#quickstart`.
- **Change outline:**
  - `index.html` — Added `Streaming` nav link, updated hero eyebrow/subtitle/quick-jump CTA (`Live Streaming Demo`), added `#streaming` showcase section with controls/status/split panes, and added **LLM / Chat streaming** comparison row plus updated **Best for** copy.
  - `demo/showcase.ts` — Added `setupStreamingShowcase()` wired to real `createMarkdownStream`, `completePartialMarkdown` (`src/streaming/index.ts`), and `gfmSafe` (`src/presets/index.ts`).
  - `demo/styles.css` — Added Light/Dark themed styles, status pills, split preview panes, blinking cursor, reduced-motion override, and mobile responsive breakpoint for `.streaming-*`.
  - `demo/tests/ui.test.ts` — Added headless Chromium test covering the comparison row, animated streaming rendering, Play/Pause, Replay, Auto-heal toggle, committed block counter, Light/Dark computed styles, mobile grid collapse, and zero console/page errors.

## Steps to verify
1. Open the showcase site (`npm run dev` or built `dist-site/index.html`) and verify the nav link (`Streaming`), hero eyebrow/subtitle, and `Live Streaming Demo` button jump to `#streaming`.
2. In `#streaming`, watch the multi-block LLM reply stream visibly into Raw Markdown and Live Rendered DOM (`<h3>`, `<strong>`, inline `<code>`, fenced `<pre><code>`, `<a>`, `<ul>`), noting **Committed blocks** increments as blocks finalize.
3. Click **Pause** (status becomes `Paused`), toggle **Auto-heal (`completePartialMarkdown`)** off/on to compare raw unhealed tokens vs. healed formatting, resume with **Play**, and click **Replay** to restart from the beginning.
4. Toggle Light / Dark mode and resize to mobile (`390px` width) to confirm clean contrast, stacked single-column layout, and zero horizontal overflow.
5. In `#compare`, confirm the **LLM / Chat streaming** row compares TinyMarkdown (`createMarkdownStream` `1,010 bytes` + `completePartialMarkdown`) against `micromark`, `marked`, and `markdown-it`, and **Best for** includes `LLM & chat UIs`.

## Verification brake
- **2026-12-30 — Fresh `/verify-simon` PASS** (commit `72beb75` on `agent/t104-streaming-site`, merged `--no-ff` at `9bc66a9`):
  - Verified `index.html`, `demo/showcase.ts`, `demo/styles.css`, and `demo/tests/ui.test.ts` against all acceptance criteria: hero/header streaming callout, comparison table **LLM / Chat streaming** row and **Best for** update, real `createMarkdownStream` + `completePartialMarkdown` + `gfmSafe` live animated streaming demo, Play/Pause/Replay/Auto-heal controls, Light/Dark mode, mobile layout, and `prefers-reduced-motion` support.
  - Post-merge full gates on `main`: `npm run typecheck`, `npm run build`, `npm run build:site`, `npx vitest run --no-color` (`60/60` files, `3,878/3,878` tests, including `17/17` headless Chromium UI tests), and `npm run size:check` (Core `957 bytes`, `createMarkdownStream` `1,010 bytes`) all PASS.

## Code improvement opportunities
- Consider hydrating the `1,010 bytes` streaming size directly from `demo/build-stats.json` via `[data-stat]` in a follow-up once `build-stats.json` tracks streaming entrypoints.
- Consider adding a dedicated `Auto-heal off` assertion in `demo/tests/ui.test.ts` at a known mid-token offset (e.g., inside `**createMarkdown`) to assert unclosed literal `**` vs. healed `<strong>`.

## Completion checklist (do not skip)
- [x] Streaming showcase implemented in `index.html`, `demo/showcase.ts`, `demo/styles.css`
- [x] Headless browser tests added to `demo/tests/ui.test.ts` and passing
- [x] Fresh `/verify-simon` subagent returned `PASS`
- [x] Merged to `main` and pushed
