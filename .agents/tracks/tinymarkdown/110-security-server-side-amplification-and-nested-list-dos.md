# Ticket #110 — Security Fix: Server-Side OOM Amplification, Deeply Nested List O(N²) CPU, & `docs/SECURITY.md` (`VULN-011`–`VULN-013`, `SEC-26`)

- **Status:** ready
- **Type:** bugfix
- **Priority:** high
- **Review:** auto
- **Created:** 2026-12-30

## Executive Summary & Action Steps
Patch the 3 confirmed server-side (Node.js / SSR / Edge) DoS & heap-OOM vulnerabilities discovered in the 2026-12-30 focused server-side security audit (`VULN-011`–`VULN-013`) and update `docs/SECURITY.md` with a **Server-Side vs. Client-Side Threat Model** section and **`SEC-26`** audit record.

### Action Steps
1. **`VULN-011` (`src/modules/abbreviations.ts` — High, Server-Side Heap OOM / 606× Output Amplification):**
   - Add `MAX_ABBR_TITLE_LEN = 512` when collecting `*[abbr]: title` definitions (skipping or truncating titles exceeding 512 chars — skip definitions with overly long titles or truncate cleanly; prefer skipping/ignoring definitions with `title.length > 512` so nothing is silently mangled, OR capping at 512 — check existing `abbreviations.test.ts` first).
   - Add a per-parse expansion budget inside `replaceAbbreviations()` (e.g., `const maxExpandedBytes = Math.max(text.length * 10, 65_536);` tracking cumulative emitted expansion bytes; once exceeded, stop expanding further abbreviations in that parse and emit the remaining text verbatim).
   - Verify `'*[a]: ' + 'x'.repeat(2000) + '\n\n' + 'a '.repeat(1500)` (`5,008 bytes`) stays bounded (`<= 100 KB`, no 3 MB / 606× blowup) and completes in `< 50 ms`.
2. **`VULN-012` (`src/modules/referenceLinks.ts` & `src/internal/commonmark/render.ts` — High, Server-Side Heap OOM / 316× Output Amplification & O(N²) CPU):**
   - Add a per-parse reference expansion budget (`const maxRefExpandedBytes = Math.max(inputLen * 10, 65_536);`) in both `src/modules/referenceLinks.ts` and `src/internal/commonmark/render.ts` (tracking cumulative substituted `href`/`src` + `title` lengths when expanding reference links/images; once the budget is exceeded, emit remaining references as plain text / unexpanded label instead of multiplying a huge URL thousands of times).
   - Verify `'[x]: https://example.com/' + 'a'.repeat(2000) + ' "' + 'b'.repeat(500) + '"\n\n' + '[x] '.repeat(625)` (`5,030 bytes`) stays bounded (`<= 100 KB`, no 1.59 MB / 316× blowup) and completes in `< 50 ms` in BOTH `full` (`referenceLinks`) and `commonmarkSpec()`, while keeping `commonmarkSpecFull` at `652/652` (100% CommonMark 0.31.2 conformance).
3. **`VULN-013` (`src/internal/commonmark/render.ts` — Medium, Server-Side Event-Loop Blocking O(N²) CPU on Deeply Nested Lists):**
   - Refactor `renderBlock()` in `src/internal/commonmark/render.ts` from bottom-up subtree string wrapping (`inner = frame.parts.join('\n')` at every nesting level) to a flat `out: string[]` emitter (emitting opening tags on entry and closing tags on exit, joined once at the end) so rendering deeply nested lists/blockquotes is strictly $O(N)$.
   - Verify `commonmarkSpec()` on `'- '.repeat(8000) + 'hi'` (`16 KB`) completes in `< 150 ms` (down from `1,133 ms`!) and keeps `652/652` (100%) CommonMark 0.31.2 conformance.
4. **Regression Tests (`src/tests/security-audit-2026-12-30.test.ts`):**
   - Add regression tests for `VULN-011`, `VULN-012` (both `referenceLinks` and `commonmarkSpec`), and `VULN-013` (`'- '.repeat(8000) + 'hi'`).
5. **Security Documentation (`docs/SECURITY.md`):**
   - Add a **Server-Side (Node.js / SSR / Edge) vs. Client-Side Threat Model** section covering event-loop blocking, output amplification, streaming buffer caps (`createMarkdownStream`), SSR `<script>`/`JSON.stringify` embedding, non-string input validation, and `\0`/lone-surrogate handling.
   - Add **`SEC-26` (2026-12-30 Full Security Audit — Client-Side & Server-Side)** summarizing all 13 patched vulnerabilities (`VULN-001`–`VULN-013`) plus the dev-only `vite` CVE (`GHSA-p4f5-76q4-ffq7`).
6. **Full Verification:** Run `npm run typecheck`, `npm run build`, `npm run size:check`, `npm run conformance`, and `npx vitest run --no-color`.

## Acceptance Criteria
- [ ] `abbreviations` bounds output on `'*[a]: ' + 'x'.repeat(2000) + '\n\n' + 'a '.repeat(1500)` (`<= 100 KB`, `< 50 ms`).
- [ ] `referenceLinks` and `commonmarkSpec` bound output on `'[x]: https://example.com/' + 'a'.repeat(2000) + ' "' + 'b'.repeat(500) + '"\n\n' + '[x] '.repeat(625)` (`<= 100 KB`, `< 50 ms`).
- [ ] `commonmarkSpec()` renders `'- '.repeat(8000) + 'hi'` in linear time (`< 150 ms`) and preserves `652/652` (100%) CommonMark 0.31.2 conformance.
- [ ] `docs/SECURITY.md` includes the Server-Side vs. Client-Side Threat Model section and `SEC-26`.
- [ ] `Core Engine <= 1,024 bytes` gz and `createMarkdownStream <= 1,024 bytes` gz (`npm run size:check` PASS).
- [ ] `npm run typecheck`, `npm run build`, `npm run conformance`, and full `npx vitest run --no-color` all pass.

## Changes made
*(To be filled by implementer)*

## Steps to verify
*(To be filled by implementer)*

## Verification brake
*(To be filled by fresh `/verify-simon` subagent)*

## Code improvement opportunities
*(To be filled during verification)*

## Completion checklist (do not skip)
- [ ] Changes implemented and verified
- [ ] Fresh `/verify-simon` subagent returned `PASS`
- [ ] Merged to `main` and pushed
