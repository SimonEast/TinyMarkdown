# Ticket #104 — Website Streaming Showcase (Header, Comparison Table & Animated Live Demo)

- **Status:** ready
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
- [ ] Hero/header clearly highlights LLM/chat streaming alongside bundle size, customisability, and security.
- [ ] Comparison table includes an honest, accurate **LLM / Chat streaming** row across TinyMarkdown, `micromark`, `marked`, and `markdown-it`.
- [ ] Interactive animated streaming demo uses real `createMarkdownStream` + `completePartialMarkdown`, streams characters visibly onto the screen, supports Play/Pause + Replay + Heal toggle, works in Light & Dark mode, and respects `prefers-reduced-motion`.
- [ ] `demo/tests/ui.test.ts` covers the new streaming UI and passes in headless Chromium with zero console/page errors.
- [ ] `npm run typecheck`, `npm run build`, `npm run build:site`, `npx vitest run --no-color`, and `npm run size:check` all pass.

## Changes made
*(To be filled during implementation)*

## Verification brake
*(To be filled by fresh `/verify-simon` subagent)*

## Code improvement opportunities
*(To be filled during verification)*

## Completion checklist (do not skip)
- [ ] Streaming showcase implemented in `index.html`, `demo/showcase.ts`, `demo/styles.css`
- [ ] Headless browser tests added to `demo/tests/ui.test.ts` and passing
- [ ] Fresh `/verify-simon` subagent returned `PASS`
- [ ] Merged to `main` and pushed
