# Ticket #41: High-Priority CommonMark Block-Level Polish

- **Status:** ready-for-review
- **Type:** task
- **Priority:** high
- **Review:** batch
- **Created:** 2026-12-16

## Goal
Eliminate the highest-impact everyday CommonMark block-level formatting collisions — Setext headings hijacking lists/HRs, indented/closing ATX heading quirks, fenced code block dedent & trailing newline parity, accidental mid-paragraph ordered lists, and line-break/empty-blockquote whitespace — with **0 B Core gzip impact**.

## Scope & Acceptance Criteria
1. **Headings & Thematic Breaks** (`src/modules/headings.ts`, `src/modules/hr.ts`):
   - Allow 0–3 leading spaces on ATX headings (` ### foo`).
   - Trim trailing spaces after closing `#`s (`### foo ###  `) and support empty ATX headings (`### ###`).
   - Prevent Setext underlines (`---` / `===`) from hijacking preceding list items (`- Foo\n---`) or thematic breaks (`***\n---`).
   - Restrict `hr.ts` thematic breaks to 0–3 leading spaces.
2. **Fenced Code Blocks** (`src/modules/codeBlocks.ts`):
   - Emit a trailing `\n` inside non-empty `<pre><code>` blocks (CommonMark parity; keep empty fenced blocks as `<pre><code></code></pre>`) and update existing unit test expectations accordingly.
   - Strip up to the opening fence's leading indentation (0–3 spaces) from body lines.
3. **Lists** (`src/modules/lists.ts`):
   - Support `)` ordered list markers (`1) foo`).
   - Restrict paragraph-interrupting ordered lists to `1.` / `1)` only so wrapped prose lines like `14. The...` do not accidentally start an `<ol start="14">`.
   - Split lists when bullet markers change (`-` vs `+` vs `*`).
   - Support empty list items (`-`).
4. **Line Breaks & Empty Blockquotes** (`src/modules/brs.ts`, `src/modules/blockquotes.ts`):
   - Strip leading spaces after `<br>\n` and trailing spaces at block end.
   - Emit `<blockquote></blockquote>` for empty `>` lines instead of `<blockquote><p></p></blockquote>`.
5. **Verification**:
   - `npm run typecheck` passes.
   - `npx vitest run --no-color` passes (including all security & HTML obfuscation tests + new unit tests for every fix above).
   - `npm run size:check` passes (**0 B Core gzip delta**, Presets `<= 4,096 B`, Full `<= 7,168 B`).
   - Run `node tests/conformance/run.mjs --profile=standard` (after `npm run build`) and record the before/after CommonMark pass count in `## Changes made`. Do **not** commit `demo/build-stats.json` or `tests/conformance/baseline.json` (refreshed once on `main` post-merge).

## Completion checklist (do not skip)
- [x] All acceptance criteria verified
- [x] Typecheck passes (`npm run typecheck`)
- [x] Full test suite passes (`npx vitest run --no-color`)
- [x] Bundle size check passes (`npm run size:check`)
- [x] Security invariants verified (`security.test.ts` + `html-obfuscation.test.ts`)
- [x] Fresh `/verify-simon` subagent returned `PASS`

## Changes made 2026-12-16
- **Headings & Thematic Breaks** (`src/modules/headings.ts`, `src/modules/hr.ts`):
  - Updated `ATX_HEADING_REGEX` to allow 0–3 leading ASCII spaces (`^ {0,3}`), trim leading/trailing ASCII spaces and tabs in O(n) time, strip optional closing `#` runs preceded by whitespace (including trailing whitespace after closing `#`s), and support empty ATX headings (`#`, `### ###`).
  - Added `canFormSetext()` guard (and restricted Setext underline leading indent to 0–3 spaces) so Setext underlines (`---` / `===`) no longer hijack preceding list items (`- Foo\n---`, `1. Foo\n---`, `1) Foo\n---`) or thematic breaks (`***\n---`, `---\n---`).
  - Restricted `HR_REGEX` in `src/modules/hr.ts` to 0–3 leading ASCII spaces with a linear-time pattern (rejecting 4+ spaces and tab-indented lines).
- **Fenced Code Blocks** (`src/modules/codeBlocks.ts`):
  - Captured opening fence leading indentation (0–3 spaces) in `OPEN_FENCE_REGEX` and added `dedentLine()` to strip up to that indentation width from each body line (including recovered blank/whitespace-only lines).
  - Emitted a trailing `\n` inside non-empty `<pre><code>` blocks while keeping empty fenced blocks as `<pre><code></code></pre>`.
  - Updated existing unit test expectations for trailing `\n` across `codeBlocks.test.ts`, `autolink.test.ts`, `typography.test.ts`, `presets.test.ts`, and `security.test.ts`, and added dedent tests.
- **Lists** (`src/modules/lists.ts`):
  - Extended `LIST_ITEM_REGEX` to support 1–9 digit `)` ordered markers (`1) foo`) and empty list items (`-`, `*   `, `1.`, `1)`).
  - Enforced CommonMark §5.3 paragraph-interruption rules: when `currentP.length > 0`, only non-empty bullet items and ordered items starting with `1.` / `1)` may interrupt a paragraph (preventing wrapped prose like `14. The...` or trailing `-` from starting a list).
  - Tracked exact `marker` type (`-`, `*`, `+`, `.`, `)`) on `ListContainer` so marker/delimiter changes split into separate lists without falsely marking the prior list loose across blank lines; kept empty items in loose lists as `<li></li>`.
