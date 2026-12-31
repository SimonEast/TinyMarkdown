# Ticket #121: Quick Starts & Core Learn Track (6 Pages)

- **Track:** `tinymarkdown`
- **Status:** `resolved`
- **Priority:** `high`
- **Type:** `docs`
- **Review:** `auto` *(lands on feature branch `docs/vitepress-guide`)*
- **Branch / Worktree:** `docs/vitepress-guide` (`$HOME/work/TinyMarkdown-docs-vitepress-guide`)
- **Depends on:** `#120`

## Executive Summary + Action Steps
- **Goal:** Author the first 6 documentation pages — 3 mode-specific **Quick Starts** and the first 3 **Learn** pages in strict learning-graph order — with interactive `<LiveMarkdownExample>` / `<LiveStreamExample>` widgets, real-world edge-case callouts, verified code outputs, and sidebar navigation wired in `docs/.vitepress/config.mts`.
- **Action Steps:**
  1. Write the 3 Quick Starts (`docs/quick-start/browser.md`, `docs/quick-start/streaming.md`, `docs/quick-start/node-ssr.md`) with upfront Prerequisites, minimal working code, and live widgets.
  2. Write the first 3 Learn pages (`docs/learn/why-tinymarkdown.md`, `docs/learn/core-and-plugins.md`, `docs/learn/presets-and-options.md`) following `docs-craft-simon` (warm mentor voice, Problem → Sting → Concept → Working Example arc, 2-pass write + cold-read check, collapsible `::: details` Asides for optional depth & edge cases).
  3. Wire these 6 pages into `docs/.vitepress/config.mts` (`nav` and `sidebar`) and update `docs/index.md` links to point directly to them (leaving Guides and Reference pointing cleanly to `#guides` / `#reference` on `docs/index.md` until Tickets `#123`–`#125` add those pages, so zero dead links exist).
  4. Verify every code snippet against the real built `dist/` package, run `lint-docs` on all touched `.md` files, and verify `npm run build:site` passes with zero dead links.

## Pages in Scope (6 Pages — Within <= 8 Article Cap)
1. **`docs/quick-start/browser.md` — Quick Start: Browser & Bundlers**
   - Mode: Vite, Webpack, esbuild, Rollup, or any ESM browser bundler.
   - Upfront **Prerequisites** (Node `>= 18`, a bundler or ESM runtime).
   - Step 1: Install (`npm install tinymkdown`).
   - Step 2: Build a minimal parser by cherry-picking modules (or pick a Preset like `standardPreset`).
   - Step 3: Render Markdown safely to HTML + interactive `<LiveMarkdownExample>` showing the exact output.
   - Edge-case callout: Why raw `<script>` tags render as escaped text by default, and why single newlines stay on one line unless you add `brs({ breaks: true })`.
   - Links cleanly into Learn (`Core Engine & Plugins`, `Presets & Options`).
2. **`docs/quick-start/streaming.md` — Quick Start: LLM & Chat Streaming**
   - Mode: Streaming partial AI/LLM tokens flicker-free using `tinymkdown/streaming`.
   - Upfront **Prerequisites** (`tinymkdown` installed).
   - Step 1: Import `createMarkdownStream` and `completePartialMarkdown` from `'tinymkdown/streaming'` (brief note that `'tinymkdown/streaming'` has zero dependency on the Core Engine — great for tree-shaking or pairing with `tinymkdown/presets` or another parser).
   - Step 2: Feed chunks as they arrive and call `flush()` when the stream ends.
   - Interactive `<LiveStreamExample>` demonstrating live auto-healing of unclosed bold, links, and code fences.
   - Edge-case callout: Always call `flush()` at stream end and `reset()` when starting a new message.
3. **`docs/quick-start/node-ssr.md` — Quick Start: Node.js, Deno, Bun & SSR**
   - Mode: Server-side rendering, static site generation, and Edge Workers (zero runtime dependencies, ESM + CJS).
   - Upfront **Prerequisites** (Node `>= 18`, Deno, Bun, or an Edge runtime).
   - Step 1: Install & import (showing both ESM `import` and CommonJS `require`).
   - Step 2: Parse Markdown synchronously into an HTML string (with verified output).
   - Server-side guardrails callout: Validate `typeof input === 'string'`, cap untrusted input length (e.g., `64–256 KB`), and escape `<` as `\u003c` if embedding rendered HTML inside an inline `<script>` JSON blob.
