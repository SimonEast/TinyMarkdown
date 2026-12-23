# Ticket #99: Opt-In CommonMark 0.31.2 100% Parity Module (`commonmarkSpec`)

- **Type**: feature
- **Status**: ready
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
- [ ] `src/engine.ts` has **0 lines changed** (`Core Engine` stays `957 bytes <= 1,024 bytes` gzipped).
- [ ] `tinyMarkdown(commonmarkSpec({ allowRawHtml: true, allowAnyScheme: true, allowEntityInfoString: true }))` passes **`652 / 652` (100.0%)** on `node tests/conformance/run.mjs`.
- [ ] `tinyMarkdown(commonmarkSpec({ allowRawHtml: true }))` passes **`646 / 652` (99.1%)** (blocking all 6 security-gated tests: `#34, #500, #596, #598, #599, #601`).
- [ ] `tinyMarkdown(commonmarkSpec())` (default, zero args) escapes raw HTML (`<script>`, `<img onerror=...>`), enforces `isSafeUrl()` (`javascript:`, `vbscript:`, `data:`, `irc://`), and enforces CVE-2025-66400 `&` truncation.
- [ ] Exported cleanly from `src/index.ts` (tree-shakable: users who don't import `commonmarkSpec` pay `0 bytes`).
- [ ] Module JSDoc includes `Supported syntax` / `Not supported` per `AGENTS.md` and `@security **TRUSTED INPUT ONLY**` warnings on insecure options.
- [ ] `npm run build`, `npx vitest run --no-color`, `node scripts/verify-size.mjs --check`, and `node tests/conformance/run.mjs` all pass.

## Verification brake
*(To be completed by a fresh `/verify-simon` subagent)*

## Completion checklist (do not skip)
- [ ] Code changes reviewed against `AGENTS.md` and `docs/SECURITY.md`
- [ ] Fresh `/verify-simon` subagent returned `PASS`
- [ ] Ticket status updated and committed on branch
- [ ] Merged `--no-ff` to `main` and pushed
