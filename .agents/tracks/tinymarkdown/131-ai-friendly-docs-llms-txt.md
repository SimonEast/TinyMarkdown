# Ticket #131: Deploy AI-Friendly Markdown Docs (`llms.txt`, `llms-full.txt`, Per-Page `.md`)

- **Track:** `tinymarkdown`
- **Status:** `ready`
- **Priority:** `high`
- **Type:** `feature`
- **Review:** `auto`
- **Research:** `.agents/tracks/tinymarkdown/research/2027-01-01-ai-friendly-docs-llms-txt.md`

## Executive Summary + Action Steps
- **Goal:** Deploy AI-friendly Markdown documentation alongside the live VitePress site on GitHub Pages — emitting `dist-site/llms.txt`, `dist-site/docs/llms.txt`, `dist-site/docs/llms-full.txt`, and clean per-page `.md` twins for all 25 docs routes — with zero new npm dependencies and real build-time expansion of all 16 embedded `<LiveMarkdownExample>` / `<LiveStreamExample>` Vue widgets.
- **Action Steps:**
  1. **Create `scripts/build-llms.mjs` (zero new npm dependencies):**
     - Parse `docs/.vitepress/config.mts` sidebar order (or derive grouped sections matching the 4 sidebar groups: `Quick Start`, `Learn`, `Guides`, `Reference`) and every published `.md` file from `docs/urls.txt`.
     - Parse YAML frontmatter (`title`, `description`) without external dependencies.
     - Transform each Markdown page cleanly for LLMs:
       - Strip YAML frontmatter and VitePress `<Badge ... />` / `<div id="..."></div>` noise where appropriate (keep readable text).
       - Convert VitePress `::: tip` / `warning` / `info` / `danger` / `details` containers into clean readable Markdown blockquotes/headings.
       - Parse all `<LiveMarkdownExample ... />` (`13`) and `<LiveStreamExample ... />` (`3`) tags with quote- and brace-aware attribute parsing (handling `:markdown="'...'"`, backtick template literals with `&quot;`, plain HTML `markdown="..."` with `&#10;` / `&quot;`, and multi-line `:module-options="{ ... }"`).
       - Expand each `<LiveMarkdownExample>` at build time using TinyMarkdown's built `./dist/index.js`, `./dist/presets.js` (and `katex` when `:katex="true"`) into a clean Markdown block showing: `#### Example: <title>`, `**Input Markdown:**`, `**TypeScript:**` usage snippet, and `**Rendered HTML:**` (computed from the real parser!).
       - Expand each `<LiveStreamExample>` into `#### Streaming Example: <title>`, `**Input Markdown:**`, config summary (`preset`, `chunkSize`, `intervalMs`, `autoHeal`), a `createMarkdownStream` TypeScript snippet, and `**Final Rendered HTML:**` computed via `./dist/streaming.js` + `./dist/presets.js`.
       - Normalize internal docs links (e.g. `/learn/streaming` → `https://simoneast.github.io/TinyMarkdown/docs/learn/streaming.md`).
     - Emit:
       - `dist-site/llms.txt` — concise root project index at `https://simoneast.github.io/TinyMarkdown/llms.txt` linking to Showcase/Playground, npm `tinymkdown`, `docs/llms.txt`, and `docs/llms-full.txt`.
       - `dist-site/docs/llms.txt` — `llms.txt` v2.1 docs index with `Base URL: https://simoneast.github.io/TinyMarkdown/docs/`, grouped by sidebar sections with frontmatter descriptions and `.md` links.
       - `dist-site/docs/llms-full.txt` — concatenated cleaned Markdown of all 25 pages in sidebar order.
       - `dist-site/docs/<route>.md` (and `dist-site/docs/index.md`) — clean per-page Markdown twins for every URL in `docs/urls.txt`.
  2. **HTML Discovery Tags (`docs/.vitepress/config.mts`):**
     - Add `transformHead` to inject `<link rel="describedby" href="/TinyMarkdown/docs/llms.txt">` and `<link rel="alternate" type="text/markdown" href="/TinyMarkdown/docs/<page>.md">` on every generated HTML page.
  3. **Wire into `package.json`:**
     - Update `"build:site"` to run `node scripts/build-llms.mjs` immediately after `vitepress build docs`.
  4. **CI Guards & Unit Tests (`scripts/check-docs.mjs`, `scripts/tests/build-llms.test.ts`):**
     - Extend `scripts/check-docs.mjs` (`npm run docs:check`) to verify `dist-site/llms.txt`, `dist-site/docs/llms.txt`, `dist-site/docs/llms-full.txt`, and all 25 per-page `.md` files exist, are non-empty, and contain **zero** unresolved `<LiveMarkdownExample` or `<LiveStreamExample` tags.
     - Add unit tests in `scripts/tests/build-llms.test.ts` covering widget prop parsing (single quotes, template literals, plain HTML entities, multi-line `:module-options`), `<LiveMarkdownExample>` expansion, `<LiveStreamExample>` expansion, and `llms.txt` generation.
  5. **Verify everything:** Run `npm run typecheck`, `npm run build:site`, `npm run docs:check`, `npx vitest run --no-color`, `npm run size:check`, and `npm pack --dry-run`.

## Acceptance Criteria
- [ ] `scripts/build-llms.mjs` runs with zero new npm dependencies and emits `dist-site/llms.txt`, `dist-site/docs/llms.txt`, `dist-site/docs/llms-full.txt`, and all 25 per-page `.md` files.
- [ ] All 16 interactive widgets (`13` `<LiveMarkdownExample>`, `3` `<LiveStreamExample>`) are expanded at build time using TinyMarkdown's real `dist/` parser into Input Markdown + TypeScript + Rendered HTML, with zero raw `<LiveMarkdownExample` / `<LiveStreamExample` tags remaining.
- [ ] `docs/.vitepress/config.mts` injects `<link rel="describedby">` and `<link rel="alternate" type="text/markdown">` via `transformHead`.
- [ ] `scripts/check-docs.mjs` (`npm run docs:check`) verifies all generated `llms.txt` / `.md` outputs and zero unresolved widget tags, and `scripts/tests/build-llms.test.ts` passes.
- [ ] `npm run typecheck`, `npm run build:site`, `npm run docs:check`, `npx vitest run --no-color`, `npm run size:check`, and `npm pack --dry-run` all pass (with zero runtime package impact).

## Completion checklist (do not skip)
- [ ] All acceptance criteria verified against real commands and built output
- [ ] Fresh `/verify-simon` `PASS` recorded in `## Verification brake`
- [ ] Ticket status updated and committed
