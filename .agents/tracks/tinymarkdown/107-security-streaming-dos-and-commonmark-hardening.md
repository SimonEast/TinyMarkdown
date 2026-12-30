# Ticket #107 — Security Fix: Streaming DoS & CommonMark Spec Hardening (`VULN-001`–`VULN-004`, `VULN-009`, `B-03`)

- **Status:** ready
- **Type:** bugfix
- **Priority:** high
- **Review:** auto
- **Created:** 2026-12-30

## Executive Summary & Action Steps
Patch 5 confirmed security findings and 1 defense-in-depth item from the 2026-12-30 full security audit across `src/streaming/`, `src/internal/commonmark/`, `src/modules/commonmarkSpec.ts`, and `src/presets/index.ts`, while keeping `Core Engine <= 1,024 bytes` gz and `createMarkdownStream <= 1,024 bytes` gz.

### Action Steps
1. **`VULN-001` (`src/streaming/createMarkdownStream.ts`):** Eliminate quadratic $O(N^2)$ full-document re-rendering inside `commitCandidate()` when repeated `[id]:` lines appear (`'[a]:\n\n'.repeat(2000) + 'end'` previously took ~7.1s):
   - Do **not** call `reparseAllCommitted()` eagerly inside the `while (scanPos < buffer.length)` scan loop on every block. Instead, set a lazy boolean flag (e.g., `needsReparse = true`) when a committed block contains a late definition (`DEF_LINE_RE`) AND `committedHtml.length > 0`, and run `reparseAllCommitted()` lazily only when `blocks()` / `html()` / `flush()` reads committed output (clearing the flag once re-parsed).
   - Also tighten `DEF_LINE_RE` so empty `[a]:` lines without a non-whitespace destination (`/^ {0,3}\[[^\]]+\]:[ \t]*\S/m` — wait: check if footnote definitions `[^1]:` can have indented continuation on the next line! Keeping `/^ {0,3}\[[^\]]+\]:/m` with lazy `needsReparse` still eliminates the $O(N^2)$ loop on `append()` completely while preserving 100% of footnote/reflink behavior!).
   - **CRITICAL BUDGET GUARDRAIL:** `createMarkdownStream` is currently `1,010 bytes` gz (`<= 1,024 bytes` cap). Keep the change ultra-minimal so `npm run size:check` stays `PASS` (`<= 1,024 bytes`)!
2. **`VULN-002` (`src/internal/commonmark/syntax.ts`):** Wrap `encodeURIComponent(...)` in `encodeUri()` with `try/catch` (replacing lone UTF-16 surrogates with `'%EF%BF%BD'`), preventing uncaught `URIError` on `[x](https://example.com/\uD800)` and `![x](https://example.com/\uD800)`.
3. **`VULN-003` (`src/internal/commonmark/inlines.ts`):** In `handleCloseBracket()`, break out of the bracket deactivation loop as soon as an already-inactive non-image bracket is reached (`if (!b.image) { if (!b.active) break; b.active = false; }`), eliminating $O(N^2)$ scaling on `'['.repeat(n) + '[a](b)'.repeat(n)`.
4. **`VULN-004` (`src/internal/commonmark/inlines.ts`):** In `handleHtmlTag()`, cache EOF-miss flags per paragraph for unclosed `<!--`, `<?`, and `<![CDATA[` openers so once a scan reaches EOF without finding the closing delimiter, subsequent occurrences in the same paragraph fail in $O(1)$ without rescanning to EOF.
5. **`VULN-009` (`src/modules/commonmarkSpec.ts`):** Guard against `null` options (`const opts = options ?? {};`) and use strict boolean checks (`opts.allowRawHtml === true`, `opts.allowAnyScheme === true`, `opts.allowEntityInfoString === true`) instead of `Boolean(...)` coercion so non-boolean truthy values like `"false"` or `[]` never disable XSS/scheme protections.
6. **`B-03` (`src/presets/index.ts`):** Freeze exported preset `.plugins` arrays (`Object.freeze([...plugins])`) so in-process callers cannot mutate shared preset arrays.
7. **Regression Tests:** Add tests covering all 6 fixes (including 2x scaling / `< 50ms` timing checks for `VULN-001`, `VULN-003`, `VULN-004`, lone surrogate link/image for `VULN-002`, `"false"`/`[]`/`null` options for `VULN-009`, and `Object.isFrozen(gfmSafe.plugins)` for `B-03`) in `src/streaming/tests/createMarkdownStream.test.ts`, `src/modules/tests/commonmarkSpec.test.ts`, and `src/presets/tests/presets.test.ts`.
8. **Full Verification:** Run `npm run typecheck`, `npm run build`, `npm run size:check`, and `npx vitest run --no-color`.

## Acceptance Criteria
- [ ] `createMarkdownStream` handles `'[a]:\n\n'.repeat(2000) + 'end'` and `'[a]: https://example.com\n\n'.repeat(2000) + 'end'` cleanly in linear time (`< 100ms`) and stays `<= 1,024 bytes` gzipped.
- [ ] `commonmarkSpec()` handles lone UTF-16 surrogates in links/images without throwing `URIError`.
- [ ] `commonmarkSpec()` handles `'['.repeat(8000) + '[a](b)'.repeat(8000)` and `'a ' + '<!-- '.repeat(4000)` / `'<![CDATA[ '.repeat(4000)` in linear time without $O(N^2)$ blowup, while keeping `652/652` (100%) CommonMark 0.31.2 conformance.
- [ ] `commonmarkSpec({ allowRawHtml: 'false' as any })` and `commonmarkSpec(null as any)` stay secure and do not throw.
- [ ] Exported preset `.plugins` arrays are frozen (`Object.isFrozen`).
- [ ] `npm run typecheck`, `npm run build`, `npm run size:check`, and `npx vitest run --no-color` all pass.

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
