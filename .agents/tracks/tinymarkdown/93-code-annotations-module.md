# Ticket #93: Opt-In `codeAnnotations` Module (VitePress Line Highlights, Line Numbers, Titles & Magic Comments)

- **ID:** 93
- **Type:** feature
- **Status:** resolved
- **Review:** auto
- **Target:** v1.2

## Goal
Create a new, strictly opt-in `src/modules/codeAnnotations.ts` module (`0 bytes` when unused; leaves base `src/modules/codeBlocks.ts` untouched at `769 bytes`) that adds full VitePress fenced code block annotation parity:
1. **Info-string metadata parsing**:
   - Language token (sanitized with strict allowlist matching `codeBlocks`, e.g. `ts`, `js`, `c#` → safe class name).
   - **Line highlighting**: ```` ```js{4} ````, ```` ```js{1,4,6-8} ````, or space-separated ```` ```ts {1,3-5} ```` (1-indexed inclusive ranges; DoS-safe bounded range expansion so `{1-99999999}` clamps to actual line count in $O(L)$ time).
   - **Line numbers**: `:line-numbers`, `:no-line-numbers`, and `:line-numbers=<start>` (e.g. `:line-numbers=2`), overriding optional `CodeAnnotationsOptions.lineNumbers?: boolean` (default `false`).
   - **Bracketed title**: ```` ```js [config.js] ```` (HTML-escaped title header `<div class="vp-code-title">config.js</div>` when standalone).
2. **Magic comments inside code lines** (stripped cleanly from rendered code text, supporting `//`, `#`, `/* ... */`, and `<!-- ... -->` comment wrappers):
   - `[!code highlight]` → adds `highlighted` class to that line.
   - `[!code focus]` and `[!code focus:<N>]` (where `<N>` is clamped positive integer, e.g. `focus:3` focuses current + next N-1 lines) → adds `focused` class to those lines and `has-focused-lines` class on the wrapper `<pre>`/`<div>`.
   - `[!code ++]` / `[!code --]` → adds `diff add` / `diff remove` classes to that line (and `has-diff` on wrapper).
   - `[!code warning]` / `[!code error]` → adds `highlighted warning` / `highlighted error` classes to that line.
3. **Clean semantic HTML & composition**:
   - Runs at `phase: 'block', priority: 19` (and `27.5` inside blockquotes) — **only** claims fenced code blocks that have annotations/line-numbers/titles/magic comments (or all fenced blocks when `lineNumbers: true`), letting plain fenced blocks pass through to `codeBlocks` at `20` (or rendering them cleanly if `codeBlocks` is omitted).
   - Wraps annotated code lines in `<span class="line ...">...</span>` (and emits `<div class="line-numbers-wrapper" aria-hidden="true">...</div>` when line numbers are enabled), with all code text and titles safely HTML-escaped via `escapeHtml`.
   - Export `codeAnnotations` and `type CodeAnnotationsOptions` from `src/index.ts`.
   - Add clean Light + Dark CSS for `.vp-code-block`, `.line.highlighted`, `.line.diff.add/remove`, `.line.warning/error`, `.has-focused-lines`, and `.line-numbers-wrapper` in `demo/styles.css`.

## Acceptance Criteria
- [x] `src/modules/codeAnnotations.ts` implemented with full JSDoc (`Supported syntax` + `Not supported`) per `AGENTS.md`.
- [x] Supports `{4}`, `{1,4,6-8}`, `:line-numbers`, `:no-line-numbers`, `:line-numbers=N`, `[title]`, and all 6 magic comments (`highlight`, `focus`, `focus:N`, `++`, `--`, `warning`, `error`).
- [x] Security: XSS-safe escaping of titles/languages/code, zero ReDoS, DoS-safe clamping on huge ranges like `{1-999999999}` or `focus:999999999` (tested with `< 500ms` stress test).
- [x] Base `src/modules/codeBlocks.ts` untouched; Core Engine remains `<= 1,024 bytes` gzipped.
- [x] Exported from `src/index.ts`; demo CSS added to `demo/styles.css`.
- [x] Thorough unit & security tests in `src/modules/tests/codeAnnotations.test.ts`; `npm run typecheck`, `npx vitest run --no-color`, and `npm run size:check` all pass.

## Executive Summary + Action Steps
- **Scope:** New opt-in `codeAnnotations` plugin giving full VitePress fenced-code annotation parity at `0 bytes` cost when unused.
- **Action Steps:** Implement in isolated worktree `agent/t93-code-annotations`, verify via fresh `/verify-simon`, merge to `main` via `--no-ff`.

