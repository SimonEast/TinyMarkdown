# Inline Formatting (Bold, Italics, Line Breaks)

Type: task
Status: ready-for-review
Blocked by: 08

## What to build

Implement inline text styling modules: `bold`, `italics`, and `brs`. Each module registers an inline phase hook (`string => string`) using safe, non-backtracking regular expressions to prevent ReDoS.

## Acceptance criteria

- [x] `bold` module transforms `**text**` and `__text__` into `<strong>text</strong>`.
- [x] `italics` module transforms `*text*` and `_text_` into `<em>text</em>`.
- [x] Handles nested bold and italics (e.g. `***bold italic***` or `**_bold italic_**`).
- [x] `brs` module converts two trailing spaces or a trailing backslash at line end into `<br>\n`.
- [x] Uses negated character class regex patterns (`[^*]+`, `[^_]+`) to avoid catastrophic backtracking.
- [x] Unit tests verify formatting within paragraphs and ensure stashed `\u001A` sentinels are untouched.

## Implementation Plan

- [x] 1. Write failing unit tests in `src/modules/tests/formatting.test.ts` (TDD).
- [x] 2. Implement `src/modules/bold.ts` (priority 70).
- [x] 3. Implement `src/modules/italics.ts` (priority 75).
- [x] 4. Implement `src/modules/brs.ts` (priority 90).
- [x] 5. Export `bold`, `italics`, and `brs` from `src/index.ts`.
- [x] 6. Run test suite (`npm test`), typecheck (`npm run typecheck`), and verify build (`npm run build`).

## Changes made

- Extracted and de-duplicated `escapeHtml` into [src/utils.ts](file:///Users/simon/Library/CloudStorage/Dropbox/Dev/TinyMarkdown/src/utils.ts), shared across core engine and modules.
- Implemented [src/modules/bold.ts](file:///Users/simon/Library/CloudStorage/Dropbox/Dev/TinyMarkdown/src/modules/bold.ts) (`priority: 70`) converting `**text**`, `__text__`, and triple delimiters `***text***`/`___text___` using non-backtracking character classes.
- Implemented [src/modules/italics.ts](file:///Users/simon/Library/CloudStorage/Dropbox/Dev/TinyMarkdown/src/modules/italics.ts) (`priority: 75`) converting `*text*` and `_text_` using negated character classes (`[^*]+`, `[^_]+`).
- Implemented [src/modules/brs.ts](file:///Users/simon/Library/CloudStorage/Dropbox/Dev/TinyMarkdown/src/modules/brs.ts) (`priority: 90`) converting two trailing spaces or a trailing backslash before `\n` into `<br>\n`.
- Re-exported `bold`, `italics`, `brs`, and `escapeHtml` in [src/index.ts](file:///Users/simon/Library/CloudStorage/Dropbox/Dev/TinyMarkdown/src/index.ts).
- Added comprehensive unit tests in [src/modules/tests/formatting.test.ts](file:///Users/simon/Library/CloudStorage/Dropbox/Dev/TinyMarkdown/src/modules/tests/formatting.test.ts) covering single/multi-word bold, italics, nested permutations, line breaks, and code span isolation (21/21 passing, 51/51 suite total).

## Steps to verify

1. Run the test suite:
   ```bash
   npm test
   ```
   *Expected*: All 51 tests pass.
2. Run TypeScript typecheck:
   ```bash
   npm run typecheck
   ```
   *Expected*: Zero TypeScript errors.
3. Verify in Node:
   ```bash
   node << 'EOF'
   import('./dist/index.js').then(({ tinyMarkdown, inlineCode, bold, italics, brs }) => {
     const md = tinyMarkdown(inlineCode, bold, italics, brs);
     console.log(md('**Bold** and *italic* and `code`  \nNext line').html());
   });
   EOF
   ```
   *Expected*: `<p><strong>Bold</strong> and <em>italic</em> and <code>code</code><br>\nNext line</p>`.

## Code improvement opportunities

- Intraword emphasis rules (e.g. `foo_bar_baz` in snake_case identifiers) can be supported via word-boundary checks if CommonMark-style intraword suppression is desired in future extensions.

## Standards Cleanups Applied
- **Regex Subpattern Breakdown Documentation**: Added comprehensive subpattern breakdown comments for `TRIPLE_ASTERISK_REGEX`, `TRIPLE_UNDERSCORE_REGEX`, `DOUBLE_ASTERISK_REGEX`, and `DOUBLE_UNDERSCORE_REGEX` in `src/modules/bold.ts`, matching the project's coding standards.

