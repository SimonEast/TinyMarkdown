# 83 — Expand Default Web Demo Examples (`v1.1`)

- **Type:** feat
- **Status:** claimed
- **Target:** v1.1
- **Review:** auto

## Executive Summary + Action Steps

**Goal:** Expand the default interactive web demo (`demo/app.ts` / `index.html`) with richer, clearer Markdown examples showcasing TinyMarkdown's core + `v1.1` opt-in modules (alerts, containers, math, emojis, mark, sub/sup, definition lists, TOC, footnotes, tables, task lists, attributes, etc.), plus any newly closed `markdown-it` demo parity examples from `#1`.

**Action Steps:**
1. Review current default demo input in `demo/app.ts` and check headless UI tests in `demo/tests/ui.test.ts` so nothing breaks existing assertions.
2. Enrich the default sample (and/or add clean preset/sample switcher buttons if helpful without cluttering the UI) covering both everyday GFM and `v1.1` opt-in extensions.
3. Verify with `npm run typecheck`, `npm run build:site`, and `npx vitest run --no-color demo/tests/ui.test.ts` via `/verify-simon`.

## Acceptance Criteria
- [x] Default web demo showcases core + `v1.1` opt-in features cleanly and renders accurately in the live preview.
- [x] `npm run build:site` and `demo/tests/ui.test.ts` (headless Chromium) pass with zero regressions.

## Changes made 2026-12-18
- Expanded `SAMPLES.standard` in `demo/app.ts` to showcase the full `v1.0` + `v1.1` feature set in a concise, scannable layout: headings with `headingIds` + `[[toc]]`, smart typography (`(c)`, `(r)`, `(tm)`, `+-`, `...`, `--`, `---`, smart quotes), emphasis/bold/strikethrough/`++ins++`/`==mark==`/`H~2~O`/`x^2^`/inline code, `:rocket:`/`:yum:`/`:sparkles:`/`:tada:` emojis, abbreviations (`*[HTML]`, `*[GFM]`), reference links/autolinks/images, GitHub alerts (`> [!TIP]`), VitePress containers (`::: info`), blockquotes, aligned GFM tables, task lists, MultiMD definition lists, fenced JavaScript code blocks, inline & display TeX math with currency-safe text (`$10 to $20`), curly-brace attributes (`{#code-math .demo-section}`), and both named (`[^1]`) and inline (`^[...]`) footnotes.
- Enriched `SAMPLES.lists` with a GFM Task Lists section and `SAMPLES.footnotes` with an inline footnote example.
- Added `DEFAULT_DEMO_MODULE_IDS` in `demo/app.ts` and set `loadSavedModules()` to default to it on first visit (when no cookie is saved) so every showcased `v1.0` + `v1.1` feature renders live out of the box while staying XSS-safe (`htmlWhitelist`, `emphasis`, `htmlEntitiesLite`).
- Added headless Chromium regression test in `demo/tests/ui.test.ts` asserting that the initial default demo renders all `v1.0` + `v1.1` constructs with zero browser console or page errors.

## Steps to verify
1. Run `npm run typecheck`, `npx vitest run --no-color`, and `npm run build:site`.
2. Open the local dev server (`npm run dev`) in a fresh browser profile (no `tinymd_modules` cookie) and confirm the default demo renders headings, TOC, smart typography (`© ® ™ ± … – —`), inline formatting (`<del>`, `<ins>`, `<mark>`, `<sub>`, `<sup>`), emojis (`🚀 😋 ✨ 🎉`), abbreviations (`<abbr>`), links/autolinks/image, GitHub alert, VitePress container, blockquote, aligned table, task list checkboxes, definition list, fenced JS code block, inline & display math (with `$10 to $20` untouched), custom heading ID/class, and both named and inline footnotes.
3. Open **Samples** and check **Nested Lists & Mixed** (Task Lists section) and **Footnotes** (inline footnote).
4. Open **Modules** and switch presets (`Core`, `Standard`, `GFM Safe`, `All`) to confirm live toggling still works cleanly and persists via cookie.
5. Check mobile viewport (`390x844`) and DevTools Console for zero horizontal overflow and zero errors.

## Verification brake
- Pending fresh-context `/verify-simon` subagent run (handed back to parent Overseer; subagent spawning unavailable in this environment).

## Code improvement opportunities
- `demo/modules-registry.ts`: `FRIENDLY_NAMES` has a duplicate `htmlEntities` key (lines 76 and 79); deduplicate in a small cleanup pass.
- `demo/styles.css`: Add dedicated visual styles for `.markdown-alert`, `.custom-block`, `.math-display`, `mark`, `ins`, `abbr`, and `dl`/`dt`/`dd` inside `.rendered-content` so `v1.1` callouts and blocks have richer visual polish in the live preview.

## Completion checklist (do not skip)
- [x] Demo examples expanded
- [ ] `/verify-simon` fresh subagent returns `PASS`
- [ ] Committed and pushed
