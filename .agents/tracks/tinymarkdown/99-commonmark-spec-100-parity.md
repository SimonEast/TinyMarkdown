# Ticket #99: Opt-In CommonMark 0.31.2 100% Parity Module (`commonmarkSpec`)

- **Type**: feature
- **Status**: resolved
- **Priority**: high
- **Review**: auto
- **Target**: v1.2
- **Blocked by**: none
- **Research Reports**:
  - `.agents/tracks/tinymarkdown/research/commonmark-full-parity-gap-analysis.md`
  - `.agents/tracks/tinymarkdown/research/commonmark-multipass-sentinel-architecture.md`

## Executive Summary + Action Steps
Create a dedicated, opt-in **`commonmarkSpec(options?)`** module in `src/modules/commonmarkSpec.ts` that achieves **100% CommonMark 0.31.2 parity (`652 / 652`)** with **`0 bytes` added to `src/engine.ts`** (`957 bytes` gzipped unchanged). All extra bundle size is paid **only** by users who explicitly import `commonmarkSpec`, and insecure CommonMark features are **disabled by default** and enabled separately via explicit opt-in options.

### Action Steps
1. Implement `src/modules/commonmarkSpec.ts` (Phase-2 `priority: 1` block/container parser reading `context.raw`, plus strict CommonMark inline parser) returning a `Plugin` usable with `tinyMarkdown(commonmarkSpec(...))`.
2. Enforce secure-by-default options (`allowRawHtml: false`, `allowAnyScheme: false`, `allowEntityInfoString: false`) with `@security **TRUSTED INPUT ONLY**` JSDoc on each insecure option.
3. Export `commonmarkSpec` and `CommonMarkSpecOptions` from `src/index.ts`.
4. Add `commonmarkSpecSafe` and `commonmarkSpecFull` profiles to `tests/conformance/profiles.mjs` and update `tests/conformance/baseline.json` verifying `652 / 652` (100.0%) in full opt-in mode and `646 / 652` (99.1%) with `allowRawHtml: true` only.
5. Add comprehensive unit & XSS security tests in `src/modules/tests/commonmarkSpec.test.ts` and verify `npm run build`, `npx vitest run --no-color`, `node scripts/verify-size.mjs --check`, and `node tests/conformance/run.mjs`.

## Public API Design
```ts
export interface CommonMarkSpecOptions {
  /**
   * @security **TRUSTED INPUT ONLY.** Enables CommonMark HTML blocks and raw inline HTML.
   * When `false` (default), all raw HTML is safely escaped.
   * @default false
   */
  allowRawHtml?: boolean;

  /**
   * @security **TRUSTED INPUT ONLY.** Permits arbitrary RFC 3986 URI schemes in links and
   * autolinks (e.g., `irc://`, `a+b+c:d`, `javascript:`, `data:`) required by CommonMark
   * examples #500, #596, #598, #599, #601. When `false` (default), `isSafeUrl()` is enforced.
   * @default false
   */
  allowAnyScheme?: boolean;

  /**
   * @security **TRUSTED INPUT ONLY.** Decodes HTML entities inside fenced code info strings
   * (CommonMark example #34) instead of truncating at `&` (CVE-2025-66400).
   * @default false
   */
  allowEntityInfoString?: boolean;
}

