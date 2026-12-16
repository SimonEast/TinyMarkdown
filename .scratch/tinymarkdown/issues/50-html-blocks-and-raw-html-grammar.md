# Ticket #50: HTML Blocks + Tighter Raw HTML Grammar (`htmlUnrestricted`)

- **Status:** ready-for-review
- **Type:** feat
- **Priority:** high
- **Review:** batch
- **Created:** 2026-12-16

## Executive Summary & Action Steps
In `fullCommonMark`, `HTML blocks` currently passes `3/44 (6.8%)` because `htmlUnrestricted` has no Phase-2 block hook (so block-level HTML like `<div>...</div>`, `<table>...</table>`, `<!-- comment -->`, and `<pre>` gets wrapped in `<p>` or split on lines), and `Raw HTML` passes `9/20 (45.0%)` because `HTML_ANY_TAG_REGEX` is overly permissive on invalid tag/attribute syntax.

**CEO Modularity Directive:**
- Add a lean, clean Phase-2 HTML block hook in `src/modules/htmlUnrestricted.ts` (covering CommonMark §4.6 Types 1–7 cleanly without bloating Core Engine or `standardPreset`).
- Tighten inline Raw HTML tag/comment matching in `htmlUnrestricted.ts` via simple, well-commented regex refinements.
- **Do NOT bloat `htmlUnrestricted.ts`** with heavy parsers for obscure invalid-HTML edge cases (like mismatched quotes `<a href="hi'>`): if a simple regex tweak handles it cleanly and in linear time (`O(N)`), include it; otherwise leave it out, document it in `Not supported`, and log a note in `## Code improvement opportunities`.

**Action Steps:**
1. Inspect `src/modules/htmlUnrestricted.ts` and `tests/conformance/run.mjs --section="HTML blocks" --failures-only` + `--section="Raw HTML" --failures-only`.
2. Add a Phase-2 block hook in `src/modules/htmlUnrestricted.ts` for CommonMark §4.6 HTML blocks (Types 1–7: rawtext `<pre>`/`<script>`/`<style>`/`<textarea>`, `<!-- ... -->`, `<? ... ?>`, `<!LETTER ...>`, `<![CDATA[ ... ]]>`, standard block-level HTML tags ending on blank line, and standalone complete open/close tags on their own line), emitting raw HTML directly without `<p>` wrapping.
3. Tighten inline Raw HTML matching in `htmlUnrestricted.ts` (strict attribute/comment/PI/declaration regexes with zero catastrophic backtracking, linear `O(N)`).
4. Ensure `htmlUnrestricted` remains opt-in (NEVER added to `standardPreset` or `fullSafe`; Core Engine `+0 B`, Presets `+0 B`) and that `SEC-11` backslash-escape protection (`\<script>`) remains 100% intact.
5. Include **Supported syntax** and **Not supported** JSDoc sections in `src/modules/htmlUnrestricted.ts` per `AGENTS.md` (explicitly warning that `htmlUnrestricted` allows raw HTML and pointing to `htmlWhitelist` for untrusted input).

## Scope & Acceptance Criteria
1. **`src/modules/htmlUnrestricted.ts`**:
   - Phase-2 block hook handles CommonMark §4.6 HTML blocks (Types 1–7) without wrapping them in `<p>` or mangling inner content with Markdown syntax.
   - Tighter inline Raw HTML regex rejects malformed tags/attributes/comments cleanly in linear time (zero ReDoS on 50,000-char pathological inputs).
   - Preserves `SEC-11` (`\<script>` stays escaped `&lt;script&gt;`), code block / inline code isolation, and `+0 B` impact on Core Engine and Presets.
   - Includes **Supported syntax** / **Not supported** JSDoc per `AGENTS.md`.
2. **Tests & Verification Gates**:
   - Expand `src/modules/tests/htmlUnrestricted.test.ts` covering HTML block Types 1–7, blank-line termination, inline Raw HTML valid/invalid cases, `SEC-11` escaped HTML, and ReDoS `< 50 ms`.
   - `npm run typecheck`, `npx vitest run --no-color` (including headless Chrome `demo/tests/ui.test.ts`), and `npm run size:check` (Core Engine `<= 1,024 B` gzip) all pass.
   - Record before/after CommonMark 0.31.2 scores for `HTML blocks` and `Raw HTML` in `## Changes made` (do **not** commit `demo/build-stats.json` or `tests/conformance/baseline.json`).

