# Ticket #125: Hand-Written Reference (5 Pages), Generalized Bundle-Size Sweep, Legacy Docs Migration & Automated Docs Checks

- **Track:** `tinymarkdown`
- **Status:** `resolved`
- **Priority:** `high`
- **Type:** `docs`
- **Review:** `auto` *(lands on feature branch `docs/vitepress-guide`)*
- **Branch / Worktree:** `docs/vitepress-guide` (`$HOME/work/TinyMarkdown-docs-vitepress-guide`)
- **Depends on:** `#124`

## Executive Summary + Action Steps
- **Goal:** Complete the VitePress docs site on `docs/vitepress-guide` by adding the 5 hand-written **Reference** pages (100% public export coverage), sweeping earlier VitePress pages to remove exact byte/KB bundle stats per CEO directive, retiring superseded `docs/MODULES.md`, `docs/PRESETS.md`, and `docs/RECIPES.md` cleanly (updating `README.md` and `scripts/dump-docs-stats.mjs` so nothing breaks), and adding an automated `npm run docs:check` CI gate.
- **Action Steps:**
  1. Write the 5 hand-written Reference pages (`docs/reference/core.md`, `docs/reference/presets.md`, `docs/reference/streaming.md`, `docs/reference/modules-core.md`, `docs/reference/modules-extensions.md`) covering 100% of public non-deprecated exports across `tinymkdown`, `tinymkdown/presets`, and `tinymkdown/streaming` with Learn links and zero exact byte/KB bundle stats.
  2. Sweep earlier VitePress pages (`docs/index.md`, `docs/quick-start/*.md`, `docs/learn/*.md`) to replace exact byte/KB bundle stats (`982 bytes`, `1,008 bytes`, `1,056 bytes`, `7.67 KB`, `25.16 KB`, `50.72 KB`, `4.38 KB`, `1.67 KB`) with clean generalized statements linking to `https://simoneast.github.io/TinyMarkdown/#stats`.
  3. Wire all 5 Reference pages into `docs/.vitepress/config.mts` (`nav` `Reference` → `/reference/core` + `sidebar` Reference group) and `docs/index.md` (`#reference` links).
  4. Migrate & remove superseded `docs/MODULES.md`, `docs/PRESETS.md`, and `docs/RECIPES.md`, trim `srcExclude` in `docs/.vitepress/config.mts` to `['SECURITY.md', 'RELEASE.md']`, and update `README.md` links + `scripts/dump-docs-stats.mjs` (if it references those files) cleanly.
  5. Add `scripts/check-docs.mjs` + `"docs:check"` npm script + wire it into `.github/workflows/deploy-pages.yml` to enforce:
     - 100% public non-deprecated export coverage in `docs/reference/*.md` against `src/index.ts`, `src/presets/index.ts`, and `src/streaming/index.ts`.
     - Zero exact byte/KB bundle stats in VitePress docs pages (`docs/index.md`, `docs/quick-start/`, `docs/learn/`, `docs/guides/`, `docs/reference/`).
     - Zero internal/ticket/audit leaks (`TODO`, `FIXME`, `Plain English`, `.agents/`, `SEC-0`, `VULN-0`).
     - Committed URL list (`docs/urls.txt`) matching built `dist-site/docs/` pages.
  6. Run `npm run typecheck`, `npm run build:site`, `npm run docs:check`, `npm test`, `npm run size:check`, and `npm pack --dry-run`.

## Pages in Scope (5 Reference Pages — Within <= 8 Cap)
1. **`docs/reference/core.md` — Core API Reference**
   - Covers `tinyMarkdown`, helper exports (`escapeHtml`, `escapeAttr`, `isSafeUrl`, `isValidHeadingId`, etc. — verify exact runtime + type exports in `src/index.ts`), `ParseResult` (`.html()`, `.ir`), `IRTuple`, `Plugin`, `BlockHook`, `InlineHook`, `RenderHook`, `ParseContext`, and `FactoryPlugin`.
   - Crisp declarative Reference voice (`docs-craft-simon`): signature, parameters/defaults, return value, and Learn links.
