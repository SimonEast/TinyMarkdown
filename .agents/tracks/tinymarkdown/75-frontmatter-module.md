# Ticket #75: Frontmatter (`frontmatter` module: YAML/TOML `--- ... ---` / `+++ ... +++`)

- **Status:** resolved
- **Type:** feature
- **Target:** v1.1
- **Priority:** medium
- **Review:** batch
- **Created:** 2026-12-17

## Executive Summary + Action Steps

Add a strictly opt-in `frontmatter(options?)` plugin module (`src/modules/frontmatter.ts`) that strips leading YAML (`---` ... `---` or `...`) and TOML (`+++` ... `+++`) frontmatter blocks at the very start of a document without bundling a YAML/TOML parser or modifying `src/engine.ts` (preserving the `912 bytes` Core Engine gzip size).

### Action Steps
1. Write failing TDD tests in `src/modules/tests/frontmatter.test.ts` covering YAML (`---`/`...`), TOML (`+++`), `onFrontmatter` callback, `formats` option, unclosed delimiters, mid-document `hr`/setext non-interference, CRLF/BOM, blank lines inside frontmatter, security/XSS isolation, and linear-time ReDoS (`< 150ms`).
2. Implement `src/modules/frontmatter.ts` (`frontmatter(options?)` + `FrontmatterOptions`) at early Phase 2 block priority (`5`), using strict $O(N)$ line scanning and full `Supported syntax` / `Not supported` JSDoc.
3. Export `frontmatter` and `FrontmatterOptions` from `src/index.ts` (opt-in only; do not add to presets) and register in `demo/modules-registry.ts` (`FACTORY_MODULES`, `FRIENDLY_NAMES`, `MODULE_DESCRIPTIONS`).
4. Run `npm run size` to update `demo/build-stats.json`, then run `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage -- --no-color`, `npm run build`, and `npm run size:check`.
5. Update this ticket's `## Changes made`, `## Steps to verify`, and `## Code improvement opportunities` sections and commit on `agent/v1.1-t75-frontmatter` (handing verification back to the Overseer).

## Acceptance Criteria
1. **Zero Core Engine changes**: `src/engine.ts` is untouched and Core Engine stays at `912 bytes` gzip (`<= 1,024 B`).
2. **YAML & TOML stripping**: Strips leading YAML (`---` ... `---` or `...`) and TOML (`+++` ... `+++`) frontmatter blocks at line 0 (with optional UTF-8 BOM `\uFEFF` and optional trailing spaces/tabs on delimiter lines), never rendering frontmatter text into HTML output.
3. **Callback & format configuration**: Supports `onFrontmatter?: (raw: string, format: 'yaml' | 'toml') => void` and `formats?: ('yaml' | 'toml')[]` (default `['yaml', 'toml']`).
4. **Graceful unclosed handling**: If an opening `---` or `+++` has no matching closing delimiter line, leaves the document untouched for normal Markdown parsing (`hr`, paragraphs) and does not invoke `onFrontmatter`.
5. **Non-interference**: Mid-document `---` horizontal rules, setext `<h2>` headings (`Heading\n---`), indented `   ---`, and `----` (4+ dashes) are never touched. Runs early enough (Phase 2 block priority `5`) that all downstream block parsers (`codeBlocks`, `blockquotes`, `headings`, `hr`, `tables`, `lists`, `htmlUnrestricted`) see only the remaining body.
6. **Security & performance**: Strictly linear $O(N)$ scanning, zero `eval`/YAML-parsing/prototype-pollution risks, zero HTML injection (stripped block never enters IR/HTML), safe with `\r\n`/`\r`/`\n` line endings, and ReDoS inputs complete in `< 150ms`.
7. **Exports, docs & demo registry**: Exported from `src/index.ts` (opt-in only, excluded from presets), registered in `demo/modules-registry.ts`, `demo/build-stats.json` updated via `npm run size`, and `Supported syntax` + `Not supported` JSDoc included.
8. **Verification gates**: `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage -- --no-color`, `npm run build`, and `npm run size:check` all pass.

## Completion checklist (do not skip)
- [x] Failing TDD tests written first in `src/modules/tests/frontmatter.test.ts`
- [x] `src/modules/frontmatter.ts` implemented with `frontmatter(options?)`, `FrontmatterOptions`, $O(N)$ scanning, and mandatory `Supported syntax` + `Not supported` JSDoc
- [x] `src/engine.ts` untouched (Core Engine remains `912 bytes` gzip)
- [x] Exported from `src/index.ts` (opt-in only, not added to presets) and registered in `demo/modules-registry.ts`
- [x] `demo/build-stats.json` updated via `npm run size`
- [x] `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage -- --no-color`, `npm run build`, and `npm run size:check` all pass
- [ ] Fresh `/verify-simon` subagent returned `PASS` (delegated to Overseer)

