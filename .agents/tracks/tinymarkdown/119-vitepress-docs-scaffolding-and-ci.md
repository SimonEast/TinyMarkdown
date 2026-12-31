# Ticket #119: VitePress Docs Scaffolding, Homepage Coexistence & GitHub Actions CI

- **Track:** `tinymarkdown`
- **Status:** `resolved`
- **Priority:** `high`
- **Type:** `feature`
- **Review:** `auto` *(lands on feature branch `docs/vitepress-guide`, NOT `main` — stays on `docs/vitepress-guide` until CEO approves the full docs rollout)*
- **Branch / Worktree:** `docs/vitepress-guide` (`$HOME/work/TinyMarkdown-docs-vitepress-guide`)
- **Base SHA:** `35f98a2`

## Executive Summary + Action Steps
- **Goal:** Set up the VitePress documentation foundation mounted at `/TinyMarkdown/docs/` alongside the existing custom-styled Vite showcase + Playground at `/TinyMarkdown/`, wire automated GitHub Actions build/verification on docs edits, and create the repo's canonical `GLOSSARY.md` and `.agents/docs-rules.md`.
- **Action Steps:**
  1. Install `vitepress` in `devDependencies` (keeping `"files"` scoped strictly to library output so `npm pack --dry-run` excludes `docs/`).
  2. Configure `docs/.vitepress/config.mts`, `docs/.vitepress/theme/index.ts`, `docs/.vitepress/theme/custom.css`, `docs/public/favicon.svg`, and `docs/index.md` following `vitepress-docs` + `docs` + `docs-craft-simon`.
  3. Update `package.json` scripts so `npm run build:site` builds the existing showcase into `dist-site/` and VitePress into `dist-site/docs/`, and add a `Docs` nav link in `index.html`.
  4. Update `.github/workflows/deploy-pages.yml` with a `paths:` filter and PR/branch build-and-verify support (deploying to GitHub Pages only on `main`).
  5. Create `GLOSSARY.md` and `.agents/docs-rules.md` (and link `.agents/docs-rules.md` from `AGENTS.md`).

## Context & Architectural Decisions (Approved by CEO)
- **URL mount path:** `/TinyMarkdown/docs/` (`base: '/TinyMarkdown/docs/'`, `cleanUrls: true`).
- **Homepage coexistence:** Keep existing `index.html` + `demo/` showcase styling untouched at `/TinyMarkdown/`. Add a single `Docs` link in the sticky top nav (`<a href="./docs/">Docs</a>`), and add a `Home / Playground` link in VitePress's top nav pointing back to `/TinyMarkdown/` (`target="_self"`).
- **Target API version:** `v2.0.0` (current `main`: 7 unified presets, dual-callable zero-arg factories, composable `commonmarkSpec`, decoupled `htmlEntities`, `982 bytes` gzipped Core Engine, `1,008 bytes` gzipped `createMarkdownStream`, 44 modules).
- **Legacy docs during migration:** Temporarily exclude `MODULES.md`, `PRESETS.md`, `RECIPES.md`, `SECURITY.md`, and `RELEASE.md` via `srcExclude` in `docs/.vitepress/config.mts` so VitePress does not publish raw legacy or internal files. (`MODULES.md`, `PRESETS.md`, and `RECIPES.md` will be migrated and removed in Ticket `#125`; `SECURITY.md` and `RELEASE.md` remain permanently excluded.)

## Scope & Implementation Details
1. **Install `vitepress` (devDependency only):**
   - Run `npm install -D vitepress` inside `$HOME/work/TinyMarkdown-docs-vitepress-guide`.
   - Confirm `package.json` `"files"` remains `["dist", "README.md", "LICENSE"]`.
   - Add `docs/.vitepress/cache` and `docs/.vitepress/dist` to `.gitignore`.
   - Add scripts to `package.json`:
     - `"docs:dev": "vitepress dev docs"`
     - `"docs:build": "vitepress build docs"`
     - `"docs:preview": "vitepress preview docs"`
     - Update `"build:site": "npm run build && vite build --config vite.site.config.ts && vitepress build docs"` (with VitePress `outDir: '../dist-site/docs'` in `docs/.vitepress/config.mts` so `dist-site/docs/` is populated cleanly after `vite.site.config.ts` empties `dist-site/`).
