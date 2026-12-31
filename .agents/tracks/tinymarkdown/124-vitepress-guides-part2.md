# Ticket #124: Use-Case Guides Part 2 (4 Pages)

- **Track:** `tinymarkdown`
- **Status:** `resolved`
- **Priority:** `high`
- **Type:** `docs`
- **Review:** `auto` *(lands on feature branch `docs/vitepress-guide`)*
- **Branch / Worktree:** `docs/vitepress-guide` (`$HOME/work/TinyMarkdown-docs-vitepress-guide`)
- **Depends on:** `#123`

## Executive Summary + Action Steps
- **Goal:** Author the final 4 task-first **Use-Case Guides** — Custom Components Without MDX (migrating & expanding `docs/RECIPES.md`), Node.js / SSR & `rehype` Pipelines (migrating & expanding `docs/RECIPES.md`), Writing a Custom Plugin, and Migrating from `marked` / `markdown-it` / TinyMarkdown v1 — with verified `dist/` outputs, interactive `<LiveMarkdownExample>` widgets, and dedicated edge-case guidance.
- **Action Steps:**
  1. Write `docs/guides/custom-components-without-mdx.md`.
  2. Write `docs/guides/node-ssr-and-rehype.md`.
  3. Write `docs/guides/writing-a-custom-plugin.md`.
  4. Write `docs/guides/migrating-to-tinymarkdown.md`.
  5. Wire all 4 guides into `docs/.vitepress/config.mts` (`Guides` sidebar group) and `docs/index.md` (`#guides` links).
  6. Keep exact byte/KB bundle size stats OUT of all 4 pages (follow `.agents/docs-rules.md` — use generalized phrasing and link to `https://simoneast.github.io/TinyMarkdown/#stats`).
  7. Verify every code snippet against real `dist/` execution, run `lint-docs` on all touched `.md` files, and verify `npm run build:site`, `npm test`, `npm run size:check`, and `npm pack --dry-run`.

## Pages in Scope (4 Pages — High Attention to Detail)
1. **`docs/guides/custom-components-without-mdx.md` — Embed Custom UI Components Without MDX**
   - Migrates & expands Recipe #2 from `docs/RECIPES.md`.
   - End result: Render interactive or styled custom UI components inside Markdown using `markdownInHtml` + `htmlWhitelist` + native Web Components (Custom Elements), with zero `eval` and full strict-CSP compatibility.
   - Check exact options in `src/modules/markdownInHtml.ts` and `src/modules/htmlWhitelist.ts` before writing!
   - Interactive `<LiveMarkdownExample>` demonstrating `<my-callout markdown="1" type="warn">` and `<my-badge label="Beta" />` with explicit tag/attribute allowlists (showing unlisted tags safely escaped).
   - Edge cases & gotchas: why `markdown="1"` (or `markdown="block"` / `markdown="span"`) is required on containers, why `markdownInHtml` enables `id`/`class` by default (and how to narrow `allowedAttributes` for untrusted input), and why `on*` handlers / `javascript:` URLs are stripped even on allowlisted elements.
   - Links to Learn: [Core Engine & Modular Plugins](/learn/core-and-plugins), [Security & Threat Models](/learn/security).
2. **`docs/guides/node-ssr-and-rehype.md` — Use TinyMarkdown in Node.js, SSR & Edge Workers (with `rehype`)**
   - Migrates & expands Recipe #1 from `docs/RECIPES.md`.
   - End result: Run TinyMarkdown synchronously on the server (Node.js, Deno, Bun, Cloudflare Workers), attach synchronous `rehype` HTML transforms via `RenderHook`, and run async post-processors (like Shiki or Mermaid) cleanly after `.html()`.
   - Check exact `RenderHook` type signature in `src/types.ts` before writing!
   - Covers: synchronous `RenderHook` example (verified shape), async post-processing pattern after `.html()`, SSR `<script>` JSON escaping (`\u003c`), input validation (`typeof input === 'string'` + length cap), and `\0` / lone surrogate handling.
   - Edge cases & gotchas: `RenderHook` runs *after* Phase 4 escaping and `unstash()` (trust boundary — pair with `rehype-sanitize` if a `rehype` plugin injects raw HTML), why async `rehype` plugins cannot run inside `.html()`, and keeping server event loops unblocked.
   - Links to Learn: [Pipeline & IR](/learn/pipeline-and-ir), [Security & Threat Models](/learn/security).
