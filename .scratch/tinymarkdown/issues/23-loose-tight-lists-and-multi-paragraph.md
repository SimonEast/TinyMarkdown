# Loose/Tight Lists & Multi-Paragraph Support

Type: feature
Status: open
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

- [ ] Tight lists without blank lines render clean `<li>Item</li>` elements without `<p>` wrappers.
- [ ] List items separated by blank lines merge into a single `<ul>` or `<ol>` container.
- [ ] Loose lists (items separated by blank lines) wrap each item's content in `<p>Item</p>`.
- [ ] If any item in a list is separated by a blank line, the entire list is treated as loose per CommonMark.
- [ ] Multi-paragraph list items (indented by 2+ spaces or a tab after a blank line) append to the preceding `<li>` and wrap each paragraph in `<p>...</p>`.
- [ ] Ordered lists starting with a number other than 1 (e.g. `3. Third`) emit `<ol start="3">`.
- [ ] Ordered lists starting with `1.` omit the `start` attribute (default browser behavior).
- [ ] Ordered lists with blank lines between items maintain continuous incrementing numbers (1, 2, 3...) inside a single `<ol>`.
- [ ] Nested lists inside loose or tight items preserve strict HTML5 nesting (`<li>Parent<ul>...</ul></li>`) via `fixListNesting`.
- [ ] Code footprint in `src/modules/lists.ts` adds fewer than 20 lines of code.
- [ ] All 11 existing list unit tests and new test suite pass with 100% green.
- [ ] Size overhead remains under 100 bytes min+gzip.

## Implementation Tasks

- [ ] **Task 1: Unit Test Suite (TDD)**: Add test cases to `src/modules/tests/lists.test.ts` covering:
  - Tight list verification (asserting absence of `<p>` tags).
  - Loose list verification (asserting presence of `<p>` tags when items have blank lines).
  - Multi-paragraph list items with 2+ space indentation.
  - Multi-paragraph list items with tabs.
  - Ordered list starting at custom numbers (`3.`, `10.`).
  - Ordered list starting at `1.` (no `start` attribute).
  - Continuous numbering across blank lines in ordered lists.
  - Nested lists (tight sublist inside loose outer list).
- [ ] **Task 2: Implementation (`src/modules/lists.ts`)**:
  - Add `isLoose` and `startIdx` tracking to `ListContainer` stack.
  - Implement multi-paragraph continuation check (`lines.every(l => !l.trim() || /^[ ]{2,}|\t/.test(l))`).
  - Implement blank line loose list detection (`if (stack.length > 0) stack[stack.length - 1].isLoose = true`).
  - Implement `markListLoose(startIdx)` helper wrapping item paragraphs in `<p>...</p>`.
  - Implement `<ol start="X">` attribute extraction on list opening.
- [ ] **Task 3: Verification & Size Audit**:
  - Run `npm test` to verify all existing and new list tests pass.
  - Run `npm run test:ui` to ensure no visual regressions in the playground.
  - Run `npm run typecheck` and `npm run size`.
