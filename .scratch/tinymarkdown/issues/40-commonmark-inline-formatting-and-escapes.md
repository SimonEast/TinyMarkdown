# Ticket #40: High-Priority CommonMark Inline Formatting & Escape Accuracy

- **Status:** ready-for-review
- **Type:** task
- **Priority:** high
- **Review:** batch
- **Created:** 2026-12-16

## Goal
Fix the highest-impact everyday CommonMark inline formatting bugs that users frequently hit — backslash escapes, backtick-in-code-span boundaries, space-padded emphasis false positives, and inline link/image destination edge cases — while keeping the Core bundle well under `1,024 B` gzip and preserving all `docs/SECURITY.md` XSS and linear-time ReDoS invariants.

## Scope & Acceptance Criteria
1. **Backslash escapes for ASCII punctuation** (`src/engine.ts`):
   - Add a Phase-3 pass (priority 20 — after `inlineCode` at 10 and `htmlWhitelist`/`htmlUnrestricted` at 15, before `escapeHtml`) that stashes escaped ASCII punctuation (`\\([!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~])`) via `context.stash(escapeHtml(ch))`.
   - Preserve `\` immediately before `\n` so `brs` hard line breaks continue working.
   - Verify `\*not italic*` renders `*not italic*` without `<em>`, `\#tag` renders `#tag`, and `\<script>` still escapes `<` to `&lt;script&gt;` (zero XSS bypass).