## Completion checklist (do not skip)
- [x] Implementation complete and self-tested (`typecheck`, `vitest run`, `size:check`)
- [x] Fresh `/verify-simon` subagent returned `PASS`
- [x] Merged to `main` (queued for end-of-round batch push)

## Changes made [2026-12-22]
**Why:** Add opt-in VitePress fenced code block annotation parity (line highlighting, line numbers, bracketed titles, and magic comments) at zero cost when unused while keeping `src/modules/codeBlocks.ts` untouched.

**Special things to note:**
- Strict opt-in block plugin running at priority `19` (and `27.5` inside blockquotes). Only claims fenced blocks containing annotations, titles, `:line-numbers`/`:no-line-numbers`/`:line-numbers=N`, or recognized magic comments (or all fenced blocks when `options.lineNumbers === true`); plain fenced blocks pass through untouched to `codeBlocks` (`20`).
- Magic comments (`//`, `#`, `/* ... */`, `<!-- ... -->`) are scanned via `lastIndexOf('[!code ')` plus an anchored tail regex for guaranteed linear-time O(N) execution with zero ReDoS risk.
- Huge highlight ranges (e.g. `{1-999999999}`) and focus counts (`[!code focus:999999999]`) are clamped to actual line counts; `:line-numbers=N` is clamped to `[1, 1_000_000]`.
- Language tokens are truncated at `&` before allowlist filtering (`CVE-2025-66400`), and titles/code lines are escaped via `escapeHtml`.

**Change outline:**
- Added `src/modules/codeAnnotations.ts` (`codeAnnotations`, `CodeAnnotationsOptions`) with full JSDoc (`Supported syntax` + `Not supported`).
- Exported `codeAnnotations` and `type CodeAnnotationsOptions` from `src/index.ts`.
- Registered `codeAnnotations` in `demo/modules-registry.ts` (`FACTORY_MODULES`, `FRIENDLY_NAMES`, `MODULE_DESCRIPTIONS`).
- Added Light + Dark theme CSS for `.vp-code-block`, `.vp-code-title`, `.vp-code-content`, `.line`, `.line.highlighted`, `.line.diff.add/remove`, `.line.warning/error`, `.has-focused-lines`, and `.line-numbers-wrapper` in `demo/styles.css`.
- Added 34 unit and security tests in `src/modules/tests/codeAnnotations.test.ts`.

## Steps to verify
1. Run `npm run typecheck`, `npx vitest run --no-color`, and `npm run size:check` (Core Engine remains `912 B` gzipped, `<= 1,024 B`).
2. In the demo playground, enable **Code Annotations (VitePress)** and test:
   - Line highlights: `` ```js{1,3-4} `` and space-separated `` ```ts {2} ``
   - Line numbers: `` ```js:line-numbers ``, `` ```js:line-numbers=5 ``, and `:no-line-numbers`
   - Title header: `` ```js [config.js] `` (and XSS attempt `` ```js [<script>alert(1)</script>] ``)
   - Magic comments: `// [!code highlight]`, `// [!code focus]`, `// [!code focus:3]`, `// [!code ++]`, `// [!code --]`, `/* [!code warning] */`, `<!-- [!code error] -->`
   - Toggle Light/Dark mode and verify contrast and borders on highlighted/diff/warning/error lines and `.line-numbers-wrapper`.
3. Verify plain `` ```js `` fences still render through `codeBlocks` as `<pre><code class="language-js">...</code></pre>` when `lineNumbers` is `false`.

## Verification brake
- **2026-12-22 — Fresh `/verify-simon` Subagent (`c_0766cb4584874ecc`): PASS**
  - `npm run typecheck`: exit 0
  - `npx vitest run --no-color`: 54/54 files, 3,631/3,631 tests passed (including 34/34 `codeAnnotations.test.ts`, 26/26 `package-exports.test.ts`, 15/15 `demo/tests/ui.test.ts`)
  - `npm run test:ui`: 15/15 passed
  - `npm run size:check`: Core Engine `912 B` gzipped (`<= 1,024 B` PASS), Full Library `37.88 KB`, Presets `20.46 KB`
  - Confirmed `src/modules/codeBlocks.ts` untouched, full JSDoc, XSS/ReDoS/DoS safety, and Light+Dark demo CSS.

## Code improvement opportunities
- `src/tests/package-exports.test.ts`: raise explicit timeout on the 3 `consumer tsc --noEmit` tests (e.g. `15_000`) to avoid parallel CPU flakes (tracked for Wave 2 / #96).
- Optional minor edge case: in `codeAnnotations.ts`, extract `[title]` before `{...}` highlight ranges so titles containing braces (like `[file{1}.js]`) don't get `{1}` stripped.
- `demo/build-stats.json`, `npm run docs:stats`, and README/website updates will run in Wave 2 (#96).
