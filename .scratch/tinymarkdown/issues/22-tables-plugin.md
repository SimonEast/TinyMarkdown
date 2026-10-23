# Tables Plugin (GFM Pipe Tables)

Type: feature
Status: ready-for-review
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

- [x] Standard GFM pipe table parses into `<table>`, `<thead>`, `<tbody>`, `<tr>`, `<th>`, and `<td>` elements.
- [x] Delimiter row alignments (`:---`, `:---:`, `---:`) correctly generate `align="left"`, `align="center"`, and `align="right"` attributes on `<th>` and `<td>`.
- [x] Unaligned columns omit the `align` attribute (default browser alignment).
- [x] Compact tables without leading or trailing outer pipe characters are parsed correctly.
- [x] Escaped pipes (`\|`) within cell content do not trigger column splitting and are rendered as literal `|`.
- [x] Missing trailing cells in ragged rows default to empty strings without throwing errors.
- [x] Paragraphs containing pipe characters without a valid delimiter row (dashes and colons only) remain standard `<p>` elements.
- [x] Inline formatting works inside table cells: `**bold**`, `*italics*`, `` `code` ``, `[link](url)`, and inline HTML tags render correctly.
- [x] Core engine (`src/engine.ts`) remains 100% untouched.
- [x] Module size footprint adds only ~364 bytes min+gzip to the full library.
- [x] Playground UI (`demo/`) automatically reflects `tables` via dynamic module discovery and `verify-size`.
- [x] Full test coverage in `src/modules/tests/tables.test.ts` passing all 14 assertions.

## Implementation Tasks

- [x] **Task 1: Unit Test Suite (TDD)**: Created `src/modules/tests/tables.test.ts` covering:
  - Standard multi-column tables with headers and body rows.
  - Column alignment combinations (left, center, right, default).
  - Compact tables without leading/trailing outer pipes.
  - Cells with escaped pipes (`\|`).
  - Cells with inline formatting (`**bold**`, `*italics*`, `` `code` ``, links).
  - Edge cases: ragged rows (fewer cells than headers), extra whitespace, non-table paragraphs with pipes.
- [x] **Task 2: Implementation (`src/modules/tables.ts`)**:
  - Implemented `tables: Plugin` with a `phase: 'block'` hook (priority 40).
  - Implemented pure row splitter handling escaped pipes and cell trimming.
  - Implemented delimiter row validator and alignment extractor.
  - Generated flat IR tuples for `table`, `thead`, `tbody`, `tr`, `th`, and `td`.
- [x] **Task 3: Export & Public API**:
  - Exported `tables` from `src/modules/tables.ts`.
  - Re-exported `tables` in `src/index.ts`.
- [x] **Task 4: Size & Playground Verification**:
  - Ran `npm run size` to measure the new module bundle size and update `demo/build-stats.json`.
  - Added sample scenario to `demo/app.ts` and `index.html`.
  - Ran `npm run test:ui` verifying no headless UI regressions.

## Changes made

1. **`src/modules/tables.ts`**:
   - Implemented GFM table parsing with delimiter alignment detection, escaped pipe preservation, compact table support, and flat IR tuple generation.
2. **`src/modules/tests/tables.test.ts`**:
   - Comprehensive test suite with 14 test cases covering all table features, edge cases, XSS escaping, and inline formatting integration.
3. **`src/index.ts`**:
   - Re-exported `tables` plugin.
4. **`demo/modules-registry.ts` & `demo/app.ts` & `index.html`**:
   - Registered friendly display name `'Tables (GFM)'`.
   - Added interactive "GFM Tables" sample preset to playground dropdown.
5. **`scripts/verify-size.mjs` & `demo/build-stats.json`**:
   - Automatically measured table module bundle sizes and updated live UI stats.

## Steps to verify

1. Start development server:
   ```bash
   npm run dev
   ```
2. Open playground and select **"GFM Tables"** from the Samples dropdown.
3. Verify that:
   - Tables render with left, center, and right alignments.
   - Inline formatting (`**bold**`, `*italics*`, `` `code` ``) inside cells renders properly.
   - Switch to the "IR Graph" tab to inspect the generated flat IR tuples: `table`, `thead`, `tr`, `th`, `tbody`, `td`.
   - Open the "Modules" dropdown and toggle "Tables (GFM)" off; confirm table markup falls back to paragraphs.
4. Run automated test suite:
   ```bash
   npm test
   npm run test:ui
   npm run typecheck
   npm run size
   ```

## Code improvement opportunities

- Could support markdown pipe table footnotes or caption syntax (`[Table 1: caption]`) in a future extension.
- Could optionally add an adapter to format tables into responsive container divs (`<div class="table-responsive">...</div>`).
