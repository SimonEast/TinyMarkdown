# Ticket #128: UX Research Fixes Part 3 — Remaining Guides, Hook Priority Map & Reference Completeness

- **Track:** `tinymarkdown`
- **Status:** `resolved`
- **Priority:** `high`
- **Type:** `docs`
- **Review:** `auto` *(lands on feature branch `docs/vitepress-guide`)*
- **Branch / Worktree:** `docs/vitepress-guide` (`$HOME/work/TinyMarkdown-docs-vitepress-guide`)
- **Depends on:** `#127`
- **Source Report:** `.agents/reviews/ux-research-2027-01-01.md`

## Executive Summary + Action Steps
- **Goal:** Complete all remaining `/ux-research` P1/P2 improvements across the final 4 Guides and 4 Reference pages (8 pages total) — closing every Reference gap, module-interaction question, and agent-consumer hazard identified by Persona 3 while glossing remaining jargon.
- **Action Steps:**
  1. **4 Remaining Guides (`docs/guides/docs-site-and-blog.md`, `custom-components-without-mdx.md`, `node-ssr-and-rehype.md`, `migrating-to-tinymarkdown.md`):**
     - `docs-site-and-blog.md`: gloss frontmatter/YAML/TOML and DOM clobbering cleanly.
     - `custom-components-without-mdx.md`: expand CSP (Content Security Policy) on first use (line 8) and gloss MDX and DOM clobbering.
     - `node-ssr-and-rehype.md`: gloss `rehype`/`hast`, `SSR`/`hydration`, and `lone UTF-16 surrogates`.
     - `migrating-to-tinymarkdown.md`: add a concise **Option Mapping Table** covering common `marked` (`gfm`, `breaks`, `pedantic`, `renderer`) and `markdown-it` (`html`, `breaks`, `linkify`, `typographer`, `langPrefix`, `highlight`, `quotes`) options → TinyMarkdown equivalents.
  2. **`docs/reference/core.md`:**
     - Add a compact **Built-in Hook Priority & ID Table** (verified directly from `src/engine.ts` and `src/modules/*.ts`) showing `phase`, `priority`, and `id` for built-in modules plus Phase 6 vs. Phase 6b ordering.
     - Add a 3-line container vs. leaf `IRTuple` example.
     - Document why `context.unstash` is optional (`unstash?`) based on `src/types.ts` / `src/engine.ts`.
     - Standardize sentinel placeholder notation to `\u001A<index>\u001A`.
  3. **`docs/reference/modules-core.md`:**
     - Under `htmlWhitelist`: document the inherited `LinkRelPolicyOptions` (`noopener`, `allowOpener`, `noreferrer`, `nofollow` — verified from `src/modules/htmlWhitelist.ts`), and include a collapsible `<details>` block listing the exact 43 default `tags` and default `tagAttributes` map.
     - Under `safeOutput`: document exact `idPrefix` behavior when paired with `headingIds({ prefix })` (verified from `src/modules/safeOutput.ts`), list the valid WHATWG `referrerPolicy` tokens from `src/modules/safeOutput.ts`, and gloss "Phase-6b" in plain execution-order language.
     - Add brief 3–8 word glosses for `Rule of 3`, `lazy continuation`, and `DOM clobbering`.
  4. **`docs/reference/modules-extensions.md`:**
     - Fill in `containers.titles` default (verified from `src/modules/containers.ts`).
     - Document `ShikiAdapterOptions` and `PrismLike` TypeScript interfaces under `shikiHighlighter` / `prismHighlighter` (verified from `src/modules/codeHighlight.ts`).
     - Add brief **Module Interactions** notes for `codeAnnotations` + `codeHighlight` composition and list the exact modules that trigger `commonmarkSpec`'s redundant-plugin `console.warn` (verified from `src/modules/commonmarkSpec.ts`).
  5. Clean up the tiny unreachable `50 KB` branch in `scripts/check-docs.mjs:194` (noted in `#125` non-blocking audit).
  6. Run `npm run typecheck`, `npm run build:site`, `npm run docs:check`, `npm test`, `npm run size:check`, and `npm pack --dry-run`.

## Pages in Scope (8 VitePress Pages)
1. `docs/guides/docs-site-and-blog.md`
2. `docs/guides/custom-components-without-mdx.md`
3. `docs/guides/node-ssr-and-rehype.md`
4. `docs/guides/migrating-to-tinymarkdown.md`
5. `docs/reference/core.md`
6. `docs/reference/modules-core.md`
7. `docs/reference/modules-extensions.md`
8. `docs/reference/presets.md` *(light consistency check only if needed)*

## Acceptance Criteria
- [x] Remaining 4 Guides gloss CSP, MDX, `rehype`/`hast`, frontmatter/YAML/TOML, and add the `marked`/`markdown-it` option mapping table.
- [x] `docs/reference/core.md` includes a verified Built-in Hook Priority & ID Table, container vs. leaf `IRTuple` example, and `unstash?` note.
- [x] `docs/reference/modules-core.md` documents `htmlWhitelist` default 43 tags + `tagAttributes` (`<details>`) + inherited `LinkRelPolicyOptions`, `safeOutput` `idPrefix` dedup & valid `referrerPolicy` tokens, and glosses `Rule of 3`/`lazy continuation`/`Phase-6b`.
- [x] `docs/reference/modules-extensions.md` fills in `containers.titles` default, `ShikiAdapterOptions`/`PrismLike` types, `codeAnnotations`+`codeHighlight` interaction, and `commonmarkSpec` warning module list.
- [x] `npm run typecheck`, `npm run build:site`, `npm run docs:check`, `npm test`, `npm run size:check`, and `npm pack --dry-run` all pass.

