# TinyMarkdown — Overseer State

- **Budget mode**: `plenty`
- **Budget telemetry command**: `none`
- **Last updated**: 2026-12-18

## Current Strategic Focus
- **`main` (`fab5657`)**: Clean and ready for `v1.0.0` release prep per `docs/RELEASE.md`.
- **`v1.1`**: All 13 opt-in modules (`#66`, `#68`–`#79`), `#67` Streaming Phase 2 plan, resolved research tickets `#80` (plugin-connector) and `#81` (MDX support), and `docs/RECIPES.md` (`rehype` `RenderHook` + Web Components recipes linked from `README.md`) committed and pushed.

## Active Queue (Multi-Request Checklist)
- `#1 [Research]` `[x]` Ticket `#80` (`plugin-connector`) resolved — No-Go on `mdast`/`markdown-it`/`marked`, defer `hast`; documented `RenderHook` recipe in `docs/RECIPES.md`
- `#2 [Research]` `[x]` Ticket `#81` (`MDX`) resolved — Hard No-Go on full client MDX, defer Layer-1 `customComponents` to `v1.2+`; documented Web Components recipe in `docs/RECIPES.md`
- `#3 [Docs]` `[x]` Added brief Recipes section in `README.md` linking to `docs/RECIPES.md`

## Pending CEO Decisions / `ready-for-review`
- Ready to cut `v1.0.0` from `main` whenever Simon gives the go-ahead.

## Deferred Cleanup Queue
- Delete merged remote branch `agent/t53-red-team-fixes` (`git push origin --delete agent/t53-red-team-fixes`), merged local branches (`agent/t53-red-team-fixes`, `agent/bundle-optimization`, `agent/docs-mobile-header`, plus the 13 `agent/v1.1-*` branches), and prune old worktrees in one future batch cleanup.

## Rolling Handoff Note
- Tickets `#80` and `#81` are resolved with `docs/RECIPES.md` and `README.md` links pushed to `v1.1`. Ready to cut `v1.0.0` on `main` or begin `#67` (Streaming Phase 2) on `v1.1` whenever directed.
