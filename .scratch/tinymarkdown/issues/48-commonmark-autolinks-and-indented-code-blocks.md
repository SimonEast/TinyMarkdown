# Ticket #48: CommonMark Autolinks + `indentedCodeBlocks` Fixes

- **Status:** ready
- **Type:** feat
- **Priority:** high
- **Review:** batch
- **Created:** 2026-12-16

## Executive Summary & Action Steps
Two small, high-ROI CommonMark sections are currently underperforming due to minor gaps:
1. **`Autolinks` (`8/19`, 42.1%)**: `autolink` is not yet wired into `fullCommonMark` (or `standard`) conformance profiles, and `<https://...>` / `<email@example.com>` angle-bracket CommonMark §6.5 autolinks need clean support (protocol-safe URI autolinks + email autolinks with `mailto:`, respecting `isSafeUrl()` and backslash escapes).
2. **`Indented code blocks` (`2/12`, 16.7%)**: `src/modules/indentedCodeBlocks.ts` drops trailing `\n` inside `<pre><code>...</code></pre>`, fails to merge consecutive indented blocks separated by blank lines, and mishandles leading/trailing blank lines or continuation after paragraphs.

**Action Steps:**
1. Inspect `src/modules/autolink.ts` and `tests/conformance/run.mjs --section="Autolinks" --failures-only` to add clean CommonMark §6.5 angle-bracket URI & email autolinks (`<scheme:...>`, `<user@domain>`) while preserving `isSafeUrl()` security (blocking `<javascript:...>`, `<vbscript:...>`, `<data:...>`, whitespace/control chars).
2. Wire `autolink` into `tests/conformance/profiles.mjs` (`fullCommonMark` profile) if appropriate, without bloating `standardPreset` unless already included.
3. Fix `src/modules/indentedCodeBlocks.ts` against `tests/conformance/run.mjs --section="Indented code blocks" --failures-only` (preserve trailing `\n`, strip leading/trailing blank lines cleanly, merge blank-line-separated indented code blocks, and avoid interrupting paragraphs).
4. Ensure both `src/modules/autolink.ts` and `src/modules/indentedCodeBlocks.ts` include **Supported syntax** and **Not supported** JSDoc sections per `AGENTS.md`.
5. Keep modularity first: if any obscure edge case requires heavy code, leave it out, document it in `Not supported`, and log it in `## Code improvement opportunities`.

## Scope & Acceptance Criteria
1. **`src/modules/autolink.ts`**:
   - Supports CommonMark §6.5 angle-bracket URI autolinks (`<https://example.com>`, `<http://...>`, `<mailto:...>`) and email autolinks (`<foo@bar.example.com>` → `<a href="mailto:foo@bar.example.com">foo@bar.example.com</a>`).
   - Enforces `isSafeUrl()` on all URI autolinks (strictly rejects `<javascript:alert(1)>`, `<data:text/html,...>`, `<vbscript:...>`, and angle-bracket payloads with spaces/control chars/`<`/`>`).
   - Preserves existing bare URL/email autolinking, backslash escapes (`\<https://example.com>`), and HTML tag / sentinel isolation.
   - Includes **Supported syntax** / **Not supported** JSDoc per `AGENTS.md`.
2. **`src/modules/indentedCodeBlocks.ts`**:
   - Preserves trailing `\n` inside `<pre><code>...</code></pre>` per CommonMark §4.4.
   - Merges consecutive 4-space indented code blocks separated by blank lines into a single `<pre><code>` block, stripping leading/trailing blank lines.
   - Does not interrupt an active paragraph (CommonMark #109).
   - Preserves HTML escaping inside indented code blocks (`<script>` stays `&lt;script&gt;`).
   - Includes **Supported syntax** / **Not supported** JSDoc per `AGENTS.md`.
3. **Tests & Verification Gates**:
   - Add unit + security + ReDoS tests in `src/modules/tests/autolink.test.ts` and `src/modules/tests/indentedCodeBlocks.test.ts`.
   - `npm run typecheck`, `npx vitest run --no-color` (including headless Chrome `demo/tests/ui.test.ts`), and `npm run size:check` (Core Engine `<= 1,024 B` gzip) all pass.
   - Record before/after CommonMark 0.31.2 scores for `Autolinks` and `Indented code blocks` in `## Changes made` (do **not** commit `demo/build-stats.json` or `tests/conformance/baseline.json`).

## Completion checklist (do not skip)
- [ ] All acceptance criteria verified
- [ ] Typecheck passes (`npm run typecheck`)
- [ ] Full test suite passes (`npx vitest run --no-color`)
- [ ] Bundle size check passes (`npm run size:check`)
- [ ] Security invariants verified (`security.test.ts` + `html-obfuscation.test.ts`)
- [ ] Fresh `/verify-simon` subagent returned `PASS`
