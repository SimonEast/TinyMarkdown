# Fenced Code Blocks

Type: task
Status: ready-for-review
Blocked by: 08

## What to build

Implement the `codeBlocks` block module for fenced code blocks (```` ``` ```` or `~~~`). It extracts multi-line code blocks during Phase 2 (Block Phase), applies language CSS classes, HTML-escapes content, and formats into `['pre', '<code class="language-lang">...</code>']` tuples that are explicitly shielded from all subsequent inline formatting phases.

## Acceptance criteria

- [x] Recognizes fenced code blocks with backticks (```` ``` ````) or tildes (`~~~`) with optional language identifier.
- [x] Language identifiers are sanitized into safe class names: `<code class="language-${lang}">`.
- [x] Code content is HTML-escaped (`&`, `<`, `>`) at extraction time.
- [x] Emits `pre` block tuples; core engine guarantees that inline phase hooks never run on `pre` tuples.
- [x] Supports code blocks with empty bodies or indented code lines.
- [x] Tests verify that markdown syntax, HTML tags, and backticks inside code blocks are preserved verbatim without interference from other plugins.

## Changes made

1. **`src/modules/codeBlocks.ts`**:
   - Implemented `codeBlocks` block plugin with priority `20`.
   - Recognizes opening fences with 3 or more backticks (```` ``` ````) or tildes (`~~~`) and up to 3 leading indentation spaces.
   - Matches corresponding closing fences of equal or greater length.
   - Sanitizes language info strings into safe CSS class names (`class="language-${safeLang}"`), eliminating potential attribute breakout vectors.
   - Pre-escapes code contents using `escapeHtml`, preserving blank lines, indentation, HTML tags, and markdown formatting verbatim.
   - Emits `['pre', '<code class="...">...</code>', undefined]` tuples which the engine's inline pipeline explicitly bypasses.
2. **`src/index.ts`**:
   - Exported `codeBlocks`.
3. **`src/modules/tests/codeBlocks.test.ts`**:
   - Added 14 unit and integration tests covering empty code blocks, language tagging, tildes, preserved blank lines, HTML escaping, nested backtick fences, language sanitization, and full document integration shielding code from headings, divider rules, and inline formatting.

## Steps to verify

1. Run unit test suite: `npm test` (all 164 tests pass).
2. Run TypeScript compilation check: `npm run typecheck`.
3. Run Vite production build: `npm run build`.

## Code improvement opportunities

- Indented code blocks (4 spaces) could be added as an optional module if legacy markdown support is needed.
- Code block line numbering or copy buttons could be supported as opt-in render hooks.

## Standards Cleanups Applied
- **Test Suite Refactoring**: Consolidated repeated individual unit assertions into a single tabular `test.each()` in `src/modules/tests/codeBlocks.test.ts`, conforming to testing guidelines (`testing.md`).
