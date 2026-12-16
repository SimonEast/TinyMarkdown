# Ticket #59: CommonMark 0.31.2 Setext Headings & Blockquote Lazy Continuation (+9–15 Examples)

- **Status:** ready-for-review
- **Type:** feat
- **Priority:** medium
- **Review:** batch
- **Created:** 2026-12-16

## Executive Summary & Action Steps
Close the next two cleanest medium-effort CommonMark 0.31.2 block-level clusters — Setext heading edge cases (`+5–8` examples → up to `27/27` 100%) and Blockquote lazy continuation lines (`+4–7` examples → up to `25/25` 100%) — lifting `fullCommonMark` toward **~89–90%** (achieved **92.5%**).

## Scope & Acceptance Criteria
1. **Setext Headings Polish (`src/modules/headings.ts`, +5 to +8 examples)**:
   - Allow 0–3 leading spaces on Setext heading text and underline lines (`#84`), reject 4+ space indented underlines as indented code / literal paragraph text (`#85`, `#87`), and support multi-line Setext heading text (`#82`: `Foo *bar\nbaz*\n====`).
2. **Blockquote Lazy Continuation (`src/modules/blockquotes.ts`, +4 to +7 examples)**:
   - Support CommonMark lazy continuation lines (`> bar\nbaz` staying inside the active `<blockquote>` paragraph until a blank line or block-interrupting construct: `#232`, `#233`, `#238`, `#247`) while maintaining O(N) linear time and zero nested-blockquote ReDoS.
3. **Security & Verification Gates**:
   - Add dedicated unit tests + 5,000-line ReDoS guardrails for both modules.
   - Core Engine stays `<= 1,024 B` gzip; `npm run typecheck`, `npx vitest run --no-color`, `npm run size:check` all pass.
   - Record before/after `fullCommonMark` section scores in `## Changes made`.

## Completion checklist (do not skip)
- [x] All acceptance criteria verified
- [x] Typecheck passes (`npm run typecheck`)
- [x] Full test suite passes (`npx vitest run --no-color`)
- [x] Bundle size check passes (`npm run size:check`, Core Engine `<= 1,024 B` gzip)
- [x] Security & O(N) performance invariants verified
- [x] Fresh `/verify-simon` subagent returned `PASS`

## Changes made 2026-12-16

### Code & Documentation Changes
- **`src/modules/headings.ts`**:
  - Split preceding thematic breaks off before consecutive Setext headings (`#96`) using O(1) incremental `firstNonIndentedIdx` tracking (eliminating O(N²) backward scans and pre-validation `currentP.slice()` copies; `- item\n` + `=\n`.repeat(5000) dropped from `153.15 ms` → **`3.68 ms`**).
  - Added O(N) `trimLeadingSpacesAndTabs` and `trimSpacesAndTabs` helpers to strip leading/trailing spaces and tabs on Setext heading text lines (`#82`, `#84`) while keeping 0–3 space leading-indent handling and rejecting 4+ space indented underlines.
  - Integrated `Symbol.for('tinymarkdown.bq.lazyLines')` lookup keyed by `IRTuple` reference (`WeakMap<IRTuple, Set<number>>`) so lazy continuation lines inside blockquotes cannot form Setext heading underlines (`#93`) without colliding with identical standalone blocks.
  - Updated `**Supported syntax:**` and `**Not supported:**` JSDoc lists.
- **`src/modules/blockquotes.ts`**:
  - Implemented CommonMark §5.1 lazy continuation tracking (`inOpenParagraph`, `openFenceChar`, `openFenceLen`, `stripNestedQuotes`, `canInterruptParagraph`) so unprefixed lines continue an open blockquote paragraph until a blank line or block-interrupting construct (ATX heading, thematic break, fenced code block, list item, or HTML block Types 1–6) (`#232`, `#233`, `#238`, `#247`, `#250`, `#251`).
  - Replaced repeated regex/slice loop in `stripNestedQuotes` with a single O(D) linear index scan and refactored `parseBlockquotes` to push directly into an accumulator `out: IRTuple[]` (`parseBlockquotesInto`), eliminating O(D³) / O(D²) blowup on deeply nested quotes (`> `.repeat(1000) + `foo` dropped from `283.14 ms` → **`16.19 ms`**).
  - Recorded lazy Setext-underline-like lines in `context.data` via `WeakMap<IRTuple, Set<number>>` under `Symbol.for('tinymarkdown.bq.lazyLines')`.
  - Preserved untouched `IRTuple` references (`currentP.length === lines.length`) and propagated shifted `inheritedLazy` indices (`idx - currentPStart`) across split sub-paragraphs in `parseBlockquotesInto` so literal `>` content (`> a > b\n===`, `> <b>foo</b>\n===`) and paragraphs following nested blockquotes (`> > # Heading\n> foo\n===`) keep their lazy Setext suppression intact.
  - Preserved leading spaces on lazy continuation lines so `lists` (priority 50) does not hijack 4-space-indented `    - bar` (`#238`), letting `indentedCodeBlocks` (priority 55) strip leading spaces cleanly.
  - Updated `**Supported syntax:**` and `**Not supported:**` JSDoc lists.
- **`src/modules/codeBlocks.ts` & `src/modules/htmlUnrestricted.ts`**:
  - Preserved untouched `IRTuple` object references (`result.push(block)`) on fast-skip and unchanged-paragraph paths so `WeakMap<IRTuple, Set<number>>` metadata from `blockquotes` (priority 25) survives intermediate passes (priorities 27.5 and 28) to `headings` (priority 30).
