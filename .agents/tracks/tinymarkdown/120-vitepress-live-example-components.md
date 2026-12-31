# Ticket #120: Interactive `<LiveMarkdownExample>` & `<LiveStreamExample>` Vue Components + Tests

- **Track:** `tinymarkdown`
- **Status:** `resolved`
- **Priority:** `high`
- **Type:** `feature`
- **Review:** `auto` *(lands on feature branch `docs/vitepress-guide`)*
- **Branch / Worktree:** `docs/vitepress-guide` (`$HOME/work/TinyMarkdown-docs-vitepress-guide`)
- **Depends on:** `#119`

## Executive Summary + Action Steps
- **Goal:** Build two reusable, `<ClientOnly>`-wrapped Vue 3 components for VitePress — `<LiveMarkdownExample>` (editable Markdown vs. live Rendered / HTML / Code tabs) and `<LiveStreamExample>` (live animated LLM streaming with `createMarkdownStream` + `completePartialMarkdown`) — registered globally in `docs/.vitepress/theme/index.ts`, with full Vitest unit/component tests and light/dark parity.
- **Action Steps:**
  1. Create a shared pure helper module `docs/.vitepress/theme/components/example-engine.ts` that resolves preset/module configs by name (importing live `tinymkdown`, `tinymkdown/presets`, and `tinymkdown/streaming`), renders Markdown → HTML, supports optional KaTeX math rendering (`trust: false`, `maxSize: 20`), and builds a clean copy-ready JS/TS code snippet.
  2. Create `docs/.vitepress/theme/components/LiveMarkdownExample.vue` (wrapped cleanly in `<ClientOnly>` with `nextTick()` + template `ref` watch for SPA transitions, WCAG 2.1.2 accessible `Tab`/`Esc` keyboard navigation on the Markdown textarea, Reset button, Copy Code button, and Rendered / HTML / Code tabs).
  3. Create `docs/.vitepress/theme/components/LiveStreamExample.vue` (wrapped in `<ClientOnly>`, running `createMarkdownStream` + `completePartialMarkdown` with Play / Pause / Step / Reset / Speed controls and live Rendered + Raw Stream panes).
  4. Register both components globally in `docs/.vitepress/theme/index.ts`, style them with `--vp-c-*` tokens in `docs/.vitepress/theme/custom.css` (full light + dark mode parity), and embed one compact `<LiveMarkdownExample>` on `docs/index.md` as a live smoke check.
  5. Add comprehensive Vitest tests in `docs/.vitepress/theme/components/example-engine.test.ts` (included in `npm test` or a dedicated `test:docs` script) verifying preset/module rendering, XSS safety, KaTeX math rendering, code snippet generation, and streaming auto-heal, plus confirm `npm run build:site` succeeds with zero SSR errors or dead links.

## Scope & Implementation Details
1. **Shared Engine Helper (`docs/.vitepress/theme/components/example-engine.ts`):**
   - Imports directly from `'tinymkdown'`, `'tinymkdown/presets'`, and `'tinymkdown/streaming'` (resolved via `vite.resolve.alias` in `docs/.vitepress/config.mts` and mirror in `vitest.config.ts` if needed — check `vitest.config.ts` first!).
   - Accepts a declarative config:
     - `preset?: 'basic' | 'standard' | 'qa' | 'gfmSafe' | 'gfm' | 'commonmark' | 'vitepress'`
     - `modules?: string[]` (supports all 44 exported module names, plus optional `moduleOptions?: Record<string, Record<string, unknown>>` for configurable factories like `brs({ breaks: true })`, `commonmarkSpec({ allowRawHtml: false })`, `safeOutput({ targetBlank: true, nofollow: true })`, `headingIds({ prefix: 'user-' })`, `htmlWhitelist(...)`, `markdownInHtml(...)`).
     - `katex?: boolean` (optional: when true, renders `$...$` / `$$...$$` math spans via `katex` with `trust: false`, `maxSize: 20`, `throwOnError: false`, matching `demo/app.ts` security settings).
   - Exports:
     - `renderExampleMarkdown(markdown: string, config: ExampleConfig): { html: string; warning?: string; isUnsafeRawHtml: boolean }`
     - `generateExampleCode(config: ExampleConfig): string` — produces a concise, copy-ready TypeScript/JavaScript snippet showing the exact `import` and `tinyMarkdown(...)` call (using clean descriptive variable names, no internal jargon).
     - `isUnsafeRawHtml`: returns `true` whenever `preset` is `'gfm' | 'commonmark' | 'vitepress'`, or `modules` includes `'htmlUnrestricted'`, or `commonmarkSpec` has `allowRawHtml: true`.
