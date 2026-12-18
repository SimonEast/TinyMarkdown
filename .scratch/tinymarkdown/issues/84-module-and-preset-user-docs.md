# 84 — Comprehensive User Docs: All Modules, Linked Presets & LLM Streaming Mention (`v1.1`)

- **Type:** docs
- **Status:** open
- **Target:** v1.1
- **Review:** auto

## Executive Summary + Action Steps

**Goal:** Create thorough, user-friendly documentation covering every TinyMarkdown module in detail (syntax examples, rendered HTML output, options, security notes, and "not supported" cross-references), update `docs/PRESETS.md` so every preset links directly to each included module's detailed section, and add a brief mention in `README.md` and `index.html` explaining how `tinymkdown/streaming` cleans up partial/streaming Markdown (ideal for LLM output).

**Action Steps:**
1. Create `docs/MODULES.md` documenting all 39 `v1.1` modules (including `ins` and `abbreviations`, plus `./streaming`) grouped logically (Block, Inline, HTML & Entities, Extensions, Streaming), each with: import snippet, options (if factory), Markdown input example, rendered HTML output, bundle size, and anchor ID.
2. Update `docs/PRESETS.md` so each of the 7 presets lists its exact included modules as clickable anchor links into `docs/MODULES.md#<module>`.
3. Update `README.md` to link prominently to `docs/MODULES.md` and `docs/PRESETS.md`, and add a brief, punchy mention (with a 3-line snippet) of cleaning up partial/streaming Markdown via `tinymkdown/streaming` (`completePartialMarkdown` + `stripTrailing`) for LLM UIs.
4. Update `index.html` (showcase website) with a brief mention of partial/streaming Markdown cleanup for LLMs (and verify headless Chromium UI tests pass).
5. Verify all module names, options, and sizes match live `src/index.ts`, `src/presets/index.ts`, `src/streaming/index.ts`, and `demo/build-stats.json` via `/verify-simon`.

## Acceptance Criteria
- [ ] `docs/MODULES.md` documents every exported module in `v1.1` with concrete Markdown input + HTML output examples and options.
- [ ] `docs/PRESETS.md` links every preset's included modules directly to their anchor in `docs/MODULES.md`.
- [ ] `README.md` and `index.html` both include a brief mention of cleaning up partial/streaming Markdown for LLM output (`tinymkdown/streaming`), and `README.md` links cleanly to `docs/MODULES.md` and `docs/PRESETS.md`.
- [ ] `npm run build:site` and `demo/tests/ui.test.ts` pass cleanly.

## Completion checklist (do not skip)
- [ ] `docs/MODULES.md` created and verified against live source
- [ ] `docs/PRESETS.md`, `README.md`, and `index.html` updated
- [ ] `/verify-simon` fresh subagent returns `PASS`
- [ ] Committed and pushed
