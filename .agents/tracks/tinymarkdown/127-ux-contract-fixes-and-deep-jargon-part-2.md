# Ticket #127: UX Research Fixes Part 2 — P0 Contract Fixes & Jargon Cleanup (Deep Learn + 4 Guides)

- **Track:** `tinymarkdown`
- **Status:** `resolved`
- **Priority:** `high`
- **Type:** `docs`
- **Review:** `auto` *(lands on feature branch `docs/vitepress-guide`)*
- **Branch / Worktree:** `docs/vitepress-guide` (`$HOME/work/TinyMarkdown-docs-vitepress-guide`)
- **Depends on:** `#126`
- **Source Report:** `.agents/reviews/ux-research-2027-01-01.md`

## Executive Summary + Action Steps
- **Goal:** Fix the two P0 technical/contract bugs discovered by `/ux-research` (inline hook priority cutoff `< 50` vs. `< 40`; `stream.blocks()` `committed` boundary explanation) and remove deep domain jargon, raw LaTeX, internal filenames, and English idioms across the 4 Deep Learn pages and 4 Guides.
- **Action Steps:**
  1. **`docs/guides/writing-a-custom-plugin.md` (P0 Fix):**
     - Fix inline hook priority boundary from `< 40` / `>= 40` to **`< 50` / `>= 50`** (matching `src/engine.ts:102-105` and `docs/reference/core.md`).
     - Fix line 97: replace `mark` (which is a plain `Plugin`, not a Factory Plugin) with an actual Factory Plugin (e.g., `brs` or `emojis`).
     - Replace `(count & 1) === 1` with `count % 2 === 1`, remove internal repo path `src/modules/mark.ts` (link to `/reference/modules-extensions#mark` instead), add a brief plain-language comment for `MENTION_REGEX`, and simplify *"security invariants"* / *"disjoint branches"* / *"linear-time"*.
  2. **`docs/learn/streaming.md` & `docs/guides/llm-streaming-chat.md` (P0 Fix):**
     - Inspect `src/streaming/index.ts` (or streaming tests) to verify the exact block-commit lookahead rule, then make both examples and prose 100% consistent and crystal clear on why a completed block waits until the next block boundary before moving into `committed`.
     - Replace idioms/jargon (*"quadratic re-parsing"*, *"stay honest"*, *"bleeds into"*, *"EOF"*, *"setext"*, *"SSE"*, *"ReadableStream"*, *"CRLF splits"*) with clear everyday explanations alongside the technical names.
  3. **`docs/learn/security.md` (P0/P1/P2 Fix):**
     - Replace raw LaTeX `$O(N^2)$` with plain `quadratic (O(N²))`.
     - Rewrite dense security sections (`ReDoS`, `output amplification / heap OOM`, `"billion laughs"`, `reverse tabnabbing`, `DOM clobbering`, `CDATA`, `C-string truncation`, `blast radius`, `defense-in-depth`) so an outsider immediately understands the real-world attack and how TinyMarkdown stops it.
     - Break up 50-word multi-clause sentences into shorter, scannable sentences.
  4. **`docs/learn/pipeline-and-ir.md` & `docs/learn/commonmark-parity.md`:**
     - In `pipeline-and-ir.md`, keep the great "print shop with a sealed locker" analogy and simplify `ASCII SUB, a non-printable control character`, `Normalize \r\n`, and `by construction`.
     - In `commonmark-parity.md`, add a concise *"Which should I pick: `commonmark` preset vs. `commonmarkSpec()`?"* decision box, and gloss `CommonMark`, `conformance ladder`, `info strings`, `tab-stop math`, `arbitrary URI schemes`, `tight vs. loose lists`, and `corner case`.
  5. **`docs/guides/user-comments-and-chat.md`, `docs/guides/syntax-highlighting-and-math.md`, `docs/guides/docs-site-and-blog.md`:**
     - Gloss `DOM clobbering`, `tabnabbing`, `nofollow`/`ugc`, `frontmatter`/`YAML`/`TOML`, and break up overly dense sentences.
     - In `syntax-highlighting-and-math.md`, remove internal filename `codeHighlight.ts` and add a concise `prismHighlighter` usage snippet alongside `shikiHighlighter`.
  6. Verify every edited code snippet against built `dist/` and run `npm run typecheck`, `npm run build:site`, `npm run docs:check`, and `npm test`.

