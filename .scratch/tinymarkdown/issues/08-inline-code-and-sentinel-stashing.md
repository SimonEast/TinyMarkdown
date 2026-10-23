# Inline Code & Sentinel Stashing

Type: task
Status: ready-for-review
Blocked by: 07

## What to build

Implement the `inlineCode` module that shields inline backticked code (`` `code` ``) from subsequent inline formatting rules using non-colliding ASCII 26 `\u001A` sentinel tokens. Code contents are HTML-escaped at stash time and restored during the render phase.

## Acceptance criteria

- [x] Matches inline backtick spans (`` `code` `` and multi-backtick spans `` ``code`` ``) using linear non-backtracking patterns.
- [x] Escapes HTML characters (`&`, `<`, `>`) inside code content immediately at stash time.
- [x] Stashes code in a request-scoped array and replaces inline text with `\u001A${index}\u001A` sentinels before Phase 4 escaping and Phase 5 inline formatting run.
- [x] Restores sentinels in Phase 6 as `<code>...</code>` without double-escaping.
- [x] Tests verify that markdown symbols (`*`, `_`, `[`) and HTML tags (`<script>`) inside inline code spans are preserved literally and not executed or formatted.

## Implementation Plan

- [x] 1. Add `ParseContext` to `src/types.ts` and update `InlineHook.transform` signature.
- [x] 2. Update `src/engine.ts` to manage per-parse stash, execute pre-escape inline hooks (`priority < 50`), run base escaping, execute post-escape inline hooks, and restore sentinels at render.
- [x] 3. Write unit tests in `src/modules/tests/inlineCode.test.ts` (TDD).
- [x] 4. Implement `src/modules/inlineCode.ts`.
- [x] 5. Export `inlineCode` in `src/index.ts`.
- [x] 6. Run test suite (`npm test`), typecheck (`npm run typecheck`), and verify build (`npm run build`).

## Changes made

- Added `ParseContext` interface in `src/types.ts` providing request-scoped `stash(html)` and `getStash(index)`.
- Updated `src/engine.ts` to split inline hooks into early pre-escaping hooks (`priority < 50`) and standard post-escaping hooks (`priority >= 50`), with automatic sentinel restoration (`\u001A<index>\u001A`) during HTML serialization.
- Implemented `src/modules/inlineCode.ts` using non-backtracking regex matching single/multi-backtick spans, CommonMark internal newline/padding normalization, HTML escaping, and sentinel stashing at priority 10.
- Exported `inlineCode` and `ParseContext` from `src/index.ts`.
- Added unit tests in `src/modules/tests/inlineCode.test.ts` covering code spans, padding stripping, nested backticks, XSS script escaping, and formatting isolation (12/12 passing, 30/30 suite total).

## Steps to verify

1. Run the test suite:
   ```bash
   npm test
   ```
   Confirm all 30 tests pass.
2. Run typecheck:
   ```bash
   npm run typecheck
   ```
   Confirm zero TypeScript errors.
3. Verify in Node:
   ```bash
   node << 'EOF'
   import('./dist/index.js').then(({ tinyMarkdown, inlineCode }) => {
     const md = tinyMarkdown(inlineCode);
     console.log(md('Run `npm test && 1 < 2` then `<script>`').html());
   });
   EOF
   ```
   Confirm output produces:
   `<p>Run <code>npm test &amp;&amp; 1 &lt; 2</code> then &lt;script&gt;</p>`

## Code improvement opportunities

- CommonMark specifies that backtick strings inside code spans can be arbitrarily long (e.g. ```` ```` `foo` ```` ````). Our linear regex `/(`+)([\s\S]*?)\1(?!`)/g` supports arbitrary backtick depths efficiently.
- In future, if syntax highlighting is desired for inline code spans with language tags (e.g. ``` `js:const x = 1;` ```), an optional adapter can hook into this stashing mechanism.

## Standards Cleanups Applied
- **Removed Unused `getStash`**: Pruned `getStash(index)` from `ParseContext` (`src/types.ts`) and `src/engine.ts`. Sentinel tokens (`\u001A${index}\u001A`) are restored automatically in the pipeline serialization step; removing the uncalled retrieval method saved bundle bytes and simplified the context contract to `{ stash(html: string): string }`.

