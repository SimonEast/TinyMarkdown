# TinyMarkdown — Overseer State

- **Budget mode**: `plenty`
- **Budget telemetry command**: `none`
- **Last updated**: 2026-12-30

## Current Strategic Focus
- **`v1.2.1` live on npm & GitHub Releases**: Published at `tinymkdown@1.2.1`, clean-temp-dir ESM + CJS smoke check (`.`, `./presets`, `./streaming`) passed, and GitHub Release `v1.2.1` created. Ships all **13 confirmed client-side + server-side security fixes** (`VULN-001`–`VULN-013`, `SEC-26`), dev-only `vite` upgrade (`GHSA-p4f5-76q4-ffq7`), and `#103`–`#106` build/demo updates.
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
- `#6 [Task]` `[x]` Ticket `#110`: Patch server-side findings (`VULN-011`, `VULN-012`, `VULN-013`) and document Server-Side vs. Client-Side Threat Model + `SEC-26` in `docs/SECURITY.md` — verified `PASS`, merged to `main`.
- `#7 [Task]` `[x]` Post-merge closeout: Private audit report updated, full post-merge gates passing, pushed to `main` & `.agents`.
- `#8 [Task]` `[x]` Full `/retro-simon` of the end-to-end audit & remediation process + `/adaptive-skill` improvement proposals delivered to CEO.

## Queued Next (Reminders for CEO)
- **Advisory / Deprecation Process (CEO reminder):** Clarify the process for alerting npm users to vulnerable older versions (GitHub Security Advisories / GHSA, `npm deprecate`, and when to trigger `security-reporting`).
- **Backlog (`#101`)**: Expose optional `sourcepos` offsets on `commonmarkSpec` to power the future standalone Markdown prose-vs-code search/replace CLI (`mdgrep`).

## Pending CEO Decisions
- None.

## Deferred Cleanup Queue
- Remove 14 clean worktrees (`$HOME/work/TinyMarkdown-t97-m1`, `-t98-m2`, `-t99-cm-spec`, `-t67-stream`, `-t100-stream-audit`, `-t102-code-scanning`, `-t103-prepublish`, `-t104-streaming-site`, `-t105-site-polish`, `-t106-demo-polish`, `-t107-sec-stream-cm`, `-t108-sec-plugins`, `-t109-sec-demo-vite`, `-t110-sec-server`) and 14 merged local branches (`agent/t97-cm-autolink`, `agent/t98-cm-link-polish`, `agent/t99-commonmark-spec`, `agent/t67-markdown-stream`, `agent/t100-stream-audit`, `agent/t102-code-scanning`, `agent/t103-prepublish`, `agent/t104-streaming-site`, `agent/t105-site-polish`, `agent/t106-demo-polish`, `agent/t107-sec-stream-cm`, `agent/t108-sec-plugins`, `agent/t109-sec-demo-vite`, `agent/t110-sec-server`).
- *(4 older unmerged local-only branches remain untouched: `agent/t49-html-entities`, `agent/t54-docs-stats`, `agent/t55-gh-pages`, `agent/t56-npm-prep`.)*

## Rolling Handoff Note
- 2026-12-30: `tinymkdown@1.2.1` is live on npm (clean ESM + CJS smoke check passed across `.`, `./presets`, `./streaming`) and GitHub Release `v1.2.1` is published (`5569e9f`). All 13 confirmed client-side & server-side security findings (`VULN-001`–`VULN-013`, `SEC-26`) are patched and verified (`61/61` test files, `3,943/3,943` tests, `652/652` CommonMark 0.31.2, Core `957 bytes` gz, `createMarkdownStream` `1,008 bytes` gz, `0` npm audit vulnerabilities). Next queued item is Backlog `#101` (`sourcepos` on `commonmarkSpec`).