- **Line Breaks & Empty Blockquotes** (`src/modules/brs.ts`, `src/modules/blockquotes.ts`):
  - Replaced `brs.ts` regex with a strict O(n) line scanner (`transformLineBreaks`) that strips leading spaces after `<br>\n` and trailing spaces at block end (preserving trailing `\` at block end and single trailing space before `\n`), while eliminating a quadratic ReDoS (~1,900 ms -> < 1 ms on 50,000 spaces).
  - Updated `blockquotes.ts` to trim outer blank `>` lines using O(n) array index trimming over `quoteLines` (eliminating exponential ReDoS on repeated blank `>` lines) and emit `['blockquote', '', undefined]` (`<blockquote></blockquote>`) for empty `>` blocks instead of `<blockquote><p></p></blockquote>`; added `< 50ms` ReDoS regression test in `blockquotes.test.ts`.
- **Verification & Conformance Results**:
  - `npm run typecheck`: PASS (`tsc --noEmit`).
  - `npx vitest run --no-color`: PASS (**23/23 files, 958/958 tests**, including `security.test.ts` 50/50 and `html-obfuscation.test.ts` 341/341).
  - `npm run size:check`: PASS — Core Engine **730 B** gzip (**0 B delta**, <= 1,024 B), Presets **3,586 B** gzip (<= 4,096 B), Full **6,709 B** gzip (<= 7,168 B).
  - CommonMark 0.31.2 (`node tests/conformance/run.mjs --profile=standard`):
    - **Before:** `214/652 (32.8%)`
    - **After:** `266/652 (40.8%)` (**+52** passing examples; Fenced code blocks 5->27/29, ATX headings 8->13/18, Setext headings 13->17/27, List items 13->19/48, Lists 7->11/26, Hard line breaks 9->13/15, Block quotes 14->16/25, Thematic breaks 13->14/19).

## Steps to verify
1. Run `npm run typecheck` and `npx vitest run --no-color` in `/home/spark/work/TinyMarkdown-t41-cm-blocks` — confirm all 958 tests pass with 0 type errors.
2. Run `npm run size:check` — confirm Core Engine remains `730 B` gzip (0 B delta) and Presets/Full stay within budget.
3. Run `npm run build && node tests/conformance/run.mjs --profile=standard` — confirm `266/652 (40.8%)` (`+52` vs baseline).
4. Spot-check edge cases in the demo playground or CLI:
   - ATX headings: `   ### foo ###  ` -> `<h3>foo</h3>`, `### ###` -> `<h3></h3>`, `    # four spaces` -> paragraph.
   - Setext guard: `- Foo\n---` -> `<ul><li>Foo</li></ul><hr>`, `***\n---` -> `<hr><hr>`.
   - Fenced code blocks: `  ```\n  a\n   b\n  ``` ` -> `<pre><code>a\n b\n</code></pre>`, ```` ```\n``` ```` -> `<pre><code></code></pre>`.
   - Lists: `The count is\n14. Next sentence.` stays a single `<p>`, `1) A\n2) B` renders `<ol>`, `- a\n* b` splits into two `<ul>`s, `-` renders `<ul><li></li></ul>`.
   - Line breaks & empty blockquotes: `a  \n   b   ` -> `<p>a<br>\nb</p>`, `>` -> `<blockquote></blockquote>`, `'> a\n' + '>\n'.repeat(100) + '> b'` -> `<blockquote>\n<p>a</p>\n<p>b</p>\n</blockquote>` in `< 50ms`.

## Verification brake
- Pass 1 (`c_64e5b6517685e724`): FAIL
  - [x] `[security]` Exponential ReDoS in `src/modules/blockquotes.ts:45` (`.replace(/^(\s*\n)+|(\n\s*)+$/g, '')` backtracks exponentially on repeated blank `>` lines).

## Code improvement opportunities
- **Indented code blocks trailing newline parity**: `src/modules/indentedCodeBlocks.ts` still omits the trailing `\n` inside `<pre><code>` (unlike `codeBlocks.ts` after Ticket #41); aligning it in a follow-up ticket would raise CommonMark `Indented code blocks` pass rate.
- **Shared ASCII space/tab trimming helper**: `headings.ts` (`trimSpacesAndTabs`) and `brs.ts` (`trimTrailingSpaces`) both implement small O(n) whitespace trimmers to avoid V8 regex backtracking on `/ +$/`; if more modules need O(n) space trimming, consider consolidating into `src/utils.ts` only if Core gzip impact stays 0 B (tree-shaken when unused by `engine.ts`).
- **List item 0–3 space leading indent cap**: `lists.ts` currently allows arbitrary leading spaces on top-level list items (`^([ \t]*)`), whereas CommonMark §5.2 restricts top-level list markers to 0–3 leading spaces (4+ spaces is indented code). Worth addressing alongside indented code block interactions in a future ticket.


### Verification Result Pass 2 (2026-12-16)
- **Verdict:** PASS (fresh `/verify-simon` subagent `c_524e5c9b0c7098c1`; 23/23 test files, 958/958 tests; Core 730 B gzip [0 B delta]; CommonMark `standard` 266/652 [+52]; ReDoS fixed).
