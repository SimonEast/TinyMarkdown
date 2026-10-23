# Footnotes Plugin

Type: feature
Status: open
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

- [ ] Inline markers `[^1]` and `[^name]` render as `<sup id="fnref-N"><a href="#fn-N" class="footnote-ref">N</a></sup>`.
- [ ] Footnotes are numbered by order of appearance in the text (1-indexed).
- [ ] Footnote definition blocks `[^id]: text` are stripped from the main document body.
- [ ] A `<section class="footnotes"><hr><ol>...</ol></section>` container is appended at the document end.
- [ ] Each footnote item in `<ol>` has the format `<li id="fn-N">content <a href="#fnref-N" class="footnote-backref">↩</a></li>`.
- [ ] Multiple consecutive footnote definitions without blank lines are each recognized and parsed as separate definitions.
- [ ] Multi-line definitions with indented continuation lines (2–4 spaces / tab) are captured as part of the footnote content.
- [ ] Unreferenced footnote definitions are excluded from the bottom list.
- [ ] Unmatched inline markers (no matching definition) remain literal text `[^missing]`.
- [ ] Multiple references to the same footnote reuse the same number.
- [ ] Rich inline formatting (`**bold**`, `*italics*`, `` `code` ``, `[links]`) inside footnote text renders correctly.
- [ ] Core engine (`src/engine.ts`) remains 100% untouched.
- [ ] Module size is < 350 bytes min+gzip.
- [ ] Playground UI (`demo/`) automatically reflects `footnotes` via dynamic discovery.
- [ ] Full test coverage in `src/modules/tests/footnotes.test.ts` passing all assertions.

## Implementation Tasks

- [ ] **Task 1: Unit Test Suite (TDD)**: Create `src/modules/tests/footnotes.test.ts` covering:
  - Basic numeric and named footnotes.
  - Numbering by order of appearance in text.
  - Multiple definitions in a single block without blank lines.
  - Multi-line definitions with indentation.
  - Unreferenced definitions (omitted from bottom list).
  - Missing definitions (literal text `[^missing]`).
  - Rich inline formatting in definitions (bold, italics, code, links).
  - Multiple references to the same footnote.
  - Document with no footnotes (no `<section class="footnotes">` emitted).
- [ ] **Task 2: Implementation (`src/modules/footnotes.ts`)**:
  - Implement `footnotes: Plugin` with:
    - Phase 2 Block Hook (priority 35): parse definitions, reset per-parse state, emit `footnote-def` tuples.
    - Phase 5 Inline Hook (priority 85): match `\[\^([^\]]+)\]`, assign numbers by appearance, emit `<sup>`.
    - Phase 6 Render Hook (priority 60): strip `<footnote-def>` from HTML, append `<section class="footnotes">`.
- [ ] **Task 3: Export & Public API**:
  - Export `footnotes` from `src/modules/footnotes.ts`.
  - Re-export `footnotes` in `src/index.ts`.
- [ ] **Task 4: Size & Playground Verification**:
  - Run `npm run size` to measure the new module bundle size and update `demo/build-stats.json`.
  - Add friendly name and sample scenario to playground (`demo/`).
  - Run `npm run test:ui` to ensure no visual regressions.
