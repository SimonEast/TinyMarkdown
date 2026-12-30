# TinyMarkdown — Overseer State

- **Budget mode**: `plenty`
- **Budget telemetry command**: `none`
- **Last updated**: 2026-12-30

## Current Strategic Focus
- **`v1.2.0` live on npm & GitHub Releases**: Published at `tinymkdown@1.2.0`, post-publish ESM+CJS smoke check passed in a clean temp project, and GitHub Release `v1.2.0` created.
- **Completed on `main`**:
  - `#104`: Showcase website updated with LLM/chat streaming in hero, comparison table, and interactive animated live streaming demo (`createMarkdownStream` + `completePartialMarkdown`) + headless UI test (`9bc66a9`) — **resolved**
  - `#103`: Permanent `prepublishOnly` build-before-test reorder (`package.json`, `docs/RELEASE.md`) + stale `dist/` mtime auto-rebuild in `src/tests/package-exports.test.ts` (`abbef29`) — **resolved**
  - `#102`: All **22 GitHub Code Scanning alerts** resolved (`0` open alerts) — **resolved**
  - `#67`: Stateful block-buffered `createMarkdownStream` (`1,010 bytes <= 1,024 bytes` gz) — **resolved**
  - `#99`: Opt-in `commonmarkSpec(options?)` (`652/652` = 100.0% CommonMark 0.31.2, `646/652` = 99.1% safe, `0` core bytes) — **resolved**
  - `#100`: 17-payload char-by-char LLM streaming audit + 6 configurable `incomplete*` options — **resolved**
  - `#97`, `#98`: CommonMark M1 + M2 (`commonmarkFull` `614/652`, 94.2%) — **resolved**
  - `#92`–`#96`: VitePress parity & Option 1 preset naming — **resolved**

## Active Queue (Multi-Request Checklist)
- `#1 [Task]` `[x]` Post-publish smoke check (`tinymkdown@1.2.0` ESM + CJS) and GitHub Release `v1.2.0`.
- `#2 [Task]` `[x]` Ticket `#103`: Permanent `prepublishOnly` build order + stale `dist/` auto-rebuild.
- `#3 [Task]` `[x]` Ticket `#104`: Website LLM/chat streaming showcase (hero, comparison table, animated live demo, headless UI tests).

## Queued Next (Reminders for CEO)
- **Backlog (`#101`)**: Expose optional `sourcepos` offsets on `commonmarkSpec` to power the future standalone Markdown prose-vs-code search/replace CLI (`mdgrep`).

## Pending CEO Decisions
- None.

## Deferred Cleanup Queue
- Remove 8 clean worktrees (`$HOME/work/TinyMarkdown-t97-m1`, `-t98-m2`, `-t99-cm-spec`, `-t67-stream`, `-t100-stream-audit`, `-t102-code-scanning`, `-t103-prepublish`, `-t104-streaming-site`) and 8 merged local branches (`agent/t97-cm-autolink`, `agent/t98-cm-link-polish`, `agent/t99-commonmark-spec`, `agent/t67-markdown-stream`, `agent/t100-stream-audit`, `agent/t102-code-scanning`, `agent/t103-prepublish`, `agent/t104-streaming-site`).
- *(4 older unmerged local-only branches remain untouched: `agent/t49-html-entities`, `agent/t54-docs-stats`, `agent/t55-gh-pages`, `agent/t56-npm-prep`.)*

## Rolling Handoff Note
- 2026-12-30: `tinymkdown@1.2.0` is live on npm (ESM+CJS smoke check passed) with GitHub Release `v1.2.0` published. Tickets `#103` (prepublish build order + stale `dist/` detection) and `#104` (website LLM streaming showcase + animated live demo + headless UI test) both passed fresh `/verify-simon` and full post-merge gates (`60/60` files, `3,878/3,878` tests, `17/17` UI tests, Core `957 bytes`, `createMarkdownStream` `1,010 bytes`) and are pushed to `main` (triggering GitHub Pages deploy). Next queued item is Backlog `#101` (`sourcepos` on `commonmarkSpec`).
