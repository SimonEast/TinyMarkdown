# TinyMarkdown — Overseer State

- **Budget mode**: `plenty`
- **Budget telemetry command**: `none`
- **Last updated**: 2026-12-22

## Current Strategic Focus
- **Completed VitePress Parity, Highlighter Connector & Option 1 Preset Naming Wave (`#92`–`#96`) on `main`**:
  - `#92`: `containers` VitePress 2.0 polish (`titles`, `{open}`, `{no-title}`, `::: raw`) — **resolved & merged**
  - `#93`: New opt-in `codeAnnotations` module (line highlights, line numbers, titles, magic comments) — **resolved & merged**
  - `#94`: New opt-in `codeGroups` module (`::: code-group` zero-JS CSS radio tabs) — **resolved & merged**
  - `#95`: New opt-in `codeHighlight` module (zero-dep Shiki & Prism connector) — **resolved & merged**
  - `#96`: Option 1 unified single-name presets (`basic`, `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `commonmarkFull`, `vitepress` with `.plugins`-aware `tinyMarkdown()` + 14 `@deprecated` v1.1 aliases), `#preset-vitepress` demo + Chromium UI tests, `package-exports.test.ts` timeout fix, and full docs/stats sync (`43` modules, `8` presets, `957 bytes` core) — **resolved & merged**
- **`#67` (`createMarkdownStream`)** remains `Status: ready` (`Target: v1.2`).

## Active Queue (Multi-Request Checklist)
- `#1 [Task]` `[x]` Implement, verify & merge Wave 1 VitePress parity modules (`#92`, `#93`, `#94`, `#95`).
- `#2 [Task]` `[x]` Implement, verify & merge Wave 2 (`#96` Option 1 preset naming, `vitepress` preset, demo/UI tests, docs & stats sync).

## Queued Next
- Check in with CEO on cutting **`v1.2.0`** (or tackling `#67` `createMarkdownStream` first, plus optional minor docs cleanup of pre-existing older module sizes in `docs/MODULES.md`).

## Pending CEO Decisions
- None.

## Deferred Cleanup Queue
- Delete merged remote branch `agent/t53-red-team-fixes` (and `v1.1` once confirmed), merged local `agent/*` branches (`agent/t92-*`..`agent/t96-*`), old worktrees (`TinyMarkdown-t85-*`..`TinyMarkdown-t96-*`), and `$HOME/work/tmd-smoke-v110-*` folders in one future batch cleanup.

## Rolling Handoff Note
- 2026-12-22: Merged `#92`–`#96` onto `main` after independent `/verify-simon` `PASS` on all 5 tickets (`56/56` test files, `3,718/3,718` tests, `957 bytes` Core Engine gzipped, `16/16` headless Chromium UI tests). Ready for CEO check-in on `v1.2.0` vs `#67`.
