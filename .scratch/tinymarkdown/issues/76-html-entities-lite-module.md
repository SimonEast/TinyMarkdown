# Ticket #76: Lightweight HTML Entities (`htmlEntitiesLite` Module)

- **Status:** resolved
- **Type:** feature
- **Target:** v1.1
- **Priority:** medium
- **Review:** batch
- **Created:** 2026-12-17

## Executive Summary + Action Steps

Provide a lightweight, strictly opt-in `htmlEntitiesLite` module (86.9% smaller than full `htmlEntities`: **1,022 bytes** vs **7,818 bytes** / `7.63 KB` minified+gzipped) that decodes all CommonMark §2.5 numeric character references (`&#123;`, `&#x1F600;`) plus a curated subset of 80 security-critical and everyday publishing HTML5 named entities, while passing unknown valid-syntax named entities (`&eacute;`, `&alpha;`) through cleanly for native browser rendering.

**Action Steps:**
1. Implement `src/modules/htmlEntitiesLite.ts` with zero changes to `src/engine.ts` (preserving Core Engine `912 bytes` gzip).
2. Export `htmlEntitiesLite` from `src/index.ts` (strictly opt-in — excluded from `basicPreset` and `standardPreset`), register in `demo/modules-registry.ts` and `demo/showcase.ts`, update `demo/build-stats.json` via `npm run size`, and update `README.md`.
3. Add comprehensive unit, numeric/surrogate/zero, security-subset, unknown pass-through, link/URL/attribute XSS, code-block exclusion, and ReDoS `< 150ms` tests in `src/modules/tests/htmlEntitiesLite.test.ts`.
4. Run `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage -- --no-color`, `npm run build`, and `npm run size:check`.

## Acceptance Criteria

- [x] `src/modules/htmlEntitiesLite.ts` implemented with zero changes to `src/engine.ts` (Core Engine stays `912 bytes` gzip).
- [x] Standalone `htmlEntitiesLite` bundle size is under `1 KB` minified+gzipped (`1,022 bytes` gzip, `1,431 bytes` minified — 86.9% smaller than `htmlEntities` at `7,818 bytes` gzip; verified via `npm run size` / `demo/build-stats.json`).
- [x] Decodes all valid decimal (`&#123;`) and hex (`&#x1F600;` / `&#X1f600;`) numeric references via `String.fromCodePoint`, replacing `0`, UTF-16 surrogates (`0xD800`–`0xDFFF`), and `> 0x10FFFF` with `\uFFFD`, and stripping `0x1A` (`\u001A`) per SEC-02.
- [x] Decodes the curated 80-entry named entity subset (37 security-critical HTML/URL syntax entities + 43 everyday publishing/math/arrow entities) via a lazily built, prototype-safe `Map`.
- [x] Unknown valid-syntax named entities (`&eacute;`, `&alpha;`) pass through unchanged in body prose (not double-escaped to `&amp;eacute;`), while invalid/semicolon-less sequences (`&nbsp`, `&#;`, `&__proto__;`) are still escaped by Phase 4.
- [x] Adversarial XSS tests prove unknown pass-through entities and security-subset/numeric entities cannot smuggle `<script>`, `javascript:` / `//` / `\\` URLs, attribute breakouts (`&quot;`, `&#34;`, `&#x22;`), double-decoding (`&amp;lt;`), or sentinel tokens (`\u001A`).
- [x] Top-level JSDoc includes `Supported syntax` and `Not supported`, clearly documenting both exact file-size savings vs `htmlEntities` and edge-case limitations (pointing users needing full 2,125-entry HTML5/CommonMark parity to `htmlEntities`).
- [x] Exported as a plain `Plugin` from `src/index.ts`, strictly opt-in (NOT in `basicPreset` / `standardPreset`), registered in `demo/modules-registry.ts` (`FRIENDLY_NAMES`, `MODULE_DESCRIPTIONS`) and `demo/showcase.ts`, and reflected in `demo/build-stats.json` and `README.md`.
- [x] `npm run typecheck`, `npm run build`, `npm run size:check`, `src/modules/tests/htmlEntitiesLite.test.ts` (102/102 tests, 100% Stmts/Branch/Funcs/Lines coverage), and full Vitest suite verified.

## Changes made [2026-12-17]

- **`src/modules/htmlEntitiesLite.ts`** *(new)*:
  - Implemented opt-in `htmlEntitiesLite` plugin matching the `htmlEntities` hook contract: Phase 3 inline hook (`priority: 25`, after `inlineCode`, `htmlWhitelist`/`htmlUnrestricted`, angle-bracket `autolink`, and `BACKSLASH_ESCAPE_HOOK`) + Phase 2 block hook (`priority: 29.5`, immediately after `referenceLinks` at `29`).
  - Decodes all valid CommonMark §2.5 decimal (`&#...;`, 1–7 digits) and hex (`&#x...;` / `&#X...;`, 1–6 digits) numeric references via `String.fromCodePoint`, mapping `0`, UTF-16 surrogates (`0xD800`–`0xDFFF`), and `> 0x10FFFF` to `\uFFFD`, and stripping `0x1A` (`\u001A`) per SEC-02.
  - Packs 80 curated HTML5 named entities (37 security-critical & HTML/URL syntax entities using canonical HTML5 `Hat` for `^` + 43 everyday publishing/typography/currency/fraction/arrow/math entities) into parallel strings lazily hydrated into a prototype-safe `Map` (`1,431 bytes` minified / `1,022 bytes` gzipped — **86.9% smaller** than `htmlEntities` at `7,818 bytes` gzip).
  - Stashes unknown valid-syntax named entities (`&[A-Za-z][A-Za-z0-9]{1,31};`, e.g., `&eacute;`, `&alpha;`) as-is in Phase 3 so Phase-4 `escapeHtml` does not double-escape them, allowing browsers to render them natively while preserving all XSS invariants.
  - Added full JSDoc with `Supported syntax`, `Not supported`, exact file-size comparison (`1,022 bytes` vs `7.63 KB` / `7,818 bytes`), and explicit edge-case limitations pointing full-parity users to `htmlEntities`.
  - Zero changes to `src/engine.ts` (Core Engine remains `912 bytes` gzip).
