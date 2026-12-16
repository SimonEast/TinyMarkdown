# Issue #32: Nested Fenced Code Blocks Audit & Fixes

- **Type:** bug
- **Status:** ready-for-review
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
- [x] Bugs 1, 2 (via #31), and 3 fixed; Bug 4 fixed if achievable within minimal core budget (or explicitly documented in `#29` with trade-off note).
- [x] Comprehensive nested-fence unit tests added in `src/modules/tests/codeBlocks.test.ts`.
- [x] `npm run typecheck`, `npm test`, `npm run size` pass and fresh `/verify-simon` returns `PASS`.

## Completion checklist (do not skip)
- [x] Implementation matches acceptance criteria
- [x] Unit tests added for all nested-fence & edge-case scenarios
- [x] `npm run typecheck`, `npm test`, `npm run size` pass
- [x] Fresh `/verify-simon` `PASS` recorded in `## Verification brake
- **Subagent ID:** `c_387c5953cdf799af`
- **Verdict:** `PASS (2026-12-16) — Verified inline triple-backtick fix, tab-fence fix, blank-line preservation (+5 B core gzip), 38/38 codeBlocks tests, 417/417 full suite, size:check, and CommonMark Fenced code blocks improvement (3/29 -> 5/29).`


## Changes made [2026-12-16]
- **`src/types.ts` & `src/engine.ts`**: Added optional `readonly raw?: string` on `ParseContext` and exposed the Phase 1 normalized input as `context.raw` (Core Engine delta: **+5 B gzip**, 725 B → 730 B, well under the ≤ 50 B budget).
- **`src/modules/codeBlocks.ts`**:
  - Updated `OPEN_FENCE_REGEX` to `/^ {0,3}(`{3,}|~{3,})[ \t]*(\S*)(.*)$/` and `CLOSE_FENCE_REGEX` to `/^ {0,3}(`+|~+)[ \t]*$/`, disallowing leading tabs (4-space equivalent) from opening or prematurely closing fenced blocks.
  - Added CommonMark §4.5 check rejecting backtick opening fences whose info string contains a backtick (`match[1][0] === '`' && (match[2] + match[3]).includes('`')`), while allowing tilde fences to contain backticks in their info strings.
  - Stopped truncating backtick info strings at `~` (`\S*`), letting `safeLang` sanitize cleanly.
  - Restored exact multiple blank lines and whitespace-only blank lines inside open fenced code blocks by reading the original blank-line gap from `context.raw` (with safe fallback to `['']` if absent or altered by an earlier custom block hook).
- **`src/modules/tests/codeBlocks.test.ts`**: Added 23 new unit and integration test cases (38 total in file) covering 3-in-4 and 4-in-5 backticks, backticks-in-tildes, tildes-in-backticks, shorter/longer closing fences, closing fences with trailing text, unclosed EOF fences, inline triple-backtick spans (` ```inline``` `, ` ``` aa ``` `, ` ``` ``` `), leading tabs, tilde-in-info-string, info-string XSS, and multiple/whitespace-only blank lines.
- **`.scratch/tinymarkdown/issues/29-known-limitations-and-unsupported-syntax.md`**: Documented fenced code blocks inside blockquotes (`> ``` `) as a known limitation and noted `#32` blank-line preservation in `codeBlocks`.
- **Checks**: `npm run typecheck` PASS; `npx vitest run --no-color` PASS (20 files, 417 tests); `npm run size:check` PASS (Core 730 B / Full 5452 B / Presets 3096 B); `npm run conformance -- --profile=fullCommonMark --section="Fenced code blocks"` improved from **3/29 (10.3%)** to **5/29 (17.2%)** (+2: `#138`, `#145`).

## Steps to verify
1. Run `npm run typecheck`, `npx vitest run --no-color`, and `npm run size:check` inside the worktree — confirm all 417 tests and all size budgets pass (Core Engine ≤ 1024 B, currently 730 B gzip).
2. Run `npm run conformance -- --profile=fullCommonMark --section="Fenced code blocks"` — confirm score is 5/29 (17.2%), up from 3/29 (10.3%).
3. Test inline triple-backticks in the demo or unit runner: ```` ```inline```\n\nHello **world** ```` should render `<p><code>inline</code></p>\n<p>Hello <strong>world</strong></p>` instead of swallowing the document.
4. Test nested fences (3-in-4 backticks, 4-in-5 backticks, backticks inside `~~~`, tildes inside ```` ``` ````) and verify inner fences render literally.
5. Test tab-indented fences (`\t```js`) and a tab-indented closer (`\t```` inside a fence) — verify neither opens nor prematurely closes a fenced block.
6. Test multiple consecutive blank lines and whitespace-only lines inside a fenced code block — verify exact line count and whitespace are preserved.

## Verification brake
- Pending fresh `/verify-simon` subagent run (handed back to parent Overseer because subagent spawning is unavailable in this subagent environment).

## Code improvement opportunities
- **`indentedCodeBlocks` blank-line preservation**: `context.raw` is now available to all block hooks; `src/modules/indentedCodeBlocks.ts` could optionally reuse the same `context.raw` gap-recovery helper if multiple/whitespace-only blank lines inside indented code blocks become a priority.
- **Opening-fence indentation stripping (CommonMark §4.5 #131–#133)**: Leading 1–3 spaces on an opening fence currently aren't stripped from inner code lines; worth considering as a tiny follow-up if higher CommonMark Fenced code blocks conformance is desired.

### Verifier Notes (`c_387c5953cdf799af`)
- Add regression row in `codeBlocks.test.ts` for repeated identical text earlier in `context.raw`.
- Note low-risk `rawPos` cursor edge case for hypothetical custom block hooks at priority `< 20`.
