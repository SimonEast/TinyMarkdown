# Ticket #123: Use-Case Guides Part 1 (4 Pages)

- **Track:** `tinymarkdown`
- **Status:** `resolved`
- **Priority:** `high`
- **Type:** `docs`
- **Review:** `auto` *(lands on feature branch `docs/vitepress-guide`)*
- **Branch / Worktree:** `docs/vitepress-guide` (`$HOME/work/TinyMarkdown-docs-vitepress-guide`)
- **Depends on:** `#122`

## Executive Summary + Action Steps
- **Goal:** Author the first 4 task-first **Use-Case Guides** covering the highest-traffic client-side use cases — untrusted user comments/chat, AI/LLM streaming chat UIs, syntax highlighting & KaTeX math, and technical docs/blogs — each with verified code, interactive `<LiveMarkdownExample>` / `<LiveStreamExample>` widgets, and dedicated edge-case guidance.
- **Action Steps:**
  1. Write `docs/guides/user-comments-and-chat.md`.
  2. Write `docs/guides/llm-streaming-chat.md`.
  3. Write `docs/guides/syntax-highlighting-and-math.md`.
  4. Write `docs/guides/docs-site-and-blog.md`.
  5. Wire all 4 guides into `docs/.vitepress/config.mts` (`nav` `Guides` → `/guides/user-comments-and-chat` + `sidebar` Guides group) and `docs/index.md` (`#guides` links).
  6. Verify every code snippet and output against real `dist/` execution, run `lint-docs` on all touched `.md` files, and verify `npm run build:site`, `npm test`, `npm run size:check`, and `npm pack --dry-run`.

## Pages in Scope (4 Pages — High Attention to Detail)
1. **`docs/guides/user-comments-and-chat.md` — Render Untrusted User Comments, Chat & Q&A**
   - End result: Render untrusted comments, chat messages, or Q&A posts with strict formatting limits, chat-style line breaks, and safe external link attributes.
   - Task-first steps: choose between `basic`, `standard`, and `qa`; add `brs({ breaks: true })` for Enter-key line breaks; layer `safeOutput({ targetBlank: true, nofollow: true, ugc: true })` (check exact option names in `src/modules/safeOutput.ts`!).
   - Interactive `<LiveMarkdownExample>` demonstrating a real chat comment with single newlines, links, and an attempted `<img onerror=...>` injection.
   - Edge cases & gotchas: why single newlines collapse by default, why raw HTML escapes instead of rendering, capping untrusted input length (`64 KB`), and avoiding DOM clobbering if headings are enabled (`headingIds({ prefix: 'comment-' })`).
   - Links to Learn: [Presets & Overriding Options](/learn/presets-and-options), [Security & Threat Models](/learn/security).
2. **`docs/guides/llm-streaming-chat.md` — Build a Flicker-Free AI / LLM Streaming Chat**
   - End result: Stream Markdown chunks from a `fetch()` `ReadableStream` / SSE endpoint into the DOM without re-parsing completed paragraphs or flashing raw `**` / `[link](` syntax.
   - Task-first steps: import `createMarkdownStream` + `completePartialMarkdown` from `'tinymkdown/streaming'`; wire an `async` stream loop (`append(chunk)` → render `committed` + `active`, then `flush()` at stream end and `reset()` on new message); tune `completePartialMarkdown` options (check exact names in `src/streaming/completePartialMarkdown.ts`).
   - Interactive `<LiveStreamExample>` showing realistic AI output (headings, bold, inline code, links, fenced code block) streaming with live Auto-heal toggle.
   - Edge cases & gotchas: late `[id]:` reference definitions resolving on `flush()` (replacing `committed`), open fenced code blocks vs. inline syntax, aborting streams (`AbortController` + `stream.reset()`), and capping total stream bytes on server relays.
   - Links to Learn: [LLM Streaming & Auto-Healing](/learn/streaming), [Security & Threat Models](/learn/security).
