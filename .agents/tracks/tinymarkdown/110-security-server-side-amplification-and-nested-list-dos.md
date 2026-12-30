# Ticket #110 — Security Fix: Server-Side OOM Amplification, Deeply Nested List O(N²) CPU, & `docs/SECURITY.md` (`VULN-011`–`VULN-013`, `SEC-26`)

- **Status:** resolved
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
- [x] `abbreviations` bounds output on `'*[a]: ' + 'x'.repeat(2000) + '\n\n' + 'a '.repeat(1500)` (`<= 100 KB`, `< 50 ms`).
- [x] `referenceLinks` and `commonmarkSpec` bound output on `'[x]: https://example.com/' + 'a'.repeat(2000) + ' "' + 'b'.repeat(500) + '"\n\n' + '[x] '.repeat(625)` (`<= 100 KB`, `< 50 ms`).
- [x] `commonmarkSpec()` renders `'- '.repeat(8000) + 'hi'` in linear time (`< 150 ms`) and preserves `652/652` (100%) CommonMark 0.31.2 conformance.
- [x] `docs/SECURITY.md` includes the Server-Side vs. Client-Side Threat Model section and `SEC-26`.
- [x] `Core Engine <= 1,024 bytes` gz and `createMarkdownStream <= 1,024 bytes` gz (`npm run size:check` PASS).
- [x] `npm run typecheck`, `npm run build`, `npm run conformance`, and full `npx vitest run --no-color` all pass.

## Changes made [2026-12-30]
- **Model:** unknown
- **Why:** Patched the 3 confirmed server-side DoS / heap-OOM amplification findings (`VULN-011`–`VULN-013`) from the 2026-12-30 audit and documented the Server-Side vs. Client-Side Threat Model and `SEC-26` in `docs/SECURITY.md`.
- **Special things to note:**
  - `src/modules/referenceLinks.ts` keeps `REF_DEFS_KEY` (`Symbol.for('tinymarkdown.referenceLinks.defs')`) as a bare `Map<string, RefLinkDef>` for compatibility with `htmlEntities` and `htmlEntitiesLite`, storing the cumulative expansion counter separately under `REF_EXPANDED_KEY` (`Symbol.for('tinymarkdown.referenceLinks.expanded')`).
  - Profiling `'- '.repeat(8000) + 'hi'` after refactoring `renderBlock()` revealed a second O(N²) hotspot inside `src/internal/commonmark/blocks.ts`: `REGEX_THEMATIC_BREAK` scanned to EOF on every `- ` marker (313/350 CPU samples, 345 ms). Replacing it with a per-line cached `isThematicBreak(start, ch)` brought total render time down to **14.62 ms** (77× faster than 1,133 ms).
  - `Status` remains `claimed` pending fresh independent `/verify-simon` verification by the parent Overseer.
- **Change outline:**
  - `src/modules/abbreviations.ts` (`VULN-011`): Added `MAX_ABBR_TITLE_LEN = 512` (skips definitions with titles > 512 chars), per-parse `expandedBytes` counter on `AbbrState`, and `Math.max((context.raw?.length ?? len) * 10, 65_536)` budget in `replaceAbbreviations()`. Updated JSDoc `Not supported:` list.
  - `src/modules/referenceLinks.ts` (`VULN-012`): Added per-parse expansion budget (`Math.max((context.raw?.length ?? len) * 10, 65_536)`) tracked under `REF_EXPANDED_KEY` so `REF_DEFS_KEY` stays a bare `Map`.
  - `src/internal/commonmark/render.ts` & `src/modules/commonmarkSpec.ts` (`VULN-012`, `VULN-013`): Passed `raw.length` into `renderHtml()`, added per-parse `ExpandBudget` for links/images in `renderInlines()`, and refactored `renderBlock()` from bottom-up `parts.join('\n')` to a flat `out: string[]` emitter joined once at the end.
  - `src/internal/commonmark/blocks.ts` (`VULN-013`): Replaced `REGEX_THEMATIC_BREAK` with per-line cached `isThematicBreak(start, ch)`.
  - `src/tests/security-audit-2026-12-30.test.ts`: Added 7 regression tests covering `VULN-011`, `VULN-012` (`referenceLinks` + `commonmarkSpec` links & images), and `VULN-013` (`'- '.repeat(8000) + 'hi'`).
  - `docs/SECURITY.md`: Added Server-Side (Node.js / SSR / Edge) vs. Client-Side Threat Model table, `SEC-26` audit row summarizing `VULN-001`–`VULN-013` + dev-only `vite` `GHSA-p4f5-76q4-ffq7`, and linked `src/tests/security-audit-2026-12-30.test.ts`.

## Steps to verify
1. Run `npm run typecheck && npm run build && npm run size:check` — confirm zero TS errors, `Core Engine: 957 B` gz (`<= 1024 B`), and `Streaming (createMarkdownStream): 1008 B` gz (`<= 1024 B`).
2. Run `npm run conformance` — confirm `0` delta across all 7 profiles (`commonmarkSpecFull: 652/652`, `commonmarkSpecSafe: 646/652`, `fullCommonMark: 614/652`).
3. Run `npx vitest run --no-color` — confirm `61/61` test files (`3,943/3,943` tests) pass.
4. Review `docs/SECURITY.md` for the Server-Side vs. Client-Side Threat Model section and `SEC-26` entry.

## Verification brake
- 2026-12-30: Fresh `/verify-simon` subagent returned **PASS** on `d55f80a..8042956` (`npm run typecheck`, `npm run build`, `npm run size:check`: Core `957 B` gz / Streaming `1,008 B` gz, `npm run conformance`: `652/652` = 100.0%, `npx vitest run`: `61/61` files, `3,943/3,943` tests).

## Code improvement opportunities
- Wall-clock timing assertions (`< 50 ms` / `< 150 ms`) in `src/tests/security-audit-2026-12-30.test.ts` pass with wide headroom locally (`0.71–14.62 ms`), but could be loosened if heavily loaded CI runners ever flake.

## Completion checklist (do not skip)
- [x] Changes implemented and verified
- [x] Fresh `/verify-simon` subagent returned `PASS`
- [x] Merged to `main` and pushed
