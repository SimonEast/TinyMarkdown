# Ticket #71: GitHub / Obsidian Callout Alerts (`alerts` module)

- **Status:** resolved
- **Type:** feature
- **Target:** v1.1
- **Priority:** medium
- **Review:** batch
- **Created:** 2026-12-17

## Executive Summary + Action Steps
Implement a strictly opt-in `alerts(options?)` plugin module (`src/modules/alerts.ts`) supporting GitHub / Obsidian callout alert syntax (`> [!NOTE]`, `> [!TIP]`, `> [!IMPORTANT]`, `> [!WARNING]`, `> [!CAUTION]`) with zero changes to `src/engine.ts` (preserving the 912-byte Core Engine budget).

Action steps:
1. Author `src/modules/alerts.ts` with `alerts(options?: AlertsOptions)` factory, strict `[a-z0-9-]+` allowlist validation for `types` and `classPrefix`, HTML-escaped custom/default titles, linear O(N) iterative stack transformation of matching `blockquote` IR containers, and mandatory `Supported syntax` + `Not supported` JSDoc.
2. Export `alerts` and `AlertsOptions` from `src/index.ts` (strictly opt-in; excluded from `basicPreset` and `standardPreset`) and register in `demo/modules-registry.ts`.
3. Write comprehensive unit, blockquote-coexistence, fenced code-block exclusion, XSS security, and ReDoS (`< 150ms`) tests in `src/modules/tests/alerts.test.ts` and verify coverage.
4. Run `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage`, `npm run build`, and `npm run size:check`.
5. Commit cleanly on `agent/v1.1-t71-alerts` and hand verification back to Overseer.

## Acceptance Criteria
- [x] `src/engine.ts` is untouched and Core Engine remains within budget (`912 bytes` gzip).
- [x] `alerts(options?)` supports default types `note`, `tip`, `important`, `warning`, `caution` (case-insensitive `[!NOTE]` / `[!note]`), plus configurable `types`, `classPrefix` (default `'markdown-alert'`), and `titles`.
- [x] Output matches GitHub's HTML convention: `<div class="markdown-alert markdown-alert-note">\n<p class="markdown-alert-title">Note</p>\n<p>...</p>\n</div>`.
- [x] Works alongside `blockquotes` (regular `> quote` blockquotes remain untouched; nested blockquotes and nested alerts render accurately; fenced code blocks containing `> [!NOTE]` are never converted; fenced code blocks inside alerts still render as `<pre><code>`).
- [x] Supports multi-paragraph alert bodies, inline formatting inside alert bodies, and optional custom titles on the marker line (`> [!TIP] Pro Tip`), safely HTML-escaped.
- [x] Security: strict `/^[a-z0-9-]+$/` validation on `types` and `classPrefix`, `Map`/`Set` lookups (zero prototype pollution), HTML-escaped + stashed titles (`isRaw: true`), linear O(N) scanning with zero ReDoS (`< 150ms` adversarial budget).
- [x] Exported from `src/index.ts` (opt-in only, NOT in `basicPreset` or `standardPreset`) and registered in `demo/modules-registry.ts`.
- [x] Top-level JSDoc includes mandatory `Supported syntax` and `Not supported` lists.
- [x] `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage`, `npm run build`, and `npm run size:check` all pass.

## Changes made [2026-12-17]
- **Implemented `src/modules/alerts.ts`** (`1,322 bytes` minified / `773 bytes` gzip standalone; zero changes to `src/engine.ts`):
  - Added `alerts(options?: AlertsOptions)` factory with block hook at priority `28.5` (after `blockquotes` at `25` and post-blockquote `codeBlocks` at `28`, and before `headings` at `30`, `hr` at `35`, `tables` at `40`, and `lists` at `50` so inner blocks and fenced code blocks inside alerts parse cleanly).
  - Enforced strict `/^[a-z0-9-]+$/` allowlist validation on `classPrefix` (falling back to `'markdown-alert'`) and normalized `types` stored in a `Set<string>`, plus a prototype-safe `Map<string, string>` for `options.titles`.
  - HTML-escaped, sentinel-stripped (`\u001A`), and stashed alert titles with `isRaw: true` so custom marker-line titles (`> [!TIP] Pro Tip`) cannot inject HTML/XSS (even with `htmlWhitelist`/`htmlUnrestricted`) or be mutated by downstream block/inline hooks (`#`, `-`, `---`, `*`).
  - Used an explicit iterative `isAlertStack: boolean[]` for linear O(N) scanning across arbitrarily nested blockquotes and alerts with zero recursion and strictly anchored `ALERT_MARKER_REGEX` (zero ReDoS).
  - Included mandatory `Supported syntax` and `Not supported` JSDoc lists.