## Pages in Scope (8 VitePress Pages)
1. `docs/guides/writing-a-custom-plugin.md`
2. `docs/learn/streaming.md`
3. `docs/guides/llm-streaming-chat.md`
4. `docs/learn/security.md`
5. `docs/learn/pipeline-and-ir.md`
6. `docs/learn/commonmark-parity.md`
7. `docs/guides/user-comments-and-chat.md`
8. `docs/guides/syntax-highlighting-and-math.md` *(plus light frontmatter/jargon gloss in `docs/guides/docs-site-and-blog.md` — or move `docs-site-and-blog.md` into `#128`? Keeping `docs-site-and-blog.md` in `#128` keeps `#127` strictly at `8` pages!)*

*(Note: `docs/guides/docs-site-and-blog.md` is placed in Ticket `#128` so both `#127` and `#128` stay strictly at `<= 8` pages.)*

## Acceptance Criteria
- [x] `writing-a-custom-plugin.md` uses `< 50` / `>= 50` inline priority boundary, fixes `mark` example, uses `count % 2 === 1`, and removes `src/modules/mark.ts`.
- [x] `learn/streaming.md` and `guides/llm-streaming-chat.md` match `src/streaming/` behavior exactly and clearly explain `committed` vs. `active` block timing + gloss streaming terms.
- [x] `learn/security.md` has zero raw `$O(N^2)$` LaTeX and explains every threat class in clear everyday language.
- [x] `learn/pipeline-and-ir.md`, `learn/commonmark-parity.md`, `guides/user-comments-and-chat.md`, and `guides/syntax-highlighting-and-math.md` resolve all P1/P2 jargon/clarity items (including `commonmark` vs. `commonmarkSpec()` decision box and `prismHighlighter` snippet).
- [x] `npm run typecheck`, `npm run build:site`, `npm run docs:check`, and `npm test` all pass.

## Completion checklist (do not skip)
- [x] All acceptance criteria verified against real commands and built output
- [x] Fresh `/verify-simon` `PASS` recorded in `## Verification brake`
- [x] Ticket status updated and committed on `docs/vitepress-guide`

## Changes made [2027-01-01]
- **Model:** `unknown`
- **Why:** Fix the two P0 technical/contract bugs flagged by `/ux-research` (inline hook priority cutoff `< 50` vs. `< 40`; `stream.blocks()` `committed` newline-terminated lookahead timing) and remove deep domain jargon, raw LaTeX, internal source paths, and English idioms across the 8 assigned VitePress pages.
- **Special things to note:**
  - Verified against live `src/engine.ts:101-106`, `src/streaming/createMarkdownStream.ts:194-221`, `src/modules/mark.ts`, `src/modules/brs.ts`, `src/modules/codeHighlight.ts`, and built `dist/` (`./dist/index.js`, `./dist/presets.js`, `./dist/streaming.js`).
  - Kept all Ticket `#128` files untouched (`docs-site-and-blog.md`, `custom-components-without-mdx.md`, `node-ssr-and-rehype.md`, `migrating-to-tinymarkdown.md`, `docs/reference/*`).
  - Exact byte/KB bundle stats were kept out of VitePress prose; security/input guardrail limits (`64 KB`, `64–256 KB`, `256 KB`) remain.
