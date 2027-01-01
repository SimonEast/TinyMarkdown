# Ticket #131: Deploy AI-Friendly Markdown Docs (`llms.txt`, `llms-full.txt`, Per-Page `.md`)

- **Track:** `tinymarkdown`
- **Status:** `resolved`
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
- [x] `scripts/build-llms.mjs` runs with zero new npm dependencies and emits `dist-site/llms.txt`, `dist-site/docs/llms.txt`, `dist-site/docs/llms-full.txt`, and all 25 per-page `.md` files.
- [x] All 16 interactive widgets (`13` `<LiveMarkdownExample>`, `3` `<LiveStreamExample>`) are expanded at build time using TinyMarkdown's real `dist/` parser into Input Markdown + TypeScript + Rendered HTML, with zero raw `<LiveMarkdownExample` / `<LiveStreamExample` tags remaining.
- [x] `docs/.vitepress/config.mts` injects `<link rel="describedby">` and `<link rel="alternate" type="text/markdown">` via `transformHead`.
- [x] `scripts/check-docs.mjs` (`npm run docs:check`) verifies all generated `llms.txt` / `.md` outputs and zero unresolved widget tags, and `scripts/tests/build-llms.test.ts` passes.
- [x] `npm run typecheck`, `npm run build:site`, `npm run docs:check`, `npx vitest run --no-color`, `npm run size:check`, and `npm pack --dry-run` all pass (with zero runtime package impact).

## Completion checklist (do not skip)
- [x] All acceptance criteria verified against real commands and built output
- [x] Fresh `/verify-simon` `PASS` recorded in `## Verification brake`
- [x] Ticket status updated and committed

## Changes made [2027-01-01]
- **Model:** unknown
- **Why:** Publish AI-friendly Markdown documentation (`llms.txt`, `docs/llms.txt`, `docs/llms-full.txt`, and 25 per-page `.md` twins) alongside the VitePress site with build-time expansion of all 16 embedded Vue example widgets and zero new npm dependencies.
- **Special things to note:**
  - Zero new npm dependencies; `scripts/build-llms.mjs` uses only `node:fs`, `node:path`, `node:url`, built `./dist/` exports, and existing devDependency `katex`.
  - Uses a safe recursive-descent JS literal parser (`parseJsLiteral`) instead of `eval()`/`new Function()` and a quote-aware tag scanner (`findWidgetTagEnd`) so `/>` inside backtick template literals (e.g. `custom-components-without-mdx.md`) parses cleanly.
  - Dynamically widens fenced code block backticks (`fenceBlock`) when widget inputs contain triple backticks so rendered Markdown stays valid.
  - Updated `scripts/tests/dump-docs-stats.test.ts` hardcoded live `testFileCount` assertions from `62` to `63` after adding `scripts/tests/build-llms.test.ts`.
  - `transformHead` emits `<link rel="describedby" href="/TinyMarkdown/docs/llms.txt">` and `<link rel="alternate" type="text/markdown" href="/TinyMarkdown/docs/<relativePath>">` on every built HTML page.
- **Change outline:**
  - `scripts/build-llms.mjs` (new): Exports pure helpers (`parseFrontmatter`, `parseSidebarGroups`, `decodeHtmlEntities`, `parseJsLiteral`, `findWidgetTagEnd`, `parseWidgetTag`, `generateExampleCode`, `generateStreamCode`, `renderMarkdownExample`, `renderStreamExample`, `expandWidgets`, `transformContainers`, `stripVitePressNoise`, `rewriteInternalLinks`, `transformMarkdownForLlm`, `buildLlmsArtifacts`) and CLI entrypoint.
  - `docs/.vitepress/config.mts`: Added `transformHead({ pageData })` discovery link tags.
  - `package.json`: Appended `&& node scripts/build-llms.mjs` to `build:site`.
  - `scripts/check-docs.mjs`: Added check 5 verifying `dist-site/llms.txt`, `dist-site/docs/llms.txt`, `dist-site/docs/llms-full.txt`, and all 25 per-page `.md` twins exist, are non-empty, and contain zero unresolved `<LiveMarkdownExample` or `<LiveStreamExample` tags.
  - `scripts/tests/build-llms.test.ts` (new): Unit tests for frontmatter, JS literal parsing, quote-aware widget parsing, `<LiveMarkdownExample>`/`<LiveStreamExample>` expansion, container/link transforms, sidebar parsing, and full artifact generation.
  - `scripts/tests/dump-docs-stats.test.ts`: Updated live `testFileCount` expectation from `62` to `63`.

## Steps to verify
1. Run `npm run typecheck && npm run build:site && npm run docs:check`.
2. Confirm `dist-site/llms.txt`, `dist-site/docs/llms.txt`, `dist-site/docs/llms-full.txt`, and all 25 `dist-site/docs/**/*.md` files exist and are non-empty.
3. Confirm `dist-site/docs/llms-full.txt` contains `13` `#### Example:` sections, `3` `#### Streaming Example:` sections, and zero `<LiveMarkdownExample` / `<LiveStreamExample` tags.
4. Confirm `dist-site/docs/index.html` and `dist-site/docs/learn/streaming.html` include `<link rel="describedby" href="/TinyMarkdown/docs/llms.txt">` and `<link rel="alternate" type="text/markdown" href="/TinyMarkdown/docs/...">`.
5. Run `npx vitest run --no-color`, `npm run size:check`, and `npm pack --dry-run`.

## Verification brake
- **2027-01-01 — Fresh `/verify-simon` PASS** (Subagent ID: `c_6ddfd4417c452312`, Model: `unknown`):
  - Verified zero `eval()` / `new Function()` usage, zero new npm dependencies, and clean `npm pack --dry-run` (30 files, zero build-script leaks).
  - Confirmed `dist-site/llms.txt`, `dist-site/docs/llms.txt`, `dist-site/docs/llms-full.txt`, and all 25 per-page `.md` twins expand all 16 widgets (`13` `<LiveMarkdownExample>`, `3` `<LiveStreamExample>`) with zero raw Vue tags and zero unclosed fences.
  - Confirmed `<link rel="describedby">` and `<link rel="alternate" type="text/markdown">` in built HTML files.
  - Independent gates passed: `npm run typecheck`, `npm run build:site`, `npm run docs:check`, `npx vitest run --no-color` (64/64 files, 4,069/4,069 tests), `npm run size:check` (Core 982 B, Streaming 1,008 B).

## Code improvement opportunities
- Share `FACTORY_MODULES` / `generateExampleCode` logic between `docs/.vitepress/theme/components/example-engine.ts` and `scripts/build-llms.mjs` if more plugins or options are added later, to avoid maintaining two copies.
- Consider making `scripts/tests/dump-docs-stats.test.ts` assert `countTestFiles(REPO_ROOT)` dynamically against a glob or minimum threshold rather than a brittle exact integer so adding future test files does not break it.
- Consider converting `scripts/build-llms.mjs` to check for `<LiveMarkdownExample`/`<LiveStreamExample` only outside fenced code blocks inside `expandWidgets` (currently no docs code fence contains those tag names).
- Minor parser hardening if `parseJsLiteral` is ever reused on untrusted inputs: check `close === -1` on `\u{...}` escapes and use `Object.create(null)` / `Object.defineProperty` when populating object keys.

