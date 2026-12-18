# Ticket #69: GitHub-style Shortcode Emojis (`emojis` module)

- **Status:** resolved
- **Type:** feature
- **Target:** v1.1
- **Priority:** medium
- **Review:** batch
- **Created:** 2026-12-17

## Executive Summary + Action Steps
Add an opt-in, ultra-lean, prototype-safe GitHub-style shortcode emoji plugin (`src/modules/emojis.ts`) exported from `src/index.ts` (never bundled in Core Engine, `basicPreset`, or `standardPreset`).

1. Implement `src/modules/emojis.ts` with a curated ~100–130 shortcode default map, configurable via `emojis()`, `emojis({ custom })`, and `emojis({ map })`, running in Phase 5 after `inlineCode`, `htmlWhitelist`/`htmlUnrestricted`, `autolink`, `BACKSLASH_ESCAPE_HOOK`, `links`, `images`, `bold`, `italics`, and `typography`.
2. Enforce prototype-safe `Map` lookups (`__proto__`, `constructor`, `toString` never match), HTML-escape and sentinel-strip custom emoji values (`escapeAttr(escapeHtml(...))`), skip existing HTML tags/sentinels/bare URLs, and guarantee linear $O(N)$ regex matching with zero ReDoS risk.
3. Export `emojis` and `EmojisOptions` from `src/index.ts` with full **Module Syntax Documentation Rule** JSDoc (`Supported syntax` + `Not supported`), and register `emojis` in `demo/modules-registry.ts`.
4. Write comprehensive unit, boundary, security, and ReDoS timing tests in `src/modules/tests/emojis.test.ts`.
5. Run `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage`, `npm run build`, and `npm run size:check` (Core Engine unchanged at `912 bytes`).

## Acceptance Criteria
1. **Zero changes to `src/engine.ts`**: Core Engine remains `912 bytes` gzipped (`npm run size:check` passes).
2. **Configurable opt-in API**: `emojis()` uses the curated default map; `emojis({ custom: { party: '🎉' } })` extends/overrides defaults; `emojis({ map: { ... } })` replaces the default map. *(Note: `src/engine.ts` filters plugins with `typeof h === 'object' && 'phase' in h`, so without modifying `src/engine.ts` a callable plugin factory cannot simultaneously be passed uncalled as `tinyMarkdown(emojis)` — matches `autolink()` and `htmlWhitelist()` conventions.)*
3. **Curated compact map**: Ships 109 emojis / 116 shortcodes (incl. aliases) of the most common GitHub shortcodes (`1,372 bytes` standalone gzipped; `+1,169 bytes` gzipped in Full Library).
4. **Safe inline boundaries**: Never corrupts inline code spans (`` `:rocket:` ``), fenced/indented code blocks, backslash escapes (`\:rocket:`, `:rocket\:`), raw HTML tags/attributes (`<span title=":rocket:">`), Markdown link/image URLs (`[x](/path/:rocket:)`), or bare URLs (`https://example.com/:rocket:/bar`). Handles adjacent shortcodes (`:fire::rocket:`) and preserves unknown shortcodes (`:foo:`) verbatim.
5. **Security & DoS safety**:
   - Prototype-safe `Map` lookup (`:constructor:`, `:__proto__:`, `:toString:` never match).
   - Custom emoji values via `custom`/`map` are HTML-escaped (`escapeAttr(escapeHtml(...))`) and `\u001A`-stripped to prevent XSS and sentinel injection.
   - Linear $O(N)$ regex matching with `< 150ms` timing ceiling verified under `npm run test:coverage`.
6. **Strictly opt-in & documented**: Exported from `src/index.ts` (not added to `basicPreset` or `standardPreset`), with complete `Supported syntax` + `Not supported` JSDoc.
7. **All checks pass**: `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage`, `npm run build`, and `npm run size:check`.

## Changes made [2026-12-17]
- **`src/modules/emojis.ts`**: Implemented opt-in `emojis(options?: EmojisOptions): Plugin` module:
  - Curated compact default table of **109 emojis / 116 shortcodes** (including aliases `:+1:`/`:thumbsup:`, `:-1:`/`:thumbsdown:`, `:check:`/`:white_check_mark:`, `:info:`/`:information_source:`, `:pin:`/`:pushpin:`, `:sun:`/`:sunny:`, `:pencil:`/`:pencil2:`), lazily decoded into a prototype-safe `Map<string, string>` singleton.
  - Supports `emojis()`, `emojis({ custom })` (merge/override without mutating shared defaults), and `emojis({ map })` (full replacement).
  - Sanitizes all `custom`/`map` values by stripping `\u001A` (SEC-02 sentinel isolation) and escaping `&`, `<`, `>`, `"` via `escapeAttr(escapeHtml(...))`.
  - Runs in Phase 5 at priority `95` (after `inlineCode`, `htmlWhitelist`/`htmlUnrestricted`, `autolink`, `BACKSLASH_ESCAPE_HOOK`, `links`, `images`, `bold`, `italics`, `emphasis`, `strikethrough`, `footnotes`, `brs`, and `typography`), splitting on `SKIP_REGEX` (`<[^>]+>|\u001A\d+\u001A|https?:\/\/[^\s<"']+`) and matching `:([a-zA-Z0-9_+-]{1,32}):` in linear $O(N)$ time.
  - Full **Module Syntax Documentation Rule** JSDoc (`Supported syntax` + `Not supported`).