2. **`docs/reference/presets.md` — Presets Reference**
   - Covers all 7 unified presets from `tinymkdown/presets` (`basic`, `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `vitepress`): exact module memberships (verified against `src/presets/index.ts`), Safe Mode vs. trusted-input status, direct-call vs. `tinyMarkdown(...)` composition, and option overrides.
3. **`docs/reference/streaming.md` — Streaming API Reference**
   - Covers `tinymkdown/streaming` exports (`createMarkdownStream`, `completePartialMarkdown`, `MarkdownStream`, `StreamSnapshot`, `StreamOptions`, `CompletePartialMarkdownOptions` — verify exact names in `src/streaming/index.ts`), every option and default, and Learn links.
4. **`docs/reference/modules-core.md` — Core Syntax & Security Modules**
   - Covers all standard block, inline, and HTML/security modules exported from `src/index.ts` (e.g., `headings`, `bold`, `italics`, `emphasis`, `links`, `images`, `lists`, `blockquotes`, `codeBlocks`, `indentedCodeBlocks`, `inlineCode`, `hrs`, `brs`, `autolink`, `referenceLinks`, `htmlWhitelist`, `htmlUnrestricted`, `markdownInHtml`, `safeOutput`, etc.) — each entry with heading anchor matching the export name, options/defaults, supported vs. not-supported syntax, and Learn link.
5. **`docs/reference/modules-extensions.md` — Extension, CommonMark & Utility Modules**
   - Covers all remaining modules exported from `src/index.ts` (e.g., `tables`, `taskLists`, `strikethrough`, `alerts`, `containers`, `codeGroups`, `codeAnnotations`, `codeHighlight`, `frontmatter`, `headingIds`, `toc`, `footnotes`, `definitionLists`, `abbreviations`, `mark`, `superscript`, `subscript`, `math`, `emojis`, `typography`, `attrs`, `classes`, `htmlEntities`, `htmlEntitiesLite`, `commonmarkSpec`, etc.) so 100% of all 44 modules have a hand-written entry!

## Bundle-Size Generalization Sweep
Replace exact byte/KB bundle stats in `docs/index.md`, `docs/quick-start/*.md`, and `docs/learn/*.md` with generalized phrasing (e.g., *"under 1 KB gzipped"*, *"a compact subset table"*, *"several KB"*, *"a small fraction of a monolithic parser"*) and link to `https://simoneast.github.io/TinyMarkdown/#stats` for exact build-generated figures. (Keep input/memory guardrail numbers like `64 KB` or `256 KB` and `MAX_ABBR_TITLE_LEN = 512` — those are security limits, not bundle sizes.)

## Legacy Docs Migration
- Check `README.md`, `scripts/dump-docs-stats.mjs`, and `src/tests/` with `git grep` for any references to `docs/MODULES.md`, `docs/PRESETS.md`, or `docs/RECIPES.md` before removing them!
- Update `README.md` links to point to the new VitePress pages (`https://simoneast.github.io/TinyMarkdown/docs/reference/modules-core`, `.../reference/presets`, `.../guides/node-ssr-and-rehype`, etc.).
- Update `scripts/dump-docs-stats.mjs` cleanly if it previously read or checked `docs/MODULES.md` / `docs/PRESETS.md` (so `npm run docs:stats` and all tests keep passing!).
- Remove `docs/MODULES.md`, `docs/PRESETS.md`, `docs/RECIPES.md`, and narrow `srcExclude` in `docs/.vitepress/config.mts` to `['SECURITY.md', 'RELEASE.md']`.

## Automated Docs Checks (`scripts/check-docs.mjs`)
- Add `"docs:check": "node scripts/check-docs.mjs"` to `package.json` and call `npm run docs:check` in `.github/workflows/deploy-pages.yml` right after `npm run build:site`.
- Checks:
  1. **100% public export coverage:** Parses non-deprecated runtime exports from `src/index.ts`, `src/presets/index.ts`, and `src/streaming/index.ts` and verifies every export has a matching heading entry (`## \`<name>\`` or `### \`<name>\``) in `docs/reference/*.md`.
  2. **Zero exact byte/KB bundle stats in VitePress pages:** Fails if exact bundle size patterns (e.g., `982 bytes`, `1,008 bytes`, `7.67 KB`, `25.16 KB`, `50.72 KB`, `4.38 KB`) appear in `docs/index.md` or `docs/{quick-start,learn,guides,reference}/**/*.md`.
  3. **Zero internal/agent leaks:** Fails on `TODO`, `FIXME`, `Plain English`, `.agents/`, `SEC-0`, `VULN-0`.
  4. **URL list parity (`docs/urls.txt`):** Compares all built HTML routes in `dist-site/docs/` against committed `docs/urls.txt` (with a `--write-urls` flag to regenerate).

## Acceptance Criteria
- [x] All 5 hand-written Reference pages created (`core.md`, `presets.md`, `streaming.md`, `modules-core.md`, `modules-extensions.md`) covering 100% of public non-deprecated exports.
- [x] Earlier VitePress pages (`docs/index.md`, `docs/quick-start/*.md`, `docs/learn/*.md`) swept to remove exact byte/KB bundle stats.
- [x] Superseded `docs/MODULES.md`, `docs/PRESETS.md`, `docs/RECIPES.md` removed; `srcExclude` narrowed to `['SECURITY.md', 'RELEASE.md']`; `README.md` and `scripts/dump-docs-stats.mjs` updated cleanly.
- [x] `scripts/check-docs.mjs`, `docs/urls.txt`, `"docs:check"` script, and `.github/workflows/deploy-pages.yml` CI step added and passing.
- [x] `npm run typecheck`, `npm run build:site`, `npm run docs:check`, `npm test`, `npm run size:check`, and `npm pack --dry-run` all pass.

## Changes made [2027-01-01]
- **Model:** `unknown`
- **Why:** Complete the VitePress docs site by adding the 5 hand-written Reference pages (100% public non-deprecated runtime export coverage), removing exact byte/KB bundle stats from VitePress pages, retiring superseded legacy docs (`MODULES.md`, `PRESETS.md`, `RECIPES.md`), and adding an automated `npm run docs:check` CI gate.
- **Special things to note:**
  - `scripts/dump-docs-stats.mjs` and `src/` tests had zero references to `docs/MODULES.md`, `docs/PRESETS.md`, or `docs/RECIPES.md`, so no script edits were required there.
  - Security/input guardrail limits (`64 KB`, `128 KB`, `256 KB`, `64–256 KB`) and the `13–50+ KB` monolithic comparison range in `why-tinymarkdown.md` remain intentionally kept; exact bundle-size stats are banned by `scripts/check-docs.mjs`.
  - Updated `index.html` links alongside `README.md` so no live public page points to deleted legacy Markdown files.
- **Change outline:**
  - **5 Reference pages (`docs/reference/`):** `core.md` (4 runtime exports + core types), `presets.md` (7 unified presets + matrix + deprecated aliases), `streaming.md` (2 runtime exports + types), `modules-core.md` (20 standard block/inline/HTML/security modules), `modules-extensions.md` (27 extension/code/entity/CommonMark modules) — `60/60` non-deprecated runtime exports covered with signatures, options/defaults, supported vs. not-supported syntax, and Learn links.
  - **Bundle-size generalization sweep:** Updated `docs/index.md`, `docs/quick-start/streaming.md`, and `docs/learn/{commonmark-parity,core-and-plugins,html-entities,pipeline-and-ir,presets-and-options,security,streaming,why-tinymarkdown}.md` to replace exact byte/KB bundle stats with generalized phrasing linking to `https://simoneast.github.io/TinyMarkdown/#stats`.
  - **Navigation & legacy docs migration:** Narrowed `srcExclude` in `docs/.vitepress/config.mts` to `['SECURITY.md', 'RELEASE.md']`, pointed nav `Reference` to `/reference/core`, added the `Reference` sidebar group, updated `docs/index.md` `#reference` links, migrated `README.md` and `index.html` links to the new VitePress pages, and removed `docs/MODULES.md`, `docs/PRESETS.md`, and `docs/RECIPES.md`.
  - **Automated docs CI checks:** Added `scripts/check-docs.mjs` (export coverage, zero exact bundle stats, zero internal leaks, URL list parity), committed `docs/urls.txt` (25 URLs), added `"docs:check": "node scripts/check-docs.mjs"` to `package.json`, and wired `npm run docs:check` into `.github/workflows/deploy-pages.yml` after `npm run build:site`.

## Steps to verify
1. Run `npm run typecheck`, `npm run build:site`, and `npm run docs:check` — confirm `60/60` runtime exports covered, `25` VitePress pages scanned, and URL list in sync.
2. Run `npm test`, `npm run size:check`, and `npm pack --dry-run` — confirm `63/63` test files (`4,045/4,045` tests) pass and tarball excludes `docs/`, `.github/`, and `scripts/`.
3. Inspect `dist-site/docs/` — confirm `reference/{core,presets,streaming,modules-core,modules-extensions}.html` exist and no `MODULES.html`, `PRESETS.html`, `RECIPES.html`, `SECURITY.html`, or `RELEASE.html` are emitted.
4. Confirm `git grep -nE 'MODULES\.md|PRESETS\.md|RECIPES\.md' -- README.md index.html docs/ src/ scripts/` returns no matches.

## Verification brake
- **2027-01-01 — Fresh `/verify-simon` (`c_2933557fd60210b8`, Model: `unknown`, diff `5fbe3fd..working-tree`): `PASS`**
  - `npm run typecheck`: PASS (`0`)
  - `npm run build:site`: PASS (`21.53s`, zero dead links)
  - `npm run docs:check`: PASS (`60/60` non-deprecated runtime exports covered, `25` VitePress pages scanned, URL list in sync)
  - `npm test`: PASS (`63/63` files, `4,045/4,045` tests)
  - `npm run size:check`: PASS (Core `982 B`, Streaming `1,008 B`)
  - `npm pack --dry-run`: PASS (`30` files, excludes `docs/`, `.github/`, `scripts/`)
  - Zero exact byte/KB bundle stats remaining across all VitePress pages; zero lingering `MODULES.md`/`PRESETS.md`/`RECIPES.md` references.

## Code improvement opportunities
- Add a lightweight Vitest unit test for `scripts/check-docs.mjs` helper functions (similar to `scripts/tests/dump-docs-stats.test.ts`) if its parsing rules grow more complex.
- Consider extending `scripts/check-docs.mjs` to also check that every Reference heading entry includes at least one `/learn/` or `/guides/` link.
- Remove unreachable `if (full === '50 KB' && line.includes('monolith')) continue;` branch in `scripts/check-docs.mjs:194` (not matched by `EXACT_SIZE_RE` on `50+ KB`).
- Fix pre-existing `116` vs. `117` built-in emoji shortcode alias count in `README.md` (`docs/reference/modules-extensions.md` already lists the accurate `117` count).

## Completion checklist (do not skip)
- [x] All acceptance criteria verified against real commands and built output
- [x] Fresh `/verify-simon` `PASS` recorded in `## Verification brake`
- [x] Ticket status updated and committed on `docs/vitepress-guide`
