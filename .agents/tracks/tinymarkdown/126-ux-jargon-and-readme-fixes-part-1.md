# Ticket #126: UX Research Fixes Part 1 — README Fixes + Jargon & ESL Simplification (Landing, Quick Starts, Core Learn)

- **Track:** `tinymarkdown`
- **Status:** `resolved`
- **Priority:** `high`
- **Type:** `docs`
- **Review:** `auto` *(lands on feature branch `docs/vitepress-guide`)*
- **Branch / Worktree:** `docs/vitepress-guide` (`$HOME/work/TinyMarkdown-docs-vitepress-guide`)
- **Source Report:** `.agents/reviews/ux-research-2027-01-01.md`

## Executive Summary + Action Steps
- **Goal:** Action the P0/P1/P2 `/ux-research` findings for `README.md` and the first 8 VitePress pages (`docs/index.md`, 3 Quick Starts, and 4 Core Learn pages), eliminating unexplained jargon, idioms, and front-door friction while keeping generalized bundle-size statements intact.
- **Action Steps:**
  1. **`README.md`:**
     - Fix Quickstart step 4: replace deprecated `tinyMarkdownGfmSafe` with `gfmSafe`.
     - Standardize preset import examples and add a 1-sentence note that importing presets from `'tinymkdown'` and `'tinymkdown/presets'` tree-shakes identically.
     - Fix `116` → `117` built-in emoji shortcodes.
     - Add crisp 3–8 word glosses for `mXSS`, `ReDoS`, `Phase-6b`, and `§4.6 comment blocks (--!>)` (and clarify `docs/learn/security` vs. `docs/SECURITY.md`).
  2. **`docs/index.md`:**
     - Simplify the opening paragraph so newcomers immediately grasp what TinyMarkdown does before hitting specialist words (define XSS, download compression/gzipped, zero other libraries, and opt-in plugins in everyday language).
     - Rewrite the `Learn`, `Guides`, and `Reference` bullet descriptions so each leads with the plain user goal first and puts technical terms second.
  3. **3 Quick Starts (`docs/quick-start/browser.md`, `streaming.md`, `node-ssr.md`):**
     - Explain *"bundler"* and *"ESM"* in 1 simple phrase in `browser.md` (and note the live Playground for zero-install testing).
     - Replace idioms (*"batteries included"*, *"cherry-picking"*) with plain verbs.
     - Add a concise 4–6 line DOM / React mounting note in `browser.md` and `streaming.md` (linking to `/guides/llm-streaming-chat`).
     - Expand `SSR` and `hydration` on first mention in `node-ssr.md`.
  4. **4 Core Learn pages (`docs/learn/why-tinymarkdown.md`, `core-and-plugins.md`, `presets-and-options.md`, `html-entities.md`):**
     - Replace *"monolithic"* with *"all-in-one"*, *"bolt on"* with *"add"*, and gloss `XSS`, `tree-shaking`, `CommonMark`, `HTML entities`, `Factory Plugin` / `dual-callable`, and `sideEffects: false` / `/*#__PURE__*/` cleanly on first use.
     - In `docs/learn/html-entities.md`, add the 1-line security rationale right after mentioning `&colon;` and `&Tab;` (line 26), and simplify *"named and numeric character references"* and *"WHATWG table"* with clear everyday descriptions alongside the exact terms.
  5. Keep all generalized bundle-size statements (zero exact byte/KB bundle stats in VitePress pages) and run `npm run build:site`, `npm run docs:check`, and `npm test`.

## Pages in Scope (8 VitePress Pages + `README.md`)
1. `README.md`
2. `docs/index.md`
3. `docs/quick-start/browser.md`
4. `docs/quick-start/streaming.md`
5. `docs/quick-start/node-ssr.md`
6. `docs/learn/why-tinymarkdown.md`
7. `docs/learn/core-and-plugins.md`
8. `docs/learn/presets-and-options.md`
9. `docs/learn/html-entities.md`

## Acceptance Criteria
- [x] `README.md` uses `gfmSafe` (not deprecated `tinyMarkdownGfmSafe`), clarifies `'tinymkdown'` vs. `'tinymkdown/presets'` tree-shaking, fixes `117` emojis, and glosses `mXSS`/`ReDoS`/`Phase-6b`.
- [x] `docs/index.md` intro and section bullets lead with clear everyday goals instead of un-glossed jargon.
- [x] Quick Starts gloss bundler/ESM/SSR/hydration, remove idioms, and show concise DOM/React mounting guidance.
- [x] `why-tinymarkdown.md`, `core-and-plugins.md`, `presets-and-options.md`, and `html-entities.md` eliminate unexplained jargon/idioms and explain `&colon;`/`&Tab;` security context upfront.
- [x] `npm run typecheck`, `npm run build:site`, `npm run docs:check`, and `npm test` all pass with zero exact bundle stats in VitePress pages.