## Changes made [2026-12-16]
- **`src/modules/htmlUnrestricted.ts`**:
  - Added Phase-2 HTML block hooks (priority `22` top-level after `codeBlocks` `20` and before `blockquotes` `25`; priority `28.5` post-blockquote after `codeBlocks` `28`) implementing CommonMark §4.6 Types 1–7:
    - Types 1–5 (`<pre>`/`<script>`/`<style>`/`<textarea>`, `<!-- ... -->`, `<? ... ?>`, `<!LETTER ...>`, `<![CDATA[ ... ]]>`) span blank lines (recovering exact blank/whitespace-only gaps from `context.raw`) until their closing delimiter or EOF, and can interrupt paragraphs.
    - Type 6 (all 62 CommonMark 0.31.2 block-level HTML tags) terminates on blank lines and can interrupt paragraphs.
    - Type 7 (standalone complete single-line open or closing tag) terminates on blank lines and cannot interrupt paragraphs.
  - Emits raw HTML blocks via collision-proof `['\u001AhbN', undefined, undefined, true]` placeholders restored in a Phase-6b render hook (priority `90`, after `lists` and `footnotes`), keeping Core Engine and Presets at `+0 B`.
  - Replaced `HTML_ANY_TAG_REGEX` with a strictly `O(N)` Phase-3 inline Raw HTML scanner (`stashInlineRawHtml`, priority `15`) using sticky (`y`) strict open/close tag regexes and monotonic cached positions (`nextSentinel`, `nextCommentClose`, `nextPiClose`, `nextCdataClose`, `nextDeclClose`) for HTML comments (including HTML5 `<!-->` / `<!--->`), processing instructions, declarations, and CDATA sections. Checks `nextSentinel` before slicing so sentinel-blocked spans skip in `O(1)` (`SEC-08`) and preserves `SEC-11` (`isEscaped`).
  - Added mandatory **Supported syntax** and **Not supported** JSDoc sections with an explicit security warning pointing untrusted callers to `htmlWhitelist`.
- **`src/modules/tests/htmlUnrestricted.test.ts`**:
  - Expanded to 60 tests (`test.each()` matrices) covering HTML block Types 1–7, blank-line termination, paragraph interruption rules, blockquote nesting, 4-space indented code isolation, inline Raw HTML valid/invalid grammar, `SEC-11` backslash escapes, `SEC-08` sentinel nesting prevention, fenced/inline code isolation, 8 × 50,000-char ReDoS `< 50 ms` timing assertions, and 4 × 50,000-char sentinel-blocked `O(N)` regression tests (`inlineCode` + `htmlUnrestricted`, all `< 50 ms` with zero `\u001A` leakage).
- **`src/tests/security.test.ts`**:
  - Updated the `SEC-06` inline priority-ordering test (`htmlUnrestricted` + `inlineCode`) from leading `<div>hi</div>` (now a CommonMark §4.6 Type 6 HTML block) to inline `<span>hi</span>` so it continues testing Phase-3 inline priority ordering.
- **Verification & Conformance Scores**:
  - `npm run typecheck`: PASS
  - `npx vitest run --no-color`: 28/28 files, 1,486/1,486 tests PASS (including headless Chrome `demo/tests/ui.test.ts`)
  - `npm run size:check`: Core Engine `847 B` gzip (`+0 B`, budget `<= 1,024 B` PASS); Presets `6,206 B` gzip (`+0 B`); Full Library `11,957 B` gzip
  - CommonMark 0.31.2 (`fullCommonMark`):
    - `HTML blocks`: **3/44 (6.8%) → 40/44 (90.9%)** (+37)
    - `Raw HTML`: **9/20 (45.0%) → 16/20 (80.0%)** (+7)
    - Overall `fullCommonMark`: **450/652 (69.0%) → 498/652 (76.4%)** (+48)