2. **VitePress Configuration (`docs/.vitepress/config.mts`):**
   - `title: 'TinyMarkdown'`
   - `description: 'A tiny, zero-dependency, XSS-safe Markdown-to-HTML parser for JavaScript and TypeScript.'`
   - `base: '/TinyMarkdown/docs/'`
   - `outDir: '../dist-site/docs'`
   - `cleanUrls: true`
   - `appearance: true`
   - `srcExclude: ['SECURITY.md', 'RELEASE.md', 'MODULES.md', 'PRESETS.md', 'RECIPES.md']`
   - `head`: favicon link pointing to `/TinyMarkdown/docs/favicon.svg` (create `docs/public/favicon.svg` matching the `md` `#2563eb` icon from `index.html`).
   - `themeConfig`:
     - `nav`: `Home / Playground` (`link: '/TinyMarkdown/'`, `target: '_self'`), `Quick Start` (`link: '/quick-start/browser'`), `Learn` (`link: '/learn/why-tinymarkdown'`), `Guides` (`link: '/guides/user-comments-and-chat'`), `Reference` (`link: '/reference/core'`). *(Note: link only to pages that exist in this ticket, or create clean placeholder stubs? No — do NOT create broken links or empty TODO stubs! Point nav links to existing sections/anchors on `docs/index.md` for Ticket `#119` so `vitepress build docs` passes with zero dead links, and wire full sidebar/nav links as each ticket `#121`–`#125` adds its pages.)*
     - `search: { provider: 'local' }`
     - `outline: [2, 3]`
     - `editLink`: `{ pattern: 'https://github.com/SimonEast/TinyMarkdown/edit/main/docs/:path', text: 'Edit this page on GitHub' }`
     - `socialLinks`: GitHub (`https://github.com/SimonEast/TinyMarkdown`).
     - `footer`: MIT License + `"Suggest a doc improvement"` link (`https://github.com/SimonEast/TinyMarkdown/issues/new?title=Docs%3A%20`).
   - `vite.resolve.alias`: map `'tinymkdown'` → `src/index.ts`, `'tinymkdown/presets'` → `src/presets/index.ts`, `'tinymkdown/streaming'` → `src/streaming/index.ts` so future Vue live-example components import live source directly.
3. **Theme & Styling (`docs/.vitepress/theme/index.ts`, `docs/.vitepress/theme/custom.css`):**
   - Extend `DefaultTheme`.
   - Use `--vp-c-*` tokens matching TinyMarkdown's `#2563eb` brand blue (with dark-safe `--vp-c-brand-1` and `--btn-primary-bg` WCAG AA contrast).
   - Keep monospace inline `code` font intact (`vitepress-docs` §2).
   - Scope `.vp-doc a.btn-primary` cleanly so VitePress link rules never override button colors (`vitepress-docs` §3.3).
4. **Docs Landing Page (`docs/index.md`):**
   - Clean, warm, scannable landing page introducing the TinyMarkdown documentation, linking back to the interactive Playground (`/TinyMarkdown/#playground`) and outlining the 4 doc tracks (Quick Starts, Learn, Guides, Reference) with zero internal/TODO notes and zero dead links.
5. **Homepage `Docs` Nav Link (`index.html`):**
   - Add `<a href="./docs/">Docs</a>` to `.nav-links` in `index.html`.
   - Verify existing headless UI tests (`npm run test:ui`) still pass 100%.
6. **GitHub Actions Workflow (`.github/workflows/deploy-pages.yml`):**
   - Add `paths:` filter on `push` (branches `[main, 'docs/**']`): `docs/**`, `src/**`, `demo/**`, `index.html`, `vite.site.config.ts`, `package.json`, `package-lock.json`, `.github/workflows/deploy-pages.yml` plus `workflow_dispatch`.
   - Add `pull_request` trigger with the same `paths:` filter so PRs validate the docs build automatically.
   - Gate the `deploy` job strictly on `if: github.ref == 'refs/heads/main' && (github.event_name == 'push' || github.event_name == 'workflow_dispatch')` so feature branches (`docs/vitepress-guide`) build and verify without overwriting live GitHub Pages.
7. **Canonical `GLOSSARY.md` & `.agents/docs-rules.md`:**
   - Create `GLOSSARY.md` at repo root defining canonical TinyMarkdown terms: **Core Engine**, **Plugin**, **Factory Plugin**, **Preset**, **IR Tuple**, **Sentinel Stash**, **Streaming Buffer**, **Safe Mode**, **HTML Entity Decoder**.
   - Create `.agents/docs-rules.md` with compact, timeless TinyMarkdown-specific doc standards (size formatting in `bytes`/`KB`, zero internal notes, 100% export coverage, `GLOSSARY.md` consistency, live example rules, `srcExclude` policy) and link it from `AGENTS.md`.

## Acceptance Criteria
- [x] `vitepress` installed in `devDependencies` only; `npm pack --dry-run` contains zero `docs/` files.
- [x] `npm run build:site` succeeds cleanly, producing both `dist-site/index.html` (unchanged showcase + `Docs` nav link) and `dist-site/docs/index.html` (VitePress docs with zero dead links).
- [x] `docs/.vitepress/config.mts` sets `base: '/TinyMarkdown/docs/'`, `cleanUrls: true`, `appearance: true`, `srcExclude`, `search: { provider: 'local' }`, `editLink`, footer with `"Suggest a doc improvement"`, and `vite.resolve.alias` for `tinymkdown`, `tinymkdown/presets`, `tinymkdown/streaming`.
- [x] `.github/workflows/deploy-pages.yml` builds on `docs/**` branch pushes and PRs via `paths:` filter, and deploys to GitHub Pages only on `main`.
- [x] `GLOSSARY.md` and `.agents/docs-rules.md` exist and `.agents/docs-rules.md` is linked from `AGENTS.md`.
- [x] `npm run typecheck`, `npm test`, `npm run test:ui`, `npm run size:check`, and `lint-docs` on all new/edited `.md` files pass.