2. **`<LiveMarkdownExample>` (`docs/.vitepress/theme/components/LiveMarkdownExample.vue`):**
   - Props:
     - `markdown: string` (required — initial Markdown input)
     - `preset?: string`
     - `modules?: string[]`
     - `moduleOptions?: Record<string, Record<string, unknown>>`
     - `katex?: boolean`
     - `code?: string` (optional explicit override for the **Code** tab when demonstrating custom hooks or complex setups)
     - `title?: string` (optional subtle header caption)
     - `defaultTab?: 'rendered' | 'html' | 'code'` (default `'rendered'`)
     - `unsafePreview?: boolean` (default `false` — if `isUnsafeRawHtml` is true and `unsafePreview` is false, render inside a sandboxed `<iframe sandbox="" :srcdoc="...">` or escape/warn cleanly so even a trusted-HTML demo on the docs site cannot execute scripts in the docs page origin! Prefer `<iframe sandbox="" :srcdoc="renderedDoc">` when `isUnsafeRawHtml` is true, with a clear amber callout badge: *"Trusted-input mode (sandboxed preview)"*.)
   - **Layout & UX:**
     - Clean 2-column grid on desktop (`>= 768px`), stacked on mobile, styled entirely with `--vp-c-*` tokens so light and dark modes match VitePress seamlessly.
     - Left pane: **Markdown** header + **Reset** button (shown when edited) + `<textarea>` with WCAG 2.1.2 keyboard navigation (`Tab` inserts 2 spaces or `\t`, `Shift+Tab` moves focus back, `Escape` arms leaving on next `Tab`, plus subtle `aria-describedby` hint `"Tab inserts a tab · press Esc then Tab to leave"`).
     - Right pane: Accessible tab bar (`role="tablist"`, `role="tab"`, `aria-selected`) switching between **Rendered**, **HTML**, and **Code** (with **Copy** button on HTML and Code tabs).
   - **SSR & SPA Safety (`vitepress-docs` §3.1):**
     - Wrap interactive DOM/KaTeX rendering inside `<ClientOnly>` with `onMounted` + `await nextTick()`.
3. **`<LiveStreamExample>` (`docs/.vitepress/theme/components/LiveStreamExample.vue`):**
   - Props:
     - `markdown: string` (required — full Markdown payload to stream)
     - `preset?: string` (default `'gfmSafe'`)
     - `modules?: string[]`
     - `chunkSize?: number` (default `4` chars)
     - `intervalMs?: number` (default `45` ms)
     - `autoHeal?: boolean` (default `true` — uses `completePartialMarkdown`)
     - `title?: string`
   - Controls: **Play / Pause**, **Step** (advances 1 chunk), **Reset**, **Auto-heal toggle** (lets readers toggle `completePartialMarkdown` on/off live to *feel* the flicker difference!), and progress indicator (`chars / total`).
   - Uses `createMarkdownStream` from `'tinymkdown/streaming'` and cleans up `setInterval` cleanly in `onUnmounted`.
4. **Registration & Smoke Test:**
   - Register `LiveMarkdownExample` and `LiveStreamExample` globally in `docs/.vitepress/theme/index.ts`.
   - Add one compact `<LiveMarkdownExample>` to `docs/index.md` under `#quick-start` so `npm run build:site` exercises SSR + client bundling of the component immediately.
