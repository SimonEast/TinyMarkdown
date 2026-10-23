# Tables Plugin (GFM Pipe Tables)

Type: feature
Status: open
Blocked by: None

## What to build

Implement the GitHub-Flavored Markdown (GFM) pipe table extension as an opt-in plugin module (`tables`) in `src/modules/tables.ts` and export it via `src/index.ts`:

- Parse pipe table blocks containing a header row, delimiter row, and optional body rows into TinyMarkdown's flat Intermediate Representation (IR) tuples.
- Map table structure into flat IR container and leaf tuples:
  - `['table']`
  - `['thead']`, `['tr']`, `['th', 'Header', { align }]`..., `['/tr']`, `['/thead']`
  - `['tbody']`, `['tr']`, `['td', 'Cell', { align }]`..., `['/tr']`, `['/tbody']`
  - `['/table']`
- Parse column alignment flags in the delimiter row (`:---` -> `left`, `:---:` -> `center`, `---:` -> `right`) into clean HTML `align` attributes on each corresponding `th` and `td` tuple.
- Keep alignment logic built directly into the module (~11 lines) rather than splitting into an external module, maximizing simplicity and avoiding boilerplate overhead.
- Handle escaped pipes (`\|`) within table cells so that literal pipe characters in code spans or text do not break column boundaries.
- Support compact tables without outer boundary pipes (e.g. `Col 1 | Col 2\n--- | ---`).
- Verify full compatibility with inline formatting: ensure bold, italics, inline code, links, and HTML whitelist tags render seamlessly within table cells via TinyMarkdown's downstream inline phases.
- Zero engine bloat: Leverage the engine's existing tag-agnostic stack serializer (`serializeIR`) with 0 modifications to `src/engine.ts`.
- Enforce strict size budget: Keep `tables` plugin under 350 bytes min+gzip.

## Acceptance criteria

- [ ] Standard GFM pipe table parses into `<table>`, `<thead>`, `<tbody>`, `<tr>`, `<th>`, and `<td>` elements.
- [ ] Delimiter row alignments (`:---`, `:---:`, `---:`) correctly generate `align="left"`, `align="center"`, and `align="right"` attributes on `<th>` and `<td>`.
- [ ] Unaligned columns omit the `align` attribute (default browser alignment).
- [ ] Compact tables without leading or trailing outer pipe characters are parsed correctly.
- [ ] Escaped pipes (`\|`) within cell content do not trigger column splitting and are rendered as literal `|`.
- [ ] Missing trailing cells in ragged rows default to empty strings without throwing errors.
- [ ] Paragraphs containing pipe characters without a valid delimiter row (dashes and colons only) remain standard `<p>` elements.
- [ ] Inline formatting works inside table cells: `**bold**`, `*italics*`, `` `code` ``, `[link](url)`, and inline HTML tags render correctly.
- [ ] Core engine (`src/engine.ts`) remains 100% untouched.
- [ ] Module size is < 350 bytes min+gzip.
- [ ] Playground UI (`demo/`) automatically reflects `tables` via dynamic module discovery and `verify-size`.
- [ ] Full test coverage in `src/modules/tests/tables.test.ts` passing all assertions.

## Implementation Tasks

- [ ] **Task 1: Unit Test Suite (TDD)**: Create `src/modules/tests/tables.test.ts` covering:
  - Standard multi-column tables with headers and body rows.
  - Column alignment combinations (left, center, right, default).
  - Compact tables without leading/trailing outer pipes.
  - Cells with escaped pipes (`\|`).
  - Cells with inline formatting (`**bold**`, `*italics*`, `` `code` ``, links).
  - Edge cases: ragged rows (fewer cells than headers), extra whitespace, non-table paragraphs with pipes.
- [ ] **Task 2: Implementation (`src/modules/tables.ts`)**:
  - Implement `tables: Plugin` with a `phase: 'block'` hook (priority 40).
  - Implement pure row splitter handling escaped pipes and cell trimming.
  - Implement delimiter row validator and alignment extractor.
  - Generate flat IR tuples for `table`, `thead`, `tbody`, `tr`, `th`, and `td`.
- [ ] **Task 3: Export & Public API**:
  - Export `tables` from `src/modules/tables.ts`.
  - Re-export `tables` in `src/index.ts`.
- [ ] **Task 4: Size & Playground Verification**:
  - Run `npm run size` to measure the new module bundle size and update `demo/build-stats.json`.
  - Verify that `tables` appears in the interactive playground dropdown with its size badge and functional toggle.
  - Run `npm run test:ui` to ensure no visual regressions.
- [ ] **Task 5: Documentation**:
  - Document `tables` plugin in `README.md` or API documentation.
