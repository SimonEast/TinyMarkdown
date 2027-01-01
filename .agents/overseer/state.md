# TinyMarkdown — Overseer State

- **Budget mode**: `plenty`
- **Budget telemetry command**: `none`
- **Last updated**: 2027-01-01

## Current Strategic Focus
- **Targeting `v2.0.0` on `main`** (`v1.2.1` currently live on npm & GitHub Releases): Landed Ticket `#111` (dual-callable zero-arg factory plugins, `breaks: true` on `brs` & `commonmarkSpec`, `id`-based last-plugin-wins preset overrides, dropped bare single-`Hook` input, `v2.0.0` migration guide in `CHANGELOG.md`).
- **Completed on `main`**:
  - `#131`: Deployed AI-friendly Markdown docs (`dist-site/llms.txt`, `dist-site/docs/llms.txt`, `dist-site/docs/llms-full.txt`, 25 per-page `.md` twins) via zero-dependency `scripts/build-llms.mjs` expanding all 16 embedded Vue widgets at build time, `transformHead` `<link rel="describedby">` / `<link rel="alternate" type="text/markdown">` tags, `docs:check` guard, and 18 unit tests (`64/64` files, `4,069/4,069` tests, Core `982 bytes` gz) — **resolved**
  - `#132`: Revised `docs/learn/html-entities.md` for clarity (clear top `If X → Y / If not → Z` TL;DR, explicit **Markdown input** / **HTML source** / **Browser displays** labels on all examples, concrete security rationale for encoding every `&`, and custom subset guidance) — **resolved**
  - `#133`: Logged backlog ticket (`Status: open`) for configurable small custom HTML entity subset support (`htmlEntitiesLite` currently uses a fixed 80-entity table)
  - `#130`: Homepage hero **Read the Docs** CTA + mobile (`<= 960px`) top-bar `Docs` link + footer `./docs/` fix + headless desktop/mobile UI test + upgraded dev-only `vitepress` `1.6.4` → `2.0.0-alpha.21` (`0` npm audit vulnerabilities, `63/63` files, `4,051/4,051` tests, Core `982 bytes` gz) — **resolved**
  - `#129`: Pre-`v2.0.0` delta security audit (`v1.2.1..ad7ae8f`) & hardening — `0` XSS vulnerabilities; fixed `VULN-014` ($O(N)$ trailing-HR precomputation in `src/modules/lists.ts`), `CAND-A-01` (`\u001A` strip in `src/internal/commonmark/render.ts`), `C-01` (`allowAnyScheme` check in `example-engine.ts`), `C-02` (least-privilege `deploy-pages.yml` permissions), `D-02` (dev-only `ws@8.23.4`), plus `SEC-27` in `docs/SECURITY.md` (`63/63` files, `4,050/4,050` tests, Core **`982 bytes`** gz, merge `5d3ef16`) — **resolved**
  - `#119`–`#128`: Complete **25-page VitePress Docs site** mounted at `/TinyMarkdown/docs/` (scaffolding + CI, `<LiveMarkdownExample>` / `<LiveStreamExample>` components + 32 unit tests, 3 Quick Starts, 8 Learn pages incl. HTML Entities & Security/Threat Models, 8 Use-Case Guides, 5 hand-written Reference pages covering `60/60` runtime exports, generalized bundle-size sweep, legacy `MODULES.md`/`PRESETS.md`/`RECIPES.md` migration, `scripts/check-docs.mjs` CI gate, plus full 3-persona clean-room `/ux-research` audit & fixes in `#126`–`#128`; `63/63` files, `4,045/4,045` tests, Core **`982 bytes`** gz) — **resolved** (merged `--no-ff` into `main` on 2027-01-01)
  - `#118`: Playground **"Show Code"** tab (`demo/code-snippet.ts`, `index.html`, `demo/app.ts`, `demo/styles.css`) with dynamic JS/TS parsing snippet, Copy button, Light/Dark styling, and commented option defaults across all 17 configurable factory modules (`62/62` files, `4,013/4,013` tests, Core **`982 bytes`** gz) — **resolved**
  - `#117`: `/codebase-cleanup --auto` — removed 21 clean merged worktrees & local branches, deleted unused `renderHtml`/`renderInlines`/`renderBlock` (`-267` lines in `src/internal/commonmark/render.ts`), fixed `countTestFiles()` (`60` → `61`) + added 3 regression tests, synced all 45 `docs/MODULES.md` sizes (`0` mismatches), removed legacy v1.1 alias note from `index.html` (`3,999/3,999` tests) — **resolved**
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
- **`v2.0.0` release prep** (ready whenever CEO gives the green light; `package.json` still `1.2.1`).
- **VitePress 2 alpha watch:** Watch `vitepress@2.0.0-alpha.21` (dev-only) for any build, search, or routing quirks; revert to `1.6.4` if unstable.
- **Advisory / Deprecation Process (CEO reminder):** Clarify the process for alerting npm users to vulnerable older versions (GitHub Security Advisories / GHSA, `npm deprecate`, and when to trigger `security-reporting`).
- **Backlog (`#133`, `#101`)**: Configurable small custom HTML entity subset (`#133`); optional `sourcepos` offsets on `commonmarkSpec` for future standalone `mdgrep` CLI (`#101`).

## Pending CEO Decisions
- None.

## Deferred Cleanup Queue
- Remove 6 clean merged worktrees (`$HOME/work/TinyMarkdown-t118-show-code-tab`, `$HOME/work/TinyMarkdown-docs-vitepress-guide`, `$HOME/work/TinyMarkdown-t129-v2-security`, `$HOME/work/TinyMarkdown-t130-hero-docs-vp2`, `$HOME/work/TinyMarkdown-t131-ai-docs-llms-txt`, `$HOME/work/TinyMarkdown-t132-html-entities-docs`) and 6 merged local branches (`agent/t118-show-code-tab`, `docs/vitepress-guide`, `agent/t129-v2-security`, `agent/t130-hero-docs-vp2`, `agent/t131-ai-docs-llms-txt`, `agent/t132-html-entities-docs`), plus optional remote branch delete `origin/docs/vitepress-guide`.
- *(4 older unmerged local-only branches remain untouched: `agent/t49-html-entities`, `agent/t54-docs-stats`, `agent/t55-gh-pages`, `agent/t56-npm-prep`.)*

## Rolling Handoff Note
- 2027-01-01: Merged `#131` (AI-friendly Markdown docs + `llms.txt`, `64/64` files, `4,069/4,069` tests, Core `982 bytes` gz), `#132` (`docs/learn/html-entities.md` clarity rewrite), and logged `#133` (custom small HTML entity subset backlog); updated `vitepress-docs` skill in `.agents`. Ready for `v2.0.0` release prep or `#133`.
