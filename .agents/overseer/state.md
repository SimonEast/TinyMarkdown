# TinyMarkdown — Overseer State

- **Budget mode**: `plenty`
- **Budget telemetry command**: `none`
- **Last updated**: 2026-12-30

## Current Strategic Focus
- **Completed on `main`**:
  - `#102`: Triaged, tested (`31` multi-preset exploit tests), patched, and documented all **22 GitHub Code Scanning alerts** (`60/60` files, `3,877/3,877` tests, Core `957 bytes`, `commonmarkSpecFull` `652/652`) — **resolved & merged**
  - `#99`: Opt-in `commonmarkSpec(options?)` (`652/652` = 100.0% CommonMark 0.31.2, `646/652` = 99.1% safe, `0` core bytes) — **resolved & merged**
  - `#67`: Stateful block-buffered `createMarkdownStream` (`1,010 bytes <= 1,024 bytes` gz) — **verified `PASS` & merged** (`Status: ready-for-review`)
  - `#100`: 17-payload char-by-char LLM streaming audit + 6 configurable `incomplete*` options — **resolved & merged**
  - `#97`, `#98`: CommonMark M1 + M2 (`commonmarkFull` `614/652`, 94.2%) — **resolved & merged**
  - `#92`–`#96`: VitePress parity & Option 1 preset naming — **resolved & merged**
- **Next priority:** Wait for CodeQL re-scan on `main` (dismissing expected `#1`/`#13`/`#28` if still open), finalize `#67`, sync `README.md` / Website `index.html` stats via `npm run docs:stats`, and cut **`v1.2.0`**.

## Active Queue (Multi-Request Checklist)
- `#1 [Task]` `[x]` Log backlog Ticket `#101` (`sourcepos` offsets for future standalone Markdown prose-vs-code search/replace CLI).
- `#2 [Task]` `[x]` Process all 22 GitHub Code Scanning alerts one by one (Ticket `#102` — resolved, verified, merged & pushed).

## Queued Next (Reminders for CEO)
- **Cut `v1.2.0` release** (sync `README.md` / Website `index.html` stats via `npm run docs:stats`, finalize `#67`, tag & publish `tinymkdown@1.2.0`).
- **Backlog (`#101`)**: Expose optional `sourcepos` offsets on `commonmarkSpec` to power the future standalone Markdown search/replace CLI (`mdgrep`).

## Pending CEO Decisions
- Ticket `#67` (`Review: batch`) merged to `main` — awaiting `"Approved"` before `v1.2.0`.
- Dismissing `#1`, `#13`, `#28` in GitHub Code Scanning UI (or via `gh api`) after CodeQL re-scans `main`.

## Deferred Cleanup Queue
- Remove 6 clean worktrees (`$HOME/work/TinyMarkdown-t97-m1`, `-t98-m2`, `-t99-cm-spec`, `-t67-stream`, `-t100-stream-audit`, `-t102-code-scanning`) and 6 merged local branches (`agent/t97-cm-autolink`, `agent/t98-cm-link-polish`, `agent/t99-commonmark-spec`, `agent/t67-markdown-stream`, `agent/t100-stream-audit`, `agent/t102-code-scanning`).
- *(4 older unmerged local-only branches remain untouched: `agent/t49-html-entities`, `agent/t54-docs-stats`, `agent/t55-gh-pages`, `agent/t56-npm-prep`.)*

## Rolling Handoff Note
- 2026-12-30: Completed Ticket `#102` covering all 22 GitHub Code Scanning alerts (`7` High, `15` Medium). Fixed real `DEDENT` regex bug in `footnotes.ts` (`#15`, `#26`), added bounded iterative tag stripping in `inlineLinkParser.ts` / `headingSlug.ts` (`#20`, `#27`), reordered attribute escaping in 6 files so `escapeAttr` runs last (`#6–#11`, `#16–#19`, `#21–#25`), documented config-dependent trusted-input gotchas (`#1`, `#13`, `#28`), added 31 multi-preset exploit tests, verified via fresh `/verify-simon` `PASS`, merged & pushed. Ready to cut `v1.2.0` once `#67` is approved and CodeQL re-scans.