export function commonmarkSpec(options?: CommonMarkSpecOptions): Plugin;
```

## Architecture Notes
- **Zero changes to `src/engine.ts`**: `src/engine.ts:121` already provides `context.raw` (the normalized input) to every Phase-2 `block` hook.
- **Correctness first**: Per CEO directive, this initial version does **not** need to be super tiny — prioritize clean, readable, 100% spec-compliant CommonMark 0.31.2 parsing (all 26 sections: Tabs, Backslash escapes, Entities, Precedence, Thematic breaks, ATX/Setext headings, Indented/Fenced code blocks, HTML blocks, Link ref defs, Paragraphs, Blank lines, Block quotes, List items, Lists, Inlines, Code spans, Emphasis & strong emphasis, Links, Images, Autolinks, Raw HTML, Hard/Soft line breaks, Textual content). Optimization can come later.
- **Reuse existing helpers where helpful**: You may reuse `htmlEntities` decoding tables / `isSafeUrl` / `escapeHtml` / `escapeAttr` from existing modules so we don't duplicate the large HTML entity table.
- **Integration with `tinyMarkdown()`**: Because `commonmarkSpec()` runs in Phase 2 at `priority: 1` and emits final HTML via a single raw tuple (`['', html, undefined, true]`) or flat IR tuples (being careful that `tinyMarkdown`'s Phase-3 `BACKSLASH_ESCAPE_HOOK` and Phase-4 `escapeHtml` do NOT double-escape pre-rendered HTML — emitting raw `IRTuple` with `isRaw = true` bypasses Phases 3–5 cleanly!), `tinyMarkdown(commonmarkSpec(...)).render(md)` works seamlessly with zero engine changes!
  - **CRITICAL security invariant**: Strip `\u001A` (already done by `engine.ts` Phase 1) and never leak unescaped raw HTML or unsafe URLs when the corresponding opt-in flag is `false`.

## Acceptance Criteria
- [x] `src/engine.ts` has **0 lines changed** (`Core Engine` stays `957 bytes <= 1,024 bytes` gzipped).
- [x] `tinyMarkdown(commonmarkSpec({ allowRawHtml: true, allowAnyScheme: true, allowEntityInfoString: true }))` passes **`652 / 652` (100.0%)** on `node tests/conformance/run.mjs`.
- [x] `tinyMarkdown(commonmarkSpec({ allowRawHtml: true }))` passes **`646 / 652` (99.1%)** (blocking all 6 security-gated tests: `#34, #500, #596, #598, #599, #601`).
- [x] `tinyMarkdown(commonmarkSpec())` (default, zero args) escapes raw HTML (`<script>`, `<img onerror=...>`), enforces `isSafeUrl()` (`javascript:`, `vbscript:`, `data:`, `irc://`), and enforces CVE-2025-66400 `&` truncation.
- [x] Exported cleanly from `src/index.ts` (tree-shakable: users who don't import `commonmarkSpec` pay `0 bytes`).
- [x] Module JSDoc includes `Supported syntax` / `Not supported` per `AGENTS.md` and `@security **TRUSTED INPUT ONLY**` warnings on insecure options.
- [x] `npm run build`, `npx vitest run --no-color`, `node scripts/verify-size.mjs --check`, and `node tests/conformance/run.mjs` all pass.

## Changes made 2026-12-23
- **Why**: Provide an opt-in zero-dependency module achieving 100.0% CommonMark 0.31.2 conformance (`652 / 652`) with `0 bytes` added to `src/engine.ts` and secure-by-default flags.
- **Special things to note**:
  - `src/engine.ts` has **0 lines changed** (`Core Engine` remains `957 bytes` gzipped).
  - Reuses `decodeEntitiesRaw` (exported from `src/modules/htmlEntities.ts`) and `escapeHtml`, `escapeAttr`, `isSafeUrl` from `src/utils.ts` — no duplicated HTML5 entity table.
  - Because `commonmarkSpec` replaces Phase 2–6 output via a collision-proof `\u001Acm` placeholder tuple (`isRaw: true`) + Phase-6b `render` hook, it is excluded from the demo playground's composable `#preset-all` action and composable inspector sample tests so it does not swallow `tables`/`footnotes`/`headingIds`.
- **Change outline**:
  - `src/internal/commonmark/types.ts` — AST node types, `ListData`, `LinkRefDef`, tree helpers
  - `src/internal/commonmark/syntax.ts` — CommonMark §2.1/§2.5/§4.6/§4.7/§6.6 helpers, Unicode case folding (`ẞ`/`ß` → `ss`), URI encoding
  - `src/internal/commonmark/blocks.ts` — Line-by-line block parser (exact 4-column tab stops, containers, ref defs, CVE-2025-66400 `&` truncation)
  - `src/internal/commonmark/inlines.ts` — Delimiter/bracket stack inline parser (code spans, Rule-of-3 emphasis, nested link suppression, autolinks, raw HTML, entities)
  - `src/internal/commonmark/render.ts` — HTML renderer enforcing `allowRawHtml` and `allowAnyScheme`
  - `src/modules/commonmarkSpec.ts` — Public `commonmarkSpec(options?)` plugin and `CommonMarkSpecOptions` with full `AGENTS.md` JSDoc
  - `src/modules/htmlEntities.ts` — Exported existing `decodeEntitiesRaw` helper
  - `src/index.ts` — Exported `commonmarkSpec` and `type CommonMarkSpecOptions`
  - `tests/conformance/profiles.mjs`, `tests/conformance/baseline.json` — Added `commonmarkSpecSafe` (`646/652`, 99.1%) and `commonmarkSpecFull` (`652/652`, 100.0%)
  - `src/modules/tests/commonmarkSpec.test.ts` — 44 unit & XSS security regression tests
  - `demo/modules-registry.ts`, `demo/app.ts`, `demo/tests/app-check.test.ts` — Registered factory module and excluded standalone replacement parser from composable `#preset-all`

## Steps to verify
1. Run `npm run build && node scripts/verify-size.mjs --check` → confirm Core Engine is `957 B (0.93 KB) <= 1024 B`.
2. Run `node tests/conformance/run.mjs` → confirm `commonmarkSpecSafe` is `646/652 (99.1%)` (exact 6 failures: `#34, #500, #596, #598, #599, #601`) and `commonmarkSpecFull` is `652/652 (100.0%)`.
3. Run `npx vitest run --no-color` → confirm `57/57` test files (`3,777/3,777` tests) pass.
4. Confirm `git diff BASE_SHA -- src/engine.ts src/streaming` is empty.

## Verification brake
- **Pass 1 `/verify-simon` (`049b767..a03873c`)**: `FAIL` — caught Critical ReDoS in `REGEX_LINK_LABEL` (`'[' + '\\'.repeat(5000)`) and High stack overflow on deeply nested lists (`'* '.repeat(5000) + 'x'`). Both fixed in `1f6cf94` (bounded linear `parseLinkLabel` + iterative stacks across `parseInlines`, `renderAltText`, `renderInlines`, `renderBlock`) with 3 DoS regression tests.
- **Pass 2 `/verify-simon` (`049b767..1f6cf94`)**: **`PASS`** (0 Critical, 0 Major). Live fuzz confirmed `'[' + '\\'.repeat(50000)` = `30.0 ms`, `'* '.repeat(5000) + 'x'` = `178.5 ms`, `'> '.repeat(5000) + 'hi'` = `7.3 ms`; `commonmarkSpecFull` = `652/652 (100.0%)`, `commonmarkSpecSafe` = `646/652 (99.1%)`; `Core Engine` = `957 B <= 1024 B`; `57/57` files / `3,780/3,780` tests.

## Code improvement opportunities
- Follow-up size optimization pass: `commonmarkSpec` standalone is currently `15.21 KB` min+gzip (including the ~7.6 KB `htmlEntities` table). Splitting out or lazy-loading the entity table or minifying AST property names could reduce standalone size if needed.
- Replace `HTMLCOMMENT = '<!-->|<!--->|<!--[\\s\\S]*?-->'` in `src/internal/commonmark/syntax.ts` with an explicit `indexOf('-->', pos + 4)` scan in `handleHtmlTag` (like `htmlUnrestricted.ts`) to guarantee strictly linear `O(N)` worst-case time on inputs with thousands of unclosed `<!--` sequences.
- In `demo/app.ts`, consider updating `updatePresetButtonsState()` for `#preset-all` active state to compare against composable modules count (`modules.length - 1`) and showing a tooltip/badge on `commonmarkSpec` noting it overrides other plugins.

## Completion checklist (do not skip)
- [x] Code changes reviewed against `AGENTS.md` and `docs/SECURITY.md`
- [x] Fresh `/verify-simon` subagent returned `PASS`
- [x] Ticket status updated and committed on branch
- [x] Merged `--no-ff` to `main` and pushed
