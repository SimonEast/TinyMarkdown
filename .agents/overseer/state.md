# TinyMarkdown — Overseer State

- **Budget mode**: `plenty`
- **Budget telemetry command**: `none`
- **Last updated**: 2026-12-30

## Current Strategic Focus
- **Active priority:** Ticket `#102` — Triage, test, patch, and document all **22 GitHub Code Scanning alerts** on `SimonEast/TinyMarkdown` (`#1, #6–#11, #13, #15–#28`).
  - 2026-12-30: PAT permission granted; fetched all 22 open alerts via `gh api` (7 High, 15 Medium). Full diagnosis complete; executing via isolated worktree `agent/t102-code-scanning`.
- **Completed on `main`**:
  - `#99`: Opt-in `commonmarkSpec(options?)` (`652/652` = 100.0% CommonMark 0.31.2, `646/652` = 99.1% safe, `0` core bytes) — **resolved & merged**
  - `#67`: Stateful block-buffered `createMarkdownStream` (`1,010 bytes <= 1,024 bytes` gz) — **verified `PASS` & merged** (`Status: ready-for-review`)
  - `#100`: 17-payload char-by-char LLM streaming audit + 6 configurable `incomplete*` options — **resolved & merged**
  - `#97`, `#98`: CommonMark M1 + M2 (`commonmarkFull` `614/652`, 94.2%) — **resolved & merged**
  - `#92`–`#96`: VitePress parity & Option 1 preset naming — **resolved & merged**

## Active Queue (Multi-Request Checklist)
- `#1 [Task]` `[x]` Log backlog Ticket `#101` (`sourcepos` offsets for future standalone Markdown prose-vs-code search/replace CLI).
- `#2 [Task]` `[/]` Process all 22 GitHub Code Scanning alerts one by one (Ticket `#102` — in progress on `agent/t102-code-scanning`).

## Queued Next (Reminders for CEO)
- **Cut `v1.2.0` release** (sync `README.md` / Website `index.html` stats via `npm run docs:stats`, finalize `#67`, tag & publish `tinymkdown@1.2.0`) — after clearing the 22 code scanning alerts.
- **Backlog (`#101`)**: Expose optional `sourcepos` offsets on `commonmarkSpec` to power the future standalone Markdown search/replace CLI (`mdgrep`).

## Pending CEO Decisions
- Ticket `#67` (`Review: batch`) merged to `main` — awaiting `"Approved"` before `v1.2.0`.

## Deferred Cleanup Queue
- Remove 5 clean worktrees (`$HOME/work/TinyMarkdown-t97-m1`, `-t98-m2`, `-t99-cm-spec`, `-t67-stream`, `-t100-stream-audit`) and 5 merged local branches (`agent/t97-cm-autolink`, `agent/t98-cm-link-polish`, `agent/t99-commonmark-spec`, `agent/t67-markdown-stream`, `agent/t100-stream-audit`).
- *(4 older unmerged local-only branches remain untouched: `agent/t49-html-entities`, `agent/t54-docs-stats`, `agent/t55-gh-pages`, `agent/t56-npm-prep`.)*

## Rolling Handoff Note
- 2026-12-30: `gh api` succeeded after PAT update and returned all 22 open Code Scanning alerts. Created Ticket `#102` with full 22-item checklist and dispatched implementation + multi-preset exploit test suite in worktree `agent/t102-code-scanning`.
