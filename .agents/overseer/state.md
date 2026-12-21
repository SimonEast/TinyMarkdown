# TinyMarkdown — Overseer State

- **Budget mode**: `plenty`
- **Budget telemetry command**: `none`
- **Last updated**: 2026-12-22

## Current Strategic Focus
- **VitePress Parity & Highlighter Connector Wave (`#92`–`#96`) on `main`**:
  - **Wave 1 (parallel in isolated worktrees)**:
    - `#92`: `containers` VitePress 2.0 polish (`titles`, `{open}`, `{no-title}`, `::: raw`)
    - `#93`: New opt-in `codeAnnotations` module (line highlights, line numbers, titles, magic comments)
    - `#94`: New opt-in `codeGroups` module (`::: code-group` zero-JS CSS tabs)
    - `#95`: New opt-in `codeHighlight` module (zero-dep Shiki & Prism connector)
  - **Wave 2 (sequential after Wave 1 merges)**:
    - `#96`: `vitepressPreset` / `tinyMarkdownVitepress` + demo registry/UI/CSS + `docs/MODULES.md`, `docs/PRESETS.md`, `README.md`, `index.html`, `demo/build-stats.json`.
  - `#67` (`createMarkdownStream`) remains `Status: ready` (`Target: v1.2`).

## Active Queue (Multi-Request Checklist)
- `#1 [Task]` `[/]` Implement & verify Wave 1 VitePress parity modules (`#92` containers polish, `#93` `codeAnnotations`, `#94` `codeGroups`, `#95` `codeHighlight` Shiki/Prism connector).
- `#2 [Task]` `[ ]` Implement & verify Wave 2 (`#96` `vitepressPreset` / `tinyMarkdownVitepress`, demo registry/UI, docs & stats sync).

## Queued Next
- Once `#92`–`#96` are verified and merged on `main`, check in with CEO on cutting `v1.2.0` (or tackling `#67` first).

## Pending CEO Decisions
- None (all 3 directives green-lit: recommended VitePress items, VitePress preset, and opt-in Shiki/Prism connector).

## Deferred Cleanup Queue
- Delete merged remote branch `agent/t53-red-team-fixes` (and `v1.1` once confirmed), merged local `agent/*` branches, old worktrees (`TinyMarkdown-t85-*`..`t96-*`), and `$HOME/work/tmd-smoke-v110-*` folders in one future batch cleanup.

## Rolling Handoff Note
- Created Tickets `#92`–`#96` and dispatching Wave 1 (`#92`, `#93`, `#94`, `#95`) in 4 parallel isolated worktrees.
