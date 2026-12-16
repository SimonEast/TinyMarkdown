# Ticket #43: Opt-in `taskLists` Module (GFM `- [ ]` / `- [x]`)

- **Status:** ready
- **Type:** task
- **Priority:** medium
- **Review:** batch
- **Blocked by:** `#41` (builds cleanly on updated `lists.ts`)
- **Created:** 2026-12-16

## Goal
Add a minimal, tree-shakable, opt-in `taskLists` module implementing GFM task list items (`- [ ] todo`, `- [x] done`, `- [X] done`) with **0 B Core gzip impact**, keeping it **opt-in** (NOT added to `standardPreset`).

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
- [ ] All acceptance criteria verified
- [ ] Typecheck passes (`npm run typecheck`)
- [ ] Full test suite passes (`npx vitest run --no-color`)
- [ ] Bundle size check passes (`npm run size:check`)
- [ ] Security invariants verified (`security.test.ts` + `html-obfuscation.test.ts`)
- [ ] Fresh `/verify-simon` subagent returned `PASS`