- **`src/modules/tests/htmlEntitiesLite.test.ts`** *(new)*:
  - Added 102 tests covering decimal/hex numeric references, `0`/surrogate/out-of-range `\uFFFD`, all 37 security-subset and 43 publishing-subset named entities, unknown valid-syntax pass-through, invalid/semicolon-less escaping, prototype-key safety (`&constructor;`, `&toString;`, `&__proto__;`), code/escape/raw-HTML/autolink isolation, reverse registration order (SEC-06), link/image/referenceLink XSS (`javascript&colon;`, `java&Tab;script:`, `java&NewLine;script:`, `&#106;`, `&sol;&sol;`, `&bsol;&bsol;`, attribute quote breakout, SEC-12 newline breakout, SEC-02 `&#26;`/`&#x1A;` sentinel injection), ReDoS `< 150ms` timing assertions, and strict preset isolation. Achieved **100% Stmts / 100% Branch / 100% Funcs / 100% Lines** coverage on `htmlEntitiesLite.ts`.
- **`src/index.ts`, `demo/modules-registry.ts`, `demo/showcase.ts`, `demo/build-stats.json`, `README.md`**:
  - Exported `htmlEntitiesLite` from `src/index.ts` (strictly opt-in; untouched presets).
  - Registered `htmlEntitiesLite` in `demo/modules-registry.ts` (`FRIENDLY_NAMES`, `MODULE_DESCRIPTIONS`) and `demo/showcase.ts` (`MODULE_META`).
  - Regenerated `demo/build-stats.json` via `npm run size` and updated `README.md` module table and counts (25 plugins, `21.92 KB` full library).

## Steps to verify

1. Run `npm run typecheck && npm run build && npm run size:check` and confirm:
   - `typecheck` and `build` succeed with zero errors.
   - `size:check` reports Core Engine `912 B` gzip (`<= 1024 B`, PASS) and `demo/build-stats.json` records `htmlEntitiesLite` at `1,431 B` minified / `1,022 B` gzip (`0.998 KB`, 86.9% smaller than `htmlEntities` at `7,818 B` gzip).
2. Run `npm run test:coverage -- src/modules/tests/htmlEntitiesLite.test.ts --no-color` and verify 102/102 tests pass with 100% Stmts/Branch/Funcs/Lines coverage.
3. Run `npx vitest run --no-color` and confirm all suites pass (including `demo/tests/modules-registry.test.ts`, `demo/tests/ui.test.ts`, and `src/tests/package-exports.test.ts`).
4. In the Demo Playground (`npm run dev`), open the Modules selector and verify **HTML Entities Lite (Opt-in)** appears with its description and `1,022 bytes` size, decodes `&copy; &mdash; &#x1F600;`, passes `caf&eacute;` through cleanly without `&amp;eacute;`, and blocks `[click](javascript&colon;alert(1))`.

## Verification brake

*(Pending independent `/verify-simon` pass via Overseer.)*

## Code improvement opportunities

- **Shared numeric entity helper if a third entity module is ever added**: `decodeCodePoint` and `ENTITY_REGEX` are currently duplicated between `htmlEntities.ts` and `htmlEntitiesLite.ts` (~12 lines) to keep standalone module tree-shaking self-contained; keeping them independent is optimal for standalone size right now, but worth revisiting if additional entity modules are introduced.
- **Website (`index.html`) stats sync**: Queue a website stats update in `.agents/overseer/state.md` to reflect `25` modules and `htmlEntitiesLite` alongside other v1.1 modules.

## Completion checklist (do not skip)

- [x] `src/modules/htmlEntitiesLite.ts` implemented with JSDoc (`Supported syntax`, `Not supported`, exact gzip savings, edge-case limitations)
- [x] Zero changes to `src/engine.ts` (Core Engine remains `912 bytes` gzip)
- [x] `htmlEntitiesLite` exported in `src/index.ts`, strictly opt-in (excluded from `basicPreset`/`standardPreset`)
- [x] Registered in `demo/modules-registry.ts` (and `demo/showcase.ts`) and `demo/build-stats.json` updated via `npm run size`
- [x] Comprehensive tests in `src/modules/tests/htmlEntitiesLite.test.ts` pass with 100% coverage and ReDoS `< 150ms` assertions
- [x] `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage -- --no-color`, `npm run build`, and `npm run size:check` verified
- [ ] Fresh `/verify-simon` subagent returned `PASS`

## Overseer Closeout [2026-12-18]
- Verified PASS by fresh /verify-simon subagent c_11f8398df5b77978; merged to v1.1 & main.