3. **`docs/guides/syntax-highlighting-and-math.md` — Add Syntax Highlighting & Math (KaTeX)**
   - End result: Highlight fenced code blocks (with line highlighting via `codeHighlight`) and render inline/block LaTeX math safely with KaTeX.
   - Check exact exports and options in `src/modules/codeBlocks.ts`, `src/modules/codeHighlight.ts`, and `src/modules/math.ts` before writing!
   - Task-first steps:
     - Syntax highlighting: synchronous highlighter hook (e.g., Prism / Highlight.js) vs. async highlighter (e.g., Shiki) run *after* `.html()` returns; line highlighting with `codeHighlight` (e.g. `` ```ts {2,4-5} ``).
     - Math with KaTeX: wire `math({ render: ... })` with `trust: false`, `maxSize: 20`, `throwOnError: false`.
   - Interactive `<LiveMarkdownExample :katex="true">` rendering inline `$E = mc^2$` and block `$$...$$` equations alongside a code block.
   - Edge cases & gotchas: currency amounts (`$10 to $20`) vs. inline math (`$x^2$`), why `trust: false` and `maxSize` are mandatory for untrusted math input (blocking `\href{javascript:...}` and layout bombs), and why fenced code info strings sanitize `language-*` classes.
   - Links to Learn: [Pipeline & IR](/learn/pipeline-and-ir), [Security & Threat Models](/learn/security).
4. **`docs/guides/docs-site-and-blog.md` — Build a Docs Site or Blog (GFM & VitePress Extensions)**
   - End result: Parse rich technical documentation or blog posts with frontmatter, tables, task lists, heading anchors + table of contents, callout alerts, footnotes, definition lists, and tabbed code groups.
   - Check exact exports and options in `src/modules/frontmatter.ts`, `src/modules/headingIds.ts`, `src/modules/toc.ts`, `src/modules/alerts.ts`, `src/modules/containers.ts`, `src/modules/codeGroups.ts`, `src/modules/footnotes.ts`, and `src/presets/index.ts` before writing!
   - Task-first steps: pick `gfmSafe` (for contributor/community content) vs. `vitepress` (for trusted author-controlled Markdown); read parsed frontmatter metadata and TOC data cleanly; compose extensions cleanly.
   - Interactive `<LiveMarkdownExample>` showcasing tables, task lists, callout alerts, and footnotes.
   - Edge cases & gotchas: `gfmSafe` vs. `vitepress` raw HTML trust boundary, duplicate heading slugs & `prefixExistingIds` against DOM clobbering, and when to add `htmlEntitiesLite` vs. `htmlEntities` for publishing typography.
   - Links to Learn: [Presets & Overriding Options](/learn/presets-and-options), [HTML Entities](/learn/html-entities), [Security & Threat Models](/learn/security).

## Writing & Quality Standards (Mandatory)
- Follow `docs/SKILL.md`, `docs-craft-simon/SKILL.md`, `perfect-docs/guides.md`, `GLOSSARY.md`, and `.agents/docs-rules.md`.
- Voice: Friendly, task-first Guides (end result upfront, steps with verified code, edge cases & gotchas, links to Learn — never re-explaining concepts whose home is in Learn).
- Verify every code snippet and HTML output against real `dist/` execution.
- Zero internal/maintainer notes, ticket numbers, `TODO`s, aging words, or `"Plain English"`.
- Run `lint-docs` on all 4 new pages + `docs/index.md` and resolve real issues cleanly.
- Run `npm run build:site`, `npm test`, `npm run size:check`, and `npm pack --dry-run`.

## Acceptance Criteria
- [x] All 4 Use-Case Guide pages created (`user-comments-and-chat.md`, `llm-streaming-chat.md`, `syntax-highlighting-and-math.md`, `docs-site-and-blog.md`).
- [x] Each guide includes interactive `<LiveMarkdownExample>` or `<LiveStreamExample>` embeds, verified `dist/` code outputs, dedicated edge-case guidance, and links to Learn.
- [x] `docs/.vitepress/config.mts` (`nav` + `sidebar`) and `docs/index.md` link all 4 guides with zero dead links.
- [x] `lint-docs`, `npm run build:site`, `npm test`, `npm run size:check`, and `npm pack --dry-run` all pass.

## Changes made 2026-12-31
- **Model:** unknown
- **Why:** Added the first 4 task-first Use-Case Guides covering untrusted user comments/chat, AI/LLM streaming chat UIs, syntax highlighting & KaTeX math, and technical docs/blogs, wired into VitePress navigation and the docs homepage.
- **Special things to note:**
  - Verified exact option names directly against source (`safeOutput` uses `idPrefix`; `headingIds` uses `prefix` + `prefixExistingIds`; `codeAnnotations` handles `{2,4-5}` line highlighting, titles, and magic comments while `codeHighlight` handles token highlighting via `shikiHighlighter`/`prismHighlighter`; `frontmatter` uses `onFrontmatter(raw, format)` callback; `toc()` renders `[[toc]]`/`[TOC]` inline).
  - Kept specific byte/KB bundle-size statistics out of all 4 new Guide pages per CEO directive, using generalized phrasing and linking to `https://simoneast.github.io/TinyMarkdown/#stats` for exact build-time measurements.
  - Verified every code snippet and HTML output comment verbatim against `./dist/index.js`, `./dist/presets.js`, and `./dist/streaming.js`.
- **Change outline:**
  - Created `docs/guides/user-comments-and-chat.md` (`basic`/`standard`/`qa` comparison, `brs({ breaks: true })`, `headingIds` + `safeOutput`, 64 KB input cap, `<LiveMarkdownExample>`).
  - Created `docs/guides/llm-streaming-chat.md` (`createMarkdownStream` + `completePartialMarkdown`, `committed` vs `active`, `fetch()` `ReadableStream` + `AbortController` + `stream.reset()`, late `[id]:` ref behavior, `<LiveStreamExample>`).
  - Created `docs/guides/syntax-highlighting-and-math.md` (`codeHighlight`, `shikiHighlighter`/`prismHighlighter`, `codeAnnotations`, `math()` + KaTeX with `trust: false` / `maxSize: 20` / `throwOnError: false`, currency safety, `<LiveMarkdownExample :katex="true">`).
  - Created `docs/guides/docs-site-and-blog.md` (`gfmSafe` vs `vitepress`, `frontmatter`, `headingIds` + `toc`, `alerts`, `containers`, `codeGroups`, `footnotes`, `htmlEntitiesLite` vs `htmlEntities`, `<LiveMarkdownExample>`).
  - Updated `docs/.vitepress/config.mts` (`nav` `Guides` → `/guides/user-comments-and-chat`, new `Guides` sidebar group).
  - Updated `docs/index.md` (`#guides` links to all 4 pages).

## Verification brake
- **Verdict:** `PASS` (2026-12-31, fresh `/verify-simon` re-verifier `c_ab98a027859d28f1`, Model: `unknown`; initial pass `c_e1422b7b9c4ea29d` caught `#sizes` → `#stats` anchor on `docs-site-and-blog.md:151`, fixed and re-verified)
- **Commands verified:** `20/20` code snippets verified byte-for-byte against `dist/`, `lint-docs` (0 findings), `npm run build:site` (PASS, zero dead links), `npm test` (`63/63` files, `4,045/4,045` tests), `npm run size:check` (Core `982 B`, Streaming `1,008 B`), `npm pack --dry-run` (30 files, zero `docs/`).

## Code improvement opportunities
- Clarify in `.agents/docs-rules.md` that exact `bytes`/`KB` formatting rules apply to `README.md` / showcase copy while VitePress docs pages use generalized statements.
- Optional: rename `MAX_COMMENT_BYTES` to `MAX_COMMENT_CHARS` in `user-comments-and-chat.md`.

## Completion checklist (do not skip)
- [x] All acceptance criteria verified against real commands and built output
- [x] `lint-docs` run on touched `.md` files
- [x] Fresh `/verify-simon` `PASS` recorded in `## Verification brake`
- [x] Ticket status updated and committed on `docs/vitepress-guide`
