# Loose/Tight Lists & Multi-Paragraph Support

Type: feature
Status: ready-for-review
Blocked by: None

## What to build

Enhance `src/modules/lists.ts` to implement CommonMark parity for loose vs. tight lists, multi-paragraph continuation lines, and custom ordered list starting numbers:

- **Unified Single Container Across Blank Lines**: When list items are separated by blank lines (e.g. `- Item 1\n\n- Item 2`), merge them into a single `<ul>` or `<ol>` container rather than fragmenting into multiple 1-item lists.
- **Multi-Paragraph List Items**: When a block following an active list item has no bullet marker but is indented with 2+ spaces or a tab, treat it as a continuation paragraph of the active `<li>` rather than closing the container.
- **CommonMark Loose List Semantics**: If a list has blank lines between items or contains multi-paragraph items, mark it as `isLoose = true`. Upon container closure, wrap each paragraph of every item in that list in `<p>...</p>`.
- **Tight List Preservation**: Lists without blank lines or continuation paragraphs remain clean without `<p>` wrappers (essential for modern web components and minimal styling).
- **Custom Ordered List Start (`<ol start="X">`)**: Extract the starting number from the first item of an ordered list (e.g. `3. Item`) and set the `start` attribute if it is not 1 (`<ol start="3">`).
- **Extreme Minimalism**: Implement all enhancements within ~18–20 lines of clean functional code in `src/modules/lists.ts` with zero engine changes.

## Acceptance criteria

- [x] Tight lists without blank lines render clean `<li>Item</li>` elements without `<p>` wrappers.
- [x] List items separated by blank lines merge into a single `<ul>` or `<ol>` container.
- [x] Loose lists (items separated by blank lines) wrap each item's content in `<p>Item</p>`.
- [x] If any item in a list is separated by a blank line, the entire list is treated as loose per CommonMark.
- [x] Multi-paragraph list items (indented by 2+ spaces or a tab after a blank line) append to the preceding `<li>` and wrap each paragraph in `<p>...</p>`.
- [x] Ordered lists starting with a number other than 1 (e.g. `3. Third`) emit `<ol start="3">`.
- [x] Ordered lists starting with `1.` omit the `start` attribute (default browser behavior).
- [x] Ordered lists with blank lines between items maintain continuous incrementing numbers (1, 2, 3...) inside a single `<ol>`.
- [x] Nested lists inside loose or tight items preserve strict HTML5 nesting (`<li>Parent<ul>...</ul></li>`) via `fixListNesting`.
- [x] Code footprint in `src/modules/lists.ts` adds fewer than 20 lines of functional code.
- [x] All 11 existing list unit tests and new test suite pass with 100% green.
- [x] Size overhead remains under 100 bytes min+gzip.

## Implementation Tasks

- [x] **Task 1: Unit Test Suite (TDD)**: Add test cases to `src/modules/tests/lists.test.ts` covering:
  - Tight list verification (asserting absence of `<p>` tags).
  - Loose list verification (asserting presence of `<p>` tags when items have blank lines).
  - Multi-paragraph list items with 2+ space indentation.
  - Multi-paragraph list items with tabs.
  - Ordered list starting at custom numbers (`3.`, `10.`).
  - Ordered list starting at `1.` (no `start` attribute).
  - Continuous numbering across blank lines in ordered lists.
  - Nested lists (tight sublist inside loose outer list).
- [x] **Task 2: Implementation (`src/modules/lists.ts`)**:
  - Add `isLoose` and `items` tuple tracking to `ListContainer` stack.
  - Implement multi-paragraph continuation check (`lines.every(l => !l.trim() || /^[ ]{2,}|\t/.test(l))`).
  - Implement blank line loose list detection (`if (i === 0 && stack.length > 0) stack.forEach((c) => (c.isLoose = true))`).
  - Implement `popContainer()` helper wrapping loose item paragraphs safely using pre-inline sentinels (`\u0002` / `\u0003`) replaced in render phase (`fixListNesting`).
  - Implement `<ol start="X">` attribute extraction on list opening.
- [x] **Task 3: Verification & Size Audit**:
  - Run `npm test` to verify all existing and new list tests pass (248 tests green).
  - Run `npm run test:ui` to ensure no visual regressions in the playground (100% passing).
  - Run `npm run typecheck` and `npm run size`.

## Changes made

1. **`src/modules/lists.ts`**:
   - Added `items: IRTuple[]` and `isLoose?: boolean` to `ListContainer`.
   - Factored out `popContainer()` which wraps items in loose lists into paragraph sentinels (`\u0002...\u0003`) when containers close, protecting them from premature HTML escaping in Phase 4 while allowing standard Phase 5 inline formatting.
   - Replaced redundant `closeAllContainers()` logic with `closeContainersUntil(-1)`.
   - Added multi-paragraph continuation support: indented lines (2+ spaces or tab) are unindented and appended to the active `li` tuple, marking the list container as loose.
   - Added code block boundary protection: when a 4-space/tab indented block occurs with no subsequent list items, it closes the list container so `indentedCodeBlocks` can process it as a standalone `<pre><code>` block.
   - Extracted starting numbers for ordered lists, generating `<ol start="X">` attributes when start number is not 1.
   - Updated `fixListNesting` render phase hook to convert paragraph sentinels into `<p>...</p>` tags while preserving strict HTML5 nested list closure.
2. **`src/modules/tests/lists.test.ts`**:
   - Updated existing loose list test to expect CommonMark `<p>` tags.
   - Added 8 new test cases covering loose lists, multi-paragraph items, tabbed continuations, custom `<ol start>`, and inline styles inside multi-paragraph items.
3. **`demo/app.ts`**:
   - Updated sample markdown for lists to showcase loose lists, multi-paragraph continuation, and custom `<ol start>` numbering.

## Steps to verify

1. Run unit tests: `npm test` (all 248 tests pass across 15 test suites).
2. Run headless browser UI verification: `npm run test:ui` (passes 100%).
3. Run TypeScript typecheck: `npm run typecheck` (zero errors).
4. Run bundle size measurement: `npm run size`.
5. Run build: `npm run build`.

## Code improvement opportunities

- Could support CommonMark lazy continuation lines (unindented continuation lines that don't look like block starters) as an opt-in extended rule.
