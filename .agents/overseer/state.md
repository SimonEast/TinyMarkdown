# TinyMarkdown — Overseer State

- **Budget mode**: `plenty`
- **Budget telemetry command**: `none`
- **Last updated**: 2026-12-16

## Current Strategic Focus
- **Wave 4 IN FLIGHT (`#59`, `#61`, `#62` in parallel; `#63` queued right behind)**:
  - **`#59`**: CommonMark 0.31.2 Setext Headings & Blockquote Lazy Continuation (`+9–15` examples → targeting `~92–93%`).
  - **`#61`**: Website polish (`index.html` — remove internal `build-stats.json` note, `"847 bytes gzipped"`, `KB` above `1.5 KB`, sync latest stats) + `scripts/dump-docs-stats.mjs` 7-preset update.
  - **`#62`**: TypeScript & IDE integration audit (`dist/*.d.ts`, exported types, JSDoc hover docs, `bundler`/`node16` moduleResolution).
  - **`#63`**: Release Workflow guide (`docs/RELEASE.md` + starter `CHANGELOG.md`).
- **Website Freshness Queue**:
  - Standing rule recorded in `AGENTS.md`: code change → `README.md` update → schedule website (`index.html`) stats update (can lag slightly, always queued here).
  - Currently queued: `#61` (in flight) + post-`#59` CommonMark parity refresh on `index.html`.
- **Queued After Wave 4**:
  - Any TypeScript/IDE DX fixes surfaced by `#62`.
  - **`#53` Hardcore Pre-v1.0 Red Team Audit** (`Status: open`, `Review: gate` — once feature set stabilizes).

## Active Queue (Multi-Request Checklist)
- `#1`–`#43` `[x]` Waves 1–7 + Wave 3 (`#57`, `#58`, `#60`) verified `PASS`, merged separately, pushed (`bb6e1d2`)
- `#44 [Q]` `[x]` Explained why `htmlUnrestricted` is `1.88 KB` gzip (7 CommonMark HTML block types + ~60 block tag names + inline raw HTML + sentinel stashing & fence isolation)
- `#45 [Task]` `[x]` Cleaned up 7 merged worktrees via non-destructive archive + `git worktree prune`
- `#46 [Task]` `[x]` Recorded Website Freshness Queue & `bytes`/`KB (> 1.5 KB)` rules in `AGENTS.md`
- `#47 [Task]` `[/]` `#61` Website polish (`index.html`) + `bytes`/`KB (> 1.5 KB)` formatting + `scripts/dump-docs-stats.mjs` 7-preset update
- `#48 [Task]` `[/]` `#62` TypeScript & IDE integration audit (read-only audit subagent)
- `#49 [Task]` `[/]` `#59` CommonMark 0.31.2 Setext Headings & Blockquote Lazy Continuation
- `#50 [Task]` `[ ]` `#63` Release Workflow guide (`docs/RELEASE.md` + starter `CHANGELOG.md`) — launching right after `#62` finishes

## Pending CEO Decisions / `ready-for-review`
- `#49`, `#54`, `#55`, `#56`, `#57`, `#58`, `#60` are `ready-for-review` on `main`.

## Deferred Cleanup Queue
- Empty (all 7 previous merged worktrees archived and pruned!). Note: archived folders live in `$HOME/work/.old-wt-merged/` (local VM only).

## Rolling Handoff Note
- Cleaned up 7 merged worktrees, updated `AGENTS.md` with website freshness queue + `bytes`/`KB (> 1.5 KB)` rules, created `#61`, `#62`, `#63`, and launched `#59`, `#61`, and `#62` in parallel.
