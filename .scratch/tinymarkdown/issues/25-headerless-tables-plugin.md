# Headerless Tables Plugin (MultiMD Syntax)

Type: feature
Status: open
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

- [ ] Tables starting with a delimiter row parse into `<table><tbody><tr><td>...</td></tr></tbody></table>` without `<thead>`.
- [ ] Tables with empty header cells (`| | |`) above a delimiter row omit `<thead>` and render purely as `<tbody>` with `<td>` cells.
- [ ] Column alignments in the delimiter row apply to all body cells (`align="left"`, `align="center"`, `align="right"`).
- [ ] Compact headerless tables without outer boundary pipes parse correctly.
- [ ] Escaped pipes (`\|`) within cells do not split columns and render as literal `|`.
- [ ] Inline formatting (`**bold**`, `*italics*`, `` `code` ``, `[link](url)`) inside cells renders properly.
- [ ] If `tables` plugin is NOT enabled, `headerlessTables` does not parse tables (leaves input as standard `<p>` paragraphs).
- [ ] Core engine (`src/engine.ts`) remains 100% untouched.
- [ ] Module size is < 200 bytes min+gzip.
- [ ] Full test coverage in `src/modules/tests/headerlessTables.test.ts` passing all assertions.

## Implementation Tasks

- [ ] **Task 1: Unit Test Suite (TDD)**: Create `src/modules/tests/headerlessTables.test.ts` covering:
  - Headerless table starting with delimiter row.
  - Headerless table with empty header row (`| | |`).
  - Column alignment in headerless tables.
  - Compact syntax without outer pipes.
  - Escaped pipes in cells (`\|`).
  - Inline formatting inside cells.
  - Verification that without `tables` plugin, `headerlessTables` leaves text as `<p>`.
- [ ] **Task 2: Implementation (`src/modules/headerlessTables.ts`)**:
  - Export `TABLES_ACTIVE` symbol in `src/modules/tables.ts` and tag `blocks` during its block hook.
  - Implement `headerlessTables: Plugin` block hook (priority 45) verifying `TABLES_ACTIVE`.
  - Parse delimiter-first and empty-header patterns into `table` -> `tbody` -> `tr` -> `td` tuples.
- [ ] **Task 3: Export & Public API**:
  - Export `headerlessTables` from `src/modules/headerlessTables.ts`.
  - Re-export `headerlessTables` in `src/index.ts`.
- [ ] **Task 4: Size & Playground Integration**:
  - Run `npm run size` to verify module size budget (< 200 B min+gzip).
  - Add friendly name to `demo/modules-registry.ts`.
  - Run `npm run test:ui` to ensure no visual regressions.
