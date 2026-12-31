# Ticket #113: Drop Redundant `commonmarkFull` Preset & Decouple `htmlEntities` from `commonmarkSpec` (v2.0.0)

- **Track:** `tinymarkdown`
- **Type:** `refactor`
- **Status:** `resolved`
- **Review:** `auto` (CEO explicitly approved dropping `commonmarkFull`, keeping modular `commonmark` without entities, and decoupling `htmlEntities` from `commonmarkSpec` so `commonmarkSpec` defaults to no entities on 2026-12-31)
- **Target Release:** `v2.0.0` (keep `package.json` at `1.2.1` until release prep; document `commonmarkFull` removal and `commonmarkSpec` + `htmlEntities` migration in `CHANGELOG.md` under `## [Unreleased]`; hold website `index.html` / `demo/showcase.ts` updates until Ticket `#116`)

## Executive Summary & Action Steps
- **Goal:**
  1. Remove the redundant, misleadingly named `commonmarkFull` preset (`94.2%` modular preset with `htmlEntities`) from `src/presets/index.ts` (and related preset exports/tests), keeping modular `commonmark` (no `htmlEntities`, composable via `tinyMarkdown(commonmark, htmlEntities)`).
  2. Decouple `htmlEntities` (`7.64 KB` gz) from `commonmarkSpec` so `commonmarkSpec` defaults to **no HTML entity decoding** (cutting `commonmarkSpec`'s standalone bundle size roughly in half from `15.45 KB` to ~`8 KB` gz), while `tinyMarkdown(commonmarkSpec, htmlEntities)` automatically registers the full HTML5 entity decoder via `context.data` to achieve **`652 / 652` (`100.0%`)** CommonMark 0.31.2 conformance.
- **Action Steps:**
  1. Create a tiny shared key (`ENTITY_DECODER_KEY`) in `src/internal/` (e.g. `src/internal/entityDecoder.ts`) and register `decodeEntitiesRaw` at `phase: 'block', priority: 0` in `src/modules/htmlEntities.ts` (and `src/modules/htmlEntitiesLite.ts` if it exports a raw decoder or helper — check cleanly).
  2. Remove the static `import { decodeEntitiesRaw } from '../../modules/htmlEntities'` from `src/internal/commonmark/syntax.ts` and `src/internal/commonmark/inlines.ts`; pass the optional `decodeEntities` function from `context.data.get(ENTITY_DECODER_KEY)` (defaulting to identity `(s) => s` = no entity decoding) through `CommonMarkInternalOptions`.
  3. Remove `commonmarkFull` (and `_commonmarkFullPlugins` if unused) from `src/presets/index.ts` and update preset/package-export/conformance tests accordingly (update `tests/conformance/run.mjs` so `commonmarkSpecSafe` and `commonmarkSpecFull` compose `tinyMarkdown(commonmarkSpec(...), htmlEntities)` and keep `652/652` = `100.0%` + `646/652` = `99.1%`; update `commonmarkWithFullEntities` profile in `tests/conformance/run.mjs` to `tinyMarkdown(commonmark, htmlEntities)`).
  4. Update `src/modules/commonmarkSpec.ts` JSDoc (`**Supported syntax:**` / `**Not supported:**`), `CHANGELOG.md` (`v2.0.0` breaking changes + migration instructions for `commonmarkFull` removal and `commonmarkSpec` + `htmlEntities`), and add unit tests verifying `commonmarkSpec` without entities vs. `tinyMarkdown(commonmarkSpec, htmlEntities)`.
  5. Do **NOT** rewrite `index.html` or `demo/showcase.ts` marketing copy yet (deferred to Ticket `#116`), EXCEPT fix any direct TypeScript import/reference to `commonmarkFull` in `demo/` or `scripts/` if one exists so `npm run typecheck`, `npm run build`, and `npm run test:ui` stay 100% green.

## Detailed Acceptance Criteria
- `commonmarkSpec` has **zero** static import of `htmlEntities` (verify via `npm run size:check` / standalone `commonmarkSpec` size — should drop significantly from `15.45 KB` gz to ~`7.5–8.5 KB` gz).
- `tinyMarkdown(commonmarkSpec)` leaves HTML entities untouched (e.g., `&copy;` → `&amp;copy;` or literal in browser-decoded HTML? Wait: verify! Without `decodeEntities`, `&copy;` in text runs through `escapeHtml` → `&amp;copy;` — wait: double check whether `commonmarkSpec` without entities should leave `&copy;` as `&amp;copy;` or literal? Wait: in `render.ts`, text nodes run through `escapeHtml(node.literal)` so literal `&copy;` becomes `&amp;copy;`, matching TinyMarkdown's standard `basic`/`standard`/`commonmark` behaviour when `htmlEntities` is not loaded!).
- `tinyMarkdown(commonmarkSpec({ allowRawHtml: true, allowAnyScheme: true, allowEntityInfoString: true }), htmlEntities)` passes **`652 / 652` (`100.0%`)** CommonMark 0.31.2 conformance.
- `tinyMarkdown(commonmarkSpec({ allowRawHtml: true }), htmlEntities)` passes **`646 / 652` (`99.1%`)** CommonMark 0.31.2 conformance.
- `commonmarkFull` is removed from `src/presets/index.ts`; `commonmark` preset remains (without `htmlEntities`) and `tinyMarkdown(commonmark, htmlEntities)` works identically to old `commonmarkFull` (`614 / 652` = `94.2%`).
- `CHANGELOG.md` under `## [Unreleased]` clearly documents both `v2.0.0` breaking changes (`commonmarkFull` removed → use `tinyMarkdown(commonmark, htmlEntities)` or `tinyMarkdown(commonmarkSpec, htmlEntities)`; `commonmarkSpec` no longer bundles `htmlEntities` by default → pass `htmlEntities` alongside `commonmarkSpec` for §2.5 entity decoding).
- Core Engine stays `<= 1,024 bytes` gzipped (`974 bytes`), `createMarkdownStream` stays `<= 1,024 bytes` (`1,008 bytes`).
- All gates pass: `npm run typecheck`, `npx vitest run --no-color`, `npm run build`, `npm run size:check`, `node tests/conformance/run.mjs`.

## Changes made 2026-12-31
- **Model:** `unknown`
- **Why:** Remove the redundant `commonmarkFull` preset (and its deprecated aliases) and decouple the `7.67 KB` gz `htmlEntities` table from `commonmarkSpec` via `context.data` so both presets and standalone `commonmarkSpec` shrink substantially while preserving full `652/652` CommonMark 0.31.2 parity on opt-in.
- **Special things to note:**
  - `demo/build-stats.json` baseline on `420de5b` reported `commonmarkSpec` at `16,240 B` (`15.86 KB`) gz and `presets` at `32,953 B` (`32.18 KB`) gz (slightly above the ticket's earlier `15.45 KB` / `32.34 KB` estimates). After this change, standalone `commonmarkSpec` is **`8,681 B` (`8.48 KB`)** gz (`-7,559 B` / `-46.5%`) and `presets` is **`24,715 B` (`24.14 KB`)** gz (`-8,238 B` / `-25.0%`).
  - `htmlEntitiesLite` also registers its raw decoder via `ENTITY_DECODER_KEY` (`+34 B` gz each for `htmlEntities` and `htmlEntitiesLite`), so `tinyMarkdown(commonmarkSpec(), htmlEntitiesLite)` works cleanly alongside `htmlEntities`.
  - `package.json` stays at `1.2.1`; `index.html`, `demo/showcase.ts`, `README.md`, and `docs/*.md` marketing/docs updates are intentionally deferred to Ticket `#116`.
- **Change outline:**
  - `src/internal/entityDecoder.ts` (new): defines `ENTITY_DECODER_KEY` (`Symbol.for('tinymarkdown.entityDecoder')`) and `EntityDecoderFn`.
  - `src/modules/htmlEntities.ts`, `src/modules/htmlEntitiesLite.ts`: added Phase-2 `block` hook at `priority: 0` registering `decodeEntitiesRaw` under `ENTITY_DECODER_KEY`.
  - `src/internal/commonmark/{types,syntax,blocks,inlines}.ts` & `src/modules/commonmarkSpec.ts`: removed static `decodeEntitiesRaw` import/re-export; threaded optional `decodeEntities` through `CommonMarkInternalOptions`, `unescapeString`, `parseReferenceDefs`, `parseLinkDestination`, `parseLinkTitle`, `InlineParser`, and `parseInlines`; updated `commonmarkSpec` JSDoc.
  - `src/presets/index.ts`, `src/index.ts`, `demo/modules-registry.ts`, `scripts/dump-docs-stats.mjs`: removed `commonmarkFull`, `_commonmarkFullPlugins`, `commonmarkWithFullEntitiesPreset`, `tinyMarkdownCommonmarkWithFullEntities`, and the unused `htmlEntities` import in `src/presets/index.ts`.
  - `tests/conformance/profiles.mjs`: updated `commonmarkWithFullEntities`, `commonmarkSpecSafe`, and `commonmarkSpecFull` to compose `htmlEntities` explicitly.
  - `src/modules/tests/commonmarkSpec.test.ts`, `src/presets/tests/presets.test.ts`, `src/tests/package-exports.test.ts`, `src/tests/code-scanning-alerts.test.ts`, `scripts/tests/dump-docs-stats.test.ts`: updated assertions and added decoupled entity tests (including `htmlEntitiesLite` composition and plugin-order independence).
  - `CHANGELOG.md`: documented both `v2.0.0` breaking changes and migration snippets under `## [Unreleased]`.
  - `demo/build-stats.json`: regenerated via `node scripts/verify-size.mjs`.

## Steps to verify
1. Run `npm run typecheck && npm run build && npm run size:check` — verify Core Engine is `974 B (<= 1,024 B)` and `createMarkdownStream` is `1,008 B (<= 1,024 B)`, and Presets Bundle is `24.14 KB`.
2. Run `node tests/conformance/run.mjs` — verify `commonmarkSpecFull` is `652/652 (100.0%)`, `commonmarkSpecSafe` is `646/652 (99.1%)`, `commonmarkWithFullEntities` is `614/652 (94.2%)`, and all deltas vs baseline are `0`.
3. Run `npx vitest run --no-color` — verify all 61 test files (incl. `demo/tests/ui.test.ts`) pass.
4. Check `tinyMarkdown(commonmarkSpec())('&copy;').html()` returns `'<p>&amp;copy;</p>'` while `tinyMarkdown(commonmarkSpec(), htmlEntities)('&copy;').html()` and `tinyMarkdown(htmlEntities, commonmarkSpec())('&copy;').html()` return `'<p>©</p>'`.
5. Check `tinyMarkdown(commonmarkSpec(), htmlEntitiesLite)('&copy; &ouml;').html()` returns `'<p>© &amp;ouml;</p>'`.

## Verification brake
- **2026-12-31 — Fresh `/verify-simon` subagent (`c_1e6d664e9f1634a8`, Model: `unknown`): `PASS`** on diff `420de5b..6be658f`.
  - `npm run typecheck`: PASS (`0` errors)
  - `npx vitest run --no-color`: PASS (`61/61` files, `3,958/3,958` tests, including `18/18` headless UI tests)
  - `npm run build`: PASS
  - `npm run size:check`: PASS (`Core Engine` `974 B` min+gz `<= 1,024 B`; `createMarkdownStream` `1,008 B` min+gz `<= 1,024 B`; `Presets Bundle` `24.14 KB` down from `32.18 KB`; standalone `commonmarkSpec` `8.48 KB` down from `15.86 KB`)
  - `node tests/conformance/run.mjs`: PASS (`commonmarkSpecFull` `652/652` = `100.0%`, `commonmarkSpecSafe` `646/652` = `99.1%`, `0` delta across all 7 profiles)
  - Zero static `htmlEntities` import in `commonmarkSpec`, live entity-obfuscated URL scheme blocking verified, JSDoc & `CHANGELOG.md` `v2.0.0` migration guide verified, `index.html` & `demo/showcase.ts` left untouched for `#116`.

## Code Improvement Opportunities
- **Ticket `#116`:** Update `README.md`, `docs/MODULES.md`, `docs/PRESETS.md`, `docs/SECURITY.md`, `index.html`, and `demo/showcase.ts` to drop `commonmarkFull` (7 presets) and document `commonmarkSpec` + `htmlEntities` composition and new bundle sizes.
- **Minor cleanup:** `scripts/tests/dump-docs-stats.test.ts` still has a test title saying `parses all 8 presets` (fixture still works since it's a synthetic string); consider updating to `7 presets` in Ticket `#116`.
- **Security note:** Without `htmlEntities` loaded, `commonmarkSpec` leaves `[click](&#106;avascript:alert(1))` as `<a href="&amp;#106;avascript:alert(1)">` (harmless relative path, not executable `javascript:`). That matches TinyMarkdown's other presets without `htmlEntities`.

## Completion checklist (do not skip)
- [x] `commonmarkFull` removed from `src/presets/index.ts` and all references updated cleanly
- [x] `htmlEntities` decoupled from `commonmarkSpec` via `context.data` (`ENTITY_DECODER_KEY`) with zero static import
- [x] `commonmarkSpec` standalone bundle size drops substantially (verified and recorded in bytes/KB)
- [x] `tinyMarkdown(commonmarkSpec, htmlEntities)` passes `652/652` (`100.0%`) and `646/652` (`99.1%`) CommonMark 0.31.2
- [x] `CHANGELOG.md` updated with `v2.0.0` breaking changes & migration snippets; `commonmarkSpec.ts` JSDoc updated
- [x] Full suite, typecheck, build, size check, and conformance pass (`npm run typecheck`, `npx vitest run --no-color`, `npm run build`, `npm run size:check`, `node tests/conformance/run.mjs`)
- [x] Fresh `/verify-simon` subagent `PASS` recorded
