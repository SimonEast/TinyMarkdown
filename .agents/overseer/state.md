# TinyMarkdown — Overseer State

- **Budget mode**: `plenty`
- **Budget telemetry command**: `none`
- **Last updated**: 2026-12-17

## Current Strategic Focus
- **7-Item Polish, Research & Retro Batch Complete**:
  - Core paragraph-only docs, comparison-table hyperlinks (`micromark`, `marked`, `markdown-it`, `DOMPurify`), and mobile sticky header pill relocation verified (`/verify-simon` `c_83aae4d3521a6e91` `PASS`, `2,265/2,265` tests incl. `12/12` headless Chromium UI tests) and merged to `main`.
  - `/retro-simon` retrospective on recent tickets (`#53`, `#59`, `#61`, `#63`, `#64`, `115b8c5`) recorded in `.scratch/tinymarkdown/research/retro-recent-tickets.md`.
  - Ticket `#65` (`Type: research`, `Status: ready-for-review`) on Streaming Markdown for LLM output recorded in `.scratch/tinymarkdown/issues/65-streaming-markdown-research.md` and `.scratch/tinymarkdown/research/streaming-markdown.md`.
- **Shelved / Future Ideas**:
  - `htmlBasic` (~800 bytes pragmatic 80/20 trusted-HTML option) — shelved for later consideration.
  - 6 optional split-out candidates from optimization audit (`htmlEntitiesLite` ~350–450 bytes, `autolink` split, `blockquotesSimple`, `headingsAtx`, `referenceImages`, `htmlUnrestrictedInline`) + optional `inlineOnly` (~40–60 bytes) — awaiting CEO direction.

## Active Queue (Multi-Request Checklist)
- `#1 [Task/Q]` `[x]` Updated `README.md` & `index.html` to explain core is intentionally minimal (`<p>` tags only; opt in to everything else) + answered inline-only rendering without `<p>` tags
- `#2 [Q]` `[x]` Answered GitHub personal → organization repo transfer (including `*.github.io` Pages redirect gotcha)
- `#3 [Task]` `[x]` Ran `/retro-simon` on recent tickets (`#53`, `#59`, `#61`, `#63`, `#64`, `115b8c5`) → `.scratch/tinymarkdown/research/retro-recent-tickets.md`
- `#4 [Research]` `[x]` Completed Ticket `#65` (`Type: research`, `ready-for-review`): Streaming Markdown for LLM output → `.scratch/tinymarkdown/issues/65-streaming-markdown-research.md` & `.scratch/tinymarkdown/research/streaming-markdown.md`
- `#5 [Task]` `[x]` Hyperlinked `micromark`, `marked`, `markdown-it`, and `DOMPurify` in `README.md` & `index.html` comparison tables (`08eb4d4`, `/verify-simon` `PASS`)
- `#6 [Task]` `[x]` Fixed website mobile sticky header: moved version + core-size pills out of `.site-nav` into hero above `.hero-eyebrow` on mobile only + added headless Chromium mobile/desktop tests (`08eb4d4`, `/verify-simon` `PASS`)
- `#7 [Q]` `[x]` Explained `htmlEntitiesLite` vs `htmlEntities` and why browsers cannot safely decode entities alone
- `#8 [Adaptive retro]` `[x]` Harvested friction and surfaced 4 reusable skill updates from `/retro-simon`

## Pending CEO Decisions / `ready-for-review`
- Ticket `#65` (`ready-for-review`): Decide whether to schedule Streaming Markdown Phase 1 (`completePartialMarkdown`, ~650–850 bytes) + Phase 2 (`createMarkdownStream`, ~700–950 bytes) for `v1.1` or before `v1.0.0`.
- Ready to cut `v1.0.0` per `docs/RELEASE.md` (or run the small pre-v1.0 cleanup batch from `/retro-simon` / split out `htmlEntitiesLite` first).
- 4 suggested skill updates from `/retro-simon` (`implement-simon`, `verify-simon`, `overseer`, `retro-simon`) awaiting CEO approval to apply.

## Deferred Cleanup Queue
- Delete merged remote branch `agent/t53-red-team-fixes` (`git push origin --delete agent/t53-red-team-fixes`), local branches (`agent/t53-red-team-fixes`, `agent/bundle-optimization`, `agent/docs-mobile-header`), and prune worktree `/home/spark/work/TinyMarkdown-docs-mobile-091923` in a future batch cleanup.

## Rolling Handoff Note
- All 7 user requests complete, verified, committed, and pushed to `main`. Ready for CEO go-ahead on `v1.0.0` release prep, optional pre-v1.0 cleanup / `htmlEntitiesLite` / Streaming Markdown ticket creation, or applying the 4 suggested skill updates.
