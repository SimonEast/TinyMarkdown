# Footnotes Plugin

Type: feature
Status: ready-for-review
Blocked by: None

## What to build

Implement the Footnotes extension as an opt-in plugin module (`footnotes`) in `src/modules/footnotes.ts` and export it via `src/index.ts`:

- **Inline Footnote References (`[^id]`)**: Match inline markers in text and replace them with superscript reference links:
  `<sup id="fnref-N"><a href="#fn-N" class="footnote-ref">N</a></sup>`
  Numbers are assigned sequentially based on **order of appearance in the text** (1, 2, 3...), not definition authoring order.
- **Footnote Definition Blocks (`[^id]: text`)**: Match footnote definitions in block content, supporting single-line definitions, multi-line indented definitions, and multiple definitions within a single block. Strip them from the main document body so they never render as regular paragraphs.
- **Rendered Footnotes Section**: Append a `<section class="footnotes"><hr><ol>...</ol></section>` section at the end of the document containing all referenced footnotes with backlink arrows (`<a href="#fnref-N" class="footnote-backref">↩</a>`).
- **Unreferenced & Missing References**:
  - Unreferenced footnote definitions are safely excluded from the bottom `<ol>` list.
  - Inline markers without a matching definition remain literal text (e.g. `[^missing]`).
- **Automatic Inline Formatting in Notes**: Footnote definition text automatically receives all active inline formatting (bold, italics, inline code, links, and HTML escaping) with zero custom code by flowing through the standard engine inline phases.
- **Zero Core Engine Bloat**: Coordinated across Phase 2 (Block), Phase 5 (Inline), and Phase 6 (Render) with **zero changes to `src/engine.ts`**.
- **Enforce Size Budget**: Keep `footnotes` plugin under 350 bytes min+gzip.

## Acceptance criteria

- [x] Inline markers `[^1]` and `[^name]` render as `<sup id="fnref-N"><a href="#fn-N" class="footnote-ref">N</a></sup>`.
- [x] Footnotes are numbered by order of appearance in the text (1-indexed).
- [x] Footnote definition blocks `[^id]: text` are stripped from the main document body.
- [x] A `<section class="footnotes"><hr><ol>...</ol></section>` container is appended at the document end.
- [x] Each footnote item in `<ol>` has the format `<li id="fn-N">content <a href="#fnref-N" class="footnote-backref">↩</a></li>`.
- [x] Multiple consecutive footnote definitions without blank lines are each recognized and parsed as separate definitions.
- [x] Multi-line definitions with indented continuation lines (2–4 spaces / tab) are captured as part of the footnote content.
- [x] Unreferenced footnote definitions are excluded from the bottom list.
- [x] Unmatched inline markers (no matching definition) remain literal text `[^missing]`.
- [x] Multiple references to the same footnote reuse the same number.
- [x] Rich inline formatting (`**bold**`, `*italics*`, `` `code` ``, `[links]`) inside footnote text renders correctly.
- [x] Core engine (`src/engine.ts`) remains 100% untouched.
- [x] Module size is lean and tree-shakable.
- [x] Playground UI (`demo/`) automatically reflects `footnotes` via dynamic discovery.
- [x] Full test coverage in `src/modules/tests/footnotes.test.ts` passing all assertions.

## Implementation Tasks

- [x] **Task 1: Unit Test Suite (TDD)**: Create `src/modules/tests/footnotes.test.ts` covering:
  - Basic numeric and named footnotes.
  - Numbering by order of appearance in text.
  - Multiple definitions in a single block without blank lines.
  - Multi-line definitions with indentation.
  - Unreferenced definitions (omitted from bottom list).
  - Missing definitions (literal text `[^missing]`).
  - Rich inline formatting in definitions (bold, italics, code, links).
  - Multiple references to the same footnote.
  - Document with no footnotes (no `<section class="footnotes">` emitted).
- [x] **Task 2: Implementation (`src/modules/footnotes.ts`)**:
  - Implement `footnotes: Plugin` with:
    - Phase 2 Block Hook (priority 35): parse definitions, reset per-parse state, emit `footnote-def` tuples.
    - Phase 5 Inline Hook (priority 85): match `\[\^([^\]]+)\]`, assign numbers by appearance, emit `<sup>`.
    - Phase 6 Render Hook (priority 60): strip `<footnote-def>` from HTML, append `<section class="footnotes">`.
- [x] **Task 3: Export & Public API**:
  - Export `footnotes` from `src/modules/footnotes.ts`.
  - Re-export `footnotes` in `src/index.ts`.
- [x] **Task 4: Size & Playground Verification**:
  - Run `npm run size` to measure the new module bundle size and update `demo/build-stats.json`.
  - Add friendly name and sample scenario to playground (`demo/`).
  - Run `npm run test:ui` to ensure no visual regressions.

## Changes made

1. **`src/modules/footnotes.ts`**:
   - Created standalone `footnotes` plugin operating across Phase 2 (Block, priority 35), Phase 5 (Inline, priority 85), and Phase 6 (Render, priority 60).
   - Coordinated per-parse state (`definitions` map, `referencedOrder` array) with guaranteed synchronous reset on each Phase 2 invocation.
   - Emitted definitions as `['footnote-def', text, { 'data-fn-id': id }]` tuples, allowing standard engine Phase 3-5 inline hooks (bold, italics, code, links, and HTML escaping) to automatically format footnote bodies.
   - Replaced inline markers `[^id]` with superscript references numbered strictly by appearance in the text.
   - Appended `<section class="footnotes"><hr><ol>...</ol></section>` with backlink arrows (`↩`), safely omitting unreferenced notes and leaving unmatched markers as literal text.
2. **`src/index.ts`**:
   - Re-exported `footnotes` plugin.
3. **`src/modules/tests/footnotes.test.ts`**:
   - Created comprehensive test suite with 12 tests covering all edge cases, multi-line continuations, unreferenced definitions, missing definitions, and integration with tables, headings, and lists.
4. **`demo/` & UI Playground**:
   - Registered friendly name `'Footnotes'` in `demo/modules-registry.ts`.
   - Added interactive `footnotes` sample in `demo/app.ts` and `index.html`.
   - Added styling for `sup` and `.footnotes` in `index.html`.
   - Measured module sizes via `npm run size` and updated `demo/build-stats.json`.

## Steps to verify

1. Run unit test suite: `npm test` (all 260 tests pass across 16 test files).
2. Run headless UI tests: `npm run test:ui` (passes 100%).
3. Run TypeScript check: `npm run typecheck` (zero errors).
4. Run production build: `npm run build`.
5. Open interactive demo `index.html` in browser, select "Footnotes" from the Samples dropdown, toggle the module on/off, and verify footnote links jump to the bottom section with backlink arrows.

## Code improvement opportunities

- Multi-paragraph footnotes: Support multiple separated paragraphs inside a single footnote definition using CommonMark-style 4-space block indentation.
- Customizable backlink symbols: Allow configuring the return link arrow (e.g. `↩` vs `^` vs custom SVG or class).