3. **`docs/guides/writing-a-custom-plugin.md` — Write a Custom Plugin**
   - End result: Build a tree-shakable, XSS-safe custom plugin (block hook, inline hook, and dual-callable factory plugin with `id` deduplication) using TinyMarkdown's 6-phase IR pipeline.
   - Check exact types in `src/types.ts` (`Plugin`, `BlockHook`, `InlineHook`, `RenderHook`, `IRTuple`, `ParseContext`, `stash`, `unstash`, `escapeHtml`, `escapeAttr`, `isSafeUrl`) and a clean reference module like `src/modules/highlight.ts` or `src/modules/brs.ts` before writing!
   - Step-by-step verified example: building a small custom `==highlight==` or `@mention` plugin + making it a dual-callable factory plugin with a unique `id` so callers can override its options cleanly.
   - Edge cases & security invariants: NEVER emit raw user text after Phase 4 without escaping, NEVER match `\u001A` sentinels inside Phase-3 regexes, always check `isEscaped()` on Phase-3 delimiters, always validate user URLs with `isSafeUrl()` and resolve stashed sentinels before escaping attributes, and avoid backtracking regexes (ReDoS).
   - Links to Learn: [Pipeline & IR](/learn/pipeline-and-ir), [Security & Threat Models](/learn/security).
4. **`docs/guides/migrating-to-tinymarkdown.md` — Migrate from `marked`, `markdown-it`, or TinyMarkdown v1**
   - End result: Move an existing codebase smoothly from `marked`, `markdown-it`, or TinyMarkdown v1 to TinyMarkdown v2 with side-by-side before/after code and clear behavior differences.
   - Inspect `CHANGELOG.md` (v2.0.0 section) so every TinyMarkdown v1 → v2 breaking change is 100% accurate (dual-callable zero-arg factories, `id`-based preset overrides, unified 7 presets dropping `commonmarkFull`, decoupled `htmlEntities` from `commonmarkSpec`, dropped bare single-`Hook` input).
   - Side-by-side migration examples for:
     1. **`marked` → TinyMarkdown** (`marked.parse(md, { breaks: true, gfm: true })` → `tinyMarkdown(gfmSafe, brs({ breaks: true }))(md).html()`; note DOMPurify is no longer required for standard Markdown because Safe Mode is on by default).
     2. **`markdown-it` → TinyMarkdown** (`new MarkdownIt({ html: false, linkify: true, typographer: true })` → `tinyMarkdown(gfmSafe, typography)(md).html()`).
     3. **TinyMarkdown v1 → v2** (exact breaking changes + before/after snippets).
   - Edge cases & gotchas: raw HTML is escaped by default (unlike `marked`), `htmlEntities` is opt-in (unlike `markdown-it`), and `commonmarkSpec` emits composable IR tuples.
   - Links to Learn: [Presets & Overriding Options](/learn/presets-and-options), [CommonMark Parity](/learn/commonmark-parity), [HTML Entities](/learn/html-entities).

## Writing & Quality Standards (Mandatory)
- Follow `docs/SKILL.md`, `docs-craft-simon/SKILL.md`, `perfect-docs/guides.md`, `GLOSSARY.md`, and `.agents/docs-rules.md`.
- **Keep exact byte/KB bundle stats OUT of all 4 pages** (use generalized phrasing and link to `https://simoneast.github.io/TinyMarkdown/#stats`).
- Verify EVERY code snippet and HTML output comment verbatim against real `./dist/index.js`, `./dist/presets.js`, and `./dist/streaming.js` execution.
- Zero internal/maintainer notes, ticket numbers, `TODO`s, aging words, or `"Plain English"`.
- Run `lint-docs` on all 4 new pages + `docs/index.md` and fix all findings cleanly.
- Run `npm run build:site`, `npm test`, `npm run size:check`, and `npm pack --dry-run`.

## Acceptance Criteria
- [x] All 4 Use-Case Guide pages created (`custom-components-without-mdx.md`, `node-ssr-and-rehype.md`, `writing-a-custom-plugin.md`, `migrating-to-tinymarkdown.md`).
- [x] Zero exact byte/KB bundle size stats in the 4 pages (generalized phrasing + `#stats` link only).
- [x] Every runnable code snippet verified against real `dist/` output; interactive `<LiveMarkdownExample>` embedded where helpful.
- [x] `docs/.vitepress/config.mts` (`Guides` sidebar) and `docs/index.md` (`#guides`) link all 8 guides with zero dead links.
- [x] `lint-docs`, `npm run build:site`, `npm test`, `npm run size:check`, and `npm pack --dry-run` all pass.

