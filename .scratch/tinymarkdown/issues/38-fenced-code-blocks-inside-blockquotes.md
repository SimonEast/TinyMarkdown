# Issue #38: Fenced Code Blocks Inside Blockquotes

- **Type:** feature
- **Status:** ready
- **Review:** batch
- **Created:** 2026-12-16

## Executive Summary + Action Steps
Solve `#29` Point E: support fenced code blocks nested inside blockquotes (e.g., ```` > ```js\n> const x = 1;\n> ``` ````). Per CEO direction, prefer a **simple, minimal solution** in the existing `codeBlocks`/`blockquotes` modules if it stays ultra-lean and preserves top-level fenced code blocks containing literal `>` lines; otherwise implement as a **separate opt-in module** (excluded from `basicPreset` and `standardPreset`).

**Action Steps:**
1. Inspect `src/modules/codeBlocks.ts` (block priority `20`) and `src/modules/blockquotes.ts` (block priority `25`) and `src/engine.ts`.
2. Evaluate the cleanest minimal design:
   - **Option A (Minimal built-in)**: Keep `codeBlocks` at priority `20` (so top-level ```` ```\n> literal\n``` ```` is NEVER stolen by `blockquotes`), and add a tiny second block hook (or lightweight pass after `blockquotes` at priority `28`, or extract the shared fenced-code transform function and run it on `p` tuples inside `blockquote` containers after `blockquotes` strips `>`!).
     - Notice why a shared helper at priority `20` + `28` (or running `codeBlocks`'s exact same `transform` function inside `blockquotes` or at priority `28`) could be **near-zero extra bytes**: `codeBlocks` already skips non-`p` tuples (`['blockquote']`, `['/blockquote']`) and flushes cleanly when hitting a `['/blockquote']` boundary! If `codeBlocks` flushes any open fence when encountering a non-`p` container tag (like `['/blockquote']`), then running the exact same function at priority `20` (for top-level fences) AND priority `28` (for fences exposed after `blockquotes` strips `>`) is ~3 lines of code (~30 B gzip) and handles arbitrarily nested blockquotes (`> > ``` `) too!
   - **Option B (Separate opt-in module)**: Only if Option A proves unexpectedly complex or bloats bundle size (`> 150 B` gzip), implement as a separate opt-in module (not in `basicPreset`/`standardPreset`).
3. Verify edge cases:
   - Top-level fenced code block containing `> quoted text` stays a literal `<pre><code>&gt; quoted text</code></pre>` (NOT turned into a blockquote).
   - Single-line and multi-line fenced code blocks inside `>` blockquotes (including language info strings, blank `>` lines inside the fence, nested 3-in-4 backtick / tilde fences inside blockquotes, and unclosed fences inside blockquotes closing cleanly at the `</blockquote>` boundary).
   - Deeply nested blockquotes (`> > ```js`).
   - XSS & info-string sanitization inside quoted code blocks (`> ```js" onclick="alert(1)`, `> <script>alert(1)</script>`).
4. Update `.scratch/tinymarkdown/issues/29-known-limitations-and-unsupported-syntax.md` (Section E) to reflect the new support.
5. Run `npm run typecheck`, `npx vitest run --no-color`, `npm run size:check`, and check `npm run conformance -- --profile=fullCommonMark --section="Block quotes"`.

## Acceptance Criteria
- [ ] Fenced code blocks inside `>` blockquotes (including info strings, blank `>` lines, nested fences, and unclosed fences bounded by `</blockquote>`) render cleanly as `<blockquote><pre><code>...</code></pre></blockquote>`.
- [ ] Top-level fenced code blocks containing `>` lines remain literal code (no regression).
- [ ] Minimal bundle impact (or separate opt-in module if > 150 B gzip).
- [ ] Comprehensive unit + XSS tests added; `#29` Section E updated.
- [ ] `npm run typecheck`, `npx vitest run --no-color`, and `npm run size:check` pass; fresh `/verify-simon` returns `PASS`.

## Completion checklist (do not skip)
- [ ] Implementation matches acceptance criteria
- [ ] Unit + XSS tests added and passing
- [ ] `#29` updated
- [ ] `npm run typecheck`, `npm test`, `npm run size:check` pass
- [ ] Fresh `/verify-simon` `PASS` recorded in `## Verification brake`
