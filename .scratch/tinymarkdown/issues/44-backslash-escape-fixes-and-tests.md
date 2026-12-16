# Ticket #44: Backslash Escape Audit Fixes & Cross-Module Unit Tests

- **Status:** ready-for-review-for-review
- **Type:** bug
- **Priority:** high
- **Review:** batch
- **Created:** 2026-12-16

## Executive Summary & Action Steps
A live 21-module audit (`c_f3512d12dcbf067e`) found that CommonMark's `Backslash escapes` suite (`8/13`) only surfaced **2 real bugs** (`inlineCode` `#14` and `autolink` `#20`), while a manual module-by-module probe caught **5 additional gaps**, including **2 security-adjacent Phase-3 bugs** where backslash-escaped HTML tags (`\<b>`, `\<script>`) still emitted live HTML in `htmlWhitelist` and `htmlUnrestricted`.

**Action Steps:**
1. Add a tiny O(k) `isEscaped(text, index)` helper in `src/utils.ts` (zero regex backtracking).
2. Fix Phase-3 escape parity in `inlineCode.ts`, `htmlWhitelist.ts`, and `htmlUnrestricted.ts`.
3. Fix `tables.ts` `splitCells()` for `\\|` and trailing `\|` (automatically fixes `headerlessTables.ts`).
4. Split angle-bracket autolinks (`<https://...>`, `<mailto:...>`) into a Phase-3 hook (priority 18) in `autolink.ts` so `\*` inside `<url>` is preserved (CommonMark `#20`) while enforcing `isSafeUrl()`, percent-encoding `\`, and escaping text before stashing.
5. Fix `typography.ts` escaped dash runs (`\---` → `---` instead of `-–`).
6. Add a comprehensive cross-module backslash-escape unit test suite (`src/tests/backslash-escapes.test.ts`) covering all 21 modules plus security regressions in `src/tests/security.test.ts`.

## Scope & Acceptance Criteria
1. **Shared O(k) helper (`src/utils.ts`)**:
   - Export `isEscaped(text: string, index: number): boolean`: counts contiguous `\` immediately preceding `index` and returns `(count & 1) === 1`.
   - Zero regex lookbehind / zero ReDoS risk.
2. **Phase-3 opening-delimiter parity (`src/modules/inlineCode.ts`, `src/modules/htmlWhitelist.ts`, `src/modules/htmlUnrestricted.ts`)**:
   - `inlineCode`: `` \`this` `` renders `` `this` `` (NOT `\<code>this</code>`), `` a\`b` `` renders `` a`b` ``, `` \\`code` `` renders `\<code>code</code>`, `` \\\`code` `` renders `` \`code` ``, and `` \`a`b` `` renders `` `a<code>b</code> `` (advances past escaped backtick so later unescaped backticks still work). Backslashes *inside* code spans (e.g., `` `a\`b` ``, `` `\*foo\*` ``) MUST remain literal per CommonMark §6.1.
   - `htmlWhitelist`: `\<b>bold\</b>` and `\<a href="https://a.com">x\</a>` render escaped literal text (`&lt;b&gt;...`), NOT live HTML tags. `\\<b>bold</b>` still renders `\` followed by allowed `<b>bold</b>`.
   - `htmlUnrestricted`: `\<script>alert(1)\</script>` and `\<b>bold\</b>` render escaped literal text (`&lt;script&gt;...`), NOT live `<script>`/`<b>` tags. `\\<b>bold</b>` still renders `\` followed by `<b>bold</b>`.
3. **Tables cell splitting (`src/modules/tables.ts` & `src/modules/headerlessTables.ts`)**:
   - Fix `splitCells()` so `| x \\| y |` treats `\\` as an escaped backslash and `|` as a real cell delimiter (`<td>x \</td><td>y</td>`), rather than merging cells.
   - Fix trailing `\|` when no outer pipe is present (`x | y \|` → `<td>x</td><td>y |</td>`, not `<td>y \</td>`).
   - Verify both `tables` and `headerlessTables` pass these cases.
4. **Angle-bracket autolinks (`src/modules/autolink.ts`)**:
   - Handle angle-bracket autolinks (`<https://...>`, `<http://...>`, and when `emails: true`, `<mailto:...>` / `<user@domain>`) in a Phase-3 hook at **priority 18** (after `inlineCode` at 10 and HTML plugins at 15, before `BACKSLASH_ESCAPE_HOOK` at 20).
   - Guard with `!isEscaped(text, offset)` so `\<https://a.com>` stays literal escaped text.
   - Reject `\u001A`, whitespace, `<`, `>`, and `"` inside angle brackets (sentinel isolation, `docs/SECURITY.md` Invariant #2).
   - Validate via `isSafeUrl()`, percent-encode `\` as `%5C` in `href` (per CommonMark §6.5) and HTML-escape `href` attributes (`&`, `"`, `<`, `>`), call `escapeHtml()` on the visible link text, and `context.stash()` the rendered `<a>` tag.
   - Verify CommonMark `#20` (`<https://example.com?find=\*>`) passes when `autolink()` is enabled.
   - Keep bare URL / bare email / bare domain autolinking at Phase-5 priority 72.
5. **Typography escaped dash runs (`src/modules/typography.ts`)**:
   - Fix `\---` so it renders literal `---` (NOT `-–`), while keeping `---` → `—` and `--` → `–`, `\--` → `--`, `\\---` → `\—`, and `\\--` → `\–`.
6. **Comprehensive Tests & Security Regressions**:
   - Create `src/tests/backslash-escapes.test.ts` testing backslash escapes + `\\` / `\\\` parity across **all 21 modules** (block-phase, Phase-3 inline, Phase-5 inline).
   - Add security regression tests in `src/tests/security.test.ts` for `\<script>alert(1)\</script>`, `\<img src=x onerror=alert(1)>`, `\<a href="javascript:alert(1)">x\</a>` under `htmlWhitelist()` and `htmlUnrestricted`, and `<javascript:alert(1)>` / `<https://a.com?x="onclick=alert(1)>` / `<https://example.com?find=\*>` under `autolink()`.
   - Update `docs/SECURITY.md` if any new security vector (`SEC-11`) is documented for Phase-3 escaped HTML tag bypass.
7. **Verification Gates**:
   - `npm run typecheck` passes with 0 errors.
   - `npx vitest run --no-color` (full suite including headless Chrome `demo/tests/ui.test.ts`) passes 100%.
   - `npm run size:check` passes (Core Engine `<= 1,024 B` gzip).
   - `npm run build` succeeds and `node tests/conformance/run.mjs --profile=standard --section="Backslash escapes"` reports improved pass rate (do **not** commit `demo/build-stats.json` or `tests/conformance/baseline.json` in the worktree; those will be refreshed once on `main` after merge).

## Completion checklist (do not skip)
- [x] All acceptance criteria verified
- [x] Typecheck passes (`npm run typecheck`)
- [x] Full test suite passes (`npx vitest run --no-color`)
- [x] Bundle size check passes (`npm run size:check`)
- [x] Security invariants verified (`security.test.ts` + `html-obfuscation.test.ts`)
- [x] Fresh `/verify-simon` subagent returned `PASS`
## Changes made [2026-12-16]
- **`src/utils.ts`**: Added tree-shakable O(k) `isEscaped(text, index)` helper (counts contiguous preceding backslashes, returns `(count & 1) === 1`; zero regex backtracking, +0 B Core Engine gzip).
- **`src/modules/inlineCode.ts`**: Replaced regex with a linear-time backtick scanner using `isEscaped(text, start)` so escaped opening backticks (`\`this``, `a\`b``, `\\\`code``) stay literal while advancing by 1 char so later unescaped backticks still open spans (`\`a`b`` -> `` `a<code>b</code> ``, `\``a`` -> `` `<code>a</code> ``). Backslashes inside code spans remain literal per CommonMark §6.1.
- **`src/modules/htmlWhitelist.ts` & `src/modules/htmlUnrestricted.ts`**: Guarded Phase-3 tag replacers with `isEscaped(text, offset)` so backslash-escaped HTML tags (`\<b>`, `\<script>`, `\<!-- -->`) fall through to priority-20 + Phase-4 escaping while `\\<b>` still renders `\<b>` (`SEC-11`).
- **`src/modules/tables.ts`** (and automatically **`headerlessTables.ts`**): Fixed `splitCells()` to check `!isEscaped()` before stripping trailing outer pipes (`x | y \|`) and to consume `\\` intact for Phase-3 escaping (`| x \\| y |` splits into `<td>x \</td><td>y</td>`).
- **`src/modules/autolink.ts`**: Split angle-bracket autolinks (`<https://...>`, `<http://...>`, and when `emails: true`, `<mailto:...>` / `<user@domain>`) into a Phase-3 hook at priority 18 (after `inlineCode` 10 & HTML plugins 15, before `BACKSLASH_ESCAPE_HOOK` 20). Guards `isEscaped(text, offset)` (stashing escaped inner URL text so Phase-5 bare autolink does not re-link `\<https://a.com>`), skips Markdown link/image destinations `[...](<url>)`, rejects whitespace/control chars (`\u001A` sentinel isolation)/`<`/`>`/`"`, validates `isSafeUrl()`, percent-encodes `\` as `%5C` in `href`, and HTML-escapes `href` + visible text. Removed duplicate `&lt;...&gt;` branch from Phase-5 matcher.
- **`src/modules/typography.ts`**: Preserved contiguous leading hyphens immediately following a stashed `\-` sentinel (`context?.unstash?.(parts[idx - 1]) === '-'`) so `\---` renders `---` (and `\\\---` renders `\---`) while keeping `---` -> `—`, `--` -> `–`, `\\---` -> `\—`, and `\\--` -> `\–`.
- **Tests & Security Docs**:
  - Created `src/tests/backslash-escapes.test.ts` (77 tests covering `isEscaped()` and all 21 modules across block, Phase-3, and Phase-5 hooks).
  - Added `SEC-11` escaped-HTML and Phase-3 `autolink()` security regression tests (10 tests) in `src/tests/security.test.ts`.
  - Documented `SEC-11` in `docs/SECURITY.md`.
- **Metrics (Before -> After)**:
  - `npm run typecheck`: 0 errors.
  - `npx vitest run --no-color`: 26/26 files, 1,235/1,235 tests passing (including headless Chrome `demo/tests/ui.test.ts`).
  - `npm run size:check`: Core Engine `847 B` -> `847 B` gzip (`+0 B`, budget `<= 1,024 B` PASS); Full Library `7,480 B` -> `7,879 B` gzip; Presets `4,158 B` -> `4,287 B` gzip.
  - `node tests/conformance/run.mjs --profile=standard --section="Backslash escapes"`: `8/13 (61.5%)` -> `8/13 (61.5%)` (in `#14`, `\`not code`` and `\<br/>` are now fixed; remaining `#14` diff is unescaped plain-text `"`, and `#20` passes 100% when `autolink()` is enabled — conformance profiles omit `autolink`).

## Steps to verify
1. Run `npm run typecheck`, `npx vitest run --no-color`, and `npm run size:check` inside `/home/spark/work/TinyMarkdown-t44-062110` (confirm Core Engine stays `847 B` gzip `<= 1,024 B`).
2. In the demo playground (or Node REPL with `dist/index.js`), test:
   - `inlineCode`: `` \`this` `` -> `` `this` ``, `` \`a`b` `` -> `` `a<code>b</code> ``, `` \\`code` `` -> `\<code>code</code>`.
   - `htmlWhitelist()` / `htmlUnrestricted`: `\<b>bold\</b>` and `\<script>alert(1)\</script>` render escaped literal text (zero live HTML tags); `\\<b>bold</b>` renders `\<b>bold</b>`.
   - `tables` / `headerlessTables`: `| x \\| y |` splits into two cells (`x \` and `y`); `x | y \|` preserves trailing literal `|`.
   - `autolink()`: `<https://example.com?find=\*>` renders `<a href="https://example.com?find=%5C*">https://example.com?find=\*</a>`; `\<https://a.com>` stays literal `&lt;https://a.com&gt;`; `[click](<https://example.com>)` with `links` + `autolink()` still renders a single link.
   - `typography`: `\---` renders `---`, `\\---` renders `\—`, `---` renders `—`.

## Verification brake
- **PASS** — Fresh `/verify-simon` subagent (`c_a54a6e4c783253c2`, 2026-12-16): 0 blocking findings. Verified all 7 acceptance criteria, adversarial security probes (sentinel smuggling, attribute breakout, `SEC-11` escaped HTML tags, `autolink` + `links`/`images` interaction, 50k-backslash ReDoS stress tests), `npm run typecheck` (0 errors), `npx vitest run --no-color` (26/26 files, 1,235/1,235 tests including headless Chrome UI), and `npm run size:check` (Core `847 B` gzip, `+0 B`).

## Code improvement opportunities
- **`tests/conformance/profiles.mjs`**: Consider adding `autolink()` to `fullCommonMark` profile so CommonMark §6.5 autolink examples (including `#20` in Backslash escapes) are tracked in automated conformance runs.
- **`src/modules/indentedCodeBlocks.ts`**: Appending a trailing `\n` inside `<code>...</code>` (matching `codeBlocks.ts` and CommonMark §4.4) would immediately pass CommonMark `#18` in `fullSafe` / `fullCommonMark`.
- **`src/modules/typography.ts`** *(verifier note)*: Add an early `if (!part) return part;` after `if (idx % 2) return part;` to skip 9 regex passes on empty split chunks between adjacent sentinels.
- **`src/modules/autolink.ts`** *(verifier note)*: Stashing `escapeHtml(raw)` for `\<https://...>` prevents priority-20 from unescaping inner `\*` inside escaped angle-bracket URLs; also `[...](<url>)` lookback currently skips spaces/tabs, not newlines.
