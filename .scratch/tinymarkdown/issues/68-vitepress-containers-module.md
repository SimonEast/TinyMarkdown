# Ticket #68: VitePress-Style Custom Containers (`containers` module)

- **Status:** resolved
- **Type:** feature
- **Target:** v1.1
- **Priority:** medium
- **Review:** batch
- **Created:** 2026-12-17

## Executive Summary + Action Steps
Add an opt-in `containers` plugin module (`src/modules/containers.ts`) implementing VitePress / `markdown-it-container` custom container syntax (`::: info`, `::: tip`, `::: warning`, `::: danger`, `::: details`, plus configurable custom types and CSS class prefix) with zero changes to `src/engine.ts`.

### Action Steps
1. Create `src/modules/containers.ts` with configurable `containers(options?)` factory matching `htmlWhitelist` / `autolink` conventions, iterative nesting stack for longer fence runs (`::::` wrapping `:::`), fenced code block shielding, strict allowlist/regex validation, and full Module Syntax Documentation JSDoc.
2. Export `containers` and `ContainersOptions` from `src/index.ts` (strictly opt-in — do not add to `basicPreset` or `standardPreset`).
3. Register `containers` in `demo/modules-registry.ts` so the demo playground and registry parity tests discover it cleanly.
4. Write comprehensive unit, nesting, code-block interaction, block/inline composition, XSS security, and ReDoS timing (`< 150ms`) tests in `src/modules/tests/containers.test.ts`.
5. Run `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage`, `npm run build`, and `npm run size:check` (confirming Core Engine stays `912 bytes` gzip).
6. Update this ticket's living audit log and commit cleanly on `agent/v1.1-t68-containers` (handing `/verify-simon` back to the parent Overseer).

## Acceptance Criteria
1. **Zero Core Engine changes**: `src/engine.ts` is untouched and Core Engine remains `912 bytes` gzipped (`<= 1,024 B`).
2. **VitePress / `markdown-it-container` syntax**:
   - Default allowed types: `info`, `tip`, `warning`, `danger`, `details`.
   - Configurable via `containers(options?)` (`types`, `classPrefix`), matching `htmlWhitelist` / `autolink` factory conventions.
   - Standard containers emit `<div class="custom-block <type>">\n<p class="custom-block-title">TITLE</p>\n...body...\n</div>` (defaulting to uppercase type name when no custom title is given).
   - `details` containers emit `<details class="custom-block details">\n<summary>Title</summary>\n...body...\n</details>` (defaulting to `Details` when no custom title is given).
   - Supports arbitrary block and inline Markdown inside container bodies (paragraphs, lists, headings, tables, blockquotes, code blocks, inline formatting) and safe inline formatting in custom titles without block hooks hijacking title lines.
