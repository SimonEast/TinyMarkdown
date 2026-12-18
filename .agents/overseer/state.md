# TinyMarkdown — Overseer State

- **Budget mode**: `plenty`
- **Budget telemetry command**: `none`
- **Last updated**: 2026-12-18

## Current Strategic Focus
- **`main` (`v1.0.1` at `486caaa`, tag `v1.0.1`)**: `tinymkdown@1.0.0` live on npm; `v1.0.1` README/docs patch ready for local publish.
- **`v1.1` (pushed, all Wave 1 + Wave 2 tickets merged & verified `PASS`)**:
  - `52/52` test files, **`3,530/3,530` tests passing** (`96.20%` V8 branch coverage pre-Wave-2, Core Engine **`912 bytes` gzipped** `<= 1,024 bytes`).
  - Wave 1 (`#85`–`#88`) and Wave 2 (`#83`, `#84`, `#89`) all passed fresh `/verify-simon` audits and are merged via `--no-ff`.
  - Both read-only security audits complete: `.scratch/tinymarkdown/research/v1.1-security-and-hardening-audit.md` and `.scratch/tinymarkdown/research/cve-coverage-audit.md`.

## Active Queue (Multi-Request Checklist)
- `#1 [Audit + Fix]` `[x]` `markdown-it` demo parity audit + fixes (`#85` & `#86` verified `PASS` and merged to `v1.1`)
- `#2 [Research + Fix]` `[x]` Streaming trailing-character glitches audit + `stripTrailing`/`mark`/`math` fixes (`#87` verified `PASS` and merged to `v1.1`)
- `#3 [Task]` `[x]` Expand default web demo examples (`#83` verified `PASS` and merged to `v1.1`)
- `#4 [Task]` `[x]` Write comprehensive user docs (`docs/MODULES.md` + linked `docs/PRESETS.md` + LLM partial-Markdown cleanup mention in `README.md` & `index.html`) (`#84` verified `PASS` and merged to `v1.1`)
- `#5 [Audit + Fix]` `[x]` V8 branch coverage audit + P0/P1 tests & 4 dead-branch prunes (`#88` verified `PASS` and merged to `v1.1`)
- `#6 [Task]` `[x]` Auto-update website version from `package.json` + add GitHub Security Policy header to `docs/SECURITY.md` + dedup `htmlEntities` key (`#89` verified `PASS` and merged to `v1.1`)
- `#7 [Audit]` `[x]` Defensive security & CVE coverage audits complete (`v1.1-security-and-hardening-audit.md` + `cve-coverage-audit.md`). Fix tickets not yet queued — awaiting CEO green light on `V11-01`–`V11-04`, CVE regression tests, and optional `safeOutput` plugin.
- `#8 [Q]` `[x]` Open ticket check complete (16 open/claimed/ready items surfaced below for CEO triage).
- `#9 [Q]` `[x]` `v1.1` release readiness gap check complete (gaps surfaced below).
- `#10 [Task]` `[ ]` Merge `v1.1` into `main` (waiting on CEO call whether to fix `V11-01`/`V11-02`/`V11-04` first, include/defer `#67`, and bump `package.json`/`CHANGELOG.md`).

## Pending CEO Decisions
1. Green-light security hardening fixes (`V11-01` High tabnabbing in `attrs`, `V11-02` Medium tabnabbing in `markdownInHtml`, `V11-04` Low `abbreviations` + `alerts` stripping `class`/`isRaw`) + CVE regression tests in `cross-library-security.test.ts` + optional `safeOutput` plugin (including opt-in `rel="nofollow"`).
2. Decide `v1.1` scope: ship `#67` (`createMarkdownStream`, Streaming Phase 2) in `v1.1` or defer to `v1.2`?
3. Confirm closing out already-merged `#66`, `#68`–`#79` (`Status: claimed` → `resolved`) and `#65` (`ready-for-review` → `resolved`), and confirm merging `v1.1` into `main` (bringing live dev back to `main`).

## Deferred Cleanup Queue
- Delete merged remote branch `agent/t53-red-team-fixes` (`git push origin --delete agent/t53-red-team-fixes`), merged local `agent/*` branches, and old worktrees (`TinyMarkdown-t85-*`, `t86-*`, `t87-*`, `t88-*`, `t83-*`, `t84-*`, `t89-*`) in one future batch cleanup.

## Rolling Handoff Note
- All Wave 1 (`#85`–`#88`) and Wave 2 (`#83`, `#84`, `#89`) tickets are verified `PASS`, merged onto `v1.1`, and pushed with both security audit reports. Ready for CEO decision on `V11-01`–`V11-04` fixes, `#67` (include vs defer), and merging `v1.1` into `main`.
