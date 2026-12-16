# Ticket #47: Unified O(N) Emphasis & Strong Delimiter Stack (`emphasis` module)

- **Status:** ready-for-review
- **Type:** feat
- **Priority:** high
- **Review:** batch
- **Created:** 2026-12-16

## Executive Summary & Action Steps
`Emphasis and strong emphasis` passes `83/132` (62.9%) with the ultra-lightweight regex modules `bold` (priority 70) and `italics` (priority 75), which cannot track balanced delimiter stacks (breaking `***foo** bar*`, `*foo **bar***`, `**foo **bar** baz**`, and CommonMark's Rule of 3 / punctuation flanking rules).

Per CEO architectural steering, TinyMarkdown adopts a clean **two-tier** emphasis design:
1. Keep `src/modules/bold.ts` and `src/modules/italics.ts` as the ultra-lightweight regex defaults in `standardPreset` (zero bundle bloat for users who only want simple bold/italics).
2. Expose the full CommonMark §6.2 linear-time O(N) delimiter-stack algorithm as a dedicated opt-in module `src/modules/emphasis.ts` (exported as `emphasis` from `src/index.ts`, registered in `demo/modules-registry.ts`) as a drop-in replacement for `bold` + `italics`.
3. Preserve **0 B Core Engine impact** (`847 B` gzip) and **0 B Presets Bundle impact** (`4,287 B` gzip).

## Scope & Acceptance Criteria
1. **Linear-time CommonMark §6.2 delimiter stack (`src/modules/emphasis.ts`)**:
   - Skips existing HTML tags (`<...>`) and `\u001A\d+\u001A` sentinels (preventing `*`/`_` inside `href`/`alt`/`title` attributes or inline code spans from being mangled).
   - Isolates delimiter chains per HTML tag container scope (`scopeHeads` / `scopeTails`) so emphasis never crosses mismatched open/close tags (e.g., `*[bar*](/url)` stays literal while `*foo [*bar*](/url)*` nests cleanly) and never scans across prior closed scopes.
   - Implements left-flanking and right-flanking delimiter run rules (Unicode whitespace & Unicode punctuation `\p{P}\p{S}` awareness) and intraword `_` restrictions (`foo_bar_baz` stays literal, `foo*bar*baz` italicizes).
   - Implements CommonMark Rule of 3 (when an opener or closer can both open and close, sum of lengths is a multiple of 3 unless both are multiples of 3).
   - Resolves nested and overlapping emphasis cleanly: `***foo***`, `***foo** bar*`, `*foo **bar***`, `**foo *bar* baz**`, `*foo *bar* baz*`, `**foo **bar** baz**`.
   - Strictly O(N) via per-scope isolated chains and a fixed 12-slot `openersBottom` array — processes `50,000` `*` or `_` characters and `10,000` cross-scope link delimiters in `< 50 ms` (zero ReDoS).
   - Runs at inline priority `69` (strictly after `links` at `68` so link URLs are never corrupted regardless of registration order, and before `bold` at `70` / `italics` at `75` so accidental combinations resolve cleanly without double-wrapping).
2. **Two-tier modularity & registry integration**:
   - Export `emphasis` from `src/index.ts` and register it in `demo/modules-registry.ts` with a clear description.
   - Keep `src/modules/bold.ts`, `src/modules/italics.ts`, `src/presets/index.ts`, and `src/engine.ts` untouched (`Core Engine` stays `847 B` gzip, `+0 B`; `Presets Bundle` stays `4,287 B` gzip, `+0 B`).
3. **Tests & Verification Gates**:
   - Add `src/modules/tests/emphasis.test.ts` covering nested/mixed emphasis, intraword `_`, Unicode punctuation flanking, HTML-attribute & link-boundary safety (both registration orders with `links`), accidental combination with `bold`/`italics`, XSS escaping, 50k-character & cross-scope 10k-link ReDoS `< 50 ms`, and CommonMark 0.31.2 `Emphasis and strong emphasis` conformance (`>= 120/132`).
   - `npm run typecheck`, `npx vitest run --no-color` (including headless Chrome `demo/tests/ui.test.ts`), and `npm run size:check` pass 100%.
   - Run `npm run build` and record before/after CommonMark conformance scores in `## Changes made` (do **not** commit `demo/build-stats.json` or `tests/conformance/baseline.json`).

## Changes made [2026-12-16]
- **Added `src/modules/emphasis.ts`**: Dedicated opt-in CommonMark §6.2 O(N) delimiter-stack module (`emphasis`) running at inline priority `69`. Handles Unicode whitespace/punctuation flanking (`\p{P}\p{S}`), intraword `_` suppression, CommonMark Rule of 3, HTML tag & `\u001A` sentinel skipping, per-scope isolated delimiter chains (`scopeHeads` / `scopeTails`), and a fixed 12-slot `Int32Array` `openersBottom` table for strict O(N) performance. Added **Supported syntax** / **Not supported** JSDoc per `AGENTS.md`.
- **Pass 1 `/verify-simon` fix**: Replaced the single shared delimiter linked list + `Map` with per-scope isolated linked lists (`scopeHeads` / `scopeTails`) and a fixed 12-slot `Int32Array` `openersBottom` array, eliminating O(N²) backward walks across closed link/tag scopes (`[*a](/u).repeat(5000) + [a*](/u).repeat(5000)` now completes in `< 50 ms`). Added the cross-scope O(N) regression test in `src/modules/tests/emphasis.test.ts`.
- **Exported & registered `emphasis`**: Re-exported `emphasis` in `src/index.ts` and added friendly name (`Emphasis (CommonMark)`) and drop-in replacement description in `demo/modules-registry.ts`.
- **Preserved lightweight defaults**: Kept `src/modules/bold.ts`, `src/modules/italics.ts`, `src/presets/index.ts`, and `src/engine.ts` untouched (`Core Engine` `847 B` gzip `+0 B`, `Presets Bundle` `4,287 B` gzip `+0 B`).
- **Updated conformance profile (`tests/conformance/profiles.mjs`)**: Wired `emphasis` (in place of `bold` + `italics`) into `fullCommonMark` while keeping `standard` on `standardPreset` (`bold` + `italics`).
- **Added `src/modules/tests/emphasis.test.ts` (87 tests)**: Full matrix covering CommonMark §6.2 nesting/Rule of 3/flanking, link/HTML/sentinel isolation in both registration orders, safe accidental combination with `bold` + `italics`, XSS escaping, 50,000-character & 10,000-link cross-scope ReDoS stress tests (`< 50 ms`), and an automated CommonMark 0.31.2 conformance gate (`>= 120/132`).
- **Conformance & build metrics**:
  - CommonMark 0.31.2 `Emphasis and strong emphasis` (132 total):
    - `standard` (`bold` + `italics`, baseline & unchanged): `83/132 (62.9%)`
    - `standardPreset` with `emphasis` replacing `bold` + `italics` (verified in `emphasis.test.ts`): **`121/132 (91.7%)`** (only remaining 11 are non-emphasis: 6 `&quot;` escaping, 3 raw HTML, 2 autolinks)
    - `fullCommonMark` (`emphasis` + `htmlUnrestricted`): **`124/132 (93.9%)`** (up from `85/132`; only remaining 8 are 6 `&quot;` escaping + 2 autolinks)
  - Bundle size (`npm run size:check`): Core Engine `847 B` gzip (`+0 B`), Presets `4,287 B` gzip (`+0 B`), Full Library `8,864 B` gzip.
  - Checks: `npm run typecheck` PASS, `npx vitest run --no-color` PASS (`27/27` files, `1,322/1,322` tests including `demo/tests/ui.test.ts`), `npm run size:check` PASS.

## Steps to verify
1. Run `npm run typecheck`, `npx vitest run --no-color`, and `npm run size:check` in `/home/spark/work/TinyMarkdown-t47-emphasis-063503`; confirm 100% pass and Core Engine stays `847 B` gzip.
2. Run `npm run build && node tests/conformance/run.mjs --section="Emphasis and strong emphasis"` and confirm `standard` is `83/132 (62.9%)` and `fullCommonMark` is `124/132 (93.9%)`.
3. Open the demo playground (`npm run dev`), toggle **Emphasis (CommonMark)** on (with **Bold** / **Italics** off), and verify:
   - Happy path: `***foo** bar*`, `*foo **bar***`, `**foo *bar **baz** bim* bop**`, and `_(_foo_)_` render properly nested `<em>`/`<strong>`.
   - Edge cases: `*$*alpha.`, `foo_bar_baz`, `*foo**bar*`, `*[bar*](/url)`, and `[link](https://a.com/a_b_c/*x*)` do not corrupt punctuation, identifiers, links, or URLs.
   - Accidental overlap: enabling **Emphasis (CommonMark)** alongside **Bold** and **Italics** still renders `***bold italic***` and `**bold**` without double-wrapping.
   - Security: `***<script>alert(1)</script>***` renders escaped `&lt;script&gt;`, never live HTML.

## Verification brake
- Pass 1 (parent-spawned `/verify-simon`): FAIL
  - [x] `[security]` Cross-scope O(N²) algorithmic complexity DoS in `src/modules/emphasis.ts` when unmatched closers in new HTML container scopes walked backward across unclosed openers in all prior closed scopes (`[*a](/u).repeat(8000) + [a*](/u).repeat(8000)`).
  - [x] `[tests]` Missing cross-scope O(N) regression test for repeated links with unmatched delimiters in `src/modules/tests/emphasis.test.ts`.
- Pass 2 (Subagent ID: `c_df48d467bd04ff3f`): **PASS** (2026-12-16) — Verified strict O(N) per-scope delimiter chains (`18.20 ms` at 16,000 links, linear 2.06x/2.29x scaling), cross-scope regression test, `Supported syntax`/`Not supported` JSDoc, `npm run typecheck`, 27/27 test files (1,322/1,322 tests incl. headless Chrome), and `+0 B` Core (`847 B` gzip) / `+0 B` Presets (`4,287 B` gzip).

## Code improvement opportunities
- Render `DiscoveredModule.description` as a tooltip (`title` attribute) on module toggles in `demo/app.ts` so users in the playground UI immediately see the two-tier distinction between `Bold`/`Italics` and `Emphasis (CommonMark)`.
- Consider adding an opt-in `autolink` module to the `fullCommonMark` conformance profile in `tests/conformance/profiles.mjs` (separate ticket) to cover CommonMark `#480`/`#481` angle-bracket autolinks alongside `emphasis`.

## Completion checklist (do not skip)
- [x] All acceptance criteria verified
- [x] Typecheck passes (`npm run typecheck`)
- [x] Full test suite passes (`npx vitest run --no-color`)
- [x] Bundle size check passes (`npm run size:check`)
- [x] Security invariants verified (`security.test.ts` + `html-obfuscation.test.ts`)
- [x] Fresh `/verify-simon` subagent returned `PASS`