5. **Tests:**
   - Add Vitest unit tests in `docs/.vitepress/theme/components/example-engine.test.ts` testing:
     - All 7 presets + custom module lists + factory options (`brs({ breaks: true })`, `safeOutput`, `headingIds`, `commonmarkSpec`, `htmlEntities`).
     - XSS safety: `<script>alert(1)</script>` and `[x](javascript:alert(1))` are escaped/neutralized by default.
     - `isUnsafeRawHtml` detection for `htmlUnrestricted`, `gfm`, `commonmark`, `vitepress`, and `commonmarkSpec({ allowRawHtml: true })`.
     - `generateExampleCode` output matches the configured preset/modules/options cleanly.
     - Streaming helper with `createMarkdownStream` + `completePartialMarkdown` heals unclosed bold/fences/links.
   - Confirm `vitest.config.ts` picks up the new test (or add `"test:docs"` and include it in `npm test` without breaking existing tests).
   - Confirm `npm run typecheck`, `npm run build:site`, `npm test`, `npm run test:ui`, `npm run size:check`, and `npm pack --dry-run` all pass.

## Acceptance Criteria
- [x] `LiveMarkdownExample` and `LiveStreamExample` are registered globally in `docs/.vitepress/theme/index.ts` and wrapped in `<ClientOnly>` for zero SSR errors.
- [x] `LiveMarkdownExample` supports editable Markdown, Reset, WCAG 2.1.2 `Tab`/`Esc` keyboard navigation, Rendered / HTML / Code tabs, Copy button, optional KaTeX (`trust: false`, `maxSize: 20`), and sandboxed preview for trusted-HTML configs.
- [x] `LiveStreamExample` streams real `createMarkdownStream` + `completePartialMarkdown` output with Play/Pause, Step, Reset, and live Auto-heal toggle, cleaning up timers on unmount.
- [x] Both components use `--vp-c-*` tokens for clean light & dark mode parity.
- [x] Automated Vitest tests cover `example-engine.ts` (presets, modules, options, XSS safety, unsafe-mode detection, code generation, streaming auto-heal).
- [x] `npm run typecheck`, `npm run build:site`, `npm test`, `npm run test:ui`, `npm run size:check`, `npm pack --dry-run`, and `lint-docs docs/index.md` all pass.

## Changes made 2026-12-31
- **Model:** unknown
- **Why:** Provide reusable, SSR-safe, accessible `<LiveMarkdownExample>` and `<LiveStreamExample>` Vue 3 components backed by live `tinymkdown`, `tinymkdown/presets`, and `tinymkdown/streaming` source so upcoming VitePress Learn/Guides/Reference pages can embed interactive examples without duplicating parser logic.
- **Special things to note:**
  - `vitest.config.ts` now mirrors the `tinymkdown/presets`, `tinymkdown/streaming`, and `tinymkdown` aliases from `docs/.vitepress/config.mts` so `docs/.vitepress/theme/components/example-engine.test.ts` runs directly inside `npm test`.
  - Unsafe raw-HTML configs (`gfm`, `commonmark`, `vitepress`, `htmlUnrestricted`, or `commonmarkSpec({ allowRawHtml: true })`) render inside `<iframe sandbox="" :srcdoc="...">` with the amber badge `Trusted-input mode (sandboxed preview)` unless `unsafePreview` is explicitly set to `true`.
  - KaTeX rendering uses `trust: false`, `maxSize: 20`, and `throwOnError: false` matching `demo/modules-registry.ts` (note: KaTeX lives in `demo/modules-registry.ts`, not `demo/app.ts`).
