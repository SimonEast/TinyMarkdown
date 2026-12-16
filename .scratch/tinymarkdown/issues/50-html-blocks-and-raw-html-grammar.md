# Ticket #50: HTML Blocks + Tighter Raw HTML Grammar (`htmlUnrestricted`)

- **Status:** ready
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

## Completion checklist (do not skip)
- [ ] All acceptance criteria verified
- [ ] Typecheck passes (`npm run typecheck`)
- [ ] Full test suite passes (`npx vitest run --no-color`)
- [ ] Bundle size check passes (`npm run size:check`)
- [ ] Security invariants verified (`security.test.ts` + `html-obfuscation.test.ts` + `backslash-escapes.test.ts`)
- [ ] Fresh `/verify-simon` subagent returned `PASS`
