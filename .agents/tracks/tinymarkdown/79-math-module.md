# Ticket #79: Math (`math` module: `$...$` & `$$...$$` with optional `render` hook)

- **Status:** resolved
- **Type:** feature
- **Target:** v1.1
- **Priority:** medium
- **Review:** batch
- **Created:** 2026-12-17

## Executive Summary + Action Steps
Add a zero-dependency, strictly opt-in `math(options?)` plugin module (`src/modules/math.ts`) supporting standard Pandoc / GitHub / KaTeX / MathJax TeX math delimiters (`$...$` inline and `$$...$$` display blocks) with currency-safe scanning, full Markdown inline-syntax protection, optional `\(...\)` / `\[...\]` delimiter wrapping, and an optional `render(tex, displayMode)` callback for server-side or synchronous KaTeX/MathJax rendering — with zero changes to `src/engine.ts` (Core Engine stays `<= 1,024 B`, `912 bytes`).

### Action Steps
1. Write failing TDD unit, currency-safety, Markdown-protection, code-exclusion, option, XSS/sentinel security, and ReDoS tests in `src/modules/tests/math.test.ts`.
2. Implement `src/modules/math.ts` (`math(options?)`, `MathOptions`) with mandatory `Supported syntax` + `Not supported` JSDoc, strict `classPrefix` validation, `escapeHtml()` default mode, Phase-3 `context.stash()` isolation, and $O(N)$ linear-time scanning.
3. Export `math` and `MathOptions` from `src/index.ts` (opt-in only — not added to presets), register `math` in `demo/modules-registry.ts`, and refresh `demo/build-stats.json` via `npm run size`.
4. Run `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage -- --no-color`, `npm run build`, and `npm run size:check`.
5. Update this ticket's audit log, commit cleanly on `agent/v1.1-t79-math`, and hand verification back to Overseer (no push, no self-verify).

## Acceptance Criteria
1. **Zero Core Engine changes**: `src/engine.ts` is untouched and Core Engine gzip size remains unchanged (`912 bytes`, `<= 1,024 B`).
2. **Display math blocks (`$$...$$`)**:
   - Multi-line `$$\n...\n$$` and single-line `$$E = mc^2$$` on its own line/paragraph render as `<div class="math math-display">...</div>` (HTML-escaped in default mode).
   - Unclosed `$$` blocks do not swallow subsequent paragraphs or the rest of the document.
   - Works inside blockquotes; never matches inside fenced or 4-space indented code blocks.
