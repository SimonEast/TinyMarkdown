# Lists (Ordered & Unordered) with Arbitrary Nesting

Type: task
Status: ready-for-review
Blocked by: 09, 11

## What to build

Implement the `lists` block module for unordered lists (`-`, `*`, `+`) and ordered lists (`1.`). Parses indented lines into `['ul']`/`['ol']`, `['li', text]`, and `['/ul']`/`['/ol']` IR tuples. Integrates with the stack-aware serializer to emit strict HTML5 nested markup where child lists reside inside parent `<li>...</li>` tags.

## Acceptance criteria

- [x] Parses unordered lists using `-`, `*`, or `+` bullet markers.
- [x] Parses ordered lists using numeric digits followed by a period (`1.`, `2.`).
- [x] Tracks indentation levels to support arbitrary list nesting depth.
- [x] Handles switching list types at different indentation levels (e.g. ordered list containing unordered sublists).
- [x] Serializer renders strict HTML5 list structures (`<li>Parent<ul><li>Child</li></ul></li>`).
- [x] Supports list items containing inline formatting (bold, italic, code, links).
- [x] Unit tests verify single-level, multi-level (3+ depth), and mixed lists.

## Changes made

1. **`src/engine.ts` (`serializeIR`)**:
   - Reverted `serializeIR` to be completely tag-agnostic with zero tag awareness. Removed all list-specific logic (`ul`, `ol`, `li`, `nestedInLi` stack), reducing the core engine size to 679 B min+gzip.
2. **`src/modules/lists.ts`**:
   - Implemented `lists` block plugin with priority `50`.
   - Recognizes bullet markers (`-`, `*`, `+`) and ordered numeric markers (`1.`, `2.`).
   - Tracks indentation levels using a clean stack to support arbitrary nesting depth and transitions between list types (ordered inside unordered and vice versa).
   - Supports indented continuation lines for multi-line list items and preserves lists separated across loose blocks.
   - Added a `phase: 'render'` hook at priority `50` (`fixListNesting`) to post-process list HTML, ensuring strict HTML5 `<li>Parent<ul><li>Child</li></ul></li>` hierarchy. Only runs when the `lists` module is imported.
3. **`src/index.ts`**:
   - Exported `lists`.
4. **`src/modules/tests/lists.test.ts`**:
   - Added 11 unit and integration tests covering unordered lists, ordered lists, 2-level and 3-level arbitrary nesting, mixed list types, adjacent unindented paragraphs, loose lists, and inline formatting (bold, italic, code, links) within list items.

## Steps to verify

1. Run unit test suite: `npm test` (all 221 tests pass).
2. Run TypeScript compilation check: `npm run typecheck`.
3. Run Vite production build: `npm run build`.

## Code improvement opportunities

- Task list / checkbox support (`- [ ]`, `- [x]`) could be provided as an optional GitHub-Flavored Markdown extension module.

## Standards Cleanups Applied
- **Removed List Tags from Engine**: Removed hardcoded `ul`, `ol`, and `li` handling from `serializeIR` in `src/engine.ts`. Moved HTML5 list nesting logic into an isolated render hook within `src/modules/lists.ts`. The core engine is now 100% tag-agnostic.