4. **`docs/learn/why-tinymarkdown.md` — Why TinyMarkdown?**
   - The only page that sells (per `perfect-docs/learn.md`): names the 3 real problems developers hit with Markdown libraries:
     1. **Bundle bloat** (`982 bytes` gzipped Core Engine + pay only for the syntax you enable vs. shipping a `13–50+ KB` monolith for a comment box).
     2. **XSS by default** (untrusted user input is escaped and dangerous URLs blocked out of the box, without bolting on a separate sanitizer for standard Markdown).
     3. **Streaming flicker** (`createMarkdownStream` `1,008 bytes` gzipped + `completePartialMarkdown` built for token-by-token LLM output).
   - Honest "When to reach for something else" section (e.g., if you need full AST plugins from `remark`, or executable JSX inside MDX).
   - Verified comparison summary using exact `v2.0.0` figures (`982 bytes` Core, `1,008 bytes` `createMarkdownStream`, `44` modules, `7` presets, `0` runtime dependencies).
5. **`docs/learn/core-and-plugins.md` — Core Engine & Modular Plugins**
   - Strict Problem → Sting → Concept → Working Example arc.
   - Teaches: **Core Engine**, **Plugin**, **Factory Plugin** (dual-callable zero-arg factories: pass `brs` directly for defaults or `brs({ breaks: true })` to configure — new in v2.0.0), and tree-shaking (`"sideEffects": false`).
   - Interactive `<LiveMarkdownExample>` letting readers compare bare Core Engine vs. Core + `headings`, `bold`, `italics`, `links`, `lists`.
   - Collapsible `::: details` Asides for:
     - *Plugin registration order* (why order rarely matters thanks to phase priorities, and when it does).
     - *Why zero-arg factory plugins work both ways* (`headings` vs. `headings()`).
6. **`docs/learn/presets-and-options.md` — Presets & Overriding Options**
   - Teaches: **Preset** (all 7 presets: `basic`, `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `vitepress`), exact gzipped sizes, and the clear security split between **Safe Mode** presets (`basic`, `standard`, `qa`, `gfmSafe`) and **Trusted-Input** presets (`gfm`, `commonmark`, `vitepress` — which include `htmlUnrestricted`).
   - Teaches **`id`-based last-plugin-wins option overrides**: pass a preset first, then pass a configured factory plugin (e.g., `tinyMarkdown(gfmSafePreset, brs({ breaks: true }), safeOutput({ targetBlank: true, nofollow: true }))`) to override that module cleanly without duplicating it.
   - Interactive `<LiveMarkdownExample>` demonstrating `standardPreset` + `brs({ breaks: true })` on multi-line chat text.
   - Edge-case callout: Why `gfmPreset` allows raw HTML (for trusted content) while `gfmSafePreset` escapes it (for untrusted user input).

## Writing & Quality Standards (Mandatory)
- Follow `docs/SKILL.md`, `docs-craft-simon/SKILL.md`, `perfect-docs/SKILL.md` (`learn.md`, `guides.md`, `examples.md`, `links.md`), `GLOSSARY.md`, and `.agents/docs-rules.md`.
- Voice: Warm, concrete-first teacher on Learn pages; friendly, task-first on Quick Starts.
- Zero internal/maintainer notes, ticket numbers, PR history, `TODO` placeholders, aging words (`"new"`, `"recently"`, `"currently"`), or `"Plain English"`.
- Format sizes in `bytes` up to `1,536 bytes` (`982 bytes`, `1,008 bytes`) and `KB` above `1.5 KB` (`7.67 KB`, `25.16 KB`).
- Run every code snippet against the built `dist/` package to verify exact outputs — never invent or guess HTML output.
- Run `lint-docs` on all 6 new pages + `docs/index.md` and fix every real issue.

## Acceptance Criteria
- [x] All 6 pages created (`quick-start/browser.md`, `quick-start/streaming.md`, `quick-start/node-ssr.md`, `learn/why-tinymarkdown.md`, `learn/core-and-plugins.md`, `learn/presets-and-options.md`).
- [x] Every Quick Start has an upfront Prerequisites list, runnable verified code, and links to Learn.
- [x] Learn pages follow learning-graph order with zero forward mentions, Problem → Sting → Concept → Working Example arc, interactive `<LiveMarkdownExample>` / `<LiveStreamExample>` widgets, and collapsible `::: details` Asides for edge cases.
- [x] `docs/.vitepress/config.mts` wires `nav` and `sidebar` for all 6 pages; `docs/index.md` links directly to them with zero dead links.
- [x] Every code example verified against real `dist/` output; `lint-docs` passes on all touched `.md` files.
- [x] `npm run build:site`, `npm test`, `npm run size:check`, and `npm pack --dry-run` all pass.

## Changes made (2026-12-31)
- **Model:** unknown
- **Why:** Publish the 3 mode-specific Quick Starts and the first 3 Learn pages in learning-graph order with live interactive widgets, verified outputs against `dist/`, and VitePress navigation wired.
- **Special things to note:**
  - Used the unified single-name preset exports (`basic`, `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `vitepress`) from `src/presets/index.ts` instead of the deprecated v1.1 aliases (`standardPreset`, `gfmSafePreset`) noted in the ticket brief.
  - Corrected `createMarkdownStream` call signature to `createMarkdownStream(gfmSafe, { heal: completePartialMarkdown })` after verifying against `src/streaming/createMarkdownStream.ts` and `dist/streaming.js`.
  - Used verified package version `1.2.1` facts (`982 bytes` Core Engine, `1,008 bytes` `createMarkdownStream`, `4.38 KB` combined streaming subpath, `25.16 KB` all 7 presets pre-tree-shaking, `50.72 KB` full 44-module library, `0` runtime dependencies); omitted `"v2.0.0"` / `"new"` claims to stay accurate and avoid aging words.
