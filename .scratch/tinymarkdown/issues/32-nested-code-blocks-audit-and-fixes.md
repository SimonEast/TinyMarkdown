# Issue #32: Nested Fenced Code Blocks Audit & Fixes

- **Type:** bug
- **Status:** ready
- **Review:** batch
- **Created:** 2026-12-16

## Executive Summary + Action Steps
Audited `src/modules/codeBlocks.ts` against nested fence and CommonMark §4.5 edge cases. Core nested fences (**3-backtick inside 4-backtick**, **backticks inside tildes**, **tildes inside backticks**, shorter closing fences, trailing info strings on closing fences, unclosed EOF fences, and info-string XSS) **already PASS**. However, 4 concrete bugs/quirks were found.

**Action Steps:**
1. Reject backtick opening fences whose info string contains a backtick (fixes ```` ```inline``` ```` swallowing the rest of the document).
2. Change `^[ \t]{0,3}` to `^ {0,3}` in `OPEN_FENCE_REGEX` and `isClosingFence` (`src/modules/codeBlocks.ts:13,24`) so tab-indented lines (4-space equivalent) aren't misparsed as fenced code blocks or premature closers (also saves 6 bytes).
3. Fix `([^\s`~]*)` → `([^\s`]*)` on backtick fences so info strings aren't truncated at `~` (letting `safeLang` sanitize cleanly).
4. Evaluate minimal fix for preserving multiple / whitespace-only blank lines inside fenced code blocks (currently collapsed by `src/engine.ts:93` splitting on `/\n\s*\n/`), keeping core bundle bloat near zero.
5. Add comprehensive nested-fence & edge-case tests to `src/modules/tests/codeBlocks.test.ts` (including 3-in-4 backticks, backticks-in-tildes, tildes-in-backticks, inline triple-backticks, tabs, blank lines, and info-string XSS).

## Audit Results Summary
- **Passing:** 3-in-4 backticks, 4-in-5 backticks, backticks inside `~~~`, tildes inside ```` ``` ````, shorter closing fence, longer closing fence, closing fence with trailing text, unclosed EOF fence, info-string XSS (`safeLang` strips non-`[a-zA-Z0-9_+#.-]`).
- **Bugs Found:**
  1. **High — Inline triple-backticks hijacked (`codeBlocks.ts:13`)**: ```` ```inline```\n\nHello **world** ```` turns into an unclosed `<pre><code class="language-inline">` swallowing the rest of the document.
  2. **Critical (tracked in #31) — Sentinel `\u001A0\u001A` injection inside fenced code blocks** (`engine.ts:127`).
  3. **Medium — Leading tab treated as 1 space (`codeBlocks.ts:13,24`)**: `\t```` inside a code block prematurely closes it, and tab-indented fences misparse as fenced rather than indented code blocks.
  4. **Medium — Blank lines inside fenced blocks collapsed (`engine.ts:93`, `codeBlocks.ts:82-85`)**: Multiple blank lines collapse to 1; ```` ```\n\n``` ```` drops the newline; whitespace-only blank lines lose spaces.
  5. **Known Limitation (document in #29) — Fenced code blocks inside blockquotes** (`> ````) require recursive block parsing; keep out of v1 core unless opt-in.

## Acceptance Criteria
- [ ] Bugs 1, 2 (via #31), and 3 fixed; Bug 4 fixed if achievable within minimal core budget (or explicitly documented in `#29` with trade-off note).
- [ ] Comprehensive nested-fence unit tests added in `src/modules/tests/codeBlocks.test.ts`.
- [ ] `npm run typecheck`, `npm test`, `npm run size` pass and fresh `/verify-simon` returns `PASS`.

## Completion checklist (do not skip)
- [ ] Implementation matches acceptance criteria
- [ ] Unit tests added for all nested-fence & edge-case scenarios
- [ ] `npm run typecheck`, `npm test`, `npm run size` pass
- [ ] Fresh `/verify-simon` `PASS` recorded in `## Verification brake`
