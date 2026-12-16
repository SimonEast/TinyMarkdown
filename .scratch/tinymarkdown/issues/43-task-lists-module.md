# Ticket #43: Opt-in `taskLists` Module (GFM `- [ ]` / `- [x]`)

- **Status:** ready-for-review
- **Type:** task
- **Priority:** medium
- **Review:** batch
- **Blocked by:** `#41` (builds cleanly on updated `lists.ts`)
- **Created:** 2026-12-16

## Goal
Add a minimal, tree-shakable, opt-in `taskLists` module implementing GFM task list items (`- [x] todo`, `- [x] done`, `- [X] done`) with **0 B Core gzip impact**, keeping it **opt-in** (NOT added to `standardPreset`).

## Scope & Acceptance Criteria
1. Create `src/modules/taskLists.ts`:
   - Transforms leading `[ ] ` and `[x] ` / `[X] ` inside list items (`<li>`) into `<input type="checkbox" disabled>` and `<input type="checkbox" checked disabled>` (or standard GFM HTML matching TinyMarkdown's conventions).
   - Works cleanly with nested lists, loose lists (`<li><p>[ ] ...</p></li>`), ordered/unordered lists, and inline formatting (`bold`, `italics`, `links`, `inlineCode`).
   - Does **not** transform `[ ]` inside code spans, code blocks, paragraphs outside lists, or mid-sentence text.
   - Enforces `docs/SECURITY.md` invariants (no raw HTML injection via task item text, linear-time regex/parsing).
   - Keep bundle size ultra-minimal (target `<= 250 B` standalone gzip).
2. Export `taskLists` from `src/index.ts` (do **not** add to `standardPreset`).
3. Register `taskLists` in `demo/modules-registry.ts` so the interactive demo and dynamic module tests pick it up automatically.
4. Add thorough unit + security tests in `src/modules/tests/taskLists.test.ts`.
5. Run `npm run typecheck`, `npx vitest run --no-color`, and `npm run size:check` (do **not** commit `demo/build-stats.json`).

## Completion checklist (do not skip)
- [x] All acceptance criteria verified
- [x] Typecheck passes (`npm run typecheck`)
- [x] Full test suite passes (`npx vitest run --no-color`)
- [x] Bundle size check passes (`npm run size:check`)
- [x] Security invariants verified (`security.test.ts` + `html-obfuscation.test.ts`)
- [x] Fresh `/verify-simon` subagent returned `PASS`

## Changes made [2026-12-16]
- Created `src/modules/taskLists.ts` (`phase: 'block'`, `priority: 52`, running immediately after `lists` at `50` and before `indentedCodeBlocks` at `55`):
  - Uses an anchored, linear-time regex (`/^(\u001A\d+\u001A)?\[([ xX])\](?=\s)/`) to match leading GFM task markers in `['li', ...]` IR tuples, including loose list items preceded by `lists`'s stashed `<p>` sentinel.
  - Stashes constant `<input type="checkbox" disabled>` / `<input type="checkbox" checked disabled>` HTML via `context.stash()` so Phase 4 `escapeHtml()` escapes all user-authored task text and Phase 3/5 inline plugins (`inlineCode`, `bold`, `italics`, `links`, `strikethrough`, `autolink`, `htmlWhitelist`) compose cleanly.
  - Standalone bundle size: **287 B minified / 247 B gzip** (`<= 250 B` target), **0 B Core gzip impact** (`src/engine.ts` untouched), **0 B Presets impact** (`standardPreset` untouched).
- Exported `taskLists` from `src/index.ts` (kept opt-in; not added to `standardPreset`).
- Registered `taskLists: 'Task Lists'` in `FRIENDLY_NAMES` in `demo/modules-registry.ts` so the demo UI and dynamic module tests discover it automatically.
- Added 49 unit, composition, opt-in, XSS/sentinel security, and ReDoS (`< 50 ms`) tests in `src/modules/tests/taskLists.test.ts`.

## Steps to verify
1. Run `npm run typecheck`, `npx vitest run --no-color`, and `npm run size:check` inside `/home/spark/work/TinyMarkdown-t43-tasklists`.
2. Launch the demo (`npm run dev`), enable **Lists** and **Task Lists** in the Block modules panel, and test:
   - Happy path: `- [x] Todo`, `- [x] Done`, `- [X] Done`, ordered `1. [ ] Step`, nested task lists, and loose lists (blank line between items) with inline formatting (`**bold**`, `` `code` ``, `[link](https://example.com)`).
   - Non-matching contexts: `- [ ]` (bare), `- [ ]no-space`, `- [y] invalid`, `[ ] standalone paragraph`, `` - `[ ]` code ``, and fenced code blocks containing `- [x] item` should remain plain text/code.
   - Opt-in check: disable **Task Lists** (or use `tinyMarkdownStandard`) and verify `- [x] item` renders as plain `<li>[ ] item</li>`.
   - Security check: `- [x] <script>alert(1)</script>` and `- [x] [x](javascript:alert(1))` render safely with no executable script or unsafe link.

## Verification brake
- Pending fresh `/verify-simon` subagent run (subagent spawning is unavailable in this Implementer environment; handed back to parent Overseer after Step 7 without committing or changing ticket status).

## Code improvement opportunities
- **`lists` vs `indentedCodeBlocks` 4-space priority edge case**: `lists` runs at block priority `50` with `LIST_ITEM_REGEX = /^([ \t]*)([-*+]|\d{1,9}[.)]).../`, so a top-level 4-space-indented list-like line (`    - [x] code`) is currently claimed by `lists` before `indentedCodeBlocks` (`priority: 55`) sees it. Worth tracking in a future CommonMark block conformance ticket (limiting top-level list markers to 0–3 leading spaces per CommonMark §5.2).
- **`verify-size.mjs --check --module <name>` flag**: Adding an optional read-only `--module <name>` flag to `scripts/verify-size.mjs` would let agents and CI measure a single module's standalone gzip size without needing a one-off Vite script or mutating `demo/build-stats.json`.


### Verification Result (2026-12-16)
- **Verdict:** PASS (fresh `/verify-simon` subagent `c_3a55a04481e52a1a`; 25/25 test files, 1,053/1,053 tests; Core 730 B gzip [0 B delta], standalone `taskLists` 247 B gzip; live headless Chrome checkbox + XSS smoke verified).
