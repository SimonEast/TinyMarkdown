# TinyMarkdown — Overseer State

- **Budget mode**: `plenty`
- **Budget telemetry command**: `none`
- **Last updated**: 2026-12-17

## Current Strategic Focus
- **`main` (`fab5657`)**: Clean and ready for `v1.0.0` release prep per `docs/RELEASE.md`.
- **`v1.1`**: All 13 opt-in modules (`#66`, `#68`–`#79`), `#67` Streaming Phase 2 plan, and exploratory research reports `#80` (plugin-connector) + `#81` (MDX support) completed and pushed.

## Active Queue (Multi-Request Checklist)
- `#1 [Research]` `[x]` Completed Ticket `#80` (`plugin-connector` / AST adapter feasibility, `ready-for-review`) → `.scratch/tinymarkdown/research/plugin-connector.md`
- `#2 [Research]` `[x]` Completed Ticket `#81` (`MDX` client-side feasibility & scoped component-tag options, `ready-for-review`) → `.scratch/tinymarkdown/research/mdx-support.md`
- `#3 [Check]` `[x]` Verified `.gitignore` on both `main` and `v1.1` uses `node_modules` (no trailing slash)

## Pending CEO Decisions / `ready-for-review`
- **Ticket `#80` (`ready-for-review`, `Review: gate`):** Recommendation is **No-Go** on `mdast`/`markdown-it`/`marked` adapters and **Defer** a narrow `hast`/`rehype` bridge (`tinymarkdown/hast`) unless user demand materializes; document a 10-line Phase-6b `RenderHook` recipe at `+0 bytes` instead.
- **Ticket `#81` (`ready-for-review`, `Review: gate`):** Recommendation is **Hard No-Go** on full MDX, document existing `markdownInHtml` + `htmlWhitelist` + Web Components recipe now (`+0 bytes`), and **Defer / Demand-Gate** a safe Layer-1 `customComponents` module (~`1.5–2.1 KB` gzip) for `v1.2+` (paired with `#65` Streaming Markdown if targeting AI/LLM UIs).
- Ready to cut `v1.0.0` from `main` whenever Simon gives the go-ahead.

## Deferred Cleanup Queue
- Delete merged remote branch `agent/t53-red-team-fixes` (`git push origin --delete agent/t53-red-team-fixes`), merged local branches (`agent/t53-red-team-fixes`, `agent/bundle-optimization`, `agent/docs-mobile-header`, plus the 13 `agent/v1.1-*` branches), and prune old worktrees in one future batch cleanup.

## Rolling Handoff Note
- Both `#80` and `#81` research reports are committed and pushed on `v1.1` (`Status: ready-for-review`). Awaiting CEO go/no-go decisions on `#80` / `#81` (and optional `README.md` recipes) or green light to cut `v1.0.0` from `main`.