## Changes made 2027-01-01
- **Model:** `unknown`
- **Why:** Fix the P0 deprecated alias and emoji count bugs in `README.md`, remove English idioms and unexplained jargon across `docs/index.md`, the 3 Quick Starts, and the 4 Core Learn pages, and keep generalized bundle-size statements intact.
- **Special things to note:**
  - Verified built-in emoji shortcode count directly in `src/modules/emojis.ts` (`110 emojis / 117 shortcodes with aliases`), confirming `117` in `README.md` matches `docs/reference/modules-extensions.md`.
  - Kept all exact byte/KB bundle stats out of VitePress pages and kept links to `https://simoneast.github.io/TinyMarkdown/#stats`.
  - Stopped after Step 7 per the Verification Handoff Rule; left ticket `Status: claimed` with no commit for independent `/verify-simon`.
- **Change outline:**
  - `README.md`: replaced deprecated `tinyMarkdownGfmSafe` with `gfmSafe` in Quickstart step 4; added 1-sentence note that `'tinymkdown'` and `'tinymkdown/presets'` tree-shake identically; updated `116` → `117` emoji shortcodes; added concise glosses for `mXSS`, `ReDoS`, `Phase-6b`, and CommonMark §4.6 `--!>` comments; linked `docs/learn/security` alongside `docs/SECURITY.md`.
  - `docs/index.md`: simplified the opening paragraph (defining XSS, gzip compression, zero dependencies, and tree-shaking) and rewrote `Learn`, `Guides`, and `Reference` bullets to lead with user goals first.
  - `docs/quick-start/{browser,streaming,node-ssr}.md`: glossed bundler/ESM (plus live Playground link) and removed idioms (`batteries included`, `cherry-picking`) in `browser.md`; added concise DOM/React mounting guidance in `browser.md` and `streaming.md` linking to `/guides/llm-streaming-chat`; expanded `SSR` and `hydration` on first mention in `node-ssr.md`.
  - `docs/learn/{why-tinymarkdown,core-and-plugins,presets-and-options,html-entities}.md`: replaced `monolithic`/`bolt on` with plain wording and glossed `XSS`, `tree-shaking`, `LLM`, `HTML entities`, `CommonMark`, `sideEffects: false`, `/*#__PURE__*/`, and `Factory Plugin`/`dual-callable`; added the `&colon;`/`&Tab;` security rationale and simplified named/numeric entity and WHATWG table phrasing in `html-entities.md`.

## Steps to verify
1. Run `npm run typecheck`, `npm run docs:check`, `npm run build:site`, and `npm test` — confirm all four exit `0`.
2. Inspect `git diff` across `README.md` and the 8 VitePress pages in scope; confirm no files from Tickets `#127` or `#128` were modified.
3. Confirm `README.md` Quickstart step 4 uses `gfmSafe` (not `tinyMarkdownGfmSafe`), mentions identical tree-shaking for `'tinymkdown'` vs. `'tinymkdown/presets'`, lists `117` built-in emoji shortcodes, and glosses `mXSS`, `ReDoS`, `Phase-6b`, and `--!>`.
4. Confirm zero occurrences of `"Plain English"` and zero exact byte/KB bundle stats inside the 8 touched VitePress pages (only generalized phrasing like "under 1 KB" / "around 1 KB").
5. Preview the built docs site (`npm run preview:site`) and visually verify `docs/index.md`, the 3 Quick Starts, and the 4 Core Learn pages render cleanly with working internal links.

## Verification brake
- **2027-01-01 — Fresh `/verify-simon` (`c_ca14fc3d74f32758`, Model: `unknown`, diff `d2387ea..working-tree`): `PASS`**
  - `npm run typecheck`: PASS (`0`), `npm run docs:check`: PASS (`60/60` exports, `25` pages), `npm run build:site`: PASS (`9.24s`), `npm test`: PASS (`63/63` files, `4,045/4,045` tests).
  - Verified `gfmSafe` in `README.md`, `117` emoji count, glossed jargon, zero exact bundle stats in VitePress pages, zero `"Plain English"`.

## Code improvement opportunities
- In `README.md`, Quickstart step 2 imports presets from `'tinymkdown'` while step 4 imports `gfmSafe` from `'tinymkdown/presets'`. A future polish pass could unify both snippets to a single import source for even less reader friction.
- In `docs/learn/why-tinymarkdown.md`, the "When to reach for something else" bullet still mentions `652 / 652 (100%)` and `646 / 652 (99.1%)` CommonMark parity; consider whether a brief note on what "info-string security gates" means would help newcomers.

## Completion checklist (do not skip)
- [x] All acceptance criteria verified against real commands and built output
- [x] Fresh `/verify-simon` `PASS` recorded in `## Verification brake`
- [x] Ticket status updated and committed on `docs/vitepress-guide`
