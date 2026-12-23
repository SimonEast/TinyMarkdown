# TinyMarkdown — Overseer State

- **Budget mode**: `plenty`
- **Budget telemetry command**: `none`
- **Last updated**: 2026-12-23

## Current Strategic Focus
- **Active wave — Opt-In CommonMark 100% Parity (`#99`) + Complete LLM Streaming Suite (`#67`, `#100`)**:
  - `#99`: Opt-in `commonmarkSpec(options?)` module reaching `652/652` (100% CommonMark 0.31.2 parity) with `0` core bytes and separate opt-in insecure options (`allowRawHtml`, `allowAnyScheme`, `allowEntityInfoString`).
  - `#67`: Stateful block-buffered `createMarkdownStream(parser, options?)` (`tinymarkdown/streaming`).
  - `#100`: Character-by-character LLM streaming simulation audit + configurable trailing-tag stripping/holding options (`Blocked by: #67`).
- **Previous completed waves**: CommonMark M1+M2 (`#97`, `#98` → `614/652`, `94.2%`), VitePress parity & Option 1 preset naming (`#92`–`#96`).

## Active Queue (Multi-Request Checklist)
- `#1 [Task]` `[/]` Ticket `#99`: Opt-in CommonMark 0.31.2 100% parity module (`commonmarkSpec`) with separate insecure options & `0` core bytes.
- `#2 [Task]` `[/]` Ticket `#67`: Stateful block-buffered stream (`createMarkdownStream`).
- `#3 [Task]` `[ ]` Ticket `#100`: Character-by-character LLM streaming simulation audit + configurable partial-tag stripping options (runs after `#67`).
- `#4 [Task]` `[ ]` Sync `README.md` / `docs/` / `demo/build-stats.json` & final full verification before reporting back.

## Queued Next
- Cut **`v1.2.0`** once `#99`, `#67`, and `#100` are verified and merged on `main`.

## Pending CEO Decisions
- None.

## Deferred Cleanup Queue
- Remove 2 clean worktrees (`$HOME/work/TinyMarkdown-t97-m1`, `$HOME/work/TinyMarkdown-t98-m2`) and 2 merged local branches (`agent/t97-cm-autolink`, `agent/t98-cm-link-polish`) plus worktrees/branches from `#99`, `#67`, `#100` in next batch cleanup.
- *(4 older unmerged local-only branches remain untouched: `agent/t49-html-entities`, `agent/t54-docs-stats`, `agent/t55-gh-pages`, `agent/t56-npm-prep`.)*

## Rolling Handoff Note
- 2026-12-23: Read latest `/overseer` skill (Principle 9 parent/subagent split). Created `#99` and `#100`, dispatching `#99` (`commonmarkSpec`) and `#67` (`createMarkdownStream`) in parallel isolated worktrees, followed by `#100` (char-by-char LLM streaming audit & options).