## Changes made [2026-12-17]
- **Opt-in `frontmatter` module (`src/modules/frontmatter.ts`)**:
  - Implemented `frontmatter(options?: FrontmatterOptions): Plugin` at Phase 2 block priority `5` (before all other block parsers including `htmlUnrestricted` at `19`, `codeBlocks` at `20`, `headings` at `30`, and `hr` at `35`) with zero changes to `src/engine.ts`.
  - Strips leading YAML (`---` ... `---` or `...`) and TOML (`+++` ... `+++`) blocks at line 0 (handling optional UTF-8 BOM `\uFEFF`, optional trailing ASCII spaces/tabs on delimiter lines, blank lines inside frontmatter, and `\r\n` / `\r` / `\n` line endings) using strictly linear $O(N)$ `indexOf('\n')` line scanning and disjoint blank-line regexes (`LEADING_BLANK_LINES_REGEX`, `BLANK_LINE_SPLIT_REGEX`).
  - Supports `onFrontmatter?: (raw: string, format: 'yaml' | 'toml') => void` and `formats?: ('yaml' | 'toml')[]` (default `['yaml', 'toml']`). Leaves unclosed or mismatched delimiters untouched for normal Markdown parsing without invoking `onFrontmatter`.
  - Includes mandatory `Supported syntax` and `Not supported` JSDoc.
  - Module size: **612 bytes gzipped** (`1,069 bytes` minified); Core Engine remains **912 bytes gzipped** (`+0 bytes`).
- **Exports & Demo Registry (`src/index.ts`, `demo/modules-registry.ts`, `demo/build-stats.json`)**:
  - Exported `frontmatter` and `FrontmatterOptions` from `src/index.ts` (strictly opt-in; excluded from `basicPreset` and `standardPreset`).
  - Registered `frontmatter` in `demo/modules-registry.ts` (`FACTORY_MODULES`, `FRIENDLY_NAMES`, `MODULE_DESCRIPTIONS`) and refreshed `demo/build-stats.json` via `npm run size`.
- **Comprehensive Test Suite (`src/modules/tests/frontmatter.test.ts`)**:
  - Added 54 tests covering YAML (`---`/`...`), TOML (`+++`), `onFrontmatter` callback, `formats` filtering, unclosed/mismatched delimiters, mid-document `hr`/setext non-interference, plugin registration order, CRLF/CR/BOM, XSS/sentinel/prototype-pollution isolation (including with `htmlUnrestricted`), ReDoS `< 150ms` timing checks, and direct hook fallbacks (`100%` Stmts, `98.14%` Branch, `100%` Funcs, `100%` Lines).

## Steps to verify
1. Run `npm run typecheck && npm run build && npx vitest run --no-color && npm run test:coverage -- --no-color && npm run size:check`:
   - Confirm `typecheck` and `build` exit `0`.
   - Confirm all 36 Vitest suites (2,319 tests, including 54 new `frontmatter` tests, headless UI tests, and `package-exports` consumer `tsc --noEmit` checks) pass.
   - Confirm `frontmatter.ts` coverage (`100%` Stmts / `100%` Lines) and `size:check` (Core Engine `912 B` gzip, `<= 1,024 B`).
2. Happy path in Node / demo playground:
   - Enable `Frontmatter (YAML/TOML)` in the demo playground (or call `tinyMarkdown(frontmatter({ onFrontmatter }), headings, hr)`).
   - Paste a YAML (`---\ntitle: Hello\n---\n\n# Body`) or TOML (`+++\ntitle = "Hello"\n+++\n\n# Body`) document and verify the metadata is stripped from HTML output while `onFrontmatter` receives the raw inner text and format.
3. Edge cases & security:
   - Test an unclosed `---\ntitle: Oops\n\nBody` document and confirm the body is NOT swallowed (`hr` renders `<hr>` and paragraphs stay intact).
   - Test mid-document `---` horizontal rules, setext `Heading\n---`, indented `   ---`, and `----` to confirm they are untouched.
   - Test `<script>alert(1)</script>` inside frontmatter with `htmlUnrestricted` enabled and confirm zero script markup appears in HTML output.

## Verification brake
*(Delegated to Overseer for fresh `/verify-simon` subagent pass)*

## Code improvement opportunities
- **Core Phase 1 leading-blank-line visibility**: Because `src/engine.ts` strips leading blank lines before populating `context.raw` (to stay under 1 KB), a document starting with `\n---\ntitle: x\n---` is normalized to line 0 before Phase 2 plugins run. Documented in JSDoc; if strict pre-normalization line-0 detection is ever needed in v2, a tiny `hasLeadingBlankLine` flag or raw offset on `context` could expose it without changing Phase 1b.
- **README & Website docs sync**: Once the `v1.1` module batch merges, run `npm run docs:stats` and update `README.md` / `index.html` to include `frontmatter` (`612 bytes` gzipped) in the opt-in modules list.

## Overseer Closeout [2026-12-18]
- Verified PASS by fresh /verify-simon subagent c_36d495b8a92a0066; merged to v1.1 & main.