## Changes made 2026-12-31
- **Model:** unknown
- **Why:** Scaffold the VitePress documentation site at `/TinyMarkdown/docs/` alongside the existing showcase at `/TinyMarkdown/`, wire automated CI validation for docs changes, and establish canonical terminology and doc rules.
- **Special things to note:**
  - Top-nav `Home / Playground` and landing-page playground button use full `https://simoneast.github.io/TinyMarkdown/` URLs (with `target: '_self'`) because VitePress runs with `base: '/TinyMarkdown/docs/'` and checks root-relative links against `dist-site/docs/`.
  - `actions/configure-pages@v5` and `actions/upload-pages-artifact@v3` in `.github/workflows/deploy-pages.yml` are gated with the same `main`-only condition as `deploy` so PRs and `docs/**` feature branches build cleanly without Pages permission errors.
  - `npm pack --dry-run` verified 30 files total (`dist/`, `README.md`, `LICENSE`, `package.json`) with zero `docs/` files included.
- **Change outline:**
  - `package.json` / `package-lock.json` — installed `vitepress` (`v1.6.4`) in `devDependencies` only; kept `"files": ["dist", "README.md", "LICENSE"]`; added `docs:dev`, `docs:build`, `docs:preview`; chained `npm run build && vite build --config vite.site.config.ts && vitepress build docs` in `build:site`.
  - `.gitignore` — added `docs/.vitepress/cache` and `docs/.vitepress/dist`.
  - `docs/.vitepress/config.mts` — configured `base: '/TinyMarkdown/docs/'`, `outDir: '../dist-site/docs'`, `cleanUrls: true`, `appearance: true`, `srcExclude` (5 legacy/internal files), favicon, local search, `outline: [2, 3]`, `editLink`, GitHub social link, MIT + `"Suggest a doc improvement"` footer, and Vite aliases for `tinymkdown/presets`, `tinymkdown/streaming`, and `tinymkdown`.
  - `docs/.vitepress/theme/index.ts`, `docs/.vitepress/theme/custom.css`, `docs/public/favicon.svg` — extended `DefaultTheme` with `#2563eb` brand tokens, dark-safe `--btn-primary-bg`, scoped `.vp-doc a.btn-primary` / `.btn-secondary` styles, and matching SVG favicon.
  - `docs/index.md` — landing page linking to the playground and outlining Quick Start, Learn, Guides, and Reference sections (`#quick-start`, `#learn`, `#guides`, `#reference`).
  - `index.html` — added `<a href="./docs/">Docs</a>` to `.nav-links`.
  - `.github/workflows/deploy-pages.yml` — added `paths:` filter on `push` (`[main, 'docs/**']`) and `pull_request`, keeping Pages configure/upload/deploy strictly on `main`.
  - `GLOSSARY.md`, `.agents/docs-rules.md`, `AGENTS.md` — added canonical glossary and doc standards, and linked them from `AGENTS.md`.

## Steps to verify
1. Run `npm run docs:preview` (or inspect `dist-site/index.html` and `dist-site/docs/index.html` after `npm run build:site`) and verify the showcase nav shows `Docs` pointing to `./docs/` and the docs page renders with the blue `md` favicon, local search, dark-mode toggle, outline, edit link, and footer `"Suggest a doc improvement"` link.
2. Check that `dist-site/docs/` contains no HTML pages for `SECURITY.md`, `RELEASE.md`, `MODULES.md`, `PRESETS.md`, or `RECIPES.md`.
3. Confirm `npm pack --dry-run` contains zero `docs/` files.

## Verification brake
- **Verdict:** `PASS` (2026-12-31, fresh `/verify-simon` subagent `c_59a89bc72fd52da8`, Model: `unknown`)
- **Commands verified:** `npm run typecheck` (PASS), `npm run build:site` (PASS, zero dead links), `npm test` (`62/62` files, `4,013/4,013` tests), `npm run test:ui` (`19/19`), `npm run size:check` (Core `982 B`, Streaming `1,008 B`), `npm pack --dry-run` (30 files, zero `docs/`), `lint-docs docs/index.md GLOSSARY.md` (0 findings).
- **Static & contrast audit:** Verified XML 1.0 favicon, live snippet output, WCAG AA contrast (`5.17:1`–`6.75:1`), and zero `srcExclude` leakage.

## Code improvement opportunities
- Scope `concurrency.group` in `.github/workflows/deploy-pages.yml` per-ref so PR/branch builds don't queue behind `main` deploys.
- Consider `{.btn-primary target="_self"}` on `docs/index.md` playground button for same-tab parity with the nav link.
- Add an inline output comment to the `docs/index.md` snippet.
- Optionally narrow `pages: write` / `id-token: write` permissions to job level.

## Completion checklist (do not skip)
- [x] All acceptance criteria verified against real commands and built output
- [x] `lint-docs` run on touched `.md` files
- [x] Fresh `/verify-simon` `PASS` recorded in `## Verification brake`
- [x] Ticket status updated and committed on `docs/vitepress-guide`