- **Exports & Demo Registration (`src/index.ts`, `demo/modules-registry.ts`, `demo/build-stats.json`)**:
  - Exported `alerts` and `type AlertsOptions` from `src/index.ts` (strictly opt-in; untouched presets).
  - Registered `alerts` in `demo/modules-registry.ts` (`FACTORY_MODULES`, `FRIENDLY_NAMES`, `MODULE_DESCRIPTIONS`) and refreshed `demo/build-stats.json` via `npm run size`.
- **Tests (`src/modules/tests/alerts.test.ts`)**:
  - Added 50 tests covering all 5 default types, case-insensitivity, whitespace/title-only/blank-line layouts, multi-paragraph bodies, inner lists/fenced code blocks/inline formatting, custom `types`/`classPrefix`/`titles`, blockquote coexistence and nesting, plugin registration order independence, fenced code-block exclusion, opt-in preset exclusion, XSS/prototype/sentinel hardening, and `< 150ms` ReDoS/DoS benchmarks.
  - Achieved **100% Statements, 100% Branch, 100% Functions, 100% Lines** coverage on `src/modules/alerts.ts`.

## Steps to verify
1. Run `export PATH="$HOME/.local/node22/bin:$HOME/.local/bin:$PATH" && npm run typecheck && npx vitest run --no-color && npm run test:coverage && npm run build && npm run size:check`:
   - Confirm `npm run typecheck` exits `0`.
   - Confirm all 36 Vitest suites (`2,315` tests, including 50 in `src/modules/tests/alerts.test.ts`) pass with `100%` Stmts/Branch/Funcs/Lines coverage on `src/modules/alerts.ts`.
   - Confirm `npm run size:check` reports Core Engine `912 B` gzip (`<= 1024 B`, PASS) and `git diff src/engine.ts` is empty.
2. In the demo playground (`npm run dev`), enable **Blockquotes** + **Alerts (Callouts)** and verify:
   - `> [!NOTE]\n> Helpful info` renders `<div class="markdown-alert markdown-alert-note"><p class="markdown-alert-title">Note</p><p>Helpful info</p></div>`.
   - `> [!TIP] Custom Title\n> Body with **bold**` renders custom title + formatted body.
   - Regular `> Plain quote` stays `<blockquote>` and ```` ```md\n> [!NOTE]\n``` ```` stays `<pre><code>`.
   - `> [!NOTE] <script>alert(1)</script>\n> Body` renders escaped text with zero script execution.

## Verification brake
*(Delegated to Overseer for fresh `/verify-simon` subagent)*

## Code improvement opportunities
- **README & Website stats sync**: Per `AGENTS.md`, update `README.md` module list and queue an `index.html` stats refresh in `.agents/overseer/state.md` once Ticket `#71` is verified and merged into `v1.1`.
- **Optional foldable callouts (`[!NOTE]+` / `[!NOTE]-`)**: Could be added in a future v1.x enhancement using `<details>`/`<summary>` if Obsidian-style collapsible callouts are requested.

## Completion checklist (do not skip)
- [x] Ticket file `.scratch/tinymarkdown/issues/71-github-alerts-module.md` created with all required sections
- [x] `src/modules/alerts.ts` implemented with `Supported syntax` + `Not supported` JSDoc and zero changes to `src/engine.ts`
- [x] `alerts` and `AlertsOptions` exported from `src/index.ts` (opt-in only) and registered in `demo/modules-registry.ts`
- [x] Unit, blockquote-coexistence, code-block exclusion, XSS security, and ReDoS tests written in `src/modules/tests/alerts.test.ts`
- [x] `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage`, `npm run build`, and `npm run size:check` all pass
- [x] Clean commit on `agent/v1.1-t71-alerts` (unpushed, verification delegated to Overseer)

## Overseer Closeout [2026-12-18]
- Verified PASS by fresh /verify-simon subagent c_067f15540a774fc8; merged to v1.1 & main.