2. **Inline code spans containing backticks** (`src/modules/inlineCode.ts`):
   - Guard opening/closing backtick runs with exact-length boundary checks so `` ` `` ` ``, `` `foo `` bar` ``, and ```` ```foo`` ```` parse accurately in linear time without mangling output.
3. **Emphasis space-flanking false positives** (`src/modules/bold.ts`, `src/modules/italics.ts`):
   - Reject space-padded delimiters (`* foo *`, `** foo **`, `_ foo _`, `2 * 3 * 4`) so math expressions and spaced punctuation do not falsely render as `<em>`/`<strong>`.
   - Allow outer-flanked underscore runs like `_foo_bar_` without breaking existing intraword `foo_bar_baz` protection.
4. **Inline links & images** (`src/modules/links.ts`, `src/modules/images.ts`):
   - Support `<angle-bracket>` destinations (including spaces/parens inside `<...>`, still strictly validated by `isSafeUrl`), balanced nested parentheses in URLs (e.g., Wikipedia links), escaped parens `\(`, empty `[]()`, and single-level nested brackets in link text (`[link [foo]](/uri)`).
   - Maintain linear-time regex performance (`< 50 ms` on 2,000-char pathological inputs per `SEC-05`).
5. **Verification**:
   - `npm run typecheck` passes.
   - `npx vitest run --no-color` passes (including all security & HTML obfuscation tests + new unit tests for every fix above).
   - `npm run size:check` passes (Core `<= 1,024 B`, Presets `<= 4,096 B`, Full `<= 7,168 B`).
   - Run `node tests/conformance/run.mjs --profile=standard` (after `npm run build`) and record the before/after CommonMark pass count in `## Changes made`. Do **not** commit `demo/build-stats.json` or `tests/conformance/baseline.json` (refreshed once on `main` post-merge).

## Completion checklist (do not skip)
- [x] All acceptance criteria verified
- [x] Typecheck passes (`npm run typecheck`)
- [x] Full test suite passes (`npx vitest run --no-color`)
- [x] Bundle size check passes (`npm run size:check`)
- [x] Security invariants verified (`security.test.ts` + `html-obfuscation.test.ts` + ReDoS checks)
- [x] Fresh `/verify-simon` subagent returned `PASS`

## Changes made [2026-12-16]
- **Backslash escapes (`src/engine.ts`, `src/types.ts`)**:
  - Added a built-in Phase-3 `BACKSLASH_ESCAPE_HOOK` (priority `20`, after `inlineCode` at `10` and `htmlWhitelist`/`htmlUnrestricted` at `15`, before Phase-4 `escapeHtml`) that stashes escaped ASCII punctuation (`\\([!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~])`) via `context.stash(ch === '"' ? '&quot;' : escapeHtml(ch))`. Preserves `\` before `\n` for `brs`, escapes `\<script>` to `&lt;script&gt;`, and escapes `\"` to `&quot;` to prevent HTML attribute breakout in links/images.
  - Added optional `unstash?(text: string): string` on `ParseContext` (reusing the Phase-6 restore logic) so Phase-5 URL validators and attribute sanitizers can resolve stashed punctuation and sentinels.
- **Inline code spans (`src/modules/inlineCode.ts`)**:
  - Updated `INLINE_CODE_REGEX` to `/(?<!`)(`+)(?!`)([\s\S]+?)(?<!`)\1(?!`)/g` so opening and closing backtick runs match exact lengths without backtracking or premature closing on longer runs.
- **Emphasis space-flanking & underscore boundaries (`src/modules/bold.ts`, `src/modules/italics.ts`)**:
  - Added `(?!\s)` / `(?<!\s)` space-flanking guards to reject `* foo *`, `** foo **`, `_ foo _`, and `2 * 3 * 4`.
  - Switched underscore boundary checks to Unicode-aware `(?<![\p{L}\p{N}_])` / `(?![\p{L}\p{N}_])` and permitted inner intraword underscores so `_foo_bar_` / `_foo_bar_baz_` render as `<em>` while `foo_bar_baz` and Unicode `пристаням_стремятся_` stay unformatted.
- **Inline links & images (`src/internal/inlineLinkParser.ts`, `src/modules/links.ts`, `src/modules/images.ts`)**:
  - Replaced the duplicated link/image regexes with a shared O(N) linear-time scanner (`replaceInlineLinks`) located under `src/internal/inlineLinkParser.ts` (respecting Ticket `#39`'s convention that every top-level `src/modules/*.ts` file is an exported public plugin).
  - Supports `<angle-bracket>` destinations (encoding spaces as `%20`, rejecting newlines/nested `<`), balanced nested parentheses up to 32 levels, escaped parens, empty `[]()` / `![]()`, and single-level nested brackets in labels (`[link [foo]](/uri)`), while resolving Phase-3 sentinels before `isSafeUrl()` validation.
  - Closed `SEC-10` (Phase-3 sentinel attribute-breakout XSS): added `sanitizeLinkAttr()` to resolve `inlineCode` / `htmlWhitelist` sentinels via `context.unstash()` before escaping `"`, `<`, and `>` in `href`, `src`, `alt`, and `title` (without double-escaping existing entities), while preserving inner HTML sentinels in link labels (e.g. `` [`code`](https://x.com) ``). Documented `SEC-10` in `docs/SECURITY.md`.
  - Eliminated a pre-existing ReDoS bottleneck on `'[a]('.repeat(500)` (`216 ms` -> `< 1 ms`).
- **Tests (`src/tests/engine.test.ts`, `src/modules/tests/inlineCode.test.ts`, `src/modules/tests/formatting.test.ts`, `src/modules/tests/linksImages.test.ts`, `src/tests/security.test.ts`)**:
  - Added unit, security (including 10 `SEC-10` sentinel attribute-breakout tests), and `< 50 ms` ReDoS tests; updated backslash-pair expectations in `security.test.ts` and CommonMark §6.1 double-backtick expectation in `inlineCode.test.ts`.
- **Verification & Conformance metrics**:
  - `npm run typecheck`: PASS
  - `npx vitest run --no-color`: 23/23 files, 991/991 tests PASS
  - `npm run size:check`: Core Engine `847 B` gzip (`<= 1024 B`), Presets `3708 B` gzip (`<= 4096 B`), Full Library `6844 B` gzip (`<= 7168 B`) — all PASS
  - CommonMark 0.31.2 (`node tests/conformance/run.mjs --profile=standard`):
    - **Before:** `214/652 (32.8%)` (Backslash escapes `3/13`, Code spans `14/22`, Emphasis `62/132`, Links `19/90`, Images `4/22`)
    - **After:** `264/652 (40.5%)` (**+50**) (Backslash escapes `6/13`, Code spans `19/22`, Emphasis `83/132`, Links `32/90`, Images `5/22`, plus collateral gains in ATX headings `+3`, Setext headings `+2`, Thematic breaks `+1`, Autolinks `+1`)

## Steps to verify
1. Run `npm run typecheck`, `npx vitest run --no-color`, and `npm run size:check` in `/home/spark/work/TinyMarkdown-t40-cm-inline` and confirm all pass.
2. Run `npm run build && node tests/conformance/run.mjs --profile=standard` and confirm `264/652 (40.5%)` (`+50` vs baseline `214/652`).
3. Verify in the demo playground (`npm run dev`) or via `tinyMarkdownStandard`:
   - Happy paths: `\*not italic*` -> `*not italic*`, `\#tag` -> `#tag`, `` ` `` ` `` -> `<code>``</code>`, `2 * 3 * 4` -> `2 * 3 * 4`, `_foo_bar_` -> `<em>foo_bar</em>`, `[link [foo]](/uri)` -> `<a href="/uri">link [foo]</a>`, `[link](</my uri>)` -> `<a href="/my%20uri">link</a>`, `[link](foo(and(bar)))` -> `<a href="foo(and(bar))">link</a>`, `[]()` -> `<a href=""></a>`, `` [`code`](https://x.com) `` -> `<a href="https://x.com"><code>code</code></a>`.
   - Security edge cases: `\<script>alert(1)</script>` escapes `<`, `[click](<javascript:alert(1)>)` and `[click](javascript\:alert(1))` strip the link to plain text `click`, and `SEC-10` payloads (`` ![`"onerror="alert(1)`](https://x.com/a.png) ``, `` [click](https://x.com/`"onclick="alert(1)`) ``, `` [click](<https://x.com/`"onclick="alert(1)`>) ``, `` [click](https://x.com '`"onclick="alert(1)`') ``, `[click](https://x.com/<a title="foo">)`) escape `"`, `<`, and `>` inside attributes without breakout.

## Verification brake
- Pass 1 (`c_84fe4f07fd43a29b`): FAIL
  - [x] `[security]` Phase-3 `inlineCode` and `htmlWhitelist` sentinels containing raw `"`, `<`, `>` bypassed Phase-5 attribute escaping in `links`/`images`, enabling zero-click attribute-breakout XSS (`SEC-10`)
  - [x] `[arch]` `src/modules/inlineLinkParser.ts` violated Ticket `#39` convention requiring all top-level `src/modules/*.ts` files to be exported public plugins

## Code improvement opportunities
- **`htmlWhitelist` interaction with `\<tag>`**: `htmlWhitelist` runs at priority `15` (before priority-`20` backslash escapes), so `\<br/>` with `htmlWhitelist()` enabled still matches `<br/>` as a whitelisted tag before `\` is processed; guarding `HTML_TAG_REGEX` with `(?<!\\)` (or handling odd backslash counts) could be tracked in a future HTML-edge-case ticket.
- **CommonMark `(title)` parenthesized link titles & URL percent-encoding**: `inlineLinkParser.ts` currently supports `"..."` and `'...'` titles and `%20` space encoding inside `<...>`; supporting `(title)` syntax and non-ASCII URL percent-encoding would unlock additional CommonMark Links examples if desired later.


### Verification Result Pass 2 (2026-12-16)
- **Verdict:** PASS (fresh `/verify-simon` subagent `c_9678359169557e65`; 23/23 test files, 991/991 tests; Core 847 B gzip; CommonMark `standard` 264/652 [+50]; `SEC-10` closed & `src/internal/inlineLinkParser.ts` relocated).
