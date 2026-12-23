# TinyMarkdown — Overseer State

- **Budget mode**: `plenty`
- **Budget telemetry command**: `none`
- **Last updated**: 2026-12-23

## Current Strategic Focus
- **Completed Opt-In CommonMark 100% Parity (`#99`) & Full LLM Streaming Suite (`#67`, `#100`) on `main`**:
  - `#99`: Opt-in `commonmarkSpec(options?)` (`src/modules/commonmarkSpec.ts` + `src/internal/commonmark/*`) — **resolved & merged** after Pass 1 caught 2 DoS issues (ReDoS in `REGEX_LINK_LABEL` + AST recursion stack overflow), fixed & passed fresh Pass 2 `/verify-simon` `PASS`.
    - `commonmarkSpec()` (default): 100% secure by default (escapes raw HTML, enforces `isSafeUrl()`, enforces CVE-2025-66400 `&` truncation).
    - `commonmarkSpecSafe` (`{ allowRawHtml: true }`): **`646 / 652` (99.1%)**.
    - `commonmarkSpecFull` (`{ allowRawHtml: true, allowAnyScheme: true, allowEntityInfoString: true }`): **`652 / 652` (100.0% across all 26 sections)**.
    - Core Engine: **`957 bytes`** gz (`0` lines changed in `src/engine.ts`); `commonmarkSpec` standalone: `15.21 KB` gz (incl. reused `htmlEntities` table).
  - `#67`: Stateful block-buffered `createMarkdownStream(parser, options?)` (`src/streaming/createMarkdownStream.ts`, `1,010 bytes <= 1,024 bytes` gz) — **verified `PASS` & merged** (`Status: ready-for-review` per `Review: batch`).
  - `#100`: Character-by-character LLM streaming simulation (17 payloads, 6 jarring quirks fixed) + 6 backwards-compatible `incomplete*` options (`incompleteLinks`, `incompleteTables`, `incompleteHeadings`, `incompleteTaskLists`, `incompleteAlerts`, `incompleteSetext`) + durable audit report (`.agents/tracks/tinymarkdown/research/streaming-char-by-char-quirk-audit.md`) — **resolved & merged** (`PASS`).
- **Post-merge full verification on `main`**: `npm run build` PASS, **`59 / 59` test files / `3,846 / 3,846` tests PASS**, `Core Engine: 957 bytes <= 1,024 bytes` PASS, `createMarkdownStream: 1,010 bytes <= 1,024 bytes` PASS, `commonmarkSpecFull: 652 / 652 (100.0%)` PASS.

## Active Queue (Multi-Request Checklist)
- `#1 [Task]` `[x]` Ticket `#99`: Opt-in CommonMark 0.31.2 100% parity module (`commonmarkSpec`) with separate insecure options & `0` core bytes.
- `#2 [Task]` `[x]` Ticket `#67`: Stateful block-buffered stream (`createMarkdownStream`).
- `#3 [Task]` `[x]` Ticket `#100`: Character-by-character LLM streaming simulation audit + configurable partial-tag stripping options.

## Queued Next
- Check in with CEO on: (a) refreshing `README.md` / Website (`index.html`) stats (`npm run docs:stats`) and cutting **`v1.2.0`**, or (b) running the Deferred Cleanup Queue first.

## Pending CEO Decisions
- Ticket `#67` (`Review: batch`) merged to `main` — ready for CEO sign-off (`"Approved"`) if desired before `v1.2.0`.

## Deferred Cleanup Queue
- Remove 5 clean worktrees (`$HOME/work/TinyMarkdown-t97-m1`, `$HOME/work/TinyMarkdown-t98-m2`, `$HOME/work/TinyMarkdown-t99-cm-spec`, `$HOME/work/TinyMarkdown-t67-stream`, `$HOME/work/TinyMarkdown-t100-stream-audit`) and 5 merged local branches (`agent/t97-cm-autolink`, `agent/t98-cm-link-polish`, `agent/t99-commonmark-spec`, `agent/t67-markdown-stream`, `agent/t100-stream-audit`).
- *(4 older unmerged local-only branches remain untouched: `agent/t49-html-entities`, `agent/t54-docs-stats`, `agent/t55-gh-pages`, `agent/t56-npm-prep`.)*

## Rolling Handoff Note
- 2026-12-23: Verified and merged `#99` (`commonmarkSpec` 100% CommonMark 0.31.2 parity at `0` core bytes), `#67` (`createMarkdownStream`, `1,010 bytes` gz), and `#100` (17-payload char-by-char LLM streaming audit + 6 configurable `incomplete*` options) onto `main`. Full suite `59/59` files (`3,846/3,846` tests) green. Ready for `v1.2.0` prep.