3. **Inline math (`$...$`)**:
   - Renders `$E = mc^2$` and `$a^2 + b^2 = c^2$` as `<span class="math math-inline">...</span>` (HTML-escaped in default mode).
   - Currency-safe Pandoc/GitHub rules: opening `$` cannot be followed by whitespace (`$ 5`), closing `$` cannot be preceded by whitespace (`5 $`) or followed by an ASCII digit (`$5 and $10`, `$5 to $10`, `$100` remain literal currency).
   - Backslash-escaped `\$` stays literal; `\$` inside math does not prematurely close the span.
   - Never matches inside fenced code blocks, indented code blocks, or inline code spans (`` `$E = mc^2$` ``).
   - Protects TeX internals (`x_1 + x_2`, `a * b * c`, `^`, `~`, `\`, `**`, `<`, `>`) from Markdown inline parsers via Phase-3 `context.stash()`.
4. **Options & Custom `render` hook**:
   - `delimiters?: boolean` (default `false`): wraps default HTML-escaped TeX in `\(...\)` (inline) and `\[...\]` (display).
   - `classPrefix?: string` (default `'math'`): validated against `/^[a-zA-Z0-9_-]+$/` (throws `TypeError` on invalid input).
   - `render?: (tex: string, displayMode: boolean) => string`: passes raw TeX and `displayMode` boolean to custom renderer (e.g., KaTeX/MathJax), with clear `@security` JSDoc warning that caller owns sanitization when `render` is provided.
5. **Security & Performance**:
   - Default mode always `escapeHtml()`s TeX content (XSS impossible).
   - Sentinel-stash isolation: never nests or leaks `\u001A` tokens (even when combined with `inlineCode`, `links`, `images`, `htmlWhitelist`, `typography`).
   - Strictly linear $O(N)$ scanning with ReDoS timing tests passing `< 150ms` (and `< 50ms` target).
6. **Exports, Registry, Docs & Checks**:
   - Exported from `src/index.ts` (`math`, `MathOptions`) as strictly opt-in (not in `basicPreset`/`standardPreset`).
   - Registered in `demo/modules-registry.ts` (`FACTORY_MODULES`, `FRIENDLY_NAMES`, `MODULE_DESCRIPTIONS`) and `demo/build-stats.json` updated via `npm run size`.
   - Mandatory `Supported syntax` + `Not supported` JSDoc present in `src/modules/math.ts`.
   - `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage -- --no-color`, `npm run build`, and `npm run size:check` all pass.

## Changes made [2026-12-17]
- **Implemented opt-in `math` plugin (`src/modules/math.ts`)**:
  - Added `math(options?: MathOptions): Plugin` (`1,099 bytes` min+gzip, `2,171 bytes` minified) with zero changes to `src/engine.ts` (Core Engine remains `912 bytes` gzipped).
  - Block hook at priority `28.5` (after `codeBlocks` at `20`/`28` and `blockquotes` at `25`, before `referenceLinks` at `29` and `headings` at `30`) parses multi-line `$$\n...\n$$` and single-line `$$...$$` display blocks (0–3 leading spaces) into raw `['div', body, { class: '<prefix> <prefix>-display' }, true]` IR tuples, leaving 4-space indented code blocks untouched and ensuring unclosed `$$` never swallows subsequent paragraphs or the rest of the document.
  - Inline hook at priority `12` (Phase 3: after `inlineCode` at `10`, before `htmlWhitelist`/`htmlUnrestricted` at `15` and `BACKSLASH_ESCAPE_HOOK` at `20`) parses currency-safe Pandoc/GitHub `$...$` spans in strict $O(N)$ time, skipping `$$` runs, escaped `\$`, whitespace-padded delimiters, digit-followed closers (`$5 and $10`), and existing `\u001A` sentinels, and stashes `<span class="<prefix> <prefix>-inline">...</span>` via `context.stash()`.
  - Added strict `classPrefix` validation (`/^[a-zA-Z0-9_-]+$/`, throwing `TypeError` on invalid prefixes), `delimiters: boolean` (`\(...\)` / `\[...\]`), optional `render(tex, displayMode)` callback with `@security` JSDoc warning, and mandatory `Supported syntax` + `Not supported` JSDoc.
- **Exports, demo registry & bundle stats (`src/index.ts`, `demo/modules-registry.ts`, `demo/build-stats.json`)**:
  - Exported `math` and `MathOptions` from `src/index.ts` as strictly opt-in (not added to any preset).
  - Registered `math` in `demo/modules-registry.ts` (`FACTORY_MODULES`, `FRIENDLY_NAMES`, `MODULE_DESCRIPTIONS`) and refreshed `demo/build-stats.json` via `npm run size`.
- **Comprehensive test suite (`src/modules/tests/math.test.ts`)**:
  - Added 66 tests covering inline math, multi-line & single-line display math, blockquotes, unclosed `$$`, currency non-interference (`$5 and $10`, `$5 to $10`, `$100`, `$5` before `$x + y$`), Markdown syntax protection (`x_1 + x_2`, `a * b * c`, `**`, `~~`, typography, `htmlWhitelist`), code block/inline code exclusion, `delimiters`, `classPrefix` validation, custom `render` callback, preset opt-in isolation, XSS/sentinel/attribute-breakout security, and ReDoS `< 150ms` timing guards. Achieved **100% Statements / 100% Branches / 100% Functions / 100% Lines** coverage on `src/modules/math.ts`.

## Steps to verify
1. Run `npm run typecheck`, `npm run build`, and `npm run size:check` — verify zero TypeScript errors, clean `dist/` declarations including `math` and `MathOptions`, and Core Engine unchanged at `912 B` gzipped (`<= 1,024 B`).
2. Run `npx vitest run --no-color src/modules/tests/math.test.ts` and `npm run test:coverage -- --no-color src/modules/tests/math.test.ts` — verify all 66 tests pass with 100% coverage on `src/modules/math.ts`.
3. Open the Demo Playground (`npm run dev`), enable **Math (TeX)** in the module picker, and test:
   - Inline math: `Euler: $e^{i\pi} + 1 = 0$` and `$x_1 + x_2$` (confirm no `<em>` tags and clean `<span class="math math-inline">`).
   - Display math: `$$E = mc^2$$` and multi-line `$$\n\int_0^\infty e^{-x^2}\,dx = \frac{\sqrt{\pi}}{2}\n$$` (confirm `<div class="math math-display">`).
   - Currency safety: `Costs $5 to $10 today, total $100.` (confirm literal currency text, no math spans).
   - Edge cases: unclosed `$$` before a normal paragraph, `` `$E = mc^2$` `` inside inline code, and `<script>alert(1)</script>` inside `$...$` (confirm HTML-escaped output).

## Verification brake
*(Delegated to Overseer for independent `/verify-simon` pass.)*

## Code improvement opportunities
- **README & website stats sync**: Update `README.md` (opt-in modules table + usage example with KaTeX) and queue `index.html` stats refresh in `.agents/overseer/state.md` once v1.1 batch features land.
- **Pre-existing timing-sensitive ReDoS assertions under parallel VM load**: `headingsHr.test.ts` (`< 50ms`), `emphasis.test.ts` (`< 50ms`), and `lists.test.ts` (`< 100ms`) occasionally exceed their tight wall-clock ceilings by 10–40ms when multiple worktrees run concurrently on the shared VM; consider checking if `stressCeilingMs` should align with the 150ms CI-safe budget used in newer modules.

## Completion checklist (do not skip)
- [x] `src/modules/math.ts` implemented with display/inline math, currency-safe rules, `delimiters`, `classPrefix`, `render` hook, and mandatory `Supported syntax` + `Not supported` JSDoc
- [x] `src/engine.ts` untouched (Core Engine stays `912 bytes`)
- [x] `math` and `MathOptions` exported from `src/index.ts` (opt-in only, not in presets)
- [x] Registered in `demo/modules-registry.ts` and `demo/build-stats.json` updated via `npm run size`
- [x] Comprehensive test suite in `src/modules/tests/math.test.ts` passes with full coverage and ReDoS `< 150ms` checks
- [x] `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage -- --no-color`, `npm run build`, and `npm run size:check` all pass
- [ ] Independent `/verify-simon` subagent returned `PASS` (delegated to Overseer)

## Overseer Closeout [2026-12-18]
- Verified PASS by fresh /verify-simon subagent c_9bd82cd7158750d3; merged to v1.1 & main.
