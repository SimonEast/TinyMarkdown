# TinyMarkdown — Overseer State

- **Budget mode**: `plenty`
- **Budget telemetry command**: `none`
- **Last updated**: 2026-12-17

## Current Strategic Focus
- **`v1.1` Dev Branch Buildout**: Building and independently verifying all approved `v1.1` opt-in modules in isolated worktrees off `v1.1` (keeping `main` clean for `v1.0.0`, promoting `v1.1` later).

## Active Queue (Multi-Request Checklist)
- **Wave 1 (Verified `PASS`, ready to merge into `v1.1`)**:
  - `#66` `[x]` Streaming Phase 1 (`completePartialMarkdown` — `1.83 KB` gzip, `/verify-simon` PASS `c_7ce09efcb1807a37`)
  - `#67` `[x]` Streaming Phase 2 (`createMarkdownStream` — ticket + plan created, `Status: ready`, fix `847→912 B` typo on commit)
  - `#68` `[x]` VitePress `containers` (`960 bytes` gzip, `/verify-simon` PASS `c_a52609c5d220b7e5`)
  - `#69` `[x]` GitHub `emojis` (`1,169 bytes` Full delta, `/verify-simon` PASS `c_4f2035f410e2e508`)
- **Wave 2 (Verifying / Verified `PASS`)**:
  - `#70` `[/]` `headingIds` (`1,195 bytes`) + `toc` (`1.60 KB`, `[[toc]]` & `[TOC]`, `h2–h3` default) — `/verify-simon` running (`c_231262344b50dc23`)
  - `#71` `[x]` GitHub `alerts` (`773 bytes` gzip, `/verify-simon` PASS `c_067f15540a774fc8`)
  - `#72` `[x]` MultiMD `definitionLists` (`513 bytes` gzip, `/verify-simon` PASS `c_03b3c788bf139a5a`)
- **Wave 3 (In Flight)**:
  - `#73` `[/]` `mark` (`==highlight==`, `168 bytes` gzip) — `/verify-simon` running (`c_e7dcf665214c3c0e`)
  - `#74` `[/]` `subSup` (`H~2~O`, `x^2^`) — implementer running (`c_3205bab969d5cf86`)
  - `#75` `[/]` `frontmatter` (YAML `---` / TOML `+++` strip + `onFrontmatter`) — implementer running (`c_02770f28a27eda1b`)
- **Wave 4 (CEO Approved — Queued behind Wave 3 to respect 4-agent cap)**:
  - `#76` `[ ]` `htmlEntitiesLite` (numeric + security/common named subset + unknown pass-through, clear docs on size vs URL/attribute edge cases)
  - `#77` `[ ]` `attrs` + ergonomic `classes` wrapper (`attrs({ allowed: ['class'] })`) — Option A bundled with strict XSS allowlist
  - `#78` `[ ]` `markdownInHtml` (opt-in `<div markdown="1">` / Markdown inside HTML blocks)
  - `#79` `[ ]` `math` (`$...$` / `$$...$$` with optional `render?: (tex, displayMode) => string` hook)
- **Housekeeping**:
  - `[x]` Applied & pushed approved `overseer/SKILL.md` update in `SimonEast/.agents`
  - `[ ]` Merge all verified `agent/v1.1-*` branches onto `v1.1` (preserving per-ticket commits, never squash), sync `README.md` / `demo/build-stats.json`, commit `AGENTS.md` + `state.md` on `main`, and push `main` + `v1.1`
  - `[ ]` Queue `index.html` website stats refresh after `v1.1` promotion

## Pending CEO Decisions / `ready-for-review`
- None currently blocking! All Wave 1–4 modules and `overseer/SKILL.md` diff are approved.

## Deferred Cleanup Queue
- Delete merged remote branch `agent/t53-red-team-fixes` (`git push origin --delete agent/t53-red-team-fixes`), merged local branches (`agent/t53-red-team-fixes`, `agent/bundle-optimization`, `agent/docs-mobile-header`, plus `agent/v1.1-*` after merge into `v1.1`), and prune old worktrees in one batch cleanup later.

## Rolling Handoff Note
- 5 of 6 Wave 1–2 modules verified `PASS` (`#66`, `#68`, `#69`, `#71`, `#72`); `#70` and `#73` in `/verify-simon`; `#74` and `#75` implementing; Wave 4 (`#76`–`#79`) queued next as slots open.
