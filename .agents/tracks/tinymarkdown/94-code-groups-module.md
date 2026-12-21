# Ticket #94: Opt-In `codeGroups` Module (`::: code-group ... :::` Zero-JS CSS Tabs)

- **ID:** 94
- **Type:** feature
- **Status:** ready
- **Review:** auto
- **Target:** v1.2

## Goal
Create a new, strictly opt-in `src/modules/codeGroups.ts` module (`0 bytes` when unused) implementing VitePress's `::: code-group ... :::` tabbed code blocks with **zero client-side JavaScript required**:
1. **Markdown syntax**:
   - Recognizes `::: code-group` ... `:::` (and longer fences `:::: code-group` for nesting) containing 1+ fenced code blocks (```` ``` ```` or `~~~`).
   - Extracts each tab label from the bracketed title in the fenced block's info string (e.g. ```` ```js [config.js] ```` → `config.js`), falling back to the language token (e.g. `ts`) or `Tab N` if omitted.
   - Strips the `[title]` token from the inner fenced block (or avoids duplicating a standalone title bar) so the inner block renders cleanly via `codeAnnotations` / `codeBlocks` and `codeHighlight`.
2. **Accessible, Zero-JS CSS Tabbed HTML**:
   - Emits `<div class="vp-code-group">` with:
     - Scoped `<input type="radio" name="vp-cg-<groupId>" id="vp-cg-<groupId>-<tabIdx>" class="vp-code-group-radio" checked>` (first tab checked) + `<div class="tabs">` containing `<label for="vp-cg-<groupId>-<tabIdx>">...</label>` (with optional `idPrefix` option, defaulting to `'vp-cg-'` to prevent DOM clobbering!).
     - `<div class="blocks">` containing each `<div class="vp-code-group-panel">` wrapping the rendered code block.
     - Pure CSS `:nth-of-type` / `:checked` rules in `demo/styles.css` (supporting up to 8–10 tabs cleanly in CSS with zero JS, in both Light and Dark themes!).
3. **Hook priority & composition**:
   - Runs at `phase: 'block', priority: 16` (before `codeAnnotations` at `19`, `codeBlocks` at `20`, and `containers` at `22`) so inner fenced code blocks are parsed normally by `codeAnnotations`/`codeBlocks` and can also be syntax-highlighted by `codeHighlight`.
   - Export `codeGroups` and `type CodeGroupsOptions` from `src/index.ts`.

## Acceptance Criteria
- [ ] `src/modules/codeGroups.ts` implemented with full JSDoc (`Supported syntax` + `Not supported`) per `AGENTS.md`.
- [ ] Supports `::: code-group`, nested fences `:::: code-group`, `[tab title]` extraction (HTML-escaped), fallback labels, and composition with `codeBlocks` (and `containers`).
- [ ] Security: XSS-safe escaping of tab labels, DOM-clobbering-safe prefixed radio IDs (`vp-cg-...`), linear-time $O(N)$ scanning, unclosed `::: code-group` auto-closed cleanly at EOF.
- [ ] Exported from `src/index.ts`; zero-JS tabbed CSS (Light + Dark) added to `demo/styles.css`.
- [ ] Thorough unit & security tests in `src/modules/tests/codeGroups.test.ts`; `npm run typecheck`, `npx vitest run --no-color`, and `npm run size:check` all pass.

## Executive Summary + Action Steps
- **Scope:** New opt-in `codeGroups` module bringing VitePress tabbed code groups to TinyMarkdown with zero runtime JS.
- **Action Steps:** Implement in isolated worktree `agent/t94-code-groups`, verify via fresh `/verify-simon`, merge to `main` via `--no-ff`.

## Completion checklist (do not skip)
- [ ] Implementation complete and self-tested (`typecheck`, `vitest run`, `size:check`)
- [ ] Fresh `/verify-simon` subagent returned `PASS`
- [ ] Merged to `main` and pushed