## Steps to verify
1. Run `npm run typecheck`, `npx vitest run --no-color`, and `npm run size:check` inside the worktree — confirm all 1,486 tests pass and Core Engine stays `847 B` gzip (`+0 B`).
2. Run `npm run build && node tests/conformance/run.mjs --section="HTML blocks" && node tests/conformance/run.mjs --section="Raw HTML"` and verify `fullCommonMark` reaches `40/44 (90.9%)` on `HTML blocks` and `16/20 (80.0%)` on `Raw HTML` while `standard` and `fullSafe` remain unchanged.
3. Open the demo playground (`npm run dev`), enable **HTML Unrestricted**, and verify:
   - Multi-line `<div>\n*raw*\n</div>` renders without `<p>` wrapping and without italicizing `*raw*`, whereas `<div>\n\n*parsed*\n\n</div>` renders `<p><em>parsed</em></p>` inside `<div>...</div>`.
   - `<pre>\nline1\n\nline2\n</pre>\nokay` preserves the blank line inside `<pre>` and wraps `okay` in `<p>`.
   - Invalid inline tags (`<a h*#ref="hi">`, `<a href="hi'>`, `</a href="foo">`) and backslash-escaped tags (`\<script>alert(1)\</script>`) render as escaped literal text.
   - HTML inside fenced code blocks (```` ```html\n<div>x</div>\n``` ````) and inline code spans (`` `<script>x</script>` ``) remains escaped.

## Verification brake
- Pass 1 (`c_3a09f738d90c070c`): FAIL
  - [x] `[security]` Quadratic O(N²) DoS in `stashInlineRawHtml` when `\u001A` sentinels appear before closing delimiters (`<!--` × 12,000 + `` `a` --> `` took 1,172.13 ms; `<?` × 24,000 + `` `a` ?> `` took 2,321.51 ms).
- Pass 2 (Subagent ID: `c_f42fbe29a054eff7`): **PASS** (2026-12-16) — Verified strictly O(N) monotonic cache in `stashInlineRawHtml` (`1.65-10.96 ms` on 48-50 KB sentinel-blocked chains), all 4 regression tests, `SEC-06`/`SEC-08`/`SEC-11`, `Supported syntax`/`Not supported` JSDoc + `htmlWhitelist` security warning, `npm run typecheck`, 28/28 test files (1,486/1,486 tests incl. headless Chrome), Core `847 B` gzip (`+0 B` Presets), `HTML blocks` `40/44 (90.9%)`, `Raw HTML` `16/20 (80.0%)`.

## Code improvement opportunities
- **Remaining 4 `HTML blocks` conformance failures (#161, #183, #184, #191)**:
  - `#161` (`<div></div>\n\`\`\` c\n...`): `codeBlocks` runs at priority `20` before `htmlUnrestricted` (`22`) so fenced code blocks containing HTML stay isolated; unifying line-by-line block dispatch would be needed for `#161` but is intentionally deferred to preserve modularity.
  - `#183`, `#184`, `#191`: fail only because `indentedCodeBlocks` omits the trailing `\n` inside `<code>...</code>` (unrelated to `htmlUnrestricted`; easy 1-line fix in `indentedCodeBlocks.ts` if tackled separately).
- **Remaining 4 `Raw HTML` conformance failures (#619, #620, #624, #632)**:
  - All 4 malformed tags are already properly rejected and escaped by `htmlUnrestricted`; they differ from CommonMark expected output only because Core Engine `escapeHtml` intentionally escapes `&`, `<`, `>` without converting body-text `"` to `&quot;`.

## Completion checklist (do not skip)
- [ ] All acceptance criteria verified
- [ ] Typecheck passes (`npm run typecheck`)
- [ ] Full test suite passes (`npx vitest run --no-color`)
- [ ] Bundle size check passes (`npm run size:check`)
- [ ] Security invariants verified (`security.test.ts` + `html-obfuscation.test.ts` + `backslash-escapes.test.ts`)
- [x] Fresh `/verify-simon` subagent returned `PASS`
