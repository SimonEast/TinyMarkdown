# Ticket #41: High-Priority CommonMark Block-Level Polish

- **Status:** ready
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
- [ ] All acceptance criteria verified
- [ ] Typecheck passes (`npm run typecheck`)
- [ ] Full test suite passes (`npx vitest run --no-color`)
- [ ] Bundle size check passes (`npm run size:check`)
- [ ] Security invariants verified (`security.test.ts` + `html-obfuscation.test.ts`)
- [ ] Fresh `/verify-simon` subagent returned `PASS`
