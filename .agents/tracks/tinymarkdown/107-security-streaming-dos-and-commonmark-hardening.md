# Ticket #107 — Security Fix: Streaming DoS & CommonMark Spec Hardening (`VULN-001`–`VULN-004`, `VULN-009`, `B-03`)

- **Status:** resolved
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

## Changes made [2026-12-30]
Model: unknown

**Why:** Resolve 5 confirmed security findings (`VULN-001`–`VULN-004`, `VULN-009`) and 1 defense-in-depth hardening item (`B-03`) from the 2026-12-30 security audit while keeping `Core Engine` and `createMarkdownStream` within their `<= 1,024 bytes` gzipped budgets and maintaining 652/652 CommonMark 0.31.2 conformance.

**Special things to note:**
- In `src/streaming/createMarkdownStream.ts`, adding `needsReparse` initially pushed the bundle to 1,031 B gz; refactoring `setCommitted()` and removing redundant `.includes()` pre-checks before `.replace()` brought it down to **1,008 B gz** (2 B smaller than the 1,010 B baseline).
- In `src/presets/index.ts`, `makePreset` freezes the passed `plugins` array in place (`Object.freeze(plugins)`) so deprecated `*Preset` aliases stay strictly identical (`===`) to `preset.plugins`.
- In `src/modules/tests/commonmarkSpec.test.ts`, the short-comment test verifies `a <!--> b <!---> c`, `a <!-- unclosed <!--> after`, and `a <!-- foo after` (since `<!-->` contains `-->` at indices 2–4 and therefore closes a preceding `<!--` per CommonMark §6.6).

**Change outline:**
- `src/streaming/createMarkdownStream.ts` (`VULN-001`): Replaced eager `parser.render(buffer.slice(0, pendingGapStart))` inside `commitCandidate()` with a lazy `needsReparse` flag flushed in `ensureActive()` (`html()` / `blocks()`) and cleared in `flush()` / `reset()`. Shared `setCommitted()` helper and dropped redundant `.includes()` pre-checks in `append()`.
- `src/internal/commonmark/syntax.ts` (`VULN-002`): Wrapped `encodeURIComponent(...)` in `encodeUri()` in `try/catch`, emitting `'%EF%BF%BD'` for lone UTF-16 surrogates.
- `src/internal/commonmark/inlines.ts` (`VULN-003`, `VULN-004`): Added early `if (!b.active) break;` inside `handleCloseBracket()` deactivation loop; added per-paragraph EOF-miss flags (`noCommentClose`, `noPiClose`, `noCdataClose`) in `handleHtmlTag()` reset in `parseInto()`.
- `src/modules/commonmarkSpec.ts` (`VULN-009`): Guarded `const opts = options ?? {};` and replaced `Boolean(...)` with strict `=== true` checks for `allowRawHtml`, `allowAnyScheme`, and `allowEntityInfoString`.
- `src/presets/index.ts` (`B-03`): Froze exported preset `.plugins` arrays via `Object.freeze(plugins)` in `makePreset()`.
- Regression tests added in `src/streaming/tests/createMarkdownStream.test.ts`, `src/modules/tests/commonmarkSpec.test.ts`, and `src/presets/tests/presets.test.ts`.

## Steps to verify
1. Run `npm run typecheck && npm run build && npm run size:check` — confirm zero TS errors, `Core Engine <= 1,024 B` gz (957 B), and `Streaming (createMarkdownStream) <= 1,024 B` gz (1,008 B).
2. Run `npx vitest run --no-color src/streaming/tests/createMarkdownStream.test.ts src/modules/tests/commonmarkSpec.test.ts src/presets/tests/presets.test.ts` — verify all new regression tests pass (including `< 100ms` timing checks for `VULN-001`, lone surrogates for `VULN-002`, linear-time bracket/comment/PI/CDATA checks for `VULN-003`/`VULN-004`, `null`/truthy-non-boolean option checks for `VULN-009`, and `Object.isFrozen` checks for `B-03`).
3. Run `npm run conformance` — verify `commonmarkSpecFull` remains `652/652 (100.0%)` with 0 delta across all 7 profiles.

## Verification brake
- 2026-12-30: Fresh `/verify-simon` subagent returned **PASS** on `afbbad0..9af5f1f` (`npm run typecheck`, `npm run build`, `npm run size:check`: Core `957 B` gz / Streaming `1,008 B` gz, `npm run conformance`: `652/652` = 100%, `npx vitest run`: `60/60` files, `3,888/3,888` tests).

## Code improvement opportunities
- In this git worktree, `demo/tests/ui.test.ts` fails 2 console-error assertions solely due to Vite's `server.fs.allow` blocking symlinked KaTeX fonts under `/home/spark/work/TinyMarkdown/node_modules/katex/dist/fonts/*` (403 Forbidden). Consider resolving realpath/adding `allow` or using a local copy in Vite config for worktree-based UI test runs.

## Completion checklist (do not skip)
- [x] Changes implemented and verified
- [x] Fresh `/verify-simon` subagent returned `PASS`
- [x] Merged to `main` (pending end-of-round push)
