# Ticket #40: High-Priority CommonMark Inline Formatting & Escape Accuracy

- **Status:** ready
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
- [ ] All acceptance criteria verified
- [ ] Typecheck passes (`npm run typecheck`)
- [ ] Full test suite passes (`npx vitest run --no-color`)
- [ ] Bundle size check passes (`npm run size:check`)
- [ ] Security invariants verified (`security.test.ts` + `html-obfuscation.test.ts` + ReDoS checks)
- [ ] Fresh `/verify-simon` subagent returned `PASS`
