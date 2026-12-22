# TinyMarkdown — Overseer State

- **Budget mode**: `plenty`
- **Budget telemetry command**: `none`
- **Last updated**: 2026-12-22

## Current Strategic Focus
- **Completed CommonMark 0.31.2 M1 + M2 (`#97`, `#98`) & Multi-Pass Sentinel Architecture Research on `main`**:
  - `#97` (M1): Aligned `autolink({ emails: true, bareUrls: false })` on `commonmark` & `commonmarkFull` (`0 bytes`, `+6` tests) — **resolved & merged**
  - `#98` (M2): RFC 3986 destination percent-encoding (`+8`), parenthesized `(title)` (`+1`), nested bracket depth (`+1`), backslash-preserving ref label match (`+1`), updated `baseline.json` & documented all 38 remaining failures — **resolved & merged**
  - Conformance now: `commonmarkFull === fullCommonMark === 614/652` (**94.2%**), `commonmark === 602/652` (**92.3%**), `fullSafe === 498/652` (**76.4%**), `standard === 447/652` (**68.6%**), Core Engine **`957 bytes`** gz (**0 bytes** delta).
  - Research saved: `.agents/tracks/tinymarkdown/research/commonmark-multipass-sentinel-architecture.md` (Design B via `context.raw` at Phase-2 priority `1` can reach `646/652` secure / `652/652` with opt-in security relaxation at `0` core bytes).
- **Previous completed wave**: VitePress parity & Option 1 preset naming (`#92`–`#96`).
- **`#67` (`createMarkdownStream`)** remains `Status: ready` (`Target: v1.2`).

## Active Queue (Multi-Request Checklist)
- `#1 [Task]` `[x]` M1 (`#97`): Align `autolink` options in CommonMark presets.
- `#2 [Task]` `[x]` M2 (`#98`): High-ROI CommonMark link polish + document all 38 remaining items.
- `#3 [Research]` `[x]` Investigate multi-pass / sentinel-marker opt-in CommonMark architecture + opt-in security relaxation.

## Queued Next
- Check in with CEO on: (a) cutting **`v1.2.0`** now, (b) tackling `#67` (`createMarkdownStream`), or (c) optional zero-core-byte follow-up wave (G+D `+6` to `95.1%`, opt-in `commonmarkSpec` Design B to `99.1%`, or opt-in trusted-only flags for Cluster C to `100%`).

## Pending CEO Decisions
- None.

## Deferred Cleanup Queue
- Remove 2 clean worktrees (`$HOME/work/TinyMarkdown-t97-m1`, `$HOME/work/TinyMarkdown-t98-m2`) and 2 merged local branches (`agent/t97-cm-autolink`, `agent/t98-cm-link-polish`).
- *(4 older unmerged local-only branches remain untouched: `agent/t49-html-entities`, `agent/t54-docs-stats`, `agent/t55-gh-pages`, `agent/t56-npm-prep`.)*

## Rolling Handoff Note
- 2026-12-22: Verified and merged `#97` (M1) and `#98` (M2) onto `main` (`614/652` = `94.2%`, `957 bytes` core unchanged). Saved multi-pass sentinel architecture research (`context.raw` Design B enables up to `646/652` secure / `652/652` opt-in at `0` core bytes).
