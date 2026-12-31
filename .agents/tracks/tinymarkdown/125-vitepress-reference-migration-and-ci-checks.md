# Ticket #125: Hand-Written Reference (5 Pages), Generalized Bundle-Size Sweep, Legacy Docs Migration & Automated Docs Checks

- **Track:** `tinymarkdown`
- **Status:** `ready`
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
- [ ] All 5 hand-written Reference pages created (`core.md`, `presets.md`, `streaming.md`, `modules-core.md`, `modules-extensions.md`) covering 100% of public non-deprecated exports.
- [ ] Earlier VitePress pages (`docs/index.md`, `docs/quick-start/*.md`, `docs/learn/*.md`) swept to remove exact byte/KB bundle stats.
- [ ] Superseded `docs/MODULES.md`, `docs/PRESETS.md`, `docs/RECIPES.md` removed; `srcExclude` narrowed to `['SECURITY.md', 'RELEASE.md']`; `README.md` and `scripts/dump-docs-stats.mjs` updated cleanly.
- [ ] `scripts/check-docs.mjs`, `docs/urls.txt`, `"docs:check"` script, and `.github/workflows/deploy-pages.yml` CI step added and passing.
- [ ] `npm run typecheck`, `npm run build:site`, `npm run docs:check`, `npm test`, `npm run size:check`, and `npm pack --dry-run` all pass.

## Changes made
*(To be filled by implementer)*

## Verification brake
*(To be filled by fresh `/verify-simon`)*

## Code improvement opportunities
*(To be filled by `/verify-simon`)*

## Completion checklist (do not skip)
- [ ] All acceptance criteria verified against real commands and built output
- [ ] Fresh `/verify-simon` `PASS` recorded in `## Verification brake`
- [ ] Ticket status updated and committed on `docs/vitepress-guide`
