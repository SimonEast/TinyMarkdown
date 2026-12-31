# Research: AI-Friendly Markdown Docs & `llms.txt` for TinyMarkdown

- **Date:** 2027-01-01
- **Context:** TinyMarkdown VitePress docs site (`docs/`, running `vitepress@2.0.0-alpha.21` + `vite@8.4.6`, deployed statically to GitHub Pages at `https://simoneast.github.io/TinyMarkdown/docs/`, `25` published pages, `16` embedded interactive Vue widgets across `15` pages).

## Executive Summary + Action Steps
- **Recommendation:** Build a tiny, zero-dependency post-build Node script (`scripts/build-llms.mjs`, ~150–200 lines) wired into `npm run build:site` right after `vitepress build docs`, paired with a 10-line `transformHead` hook in `docs/.vitepress/config.mts` — **instead of** installing `vitepress-plugin-llms` or `vitepress-plugin-llmstxt`.
- **Why:**
  1. **Real build-time rendering of all 16 interactive widgets:** Because `npm run build` already compiles `dist/index.js`, `dist/presets.js`, and `dist/streaming.js` before VitePress builds, our post-build script can import TinyMarkdown itself to replace every `<LiveMarkdownExample>` (`13`) and `<LiveStreamExample>` (`3`) tag with clean fenced **Input Markdown + TypeScript + exact Rendered HTML** — zero raw Vue tags leaked to LLMs and zero duplicate maintenance.
  2. **Zero VitePress v2 / Vite 8 plugin fragility:** TinyMarkdown now runs `vitepress@2.0.0-alpha.21` + `vite@8.4.6` (with `0` npm audit vulnerabilities). `vitepress-plugin-llms` does not yet guarantee VitePress 2.0-alpha / Vite 8 compatibility, and `vitepress-plugin-llmstxt` only has experimental v2 support. A standalone Node post-build script is 100% immune to VitePress/Vite hook changes and adds zero npm dependencies.
  3. **Covers both `/TinyMarkdown/llms.txt` and `/TinyMarkdown/docs/llms.txt`:** VitePress plugins only emit inside `outDir` (`dist-site/docs/`). A post-build script emits `dist-site/llms.txt` (project root index), `dist-site/docs/llms.txt` (full v2.1 docs index with `Base URL:`), `dist-site/docs/llms-full.txt` (concatenated cleaned Markdown), and per-page `.md` twins in one pass.
- **Action Steps (when approved):**
  1. Create Ticket `#131` to implement `scripts/build-llms.mjs`, add `transformHead` `<link rel="describedby">` + `<link rel="alternate" type="text/markdown">` tags in `docs/.vitepress/config.mts`, wire into `npm run build:site`, and extend `scripts/check-docs.mjs` (`npm run docs:check`) to verify all `.md` / `llms.txt` files exist with zero unresolved `<LiveMarkdownExample` / `<LiveStreamExample` tags.

## Comparison of Options

| Criterion | `vitepress-plugin-llms` (`v1.15.0`) | `vitepress-plugin-llmstxt` (`v0.5.4`) | Custom `scripts/build-llms.mjs` (Recommended) |
| :--- | :--- | :--- | :--- |
| **Maintenance / Ecosystem** | Actively maintained (used by Vue, Vite, Vitest) | Actively maintained, 0 deps, small adoption | Repo-local script, 0 new npm deps |
| **VitePress `2.0.0-alpha.21` + Vite 8** | Not verified for VitePress 2.0-alpha / Vite 8 | Experimental VitePress 2.0-alpha support | 100% immune to VitePress/Vite internals |
| **Outputs** | `docs/llms.txt`, `docs/llms-full.txt`, per-page `.md`, `<link>` tags | `docs/llms.txt`, `docs/llms-full.txt`, per-page `.md` | All of the above **plus** root `dist-site/llms.txt` |
| **Interactive Vue widgets (`16` total)** | Raw `<LiveMarkdownExample ... />` stays in output unless manually wrapped in `<llm-exclude>` / `<llm-only>` | Needs custom regex inside `transform` callback | **Native build-time rendering** via TinyMarkdown's own `dist/` exports |
| **CI verification (`docs:check`)** | Separate check needed | Separate check needed | Directly integrated into `scripts/check-docs.mjs` |

## Interactive Widget Handling Strategy
Across `15` docs pages, TinyMarkdown embeds `13` `<LiveMarkdownExample>` widgets and `3` `<LiveStreamExample>` widgets using a small set of props (`title`, `preset`, `:modules`, `:module-options`, `:katex`, `:markdown` / `markdown`, `:chunk-size`, `:interval-ms`, `:auto-heal`).

- **Option A — Build-time expansion with TinyMarkdown itself (Recommended):** Parse each widget tag (quote- and brace-aware so multi-line `:module-options="{ ... }"` and HTML-entity attributes like `&#10;` / `&quot;` parse cleanly), run the input through `./dist/index.js` + `./dist/presets.js` (or `./dist/streaming.js` + `katex`), and emit a clean Markdown section containing:
  1. Example title (`#### Example: ...`)
  2. `**Input Markdown:**` fenced block
  3. `**TypeScript:**` setup snippet
  4. `**Rendered HTML:**` fenced block computed from the real parser (for `<LiveStreamExample>`, also include chunk/auto-heal config and final flushed HTML)
- **Option B — Manual `<llm-only>` / `<llm-exclude>` fallbacks:** Duplicates all 16 examples in Markdown source; high drift risk whenever a widget changes.
- **Option C — Strip widgets:** Loses key input/output demonstrations on pages like `docs/learn/security.md` and `docs/guides/custom-components-without-mdx.md`.

## GitHub Pages Static Hosting & Discovery
- GitHub Pages is static-only (no `Accept: text/markdown` content negotiation or custom HTTP `Link:` headers).
- Per the `llms.txt` v2.1 spec, subpath files are first-class, and a `Base URL: https://simoneast.github.io/TinyMarkdown/docs/` header keeps relative `.md` links portable.
- Emit:
  - `dist-site/llms.txt` → `https://simoneast.github.io/TinyMarkdown/llms.txt`
  - `dist-site/docs/llms.txt` → `https://simoneast.github.io/TinyMarkdown/docs/llms.txt`
  - `dist-site/docs/llms-full.txt` → `https://simoneast.github.io/TinyMarkdown/docs/llms-full.txt`
  - `dist-site/docs/<page>.md` → clean per-page Markdown twins for all 25 routes
- Inject `<link rel="describedby" href="/TinyMarkdown/docs/llms.txt">` and `<link rel="alternate" type="text/markdown" href="/TinyMarkdown/docs/<page>.md">` in `docs/.vitepress/config.mts` via `transformHead`.