- **`src/modules/tables.ts`**:
  - Rejected blocks starting with a 4+ space indented code line (`INDENTED_CODE_LINE_REGEX`) (`#85`) and required at least one pipe (`|`) in the header or delimiter line (`#87`) so pipe-less Setext/indented-code blocks are not hijacked as 1-column GFM tables.
  - Updated `**Supported syntax:**` and `**Not supported:**` JSDoc lists.
- **Tests (`src/modules/tests/headingsHr.test.ts`, `src/modules/tests/blockquotes.test.ts`, `src/modules/tests/tables.test.ts`)**:
  - Added `test.each` unit test coverage for all Setext edge cases, blockquote lazy continuation & interruption rules, cross-block `> foo\n===\n\nfoo\n===` non-collision, literal `>` / inline HTML / post-nested-blockquote lazy Setext suppression (`> a > b\n===`, `> <b>foo</b>\n===`, `> > # Heading\n> foo\n===`), and table non-hijack cases.
  - Added O(N) / DoS timing guardrails (`< 50ms`) for 5,000-line Setext & ATX inputs, 5,000 repeated `=` underlines after `- item`, 5,000-line lazy blockquotes, and 1,000-level nested blockquotes.
  - Updated the legacy non-lazy blockquote test (`'Before quote\n> Quoted text\nAfter quote'`) to match CommonMark lazy continuation and added a blank-line-separated variant.

### Before / After Conformance & Metrics (`fullCommonMark`)
- **`Setext headings`**: `22/27 (81.5%)` → **`27/27 (100.0%)`** (`+5`)
- **`Block quotes`**: `19/25 (76.0%)` → **`25/25 (100.0%)`** (`+6`)
- **Overall `fullCommonMark`**: `590/652 (90.5%)` → **`603/652 (92.5%)`** (`+13`, including +2 cross-section gains)
- **Bundle Size (`npm run size:check`)**: Core Engine `1,643 B` min / **`847 B` gzip** (`+0 B`, `<= 1,024 B` PASS); Full Library `25,084 B` gzip; Presets Bundle `23,831 B` gzip.
- **Test Suite (`npx vitest run --no-color`)**: `33/33` files passed, `1,857/1,857` tests passed; `npm run typecheck` and `npm run build` passed.

## Steps to verify
Run from `/home/spark/work/TinyMarkdown` (with `export PATH="$HOME/.local/bin:$HOME/.local/node22/bin:$PATH"`):
1. `npm run typecheck` — verify zero TypeScript errors.
2. `npm run build` — verify clean production bundle and declaration build.
3. `npx vitest run --no-color` — verify all 33 test files (1,857 tests, including 5,000-line and depth-1,000 DoS guardrails, cross-block collision test, and recursive lazy-line propagation tests) pass.
4. `npm run size:check` — verify Core Engine remains `847 B` gzip (`<= 1,024 B`).
5. `npm run conformance -- --profile=fullCommonMark` — verify `Setext headings` is `27/27 (100.0%)`, `Block quotes` is `25/25 (100.0%)`, and overall is `603/652 (92.5%)` (`+13` vs baseline).
6. `git diff` — audit `headings.ts`, `blockquotes.ts`, `codeBlocks.ts`, `htmlUnrestricted.ts`, and `tables.ts` for O(N) safety, zero XSS / sentinel leakage, and accurate `**Supported syntax:**` / `**Not supported:**` JSDoc lists.

## Verification brake
- **Pass 1 `/verify-simon` (`c_832c835b74fbd525`)**: `FAIL` (flagged O(N²) backward scan in `headings.ts`, O(D³) nested-blockquote scan in `blockquotes.ts`, and `BQ_LAZY_LINES_KEY` string-key collision) — all 3 fixed.
- **Pass 2 `/verify-simon` (`c_8385fea6ea7288a4`)**: `FAIL` (confirmed Pass 1 Bugs #1 and #2 fixed at `4.55 ms` and `16.55 ms`, caught remaining `WeakMap` tuple-identity drop on literal `>` and split post-nested paragraphs inside `parseBlockquotesInto`) — both fixed.
- **Pass 3 `/verify-simon` Subagent ID**: `c_b593733e3272f130` — **Verdict: `PASS`** (2026-12-16)
  - Verified Pass 2 Bugs A and B fixed (`currentP.length === lines.length` preservation + `inheritedLazy` index remapping across split paragraphs).
  - Verified `npm run typecheck`, `npm run build`, `npm run size:check` (Core Engine `847 B` gzip `<= 1,024 B`), `npx vitest run --no-color` (`33/33` files, `1,857/1,857` tests incl. UI tests), and `npm run conformance` (`Setext headings` `27/27`, `Block quotes` `25/25`, `fullCommonMark` `603/652` = `92.5%`, zero regressions).

## Code improvement opportunities
- `headings.ts` and `blockquotes.ts` both match thematic breaks (`THEMATIC_BREAK_REGEX` / `canInterruptParagraph`) and share the `Symbol.for('tinymarkdown.bq.lazyLines')` key; a tiny shared internal helper or constant module could deduplicate those patterns if more block modules need cross-block lazy-line awareness in future tickets.
- In `blockquotes.ts`, `canInterruptParagraph` handles CommonMark HTML block Types 1–6 via a compact check; if future CommonMark tickets tighten list-item/blockquote interaction (e.g., list lazy continuation inside blockquotes), extracting a shared block-interruption predicate could keep `blockquotes.ts` and `lists.ts` aligned.
- *(From Pass 3 `/verify-simon`)*: If a blockquote contains a fenced code block or raw HTML block immediately followed *without* a blank `>` line by a quoted paragraph with a lazy Setext-like underline, `codeBlocks.ts` (27.5) or `htmlUnrestricted.ts` (28) splits the `IRTuple` without remapping `BQ_LAZY_LINES_KEY`; a shared `remapLazyLines` helper can close that rare edge case if needed later.