- **Change outline:**
  - `vitest.config.ts`: added `resolve.alias` mirroring VitePress package aliases.
  - `docs/.vitepress/theme/components/example-engine.ts`: pure helper exporting `isUnsafeRawHtmlConfig`, `buildExampleParser`, `renderExampleMarkdown`, `createExampleStream`, `buildSandboxedSrcdoc`, and `generateExampleCode`.
  - `docs/.vitepress/theme/components/example-engine.test.ts`: 32 Vitest unit tests covering all 7 presets, custom modules & factory options, XSS safety, unsafe-mode detection, KaTeX `trust: false`, code snippet generation, and streaming auto-heal.
  - `docs/.vitepress/theme/components/LiveMarkdownExample.vue`: `<ClientOnly>` component with `onMounted` + `await nextTick()`, host `ref` watcher, WCAG 2.1.2 `Tab`/`Shift+Tab`/`Esc`→`Tab` textarea navigation with `aria-describedby`, Reset, Rendered/HTML/Code tabs, Copy button, and sandboxed preview.
  - `docs/.vitepress/theme/components/LiveStreamExample.vue`: `<ClientOnly>` streaming demo component with Play/Pause/Replay, Step, Reset, live Auto-heal toggle (`completePartialMarkdown`), char progress, sandboxed unsafe preview, and `onUnmounted` timer cleanup.
  - `docs/.vitepress/theme/index.ts` & `docs/.vitepress/theme/custom.css`: global registration and `--vp-c-*`-based light/dark responsive styling.
  - `docs/index.md`: embedded compact `<LiveMarkdownExample>` under `#quick-start` as an SSR + client bundling smoke check.

## Steps to verify
1. Run `npm run typecheck`, `npm run build:site`, `npm test`, `npm run size:check`, `npm pack --dry-run`, and `lint-docs docs/index.md`.
2. Preview the site (`npm run docs:preview`) and inspect the Quick Start `<LiveMarkdownExample>` on `docs/index.md` in both Light and Dark modes on desktop (`>= 768px`) and mobile.
3. Verify keyboard navigation inside the Markdown textarea: `Tab` inserts `\t`, `Shift+Tab` leaves backward, and `Esc` followed by `Tab` leaves forward.
4. Edit the Markdown to verify **Reset** appears and restores initial text; switch between **Rendered**, **HTML**, and **Code** tabs and test the **Copy** button.
5. Verify a trusted-HTML config (e.g., `preset="vitepress"` or `modules="['htmlUnrestricted']"`) shows the amber `Trusted-input mode (sandboxed preview)` badge and renders inside `<iframe sandbox="" ...>`.
6. Verify `<LiveStreamExample>` Play/Pause, Step, Reset, and live Auto-heal toggle on a page that embeds it.

## Verification brake
- **Verdict:** `PASS` (2026-12-31, fresh `/verify-simon` subagent `c_b56cc3db96861d2f`, Model: `unknown`)
- **Commands verified:** `npm run typecheck` (PASS), `npm run build:site` (PASS, VitePress `4.95s`, zero SSR/dead-link errors), `npm test` (`63/63` files, `4,045/4,045` tests including `32/32` `example-engine.test.ts`), `npm run size:check` (Core `982 B`, Streaming `1,008 B`), `npm pack --dry-run` (30 files, zero `docs/`), `lint-docs docs/index.md` (0 findings).
- **Security audit:** Verified `<iframe sandbox="" :srcdoc="...">` isolation for all trusted-HTML configs and KaTeX `trust: false` + `maxSize: 20` enforcement.

## Code improvement opportunities
- Add a headless browser UI test specifically exercising `<LiveMarkdownExample>` and `<LiveStreamExample>` inside built VitePress output (`dist-site/docs/`), including computed dark-mode contrast and keyboard `Esc`→`Tab` focus exit.
- Consider adding `docs/.vitepress/theme/components/**/*.ts` to a dedicated `tsconfig.docs.json` typecheck step so Vue/TS component helpers are checked alongside `src/**/*` without affecting `dist/` declarations.

## Completion checklist (do not skip)
- [x] All acceptance criteria verified against real commands and built output
- [x] `lint-docs` run on touched `.md` files
- [x] Fresh `/verify-simon` `PASS` recorded in `## Verification brake`
- [x] Ticket status updated and committed on `docs/vitepress-guide`
