# Headings & Horizontal Rules

Type: task
Status: ready-for-review
Blocked by: 07

## What to build

Implement the `headings` and `hr` block modules. `headings` parses ATX-style headings (`#` through `######`) into `['h1', text]` through `['h6', text]` block tuples. `hr` parses thematic break lines (`---`, `***`, `___`) into `['hr']` tuples.

## Acceptance criteria

- [x] Parses `#` to `######` with trailing space into corresponding `h1`-`h6` IR tuples.
- [x] Supports optional closing hashes (e.g. `## Heading ##`).
- [x] `hr` module recognizes lines with 3 or more hyphens, asterisks, or underscores (with optional internal whitespace) and outputs `['hr']`.
- [x] Heading text is subject to subsequent inline formatting (bold, italic, links).
- [x] Tests verify document structure with interleaved headings, paragraphs, and divider rules.

## Changes made

1. **`src/modules/headings.ts`**:
   - Implemented `headings` block plugin with priority `30`.
   - Uses `ATX_HEADING_REGEX` to match `#` through `######` headings with depth extraction (`h1`-`h6`) and optional closing `#` sequences.
   - Transforms block IR tuples using `flatMap`, gracefully handling adjacent headings and paragraphs without blank lines.
2. **`src/modules/hr.ts`**:
   - Implemented `hr` block plugin with priority `35`.
   - Uses `HR_REGEX` matching 3 or more hyphens, asterisks, or underscores with optional internal whitespace (`- - -`, `***`, `___`).
   - Produces `['hr', undefined, undefined]` tuples which serialize directly to `<hr>` void elements.
3. **`src/index.ts`**:
   - Exported `headings` and `hr`.
4. **`src/modules/tests/headingsHr.test.ts`**:
   - Added 35 unit and integration tests covering ATX headings `h1`-`h6`, closing hashes, empty headings, non-heading exclusions (`#NoSpace`, `#######`), `hr` variants, and full document integration with inline formatting.

## Steps to verify

1. Run unit test suite: `npm test`
2. Run TypeScript compilation check: `npm run typecheck`
3. Run Vite production build: `npm run build`

## Code improvement opportunities

- Setext headings (`Heading\n===` and `Heading\n---`) could be added as an optional module if requested.
- Optional automatic heading slug/ID generation could be implemented as a separate plugin or option.
