# 87 — Fix Streaming v1 Trailing Glitches & Add Opt-In `stripTrailing` (`v1.1`)

- **Type:** feat
- **Status:** ready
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
- [ ] Both default-path bugs fixed and covered by unit tests.
- [ ] `stripTrailing: true` (and `mark`/`math` options) implemented cleanly with linear O(N) scanning, XSS safety, and full unit tests.
- [ ] 3 dead branches pruned and P1 `fenceState.ts` / `completePartialMarkdown.ts` tests added.
- [ ] `npm run typecheck`, `npx vitest run --no-color`, `npm run build`, and `npm run size:check` pass (Core `<= 1,024 bytes`).

## Verification brake
- [ ] Fresh `/verify-simon` subagent returns `PASS`

## Completion checklist (do not skip)
- [ ] Implementation complete and tested
- [ ] `/verify-simon` PASS recorded
- [ ] Merged to `v1.1`
