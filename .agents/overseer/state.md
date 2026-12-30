# TinyMarkdown — Overseer State

- **Budget mode**: `plenty`
- **Budget telemetry command**: `none`
- **Last updated**: 2026-12-30

## Current Strategic Focus
- **Full Security Audit & Autonomous Patch Wave (2026-12-30)**: Completed 3-stage read-only audit (`10` confirmed findings `VULN-001`–`VULN-010`, `0` default-config XSS, `1` dev-only `vite` CVE `D-01`, `13` defense-in-depth items). Private report saved in `SimonEast/.agents/security-audits/tinymarkdown/2026-12-30-full-security-audit.md`. Now executing 3 parallel `Review: auto` fix tickets (`#107`, `#108`, `#109`) before updating `docs/SECURITY.md` (`SEC-26`) and prepping `v1.2.1`.
- **`v1.2.0` live on npm & GitHub Releases**: Published at `tinymkdown@1.2.0`, post-publish ESM+CJS smoke check passed in a clean temp project, and GitHub Release `v1.2.0` created.
- **Completed on `main`**:
  - `#106`: Demo-only KaTeX math rendering (`trust: false`), Light & Dark `<dl>`/`<dt>`/`<dd>` styling, and editable `#stream-raw-input` streaming textarea for live auto-heal testing — **resolved**
  - `#105`: Streaming demo polish (~10% slower, 30% taller, auto-scroll), jargon cleanup per `/docs` tone, static SVG badge & cookie bump (`tinymd_modules_v2`) so all default Playground syntax renders cleanly — **resolved**
  - `#104`: Showcase website updated with LLM/chat streaming in hero, comparison table, and interactive animated live streaming demo (`createMarkdownStream` + `completePartialMarkdown`) + headless UI test (`9bc66a9`) — **resolved**
  - `#103`: Permanent `prepublishOnly` build-before-test reorder (`package.json`, `docs/RELEASE.md`) + stale `dist/` mtime auto-rebuild in `src/tests/package-exports.test.ts` (`abbef29`) — **resolved**
  - `#102`: All **22 GitHub Code Scanning alerts** resolved (`0` open alerts) — **resolved**
  - `#67`: Stateful block-buffered `createMarkdownStream` (`1,010 bytes <= 1,024 bytes` gz) — **resolved**
  - `#99`: Opt-in `commonmarkSpec(options?)` (`652/652` = 100.0% CommonMark 0.31.2, `646/652` = 99.1% safe, `0` core bytes) — **resolved**
  - `#100`: 17-payload char-by-char LLM streaming audit + 6 configurable `incomplete*` options — **resolved**
  - `#97`, `#98`: CommonMark M1 + M2 (`commonmarkFull` `614/652`, 94.2%) — **resolved**
  - `#92`–`#96`: VitePress parity & Option 1 preset naming — **resolved**

## Active Queue (Multi-Request Checklist)
- `#1 [Task]` `[x]` Full read-only `/security-audit-simon --full` across TinyMarkdown (report saved privately in `SimonEast/.agents/security-audits/tinymarkdown/2026-12-30-full-security-audit.md`).
- `#2 [Task]` `[x]` Ticket `#107`: Streaming DoS (`VULN-001`) & CommonMark Spec hardening (`VULN-002`–`VULN-004`, `VULN-009`, `B-03`) — verified `PASS`, merged to `main`.
- `#3 [Task]` `[x]` Ticket `#108`: Plugin URL validation (`VULN-005`), link policy (`VULN-006`), heading IDs (`VULN-007`), reference links (`VULN-008`), plus `C-05` & `D-05` — verified `PASS`, merged to `main`.
- `#4 [Task]` `[x]` Ticket `#109`: Demo cookie safety (`VULN-010`), pipeline DOM hardening (`D-04`), KaTeX `maxSize` (`D-07a`), & dev `vite` upgrade (`D-01`) — verified `PASS`, merged to `main`.
- `#5 [Task]` `[x]` Focused Server-Side Security Audit: Confirmed 3 additional server-side DoS/OOM findings (`VULN-011` `abbreviations` 606x amplification, `VULN-012` `referenceLinks`/`commonmarkSpec` 316x amplification, `VULN-013` `commonmarkSpec` nested-list O(N²) CPU).
- `#6 [Task]` `[/]` Ticket `#110`: Patch server-side findings (`VULN-011`, `VULN-012`, `VULN-013`) and document Server-Side vs. Client-Side Threat Model + `SEC-26` in `docs/SECURITY.md`.
- `#7 [Task]` `[ ]` Post-merge closeout: Update `Fix note`s in private audit report, run full gates, push `TinyMarkdown` & `.agents`, and report to CEO with `v1.2.1` release readiness.
- `#8 [Task]` `[ ]` Full `/retro-simon` of the end-to-end audit & remediation process (workflow depth, chunking, logs/checklists, shortcuts, vague/conflicting skill rules, compaction info loss) + `/adaptive-skill` improvement proposals.

## Queued Next (Reminders for CEO)
- **Patch Release (`v1.2.1`)**: Cut prompt npm patch release once `#107`–`#109` land on `main` so npm users receive the streaming DoS & opt-in security fixes.
- **Backlog (`#101`)**: Expose optional `sourcepos` offsets on `commonmarkSpec` to power the future standalone Markdown prose-vs-code search/replace CLI (`mdgrep`).

## Pending CEO Decisions
- None.

## Deferred Cleanup Queue
- Remove 10 clean worktrees (`$HOME/work/TinyMarkdown-t97-m1`, `-t98-m2`, `-t99-cm-spec`, `-t67-stream`, `-t100-stream-audit`, `-t102-code-scanning`, `-t103-prepublish`, `-t104-streaming-site`, `-t105-site-polish`, `-t106-demo-polish`) and 10 merged local branches (`agent/t97-cm-autolink`, `agent/t98-cm-link-polish`, `agent/t99-commonmark-spec`, `agent/t67-markdown-stream`, `agent/t100-stream-audit`, `agent/t102-code-scanning`, `agent/t103-prepublish`, `agent/t104-streaming-site`, `agent/t105-site-polish`, `agent/t106-demo-polish`).
- *(4 older unmerged local-only branches remain untouched: `agent/t49-html-entities`, `agent/t54-docs-stats`, `agent/t55-gh-pages`, `agent/t56-npm-prep`.)*

## Rolling Handoff Note
- 2026-12-30: Completed full read-only security audit (`10` confirmed findings, `0` default-config XSS, `1` dev-only `vite` CVE). Created non-overlapping `Review: auto` fix tickets `#107`, `#108`, `#109` and dispatching parallel implementers in isolated worktrees.
