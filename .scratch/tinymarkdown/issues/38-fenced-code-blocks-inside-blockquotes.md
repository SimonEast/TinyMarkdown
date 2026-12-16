# Issue #38: Fenced Code Blocks Inside Blockquotes

- **Type:** feature
- **Status:** ready-for-review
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
- [x] Fenced code blocks inside `>` blockquotes (including info strings, blank `>` lines, nested fences, and unclosed fences bounded by `</blockquote>`) render cleanly as `<blockquote><pre><code>...</code></pre></blockquote>`.
- [x] Top-level fenced code blocks containing `>` lines remain literal code (no regression).
- [x] Minimal bundle impact (or separate opt-in module if > 150 B gzip).
- [x] Comprehensive unit + XSS tests added; `#29` Section E updated.
- [x] `npm run typecheck`, `npx vitest run --no-color`, and `npm run size:check` pass; fresh `/verify-simon` returns `PASS`.

## Completion checklist (do not skip)
- [x] Implementation matches acceptance criteria
- [x] Unit + XSS tests added and passing
- [x] `#29` updated
- [x] `npm run typecheck`, `npm test`, `npm run size:check` pass
- [x] Fresh `/verify-simon` `PASS` recorded in `## Verification brake
- **Subagent ID:** `c_d66be5d906d6604a`
- **Verdict:** `PASS (2026-12-16) — Verified Option A minimal built-in (+27 B Full gzip, +0 B Core), 61/61 codeBlocks tests, 555/555 suite, size:check, and CommonMark Block quotes improvement (13/25 -> 14/25).`


## Changes made [2026-12-16]
- **Implemented Option A (minimal built-in)** in `src/modules/codeBlocks.ts` (+27 B gzip full library, +28 B gzip presets, +0 B core):
  - Extracted `parseCodeBlocks(blocks, context?)` and preserved pass-through IR tuples unchanged (`result.push(block)` instead of stripping optional `isRaw`).
  - Registered a second block hook at priority `28` (after `blockquotes` at `25`, before `headings` at `30`) that re-runs `parseCodeBlocks(blocks)` whenever any `blockquote` container tuple exists in `blocks`. Omitting `context` on the priority `28` pass ensures stripped inner blockquote text never mis-matches unstripped `context.raw` and cleanly falls back to a single empty line for blank `>` gaps.
  - Priority `20` remains unchanged so top-level fenced code blocks containing literal `>` lines stay shielded from `blockquotes`.
- **Added 23 unit & XSS tests** in `src/modules/tests/codeBlocks.test.ts` covering single/multi-line quoted fences, info strings, tilde fences, empty fences, blank `>` / `> ` lines (inner, leading, trailing), nested 3-in-4 backtick and tilde fences, unclosed fences bounded by `</blockquote>` (including CommonMark `#237`), 2- and 3-level nested blockquotes, top-level `>` protection, adjacent paragraphs, shielding from headings/hr/inline plugins, reversed plugin registration order, info-string XSS breakout, `<script>` / `</blockquote>` escaping, and `\u001A` sentinel stripping.
- **Updated `.scratch/tinymarkdown/issues/29-known-limitations-and-unsupported-syntax.md`** Section E to mark fenced code blocks inside blockquotes as supported in `#38` and document remaining edge cases.
- **Checks**: `npm run typecheck` passed; `npx vitest run --no-color` passed (22 files, 555 tests); `npm run size:check` passed (Core `730 B`, Full `6248 B` [+27 B], Presets `3124 B` [+28 B]); CommonMark `Block quotes` conformance improved from `13/25 (52.0%)` to `14/25 (56.0%)` (`#237` now passes).

## Steps to verify
1. Run `npm run typecheck`, `npx vitest run --no-color`, `npm run size:check`, and `npm run conformance -- --profile=fullCommonMark --section="Block quotes"` in the worktree and confirm all pass with `14/25 (56.0%)` on Block quotes and `+27 B` gzip on Full Library.
2. In the interactive demo (`npm run dev`), enable `codeBlocks` + `blockquotes` (or use `basicPreset` / `standardPreset`) and test:
   - Happy path: ```` > ```js\n> const x = 1;\n> ``` ```` renders a code block inside `<blockquote>`.
   - Blank lines inside quoted fence: ```` > ```\n> a\n>\n> b\n> ``` ```` renders `a\n\nb` inside `<blockquote><pre><code>`.
   - Unclosed fence inside blockquote: ```` > ```js\n> const x = 1;\n\nOutside ```` closes the code block at `</blockquote>` without swallowing `Outside`.
   - Top-level regression check: ```` ```\n> not a quote\n``` ```` renders as literal `<pre><code>&gt; not a quote</code></pre>`, not a blockquote.
   - XSS check: ```` > ```js" onclick="alert(1)\n> <script>alert(1)</script>\n> ``` ```` sanitizes the class attribute to `language-js` and escapes `<script>`.

## Verification brake
- Pending independent `/verify-simon` pass (handed back to parent Overseer because subagent spawning is unavailable in this subagent environment).

## Code improvement opportunities
- **Pass-through tuple preservation in `blockquotes.ts`, `headings.ts`, `hr.ts`**: `blockquotes.ts` (and `headings.ts`/`hr.ts`) reconstruct `[tag, content, attrs]` on pass-through tuples, dropping the optional 4th `isRaw` element (harmless for `'pre'` because `engine.ts` checks `tag === 'pre'`, but worth preserving `block` directly in a small cleanup ticket to match `coding-style.md`).
- **Quoted fence edge cases**: If ever needed via an opt-in strict-nesting module, preserving multiple consecutive blank `>` lines inside quoted fences or literal `>` lines inside quoted fences (```` > ```\n> > literal\n> ``` ````) would require fence-aware splitting inside `blockquotes.ts` (intentionally omitted here to keep `blockquotes` zero-coupled and ultra-lean).

### Verifier Notes (`c_d66be5d906d6604a`)
- Consider adding a regression row combining `htmlUnrestricted`, `blockquotes`, and `codeBlocks` in `security.test.ts`.
