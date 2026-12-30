# TinyMarkdown — Overseer State

- **Budget mode**: `plenty`
- **Budget telemetry command**: `none`
- **Last updated**: 2026-12-30

## Current Strategic Focus
- **Next priority (Blocked on PAT permission):** Triage and resolve all **22 GitHub Code Scanning alerts** on `SimonEast/TinyMarkdown` one by one (full review → multi-preset exploit test → patch or document config gotchas).
  - 2026-12-30: `gh api repos/SimonEast/TinyMarkdown/code-scanning/alerts` returned `HTTP 403: Resource not accessible by personal access token` (needs fine-grained PAT permission `Code scanning alerts: Read-only` or `Read and write`).
- **Completed on `main`**:
  - `#99`: Opt-in `commonmarkSpec(options?)` (`652/652` = 100.0% CommonMark 0.31.2, `646/652` = 99.1% safe, `0` core bytes) — **resolved & merged**
  - `#67`: Stateful block-buffered `createMarkdownStream` (`1,010 bytes <= 1,024 bytes` gz) — **verified `PASS` & merged** (`Status: ready-for-review`)
  - `#100`: 17-payload char-by-char LLM streaming audit + 6 configurable `incomplete*` options — **resolved & merged**
  - `#97`, `#98`: CommonMark M1 + M2 (`commonmarkFull` `614/652`, 94.2%) — **resolved & merged**
  - `#92`–`#96`: VitePress parity & Option 1 preset naming — **resolved & merged**

## Active Queue (Multi-Request Checklist)
- `#1 [Task]` `[x]` Log backlog Ticket `#101` (`sourcepos` offsets for future standalone Markdown prose-vs-code search/replace CLI).
- `#2 [Task]` `[/]` Test `gh` CLI access to the 22 GitHub Code Scanning alerts — **blocked on HTTP 403 (missing `Code scanning alerts` PAT permission)**; awaiting Simon to grant permission (or update Drive PAT / share export).

## Queued Next (Reminders for CEO)
- **Cut `v1.2.0` release** (sync `README.md` / Website `index.html` stats via `npm run docs:stats`, finalize `#67`, tag & publish `tinymkdown@1.2.0`) — after clearing the 22 code scanning alerts.
- **Backlog (`#101`)**: Expose optional `sourcepos` offsets on `commonmarkSpec` to power the future standalone Markdown search/replace CLI (`mdgrep`).

## Pending CEO Decisions
- Grant `Code scanning alerts: Read-only` (or `Read and write`) on the fine-grained GitHub PAT so `gh` can fetch all 22 alerts, or export/paste them.
- Ticket `#67` (`Review: batch`) merged to `main` — awaiting `"Approved"` before `v1.2.0`.

## Deferred Cleanup Queue
- Remove 5 clean worktrees (`$HOME/work/TinyMarkdown-t97-m1`, `$HOME/work/TinyMarkdown-t98-m2`, `$HOME/work/TinyMarkdown-t99-cm-spec`, `$HOME/work/TinyMarkdown-t67-stream`, `$HOME/work/TinyMarkdown-t100-stream-audit`) and 5 merged local branches (`agent/t97-cm-autolink`, `agent/t98-cm-link-polish`, `agent/t99-commonmark-spec`, `agent/t67-markdown-stream`, `agent/t100-stream-audit`).
- *(4 older unmerged local-only branches remain untouched: `agent/t49-html-entities`, `agent/t54-docs-stats`, `agent/t55-gh-pages`, `agent/t56-npm-prep`.)*

## Rolling Handoff Note
- 2026-12-30: Logged backlog Ticket `#101` (`sourcepos` for future Markdown search/replace CLI). Tested `gh` CLI access to the 22 Code Scanning alerts — authenticated as `SimonEast` but hit `HTTP 403 (Resource not accessible by personal access token)`. Flagged Simon to add `Code scanning alerts` permission to the PAT.
