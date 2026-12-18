# 84 — Comprehensive User Docs: All Modules & Linked Presets (`v1.1`)

- **Type:** docs
- **Status:** open
- **Target:** v1.1
- **Review:** auto

## Executive Summary + Action Steps

**Goal:** Create thorough, user-friendly documentation covering every TinyMarkdown module in detail (syntax examples, rendered HTML output, options, security notes, and "not supported" cross-references) and update `docs/PRESETS.md` so every preset links directly to each included module's detailed section.

**Action Steps:**
1. Create `docs/MODULES.md` documenting all 37 `v1.1` modules (plus `./streaming`) grouped logically (Block, Inline, HTML & Entities, Extensions, Streaming), each with: import snippet, options (if factory), Markdown input example, rendered HTML output, bundle size, and anchor ID.
2. Update `docs/PRESETS.md` so each of the 7 presets lists its exact included modules as clickable anchor links into `docs/MODULES.md#<module>`.
3. Link `docs/MODULES.md` and `docs/PRESETS.md` prominently from `README.md`.
4. Verify all module names, options, and sizes match live `src/index.ts`, `src/presets/index.ts`, and `demo/build-stats.json` via `/verify-simon`.

## Acceptance Criteria
- [ ] `docs/MODULES.md` documents every exported module in `v1.1` with concrete Markdown input + HTML output examples and options.
- [ ] `docs/PRESETS.md` links every preset's included modules directly to their anchor in `docs/MODULES.md`.
- [ ] `README.md` links cleanly to `docs/MODULES.md` and `docs/PRESETS.md`.

## Completion checklist (do not skip)
- [ ] `docs/MODULES.md` created and verified against live source
- [ ] `docs/PRESETS.md` and `README.md` updated with module anchor links
- [ ] `/verify-simon` fresh subagent returns `PASS`
- [ ] Committed and pushed
