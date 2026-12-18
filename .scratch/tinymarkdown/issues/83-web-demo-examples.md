# 83 — Expand Default Web Demo Examples (`v1.1`)

- **Type:** feat
- **Status:** open
- **Target:** v1.1
- **Review:** auto

## Executive Summary + Action Steps

**Goal:** Expand the default interactive web demo (`demo/app.ts` / `index.html`) with richer, clearer Markdown examples showcasing TinyMarkdown's core + `v1.1` opt-in modules (alerts, containers, math, emojis, mark, sub/sup, definition lists, TOC, footnotes, tables, task lists, attributes, etc.), plus any newly closed `markdown-it` demo parity examples from `#1`.

**Action Steps:**
1. Review current default demo input in `demo/app.ts` and check headless UI tests in `demo/tests/ui.test.ts` so nothing breaks existing assertions.
2. Enrich the default sample (and/or add clean preset/sample switcher buttons if helpful without cluttering the UI) covering both everyday GFM and `v1.1` opt-in extensions.
3. Verify with `npm run typecheck`, `npm run build:site`, and `npx vitest run --no-color demo/tests/ui.test.ts` via `/verify-simon`.

## Acceptance Criteria
- [ ] Default web demo showcases core + `v1.1` opt-in features cleanly and renders accurately in the live preview.
- [ ] `npm run build:site` and `demo/tests/ui.test.ts` (headless Chromium) pass with zero regressions.

## Completion checklist (do not skip)
- [ ] Demo examples expanded
- [ ] `/verify-simon` fresh subagent returns `PASS`
- [ ] Committed and pushed