- **Change outline:**
  - `docs/guides/writing-a-custom-plugin.md`: Fixed inline hook priority boundary from `< 40` / `>= 40` to `< 50` / `>= 50` (both hook list and warning callout); replaced `mark` with Factory Plugin `autolink` (paired with `brs`); changed `(count & 1) === 1` to `count % 2 === 1`; simplified `MENTION_REGEX` comment; removed `src/modules/mark.ts` in favor of `/reference/modules-extensions#mark`; simplified *"security invariants"* / *"disjoint branches"* / *"linear-time"*.
  - `docs/learn/streaming.md`: Explained the 1-block newline-terminated (`\n`) lookahead rule below the `stream.blocks()` example so `committed` vs. `active` matches `createMarkdownStream.ts`; glossed `LLM`, `setext`, and replaced *"quadratic re-parsing"*, *"stay honest"*, and *"EOF"*.
  - `docs/guides/llm-streaming-chat.md`: Glossed `ReadableStream`, `SSE`, `setext`, and `CRLF splits`; aligned the `committed` timing note with `learn/streaming.md` and `createMarkdownStream.ts`; replaced *"bleeds into"* with *"carries over into"*.
  - `docs/learn/security.md`: Replaced raw LaTeX `$O(N^2)$` with plain ``O(N²)``; simplified `ReDoS`, `CDATA`, `"billion laughs"` / `OOM`, `reverse tabnabbing`, `DOM clobbering`, `C-string truncation`, `blast radius`, and `defense-in-depth` into shorter, clearer sentences.
  - `docs/learn/pipeline-and-ir.md`: Kept the "print shop with a sealed locker" analogy and simplified `ASCII SUB` and *"by construction"*.
  - `docs/learn/commonmark-parity.md`: Added a *"Which should I pick: `commonmark` preset vs. `commonmarkSpec()`?"* decision box; glossed `CommonMark`, `conformance ladder`, `tab-stop math`, `arbitrary URI schemes`, `info strings`, and `tight vs. loose lists`.
  - `docs/guides/user-comments-and-chat.md`: Glossed `reverse tabnabbing`, `nofollow`/`ugc`, and `DOM clobbering`.
  - `docs/guides/syntax-highlighting-and-math.md`: Removed internal filename `codeHighlight.ts` and added a `prismHighlighter` usage snippet alongside `shikiHighlighter`.

## Steps to verify
1. Run `npm run typecheck && npm run docs:check && npm run build:site && npm test` and confirm all pass (0 broken links, 60/60 runtime exports covered, 63 test files / 4045 tests passing).
2. Inspect `docs/guides/writing-a-custom-plugin.md` to confirm `< 50` / `>= 50` appears in both places, `mark` is no longer called a Factory Plugin, `count % 2 === 1` is used, and `src/modules/mark.ts` is gone.
3. Inspect `docs/learn/streaming.md` and `docs/guides/llm-streaming-chat.md` side by side to confirm both explain the newline-terminated 1-block lookahead rule consistently.
4. Confirm `docs/learn/security.md` contains no raw `$O(N^2)$` LaTeX and `docs/guides/syntax-highlighting-and-math.md` contains no `codeHighlight.ts` path and includes a `prismHighlighter` snippet.

## Verification brake
- **2027-01-01 — Fresh `/verify-simon` (`c_7963ee20e1854339`, Model: `unknown`, diff `dd2e170..working-tree`): `PASS`**
  - `npm run typecheck`: PASS (`0`), `npm run docs:check`: PASS (`60/60` exports, `25` pages), `npm run build:site`: PASS (`7.11s`), `npm test`: PASS (`63/63` files, `4,045/4,045` tests).
  - Verified `< 50` / `>= 50` inline priority boundary against `src/engine.ts`, streaming lookahead against `src/streaming/createMarkdownStream.ts`, zero `$O(N^2)$`, zero `"Plain English"`, and `prismHighlighter` snippet.

## Code improvement opportunities
- In `docs/learn/streaming.md`, consider replacing the remaining generic phrase `"around 1 KB"` check across other pages — already generalized here to `"a lightweight helper"` linking to `#stats`.
- In `src/streaming/createMarkdownStream.ts` JSDoc example (line 115), `tinyMarkdownGfmSafe` is still used instead of `gfmSafe` (follow-up outside `#127` scope since `#127` is docs-only).