- **`src/index.ts`**: Exported `emojis` and `type EmojisOptions` (strictly opt-in; zero changes to presets or `src/engine.ts`).
- **`demo/modules-registry.ts`**: Registered `emojis` in `FACTORY_MODULES`, `FRIENDLY_NAMES`, and `MODULE_DESCRIPTIONS` so the interactive demo and module-discovery tests (`demo/tests/modules-registry.test.ts`, `demo/tests/app-check.test.ts`, `demo/tests/ui.test.ts`) automatically include it.
- **`src/modules/tests/emojis.test.ts`**: Added 106 tests covering curated defaults, aliases, adjacency/punctuation/unknown/case-sensitivity, `custom`/`map` isolation, cross-plugin boundaries (code spans, code blocks, backslash escapes, bare & angle URLs, Markdown links/images, raw HTML whitelist/unrestricted, bold/italics/emphasis/strikethrough/headings/blockquotes/lists, reverse registration order, opt-in presets), prototype-pollution resistance, custom XSS & `\u001A` sentinel stripping, and 6 ReDoS stress payloads (`< 150ms` under coverage). Achieves **100% Stmts / 100% Branch / 100% Funcs / 100% Lines** coverage on `src/modules/emojis.ts`.

## Steps to verify
1. Run `npm run typecheck && npm run build && npx vitest run --no-color && npm run test:coverage && npm run size:check` and confirm:
   - `npm run typecheck` exits `0`.
   - All 36 Vitest suites (2,371 tests) pass, including `src/modules/tests/emojis.test.ts` (106 tests) and `demo/tests/ui.test.ts` (12 headless browser tests).
   - `src/modules/emojis.ts` reports `100%` Stmts / Branch / Funcs / Lines under `npm run test:coverage`.
   - `npm run size:check` reports Core Engine unchanged at `912 B` gzip (`<= 1024 B`) and Presets Bundle unchanged at `20664 B` gzip.
2. Verify happy paths & configuration:
   - `tinyMarkdown(emojis()).render('Ship it :rocket: :+1: :fire::tada:')` → `'<p>Ship it 🚀 👍 🔥🎉</p>'`.
   - `tinyMarkdown(emojis({ custom: { party: '🎉' } })).render(':party: :rocket:')` → `'<p>🎉 🚀</p>'`.
   - `tinyMarkdown(emojis({ map: { hi: '👋' } })).render(':hi: :rocket:')` → `'<p>👋 :rocket:</p>'`.
3. Verify edge cases & security:
   - Code spans (`` `:rocket:` ``), backslash escapes (`\:rocket:`), URLs (`https://example.com/:rocket:/bar`), HTML attributes (`<span title=":rocket:">`), and unknown shortcodes (`:foo:`) stay literal.
   - Prototype keys (`:constructor:`, `:__proto__:`, `:toString:`) never match.
   - Malicious custom values (`emojis({ custom: { x: '<img src=x onerror=alert(1)>' } })`) render HTML-escaped (`&lt;img ...&gt;`).

## Verification brake
*(Pending independent `/verify-simon` verifier spawned by parent Overseer.)*

## Code improvement opportunities
1. **Dual-mode factory + direct plugin support in `src/engine.ts`**: Currently `src/engine.ts` filters plugins with `typeof h === 'object' && 'phase' in h`, so configurable factory plugins (`autolink()`, `htmlWhitelist()`, `emojis()`) cannot also be passed uncalled (`tinyMarkdown(emojis)`). If desired in a future core pass, invoking zero-arg factory functions in `src/engine.ts` (`typeof h === 'function' ? h() : h`, ~10–15 bytes) would enable dual-mode usage across all configurable plugins uniformly.
2. **README & Website stats refresh**: Per `AGENTS.md`, run `npm run size` / `npm run docs:stats` and update `README.md` + queue `index.html` stats update once `v1.1` modules are batched and verified.

## Completion checklist (do not skip)
- [x] `src/modules/emojis.ts` implemented with curated default map (109 emojis / 116 shortcodes), `custom`/`map` options, prototype-safe `Map`, XSS escaping, and `Supported syntax` / `Not supported` JSDoc
- [x] `src/index.ts` exports `emojis` and `EmojisOptions` (strictly opt-in; presets untouched)
- [x] `src/engine.ts` untouched (Core Engine remains `912 bytes` gzipped)
- [x] `src/modules/tests/emojis.test.ts` covers unit, boundary, security, and ReDoS timing tests (106 tests, 100% coverage)
- [x] `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage`, `npm run build`, and `npm run size:check` all pass
- [ ] Fresh `/verify-simon` subagent returned `PASS`

## Overseer Closeout [2026-12-18]
- Verified PASS by fresh /verify-simon subagent c_4f2035f410e2e508; merged to v1.1 & main.
