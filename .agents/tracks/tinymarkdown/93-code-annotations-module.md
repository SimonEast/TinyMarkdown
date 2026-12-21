# Ticket #93: Opt-In `codeAnnotations` Module (VitePress Line Highlights, Line Numbers, Titles & Magic Comments)

- **ID:** 93
- **Type:** feature
- **Status:** ready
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
- [ ] `src/modules/codeAnnotations.ts` implemented with full JSDoc (`Supported syntax` + `Not supported`) per `AGENTS.md`.
- [ ] Supports `{4}`, `{1,4,6-8}`, `:line-numbers`, `:no-line-numbers`, `:line-numbers=N`, `[title]`, and all 6 magic comments (`highlight`, `focus`, `focus:N`, `++`, `--`, `warning`, `error`).
- [ ] Security: XSS-safe escaping of titles/languages/code, zero ReDoS, DoS-safe clamping on huge ranges like `{1-999999999}` or `focus:999999999` (tested with `< 500ms` stress test).
- [ ] Base `src/modules/codeBlocks.ts` untouched; Core Engine remains `<= 1,024 bytes` gzipped.
- [ ] Exported from `src/index.ts`; demo CSS added to `demo/styles.css`.
- [ ] Thorough unit & security tests in `src/modules/tests/codeAnnotations.test.ts`; `npm run typecheck`, `npx vitest run --no-color`, and `npm run size:check` all pass.

## Executive Summary + Action Steps
- **Scope:** New opt-in `codeAnnotations` plugin giving full VitePress fenced-code annotation parity at `0 bytes` cost when unused.
- **Action Steps:** Implement in isolated worktree `agent/t93-code-annotations`, verify via fresh `/verify-simon`, merge to `main` via `--no-ff`.

## Completion checklist (do not skip)
- [ ] Implementation complete and self-tested (`typecheck`, `vitest run`, `size:check`)
- [ ] Fresh `/verify-simon` subagent returned `PASS`
- [ ] Merged to `main` and pushed
