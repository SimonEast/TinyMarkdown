# Setext Headings Support (Underline Syntax for H1 and H2)

Type: feature
Status: open
Blocked by: None

## What to build

Enhance `src/modules/headings.ts` to support CommonMark §4.3 **Setext headings** (underlined headings) in addition to existing ATX `#` headings:

- **Level 1 Setext Heading**: Text line(s) followed by a line of one or more `=` characters (e.g. `Heading 1\n=======`) -> `<h1>Heading 1</h1>`.
- **Level 2 Setext Heading**: Text line(s) followed by a line of one or more `-` characters (e.g. `Heading 2\n-------`) -> `<h2>Heading 2</h2>`.

### Syntax Specifications & Rules

1. **Underline Format**:
   - Matches `^[ \t]{0,3}(=+|-+)[ \t]*$`.
   - Allows up to 3 leading indentation spaces.
   - May consist of any number of `=` or `-` characters (e.g. `===`, `=`, `---`, `----------`).
   - Trailing spaces/tabs are allowed.
2. **Preceding Content**:
   - The line(s) immediately preceding the underline become the heading content.
   - Leading and trailing whitespace of the heading content is trimmed.
   - Multi-line text before an underline is combined into a single heading element (with internal line breaks normalized to spaces or preserved).
3. **Precedence with Horizontal Rules (`<hr>`)**:
   - When `---` follows a line of text in the same block, it forms a Setext `<h2>` heading.
   - When `---` is preceded by a blank line (or appears as the first line of a block), it remains a horizontal rule (`<hr>`), parsed by `src/modules/hr.ts` at priority 35.
4. **Precedence with ATX Headings**:
   - Can be interleaved freely in the same document with `#` ATX headings.
5. **No Underline Preceding Content**:
   - A line of `===` with no preceding text does not create a heading (rendered as `<p>===</p>`).
6. **Interaction with Inline Formatting**:
   - Inner inline formatting (`**bold**`, `*italic*`, `[link](...)`, `` `code` ``) inside Setext headings is preserved and processed through subsequent inline hooks.

---

## Acceptance Criteria

- [ ] `Text\n===` parses as `<h1>Text</h1>`.
- [ ] `Text\n---` parses as `<h2>Text</h2>`.
- [ ] Underlines with varying lengths (`=`, `==`, `========`, `-`, `--`, `--------`) parse correctly.
- [ ] Underlines with up to 3 leading spaces (`   ===`) parse correctly.
- [ ] Underlines with trailing spaces/tabs parse correctly.
- [ ] Standalone `===` without preceding text renders as a paragraph (`<p>===</p>`).
- [ ] Standalone `---` without preceding text (or preceded by a blank line) renders as a thematic break (`<hr>`).
- [ ] Multi-line heading text before an underline is supported (`Line 1\nLine 2\n===`).
- [ ] Text before a Setext heading in the same paragraph is flushed as a normal paragraph (`Intro\n\nTitle\n===` or `Intro\nTitle\n===`).
- [ ] Rich inline formatting (bold, italic, links, inline code) inside Setext headings is correctly rendered.
- [ ] Fully integrated into `basicPreset` and `standardPreset` via the existing `headings` module export.
- [ ] Zero engine bloat (`src/engine.ts` remains untouched).
- [ ] Unit tests in `src/modules/tests/headingsHr.test.ts` updated with 100% passing tests.
- [ ] Update companion ticket #29 (`.scratch/tinymarkdown/issues/29-known-limitations-and-unsupported-syntax.md`) removing Setext headings from the unsupported limitations list.

---

## Implementation Tasks

- [ ] **Task 1: Unit Test Suite (`src/modules/tests/headingsHr.test.ts`)**:
  - Add test cases for Setext H1 (`===`) and Setext H2 (`---`).
  - Add test cases for varying underline lengths and whitespace indentation.
  - Add test cases for precedence between Setext H2 and standalone `<hr>` rules.
  - Add test cases for inline formatting inside Setext headings.
  - Add test cases for paragraphs containing both intro text and Setext headings.
- [ ] **Task 2: Implementation (`src/modules/headings.ts`)**:
  - Define `SETEXT_UNDERLINE_REGEX = /^[ \t]{0,3}(=+|-+)[ \t]*$/`.
  - Update fast path check in `parseHeadingBlock` to also include `=` and `-` characters.
  - Update line loop to look ahead or inspect previous accumulated text lines when matching an underline.
  - If underline matches and previous text lines exist, flush any earlier paragraph lines and emit `['h1', text]` or `['h2', text]`.
- [ ] **Task 3: Verification & Audits**:
  - Run `npm test` across all 19 test files.
  - Run `npm run test:ui`.
  - Run `npm run typecheck`.
  - Run `npm run size`.
- [ ] **Task 4: Documentation**:
  - Update `.scratch/tinymarkdown/issues/29-known-limitations-and-unsupported-syntax.md`.
