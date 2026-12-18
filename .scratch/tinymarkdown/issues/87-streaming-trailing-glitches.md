# 87 — Fix Streaming v1 Trailing Glitches & Add Opt-In `stripTrailing` (`v1.1`)

- **Type:** feat
- **Status:** claimed
- **Target:** v1.1
- **Review:** auto

## Executive Summary + Action Steps

**Goal:** Fix the 2 real bugs found in `src/streaming/completePartialMarkdown.ts`, add the opt-in `stripTrailing?: boolean` option (plus `mark?: boolean` and `math?: boolean` if clean) recommended in `.scratch/tinymarkdown/research/streaming-trailing-glitches.md`, prune the 3 dead branches in `completePartialMarkdown.ts`, and add the missing P1 `fenceState.ts` + `completePartialMarkdown.ts` tests.

**Action Steps:**
1. **Fix 2 default-path bugs in `src/streaming/completePartialMarkdown.ts`:**
   - Trailing `\` inside open emphasis/strikethrough (`Hello **bold\`) must strip or neutralize the trailing `\` before appending synthetic closing delimiters so it doesn't escape the first `*`/`_`/`~`.
   - Reference-style image tails (`Look ![alt][ref`) must be stripped just like `![alt` and `![alt]`.
2. **Add opt-in `stripTrailing?: boolean` (default `false`) to `CompletePartialMarkdownOptions`:**
   - When `stripTrailing: true`, cleanly strip incomplete trailing tokens at the end of the string (outside open fenced code blocks, where only a partial closing fence line like `\n`` ` is stripped): bare `<`, partial HTML entities (`&amp`, `&#12`, `&#x1f`), partial emoji shortcodes (`:smi`), partial attribute blocks (`{.clas`), partial footnote refs (`[^1`), trailing `\`, bare empty inline openers (`**`, `***`, `~~`, `==`, `` ` ``, `` `` ``), and unclosed `[text][ref` ref-link tails.
   - Support opt-in `mark?: boolean` (auto-close `==text`) and `math?: boolean` (auto-close `$$...` display math) cleanly.
3. **Prune the 3 dead branches** identified in `.scratch/tinymarkdown/research/coverage-branches-audit.md` (`completePartialMarkdown.ts:128`, `:298` partial-overlap arm, `:399`) and add P1 unit tests for `fenceState.ts` and `completePartialMarkdown.ts`.

## Acceptance Criteria
- [x] Both default-path bugs fixed and covered by unit tests.
- [x] `stripTrailing: true` (and `mark`/`math` options) implemented cleanly with linear O(N) scanning, XSS safety, and full unit tests.
- [x] 3 dead branches pruned and P1 `fenceState.ts` / `completePartialMarkdown.ts` tests added.
- [x] `npm run typecheck`, `npx vitest run --no-color`, `npm run build`, and `npm run size:check` pass (Core `<= 1,024 bytes`).

## Changes made [2026-12-18]
- **`src/streaming/fenceState.ts`**:
  - Added `OpenFence` interface, `skipBlockquoteAndIndent()`, and `getOpenFence(markdown)` while keeping `isFenceOpen(markdown)` as a thin wrapper (`getOpenFence(markdown) !== null`).
- **`src/streaming/completePartialMarkdown.ts`**:
  - **Default-path Bug 1 fix**: Stripped dangling unescaped trailing `\` outside protected spans inside `healEmphasisAndStrike` before appending synthetic closing delimiters (while preserving escaped `\\`, trimming newly exposed trailing whitespace, and dropping bare openers like `**\`).
  - **Default-path Bug 2 fix**: Tracked `activeRef` in `scanAndNeutralizeLinks` so incomplete reference-style image tails (`![alt][ref`, `![alt][`) are stripped when `links: true` (default).
  - **Opt-in `stripTrailing?: boolean` (default `false`)**:
    - Inside open fenced code blocks: strips only a trailing partial closing fence line (`stripPartialClosingFenceLine`) matching the active fence char (including CRLF and blockquote-prefixed fences).
    - Outside protected spans: neutralizes unclosed `[text][ref` / `[text][` ref-link tails to `text`; strips bare `<`, partial HTML entities (`&amp`, `&#12`, `&#x1f`, `&#`, `&#x`), partial emoji shortcodes (`:smi`, `:+1`, guarded against `10:30`/`https://`/`foo:bar`), partial attribute blocks (`{.clas`, `{#id`), partial footnote refs (`[^1`, `[^`), trailing unescaped `\`, and bare empty inline openers (`*`, `**`, `***`, `_`, `__`, `~~`, `==`, `` ` ``, `` `` ``) via O(N) backward scanning with zero ReDoS risk.
  - **Opt-in `mark?: boolean` (default `false`)**: Auto-closes `==text` and partial `==text=` highlights in `healEmphasisAndStrike` (respecting `== text ==` and `===` guards).
  - **Opt-in `math?: boolean` (default `false`)**: Added `scanAndHealMath` to auto-close unclosed `$$...` display math (multi-line, single-line, and partial `$` closers) and `$...` inline math while protecting math internals from emphasis healing and HTML stripping.
  - **Pruned 3 dead branches**: Removed redundant `if (k < runs.length)` in `scanAndHealInlineCode`, simplified `mergeSkipSpans` to drop the impossible partial-overlap arm, and removed the unreachable `if (ch === '~' && runLen < 2) continue;` guard in `healEmphasisAndStrike`.
- **`src/streaming/tests/fenceState.test.ts`** (new, 17 tests): Added P1 branch coverage tests (closing fence trailing spaces/tabs, trailing non-whitespace rejection per CommonMark §4.5, blockquote `>` without trailing space, tilde/4-backtick/CRLF cases) — 100% branch coverage on `fenceState.ts`.
- **`src/streaming/tests/completePartialMarkdown.test.ts`** (expanded to 230 tests): Added unit tests for both default-path bugs, `stripTrailing: true`, `mark: true`, `math: true`, P1 branch coverage cases, full-stack character-by-character XSS tests, and 10k-char linear-time ReDoS bounds (all `< 5 ms`).
- **Checks passed**:
  - `npm run typecheck`: PASS
  - `npx vitest run --no-color`: 50 test files, 3,330 tests passed (0 failed); `src/streaming/fenceState.ts` 100% branch coverage, `src/streaming/completePartialMarkdown.ts` 97.0% branch coverage
  - `npm run build`: PASS
  - `npm run size:check`: Core Engine `912 bytes` gzipped (`<= 1,024 bytes`, `+0 bytes` change)

## Steps to verify
1. Run `npm run typecheck && npx vitest run --no-color && npm run build && npm run size:check` and confirm all 3,330 tests pass and Core Engine stays at `912 B` gzipped.
2. Verify default-path bug fixes:
   - `completePartialMarkdown('Hello **bold\\')` → `'Hello **bold**'` (renders `<p>Hello <strong>bold</strong></p>`)
   - `completePartialMarkdown('Look ![alt][ref')` → `'Look '`
3. Verify opt-in options:
   - `completePartialMarkdown('Tom &amp', { stripTrailing: true })` → `'Tom '`
   - `completePartialMarkdown('Hello :smi', { stripTrailing: true })` → `'Hello '` (while `'Meet at 10:30'` stays untouched)
   - `completePartialMarkdown('```ts\nconst x = 1\n``', { stripTrailing: true })` → `'```ts\nconst x = 1'`
   - `completePartialMarkdown('Hello ==mark', { mark: true })` → `'Hello ==mark=='`
   - `completePartialMarkdown('Formula $a + *b', { math: true })` → `'Formula $a + *b$'` (no `<em>` leak)

## Verification brake
- [ ] Fresh `/verify-simon` subagent returns `PASS` *(Pending: subagent spawning unavailable in this environment — handed back to parent Overseer after Step 7)*

## Code improvement opportunities
- Consider adding a `stripTrailing` toggle to the streaming section of `README.md` / demo playground once Phase 2 (`createMarkdownStream`) lands in `v1.1` (deferred to keep Ticket #87 strictly scoped to `src/streaming/*`).

## Completion checklist (do not skip)
- [x] Implementation complete and tested
- [ ] `/verify-simon` PASS recorded
- [ ] Merged to `v1.1`