## Completion checklist (do not skip)
- [x] All acceptance criteria verified against real commands and built output
- [x] Fresh `/verify-simon` `PASS` recorded in `## Verification brake`
- [x] Ticket status updated and committed on `docs/vitepress-guide`

## Changes made [2027-01-01]
- **Model:** `unknown`
- **Why:** Close all remaining UX research P1/P2 gaps across the final 4 Guides and 4 Reference pages, ensuring complete, source-verified Reference contracts, module-interaction warnings, and beginner-friendly glosses.
- **Special things to note:**
  - Verified directly from `src/modules/codeAnnotations.ts` and `src/modules/codeHighlight.ts` that `codeAnnotations` wraps lines in `<span class="line ...">` inside `<pre><code>` for claimed blocks, whereas `codeHighlight` only decodes basic HTML entities — documented this caveat explicitly in both module entries.
  - Verified exact count of `DEFAULT_TAGS` in `src/modules/htmlWhitelist.ts` (43 tags) and exact 17 IDs in `commonmarkSpec`'s `INCOMPATIBLE_CORE_PLUGIN_IDS` set.
  - Kept exact byte/KB bundle stats out of VitePress prose and used no `"Plain English"` phrasing or LaTeX arrows.
- **Change outline:**
  - `docs/guides/docs-site-and-blog.md`: glossed **frontmatter**, YAML, TOML, and DOM clobbering.
  - `docs/guides/custom-components-without-mdx.md`: expanded CSP (Content Security Policy) and glossed MDX and DOM clobbering.
  - `docs/guides/node-ssr-and-rehype.md`: glossed `rehype`/`hast`, SSR, hydration, and lone UTF-16 surrogates.
  - `docs/guides/migrating-to-tinymarkdown.md`: added **Option Mapping (`marked` & `markdown-it`)** table covering `gfm`, `breaks`, `pedantic`, `renderer`, `html`, `linkify`, `typographer`, `langPrefix`, `highlight`, and `quotes`.
  - `docs/reference/core.md`: added container vs. leaf `IRTuple` example, explained `context.unstash?` optionality, standardized `\u001A<index>\u001A` wording, and added the complete source-verified **Built-in Hook Priority & ID Table**.
  - `docs/reference/modules-core.md`: glossed `lazy continuation`, `Rule of 3`, and `DOM clobbering`; added inherited `LinkRelPolicyOptions` (`allowOpener`, `noreferrer`, `nofollow`) and collapsible `<details>` block for the 43 default `tags` and `tagAttributes` under `htmlWhitelist`; glossed Phase-6b in plain execution-order terms, listed all 8 valid WHATWG `referrerPolicy` tokens, and documented `idPrefix` dedup behavior under `safeOutput`.
  - `docs/reference/modules-extensions.md`: documented `containers.titles` defaults, added `ShikiAdapterOptions` and `PrismLike` interfaces, documented `codeAnnotations` + `codeHighlight` composition caveat, and listed all 17 `commonmarkSpec` redundant-plugin warning IDs.
  - `docs/reference/presets.md`: checked for consistency (no changes needed).
  - `scripts/check-docs.mjs`: removed the unreachable `50 KB` `monolith` dead branch.

## Steps to verify
1. Run `npm run typecheck && npm run build:site && npm run docs:check` and confirm `60/60 runtime exports covered, 25 VitePress pages scanned, URL list in sync`.
2. Run `npm test && npm run size:check && npm pack --dry-run` and confirm all 63 test files (4,045 tests) pass, Core & Streaming stay under 1 KB gzipped, and tarball excludes `docs/`.
3. Inspect the rendered VitePress pages for:
   - `docs/guides/migrating-to-tinymarkdown.md`: Option Mapping table renders cleanly.
   - `docs/reference/core.md`: Built-in Hook Priority & ID Table matches `src/modules/*.ts` and `src/engine.ts`.
   - `docs/reference/modules-core.md`: collapsible `<details>` block opens to show the exact 43 tags and `tagAttributes`, and `safeOutput` lists all 8 `referrerPolicy` tokens and `idPrefix` dedup behavior.
   - `docs/reference/modules-extensions.md`: `containers.titles` default, `ShikiAdapterOptions`, `PrismLike`, `codeAnnotations`+`codeHighlight` interaction note, and 17 `commonmarkSpec` warning IDs are accurate.
4. Edge-case check: verify no exact byte/KB bundle stats were added to VitePress docs and `"Plain English"` does not appear anywhere in the edited files.

## Verification brake
- **2027-01-01 — Fresh `/verify-simon` (`c_1d73ea5e9035b388`, Model: `unknown`, diff `408adcb..working-tree`): `PASS`**
  - `npm run typecheck`: PASS (`0`), `npm run docs:check`: PASS (`60/60` exports, `25` pages), `npm run build:site`: PASS (`8.73s`), `npm test`: PASS (`63/63` files, `4,045/4,045` tests), `npm run size:check`: PASS (`982 B` / `1,008 B`), `npm pack --dry-run`: PASS (`30` files).
  - Verified Built-in Hook Priority & ID Table 100% against `src/engine.ts` + 43 `src/modules/*.ts`, `htmlWhitelist` 43 default tags + `LinkRelPolicyOptions`, `safeOutput` 8 `referrerPolicy` tokens + `idPrefix` dedup, and 17 `commonmarkSpec` warning IDs.

## Code improvement opportunities
- Consider adding a lightweight check in `scripts/check-docs.mjs` that validates the Built-in Hook Priority & ID Table in `docs/reference/core.md` against `src/modules/*.ts` so future priority/id changes cannot drift.
- If `codeHighlight` is ever updated to support `codeAnnotations`-wrapped `<span class="line">` blocks cleanly (e.g., per-line tokenization or a shared code-rendering hook), remove the composition caveat in `docs/reference/modules-extensions.md`.