## Changes made [2027-01-01]
- **Model:** unknown
- **Why:** Complete the final 4 task-first Use-Case Guides (`custom-components-without-mdx`, `node-ssr-and-rehype`, `writing-a-custom-plugin`, `migrating-to-tinymarkdown`) and wire them into the VitePress sidebar and docs homepage.
- **Special things to note:**
  - Verified all runnable code snippets and HTML output comments directly against `./dist/index.js` and `./dist/presets.js`.
  - Kept exact byte/KB bundle size stats out of all 4 new pages, linking to `https://simoneast.github.io/TinyMarkdown/#stats` instead (per `.agents/docs-rules.md`).
  - `src/modules/highlight.ts` does not exist in this repo; referenced `src/modules/mark.ts` as the clean inline-plugin reference alongside `src/modules/brs.ts`. Also noted that `isEscaped` is internal in `src/utils.ts` (not re-exported from `src/index.ts`), so the custom `mentions` plugin example defines a small inline `isEscaped` helper.
  - Subagent spawning (`invoke_subagent`) is unavailable in this environment, so verification is handed back to the parent Overseer without committing or updating ticket status.
- **Change outline:**
  - Added `docs/guides/custom-components-without-mdx.md` (with `<LiveMarkdownExample>` for `markdownInHtml` + `htmlWhitelist` allowlists).
  - Added `docs/guides/node-ssr-and-rehype.md` (`RenderHook`, synchronous `rehype`, async post-processing, SSR `<script>` JSON escaping, NUL/surrogate caveats).
  - Added `docs/guides/writing-a-custom-plugin.md` (`BlockHook`, `InlineHook`, `RenderHook`, dual-callable `mentions` factory plugin with `id` override, security invariants).
  - Added `docs/guides/migrating-to-tinymarkdown.md` (`marked`, `markdown-it`, and TinyMarkdown v1 → v2 breaking changes, plus `<LiveMarkdownExample>`).
  - Updated `docs/.vitepress/config.mts` (`Guides` sidebar) and `docs/index.md` (`#guides` links) to include all 8 guides.

## Steps to verify
- Run `npm run build:site` and open `/TinyMarkdown/docs/guides/custom-components-without-mdx`, `/guides/node-ssr-and-rehype`, `/guides/writing-a-custom-plugin`, and `/guides/migrating-to-tinymarkdown` in preview.
- Test the `<LiveMarkdownExample>` embeds on `custom-components-without-mdx` (verify unlisted tags and `onclick` handlers are stripped/escaped) and `migrating-to-tinymarkdown` (verify `gfmSafe` + `typography` output).
- Confirm all 8 guides appear in both the left `Guides` sidebar and `docs/index.md` `#guides` section with zero dead links.
- Confirm zero exact byte/KB bundle stats appear in the 4 new guide pages.

## Verification brake
- **Verdict:** `PASS` (2026-12-31, fresh `/verify-simon` subagent `c_6a455430b4873663`, Model: `unknown`)
- **Commands verified:** `16/16` code snippets verified byte-for-byte against `dist/`, zero exact byte/KB bundle stats, zero internal/ticket leaks, `lint-docs` (0 findings), `npm run build:site` (PASS, zero dead links), `npm test` (`63/63` files, `4,045/4,045` tests), `npm run size:check` (Core `982 B`, Streaming `1,008 B`), `npm pack --dry-run` (30 files, zero `docs/`).

## Code improvement opportunities
- Optional polish: replace internal repo path `src/modules/mark.ts` on `writing-a-custom-plugin.md:166` with the module name or GitHub URL.
- Optional polish: add a 2-line `encodeURI` `try/catch` snippet on `node-ssr-and-rehype.md:139`.

## Completion checklist (do not skip)
- [x] All acceptance criteria verified against real commands and built output
- [x] `lint-docs` run on touched `.md` files
- [x] Fresh `/verify-simon` `PASS` recorded in `## Verification brake`
- [x] Ticket status updated and committed on `docs/vitepress-guide`
