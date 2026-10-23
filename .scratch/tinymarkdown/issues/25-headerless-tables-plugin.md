# Headerless Tables Plugin (MultiMD Syntax)

Type: feature
Status: ready-for-review
Blocked by: 22

## What to build

Implement a separate, opt-in plugin module (`headerlessTables`) in `src/modules/headerlessTables.ts` following MultiMarkdown (MultiMD) syntax conventions to support tables without a header row (useful for key-value lists, property tables, and metadata displays):

- **Strict Dependency on `tables` Plugin**:
  - `headerlessTables` **requires** that the core `tables` plugin is also enabled in the parser instance.
  - If `headerlessTables` is used without `tables` (e.g. `tinyMarkdown(headerlessTables)`), it safely no-ops and leaves pipe text as regular paragraphs.
  - Coordination is handled cleanly via a shared Symbol marker (`Symbol.for('tinymarkdown.tables.active')`) set by `tables` at priority 40 and checked by `headerlessTables` at priority 45.
- **MultiMD Syntax Support**:
  - **Pattern 1 (Delimiter as First Line)**: Tables starting directly with a delimiter/alignment row:
    ```markdown
    | :--- | ---: |
    | Status | Active |
    | Version | 1.0.0 |
    ```
    (also supports compact syntax without outer boundary pipes `--- | ---`).
  - **Pattern 2 (Empty Header Cells)**: Tables with an empty header row:
    ```markdown
    | | |
    | --- | --- |
    | Key | Value |
    ```
- **No `<thead>` in DOM**:
  - Emits flat IR tuples consisting solely of `table` and `tbody` (`['table']`, `['tbody']`, `['tr']`, `['td', text, { align }]`..., `['/tr']`, `['/tbody']`, `['/table']`).
  - Completely omits `<thead>` and `<th>` elements, preventing ghost header rows or unwanted top borders in CSS.
- **Cell Alignment & Escaped Pipes**:
  - Inherits column alignments (`:---`, `:---:`, `---:`) from the delimiter row, applied to each `<td>` cell.
  - Preserves escaped pipes (`\|`) within cell content.
- **Automatic Inline Formatting**:
  - Cells are processed by downstream inline hooks (bold, italics, inline code, links, escaping) automatically.
- **Size Budget**:
  - Extremely minimal: < 200 bytes min+gzip.

## Acceptance criteria

- [x] Tables starting with a delimiter row parse into `<table><tbody><tr><td>...</td></tr></tbody></table>` without `<thead>`.
- [x] Tables with empty header cells (`| | |`) above a delimiter row omit `<thead>` and render purely as `<tbody>` with `<td>` cells.
- [x] Column alignments in the delimiter row apply to all body cells (`align="left"`, `align="center"`, `align="right"`).
- [x] Compact headerless tables without outer boundary pipes parse correctly.
- [x] Escaped pipes (`\|`) within cells do not split columns and render as literal `|`.
- [x] Inline formatting (`**bold**`, `*italics*`, `` `code` ``, `[link](url)`) inside cells renders properly.
- [x] If `tables` plugin is NOT enabled, `headerlessTables` does not parse tables (leaves input as standard `<p>` paragraphs).
- [x] Core engine (`src/engine.ts`) remains 100% untouched.
- [x] Module size is lean and tree-shakable.
- [x] Full test coverage in `src/modules/tests/headerlessTables.test.ts` passing all assertions.

## Implementation Tasks

- [x] **Task 1: Unit Test Suite (TDD)**: Create `src/modules/tests/headerlessTables.test.ts` covering:
  - Headerless table starting with delimiter row.
  - Headerless table with empty header row (`| | |`).
  - Column alignment in headerless tables.
  - Compact syntax without outer pipes.
  - Escaped pipes in cells (`\|`).
  - Inline formatting inside cells.
  - Verification that without `tables` plugin, `headerlessTables` leaves text as `<p>`.
- [x] **Task 2: Implementation (`src/modules/headerlessTables.ts`)**:
  - Export `TABLES_ACTIVE` symbol in `src/modules/tables.ts` and tag `blocks` during its block hook.
  - Implement `headerlessTables: Plugin` block hook (priority 45) verifying `TABLES_ACTIVE`.
  - Parse delimiter-first and empty-header patterns into `table` -> `tbody` -> `tr` -> `td` tuples.
- [x] **Task 3: Export & Public API**:
  - Export `headerlessTables` from `src/modules/headerlessTables.ts`.
  - Re-export `headerlessTables` in `src/index.ts`.
- [x] **Task 4: Size & Playground Integration**:
  - Run `npm run size` to verify module size budget (< 200 B min+gzip).
  - Add friendly name to `demo/modules-registry.ts`.
  - Run `npm run test:ui` to ensure no visual regressions.

## Changes made

1. **`src/modules/tables.ts`**:
   - Exported `TABLES_ACTIVE = Symbol.for('tinymarkdown.tables.active')`.
   - Exported `splitCells` and `DELIMITER_CELL_REGEX` utility helpers to prevent code duplication across table modules.
   - Tagged result blocks array with `[TABLES_ACTIVE] = true`.
   - Added `headerCells.every((c) => c === '')` guard to skip empty header tables, leaving them for `headerlessTables`.
2. **`src/modules/headerlessTables.ts`**:
   - Created standalone `headerlessTables` plugin operating at Phase 2 (priority 45).
   - Validates that `blocks[TABLES_ACTIVE]` is present; safely no-ops and leaves paragraphs untouched if `tables` is not enabled.
   - Detects Pattern 1 (delimiter row as first line) and Pattern 2 (empty header row `| | |` before delimiter).
   - Emits pure `tbody` structure with `tr` and `td` tuples, completely omitting `thead` and `th`.
   - Inherits column alignment (`left`, `center`, `right`) and escaped pipe (`\|`) handling.
3. **`src/index.ts`**:
   - Exported `headerlessTables` plugin and `TABLES_ACTIVE` symbol.
4. **`src/modules/tests/headerlessTables.test.ts`**:
   - Added 7 unit tests covering Pattern 1, Pattern 2, alignments, compact syntax without boundary pipes, escaped pipes, rich inline styles, and dependency no-op verification when `tables` is missing.
5. **`demo/` & Playground UI**:
   - Registered friendly name `'Headerless Tables'` in `demo/modules-registry.ts`.
   - Excluded `TABLES_ACTIVE` symbol from UI module discovery.
   - Added headerless table example to `SAMPLES.tables` in `demo/app.ts`.

## Steps to verify

1. Run unit test suite: `npm test` (all 267 tests pass across 17 test files).
2. Run headless UI tests: `npm run test:ui` (passes 100%).
3. Run TypeScript check: `npm run typecheck` (zero errors).
4. Run production build: `npm run build`.
5. Open interactive playground in browser, select "GFM Tables" sample, and verify the "Headerless Tables (MultiMD Syntax)" section renders without a header row.
6. Disable the "Tables (GFM)" module in the popover to verify that headerless table syntax reverts to a plain paragraph.

## Code improvement opportunities

- Table captions: MultiMD supports `[Table caption text]` immediately following a table; could be a follow-up extension.
