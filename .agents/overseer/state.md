# TinyMarkdown — Overseer State

- **Budget mode**: `plenty`
- **Budget telemetry command**: `none`
- **Last updated**: 2026-12-31

## Current Strategic Focus
- **Targeting `v2.0.0` on `main`** (`v1.2.1` currently live on npm & GitHub Releases): Landed Ticket `#111` (dual-callable zero-arg factory plugins, `breaks: true` on `brs` & `commonmarkSpec`, `id`-based last-plugin-wins preset overrides, dropped bare single-`Hook` input, `v2.0.0` migration guide in `CHANGELOG.md`).
- **Completed on `main`**:
  - `#116`: Website (`index.html`, `demo/showcase.ts`), `README.md`, `docs/PRESETS.md`, `docs/MODULES.md`, and `scripts/dump-docs-stats.mjs` refreshed (7 presets, `100%` opt-in hero/table, 2-bar `commonmarkSpec` stats panel framing `99.1%` as intentional XSS-safe default, composable Quickstart, `parsePresetMemberships` comma fix, `3,996/3,996` tests) — **resolved**
  - `#115`: Composable `commonmarkSpec` IR output (real `IRTuple[]` + stashed inline HTML/escapes, `frontmatter` coordination via `FRONTMATTER_BODY_KEY`, warn-once on incompatible core plugins, `652/652` = `100.0%` & `646/652` = `99.1%`, Core **`982 bytes`** gz, `3,996/3,996` tests) — **resolved**
  - `#114`: Modular robustness upgrades — container blocks (fences, blockquotes, `<hr>`, headings) inside list items & innermost-first balanced nested links (`commonmark` + `htmlEntities` `614/652` → **`622/652`** = **`95.4%`**, `3,973/3,973` tests, Core **`974 bytes`** gz) — **resolved**
  - `#113`: Dropped redundant `commonmarkFull` preset (`Presets` `32.18 KB` → **`24.14 KB`** gz, `-25.0%`) and decoupled `htmlEntities` from `commonmarkSpec` via `ENTITY_DECODER_KEY` (`commonmarkSpec` `15.86 KB` → **`8.48 KB`** gz, `-46.5%`; `tinyMarkdown(commonmarkSpec, htmlEntities)` = `652/652` = `100.0%`) — **resolved**
  - `#112`: Readable Core Engine gzip optimization (`1,016 bytes` → **`974 bytes`** min+gz, `-42 bytes`, `50 bytes` headroom under `1,024 bytes`, `3,961/3,961` tests) — **resolved**
  - `#111`: Dual-callable zero-arg factory plugins, `brs({ breaks?: boolean })` & `commonmarkSpec({ breaks?: boolean })`, `id`-based last-plugin-wins preset overrides across all 18 configurable modules, dropped bare `Hook` input (`3,961/3,961` tests) — **resolved**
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
- `#9 [Task]` `[x]` Full `/retro-simon` of all friction across the `#111`–`#116` wave (plus `/adaptive-skill` proposals) recorded in `.agents/overseer/friction.md` and delivered to CEO.

## Queued Next (Reminders for CEO)
- **`v2.0.0` release prep** (plus optional quick pre-release cleanup: remove unused `renderHtml` in `src/internal/commonmark/render.ts`, fix `countTestFiles()` in `scripts/dump-docs-stats.mjs` from `60` → `61`, and run `/codebase-cleanup` on the 20 merged worktrees).
- **Advisory / Deprecation Process (CEO reminder):** Clarify the process for alerting npm users to vulnerable older versions (GitHub Security Advisories / GHSA, `npm deprecate`, and when to trigger `security-reporting`).
- **Backlog (`#101`)**: Expose optional `sourcepos` offsets on `commonmarkSpec` to power the future standalone Markdown prose-vs-code search/replace CLI (`mdgrep`).

## Pending CEO Decisions
- None.

## Deferred Cleanup Queue
- Remove 20 clean worktrees (`$HOME/work/TinyMarkdown-t97-m1`, `-t98-m2`, `-t99-cm-spec`, `-t67-stream`, `-t100-stream-audit`, `-t102-code-scanning`, `-t103-prepublish`, `-t104-streaming-site`, `-t105-site-polish`, `-t106-demo-polish`, `-t107-sec-stream-cm`, `-t108-sec-plugins`, `-t109-sec-demo-vite`, `-t110-sec-server`, `-t111-dual-plugins`, `-t112-core-opt`, `-t113-cm-cleanup`, `-t114-modular-robustness`, `-t115-cm-spec-ir`, `-t116-website-cm-copy`) and 20 merged local branches (`agent/t97-cm-autolink`, `agent/t98-cm-link-polish`, `agent/t99-commonmark-spec`, `agent/t67-markdown-stream`, `agent/t100-stream-audit`, `agent/t102-code-scanning`, `agent/t103-prepublish`, `agent/t104-streaming-site`, `agent/t105-site-polish`, `agent/t106-demo-polish`, `agent/t107-sec-stream-cm`, `agent/t108-sec-plugins`, `agent/t109-sec-demo-vite`, `agent/t110-sec-server`, `agent/t111-dual-plugins`, `agent/t112-core-opt`, `agent/t113-cm-cleanup`, `agent/t114-modular-robustness`, `agent/t115-cm-spec-ir`, `agent/t116-website-cm-copy`).
- *(4 older unmerged local-only branches remain untouched: `agent/t49-html-entities`, `agent/t54-docs-stats`, `agent/t55-gh-pages`, `agent/t56-npm-prep`.)*

## Rolling Handoff Note
- 2026-12-31: Completed full `#111`–`#116` wave on `main` (Core **`982 bytes`** gz, `createMarkdownStream` **`1,008 bytes`** gz, Presets **`25.16 KB`** gz, Full **`50.72 KB`** gz, `652/652` = `100.0%` & `646/652` = `99.1%` CommonMark 0.31.2, `61/61` files, `3,996/3,996` tests). Friction retro logged in `.agents/overseer/friction.md`. Next up: optional quick cleanup (drop unused `renderHtml`, fix `countTestFiles()`, `/codebase-cleanup`) or `v2.0.0` release prep.