3. **Iterative nesting & code-block isolation**:
   - Longer fence runs (`::::` wrapping `:::`) nest arbitrarily deep using an iterative stack (no recursion stack overflow even at 5,000+ levels).
   - `:::` inside fenced code blocks (`` ``` `` / `~~~`) is never treated as a container delimiter (both with and without `codeBlocks` loaded).
4. **Security & DoS hardening**:
   - Container `type` is strictly validated against the allowlist (and `/^[a-z0-9-]+$/` for custom types) and `classPrefix` against `/^[a-zA-Z0-9_-]+$/` before emitting `class="..."`.
   - Custom titles pass through Phase-4 `escapeHtml` (no raw HTML/XSS injection in titles, types, or nested blocks).
   - Linear-time regexes and loops pass ReDoS timing tests (`< 150ms` worst case).
5. **Opt-in export & documentation**:
   - Exported from `src/index.ts` without inflating `basicPreset` or `standardPreset`.
   - Top-level JSDoc includes mandatory **Supported syntax** and **Not supported** sections.
6. **All checks pass**: `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage`, `npm run build`, and `npm run size:check`.

## Changes made [2026-12-17]
- **Implemented `src/modules/containers.ts`** (`960 bytes` gzipped / `1,956 bytes` minified; zero changes to `src/engine.ts`):
  - Exported `containers(options?: ContainersOptions): Plugin` factory matching `htmlWhitelist()` and `autolink()` conventions, supporting configurable `types` (default `['info', 'tip', 'warning', 'danger', 'details']`, normalized to lowercase and strictly filtered by `/^[a-z0-9-]+$/`) and `classPrefix` (default `'custom-block'`, validated against `/^[a-zA-Z0-9_-]+$/`).
  - Built an iterative, non-recursive stack parser running at block priority `22` (after top-level `codeBlocks` at `20` and before `blockquotes`, `headings`, `tables`, `lists`), with a conditional post-blockquote pass at `28.5` (scoped per blockquote depth so unclosed containers never emit mismatched `<blockquote>`/`</div>` tags) and a priority-`99` title finalization hook so block hooks never hijack titles starting with `#`, `>`, `-`, or `---` while Phase 3–5 inline hooks and Phase-4 `escapeHtml` still process titles normally.
  - Added raw fenced code block (` ``` ` / `~~~`) shielding inside the line scanner so `:::` inside code fences is never parsed as a container even when `codeBlocks` is not loaded, plus leading-character fast paths for linear-time performance.
  - Documented full **Supported syntax** and **Not supported** sections in top-level JSDoc per the Module Syntax Documentation Rule.
- **Exported opt-in module (`src/index.ts`)**: Exported `containers` and `type ContainersOptions` without modifying any presets (`basicPreset`, `standardPreset`, etc.).
- **Registered in Demo Playground (`demo/modules-registry.ts`)**: Added `containers` to `FACTORY_MODULES`, `FRIENDLY_NAMES`, and `MODULE_DESCRIPTIONS` so all demo registry and UI parity tests pass automatically.
- **Added test suite (`src/modules/tests/containers.test.ts`, 53 tests)**: Covered default VitePress types/titles, custom `types`/`classPrefix` and invalid option rejection, 2- and 3-level nested fences plus 5,000-level iterative depth stress test, fenced code block isolation (with and without `codeBlocks`), full block/inline composition and blockquote nesting, XSS/injection vectors (titles, attribute breakout, `javascript:` links, sentinels, prototype keys), and ReDoS timing checks (`< 150ms` under `npm run test:coverage`).

## Steps to verify
1. Run `npm run typecheck`, `npm run test:coverage`, `npm run build`, and `npm run size:check`:
   - Confirm `npm run typecheck` exits `0`.
   - Confirm all 36 Vitest suites (`2,318` tests, including 53 in `src/modules/tests/containers.test.ts` with `100%` line/statement/function coverage on `containers.ts`) pass.
   - Confirm `npm run size:check` reports Core Engine at `912 B` gzip (`<= 1,024 B`, `+0 B`).
2. Smoke-test VitePress container rendering in Node or the demo playground (`npm run dev`):
   - Enable `Containers (VitePress)` and test `::: info`, `::: tip Custom **Title**`, `::: warning`, `::: danger`, `::: details Click me`, nested `::::` wrapping `:::`, and `:::` inside a ```` ```markdown ```` code fence.
   - Verify XSS inputs like `::: info <script>alert(1)</script>` and `::: info" onclick="alert(1)` render safely as escaped text with zero executable tags or attributes.

## Verification brake
*(Delegated to parent Overseer for fresh `/verify-simon` subagent pass)*

## Code improvement opportunities
- **README & website stats update**: Once Ticket `#68` is verified and merged into `v1.1`, update `README.md` (opt-in module list & `containers()` example) and run `npm run docs:stats` / update `demo/build-stats.json` so the playground displays the exact `960 bytes` gzipped badge for `containers`.
- **Dual bare/factory plugin ergonomic option (future v2 consideration)**: `src/engine.ts` currently filters plugins with `typeof h === 'object' && 'phase' in h`, so configurable plugins (`autolink`, `htmlWhitelist`, `containers`) must be called as factories (`containers()`). Supporting bare `tinyMarkdown(containers)` alongside `tinyMarkdown(containers({ ... }))` would require a small engine hook check (e.g. calling zero-arg plugin factories in `engine.ts`), which is intentionally deferred to keep Core Engine minimal (`912 bytes`).

## Completion checklist (do not skip)
- [x] `src/modules/containers.ts` implemented with iterative nesting, fenced code block shielding, strict allowlist/classPrefix validation, and Module Syntax Documentation JSDoc
- [x] `containers` and `ContainersOptions` exported from `src/index.ts` (strictly opt-in; presets untouched)
- [x] `src/engine.ts` untouched (Core Engine remains `912 bytes` gzip)
- [x] `src/modules/tests/containers.test.ts` written with unit, nesting, code-block, XSS, and ReDoS tests
- [x] `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage`, `npm run build`, and `npm run size:check` all pass
- [x] Ticket living audit log updated (`Changes made`, `Steps to verify`, `Code improvement opportunities`)
- [x] Changes committed cleanly on `agent/v1.1-t68-containers` (not pushed; `/verify-simon` handed back to parent Overseer)

## Overseer Closeout [2026-12-18]
- Verified PASS by fresh /verify-simon subagent c_a52609c5d220b7e5; merged to v1.1 & main.
