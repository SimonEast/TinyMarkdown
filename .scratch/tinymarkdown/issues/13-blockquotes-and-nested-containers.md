# Blockquotes & Nested Containers

Type: task
Status: ready-for-review
Blocked by: 07

## What to build

Implement the `blockquotes` block module. Converts lines prefixed with `>` into opening `['blockquote']` and closing `['/blockquote']` container tuples, stripping quote prefixes and recursively parsing enclosed blocks.

## Acceptance criteria

- [x] Recognizes `>` and `> ` prefixes on consecutive lines and groups them into a blockquote container.
- [x] Recursively passes inner content through the block parser so paragraphs, headings, and lists can nest inside quotes.
- [x] Supports multi-level nested blockquotes (`>> nested quote`).
- [x] Serializer outputs clean `<blockquote>...</blockquote>` HTML.
- [x] Tests verify single and multi-level blockquotes containing varied block elements.

## Changes made

1. **`src/modules/blockquotes.ts`**:
   - Implemented `blockquotes` block plugin with priority `25`.
   - Recognizes `>` lines with 0-3 leading spaces and optional space after the marker.
   - Strips quote markers and splits internal blank lines into nested paragraphs.
   - Recursively parses nested blockquotes (`>> quote`), emitting opening `['blockquote']` and closing `['/blockquote']` container tuples.
   - Runs prior to headings (priority 30) and divider rules (priority 35) so nested block elements compose naturally.
2. **`src/index.ts`**:
   - Exported `blockquotes`.
3. **`src/modules/tests/blockquotes.test.ts`**:
   - Added 9 unit and integration tests covering single-line, multi-line, multi-paragraph, 2-level and 3-level nested blockquotes, adjacent unquoted text, and full document integration containing headings, divider rules, bold, code, and links inside blockquotes.

## Steps to verify

1. Run unit test suite: `npm test` (all 173 tests pass).
2. Run TypeScript compilation check: `npm run typecheck`.
3. Run Vite production build: `npm run build`.

## Code improvement opportunities

- GitHub-style callouts / alerts (`> [!NOTE]`, `> [!WARNING]`) could be supported as an optional extension plugin.
