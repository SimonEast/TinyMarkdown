# Indented Code Blocks (4 Spaces / Tab)

Type: feature
Status: ready-for-review
Blocked by: 12, 14

## What to build

Implement support for indented code blocks (4 leading spaces or 1 tab). Lines indented by 4+ spaces or 1 tab outside lists and fenced code blocks are converted into `<pre><code>...</code></pre>` blocks with HTML-escaped contents.

Implemented as an independent tree-shakable module (`indentedCodeBlocks`) kept separate from default presets to preserve minimalism and avoid accidental authoring triggers.

## Architectural Analysis & Trade-offs

### Option A: Standalone Module `indentedCodeBlocks` (Implemented)
- **Priority**: `55` (runs *after* `lists` at priority `50` and `fencedCodeBlocks` at priority `20`).
- **Why this order matters**: In Markdown, list item continuation lines are indented by 4 spaces. If an indented code block parser runs before `lists`, it would prematurely consume list continuation lines. By running at priority 55, lists are already parsed into `IRTuple` containers, leaving only true standalone indented blocks to be converted.
- **Tree-Shaking**: Keeps the default `codeBlocks` module tiny. Modern applications (chat, blogs, docs) predominantly use fenced code blocks (` ``` `); accidental 4-space indentation is a common source of author frustration. Keeping it opt-in respects the core goal of sub-kilobyte modularity.

## Acceptance Criteria

- [x] Recognizes blocks where lines begin with 4 spaces or 1 tab (`/^(?: {4}|\t)(.*)$/`).
- [x] Strips the 4-space/1-tab indent from each line while preserving any additional internal indentation.
- [x] Preserves empty or whitespace-only lines within the indented block.
- [x] HTML-escapes code contents (`&`, `<`, `>`) and shields them from subsequent inline processing.
- [x] Emits `['pre', '<code>...</code>', undefined]` tuples (no language class, as indented blocks do not specify an info string).
- [x] Does not interrupt active lists or steal list continuation lines.
- [x] Consecutive indented blocks separated by blank lines are joined into a single code block.

## Changes made

1. **`src/engine.ts`**:
   - Refined Phase 1 input normalization to strip outer blank lines (`^(\s*\n)+|(\n\s*)+$`) rather than indiscriminately stripping leading horizontal spaces (`.trim()`), ensuring code blocks at document start retain their 4-space indentation.
2. **`src/modules/indentedCodeBlocks.ts`**:
   - Implemented `indentedCodeBlocks` block hook at priority `55`.
   - Recognizes 4-space or 1-tab indentation, strips marker indent while preserving internal spacing, trims trailing blank lines per CommonMark spec, joins consecutive indented blocks, and pre-escapes code contents.
3. **`src/index.ts`**:
   - Exported `indentedCodeBlocks` as a standalone opt-in module. Kept out of default presets per user preference.
4. **`src/modules/tests/indentedCodeBlocks.test.ts`**:
   - Added 15 unit and integration tests covering 4 spaces, tabs, internal indentation preservation, blank line retention, unindented trailing paragraphs, HTML escaping, and integration with `lists` (verifying list continuation lines are not converted).

## Steps to verify

1. Run unit test suite: `npm test` (all 220 tests pass).
2. Run bundle size measurement: `npm run size`.
3. Run TypeScript compilation check: `npm run typecheck`.
4. Run Vite production build: `npm run build`.

## Code improvement opportunities

- Configurable tab size expansion (e.g. converting tabs to 4 spaces) could be offered as an option.
