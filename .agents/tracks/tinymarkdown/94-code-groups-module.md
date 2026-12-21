# Ticket #94: Opt-In `codeGroups` Module (`::: code-group ... :::` Zero-JS CSS Tabs)

- **ID:** 94
- **Type:** feature
- **Status:** resolved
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
- [x] `src/modules/codeGroups.ts` implemented with full JSDoc (`Supported syntax` + `Not supported`) per `AGENTS.md`.
- [x] Supports `::: code-group`, nested fences `:::: code-group`, `[tab title]` extraction (HTML-escaped), fallback labels, and composition with `codeBlocks` (and `containers`).
- [x] Security: XSS-safe escaping of tab labels, DOM-clobbering-safe prefixed radio IDs (`vp-cg-...`), linear-time $O(N)$ scanning, unclosed `::: code-group` auto-closed cleanly at EOF.
- [x] Exported from `src/index.ts`; zero-JS tabbed CSS (Light + Dark) added to `demo/styles.css`.
- [x] Thorough unit & security tests in `src/modules/tests/codeGroups.test.ts`; `npm run typecheck`, `npx vitest run --no-color`, and `npm run size:check` all pass.

## Executive Summary + Action Steps
- **Scope:** New opt-in `codeGroups` module bringing VitePress tabbed code groups to TinyMarkdown with zero runtime JS.
- **Action Steps:** Implement in isolated worktree `agent/t94-code-groups`, verify via fresh `/verify-simon`, merge to `main` via `--no-ff`.

## Changes made 2026-12-22
- **Why:** Added the opt-in VitePress-style `codeGroups` module (`::: code-group ... :::`) so tabbed code blocks render with zero client-side JavaScript using accessible CSS radio tabs.
- **Special things to note:**
  - `codeGroups()` runs at `phase: 'block', priority: 16` (before `codeAnnotations` at `19`, `codeBlocks` at `20`, and `containers` at `22`), passing each tab's cleaned fenced code block as a single `['p', ...]` tuple inside `<div class="vp-code-group-panel">` so inner `codeBlocks`/`codeAnnotations`/`codeHighlight` compose cleanly without needing `recoverRawGap` inside the panel.
  - Tab labels are emitted as `['label', escapeHtml(tab.label), { for: ... }, true]` (`raw: true`) so untrusted labels cannot inject HTML or be mutated by Phase 3–5 inline plugins (`bold`, `italics`, `htmlUnrestricted`, etc.).
  - Radio `id`/`name` attributes use validated prefix + per-render integer index (`vp-cg-0`, `vp-cg-0-0`) and never incorporate user-supplied tab labels, preventing DOM clobbering.
  - Blank lines both between and inside inner fenced code blocks are preserved; unclosed groups and unclosed inner fences auto-close cleanly at EOF.
- **Change outline:**
  - `src/modules/codeGroups.ts` — new opt-in plugin (`codeGroups`, `type CodeGroupsOptions`) with full `Supported syntax` / `Not supported` JSDoc, O(N) bracket label extraction (`parseInfoString`), and linear-time block scanner (`parseCodeGroups`).
  - `src/index.ts` — re-exported `codeGroups` and `type CodeGroupsOptions`.
  - `demo/modules-registry.ts` — registered `codeGroups` in `FACTORY_MODULES`, `FRIENDLY_NAMES`, and `MODULE_DESCRIPTIONS`.
  - `demo/styles.css` — added Light + Dark zero-JS CSS radio tab rules for `.vp-code-group` (supporting up to 10 tabs, with `:focus-visible` keyboard ring).
  - `src/modules/tests/codeGroups.test.ts` — 21 unit, composition, and security tests (XSS escaping, inline hook isolation, DOM-clobbering safety, sentinel neutralization, ReDoS < 50ms check).

## Steps to verify
1. Run `npm run typecheck`, `npx vitest run --no-color`, and `npm run size:check` (Core Engine stays `912 B` gzipped, `<= 1024 B`).
2. In the demo playground, enable **Code Groups (Zero-JS Tabs)** + **Fenced Code Blocks**, paste a `::: code-group` with 2–3 fenced code blocks using `[title]` labels, and verify clicking each tab switches the visible code block in both Light and Dark themes with zero console errors.
3. Edge cases to test: omitted `[title]` (falls back to language token or `Tab N`), blank lines inside a fenced block inside a group, `:::: code-group` wrapping literal `:::` blocks, unclosed `::: code-group`, empty `::: code-group\n:::`, and XSS payloads like ```` ```js [<script>alert(1)</script>] ````.

## Verification brake
- **2026-12-22 — Fresh `/verify-simon` Subagent (`c_63123a446cbc2b51`): PASS**
  - `npm run typecheck`: exit 0
  - `npx vitest run --no-color`: 53/54 files passed (3,616/3,618; 21/21 `codeGroups.test.ts`); 2 parallel-load 5s timeouts in `src/tests/package-exports.test.ts` passed cleanly standalone (`26/26`, exit 0).
  - `npm run test:ui`: 15/15 passed
  - `npm run size:check`: Core Engine `912 B` gzipped (`<= 1,024 B` PASS), Full Library `36.82 KB`, Presets `20.46 KB`
  - Confirmed zero-JS CSS radio tabs, HTML-escaped `raw: true` labels, DOM-clobbering-safe prefixed IDs, `idPrefix` validation, O(N) scanning, and full JSDoc compliance.

## Code improvement opportunities
- Post-blockquote pass (priority `28.1`) could be added later if `> ::: code-group` nested inside blockquotes becomes a needed workflow.
- Add a headless browser test in `demo/tests/ui.test.ts` that clicks `.vp-code-group .tabs label` and asserts computed `display: block`/`none` toggling in both Light and Dark themes (tracked for Wave 2 / #96).
- `src/tests/package-exports.test.ts`: raise explicit timeout on the 3 `consumer tsc --noEmit` tests (e.g. `15_000`) to avoid parallel CPU flakes (tracked for Wave 2 / #96).

## Completion checklist (do not skip)
- [x] Implementation complete and self-tested (`typecheck`, `vitest run`, `size:check`)
- [x] Fresh `/verify-simon` subagent returned `PASS`
- [x] Merged to `main` (queued for end-of-round batch push)