- **Change outline:**
  - Added 3 Quick Starts: `docs/quick-start/browser.md`, `docs/quick-start/streaming.md`, `docs/quick-start/node-ssr.md` (upfront Prerequisites, runnable ESM/CJS examples, edge-case callouts, interactive `<LiveMarkdownExample>` / `<LiveStreamExample>`).
  - Added 3 Learn pages: `docs/learn/why-tinymarkdown.md`, `docs/learn/core-and-plugins.md`, `docs/learn/presets-and-options.md` (Problem → Sting → Concept → Working Example arc, collapsible `::: details` Asides, interactive widgets).
  - Updated `docs/.vitepress/config.mts` (`nav` links + `sidebar` for Quick Start and Learn) and `docs/index.md` (direct links to all 6 pages; Guides and Reference remain `#guides` / `#reference` with zero dead links).
- **Checks run:** `lint-docs` (2 minor advisory hits kept), `npm run build:site` (PASS, 5.92s, zero dead links), `npm test` (63/63 files, 4,045/4,045 tests passed), `npm run size:check` (Core `982 B` PASS, Streaming `1,008 B` PASS), `npm pack --dry-run` (30 files, zero `docs/` leakage).

## Steps to verify
1. Run `npm run docs:preview` (or inspect `dist-site/docs/`) and open `/TinyMarkdown/docs/`.
2. Click through all 6 links from the homepage and left sidebar: Browser & Bundlers, LLM & Chat Streaming, Node.js/Deno/Bun/SSR, Why TinyMarkdown?, Core Engine & Plugins, and Presets & Options.
3. On Browser & Bundlers, edit the `<LiveMarkdownExample>` textarea and switch to the **HTML** and **Code** tabs to confirm live output updates.
4. On LLM & Chat Streaming, click **Play** and **Step** on `<LiveStreamExample>` to verify partial bold, inline code, links, and code fences auto-heal cleanly.
5. On Core Engine & Plugins and Presets & Options, expand each collapsible `::: details` Aside and confirm the `brs({ breaks: true })` live widget renders `<br>` on single newlines.

## Verification brake
- **Verdict:** `PASS` (2026-12-31, fresh `/verify-simon` re-verifier `c_509275e45f3713e2`, Model: `unknown`; initial pass `c_ebdb1eb9bfa81020` flagged `commonmarkSpec()` parity options on `why-tinymarkdown.md:64`, fixed and re-verified)
- **Commands verified:** `lint-docs` on all 7 touched `.md` files (0 findings), `npm run build:site` (PASS, zero dead links), `npm test` (`63/63` files, `4,045/4,045` tests), `npm run size:check` (Core `982 B`, Streaming `1,008 B`), `npm pack --dry-run` (30 files, zero `docs/`), `16/16` code snippets verified byte-for-byte against `dist/`.

## Code improvement opportunities
- Consider renaming `MAX_BYTES` in `docs/quick-start/node-ssr.md` to `MAX_LENGTH` or comparing `Buffer.byteLength(input, 'utf8')`.
- Add individual preset gzipped sizes in the Reference ticket (`#125`) once exported via `docs:stats`.

## Completion checklist (do not skip)
- [x] All acceptance criteria verified against real commands and built output
- [x] `lint-docs` run on touched `.md` files
- [x] Fresh `/verify-simon` `PASS` recorded in `## Verification brake`
- [x] Ticket status updated and committed on `docs/vitepress-guide`
