# Ticket #51: Backfill Supported / Not Supported Syntax Docs Across All Modules

- **Status:** ready
- **Type:** docs
- **Priority:** medium
- **Review:** batch
- **Created:** 2026-12-16

## Executive Summary & Action Steps
Per the new mandatory **Module Syntax Documentation Rule** in `AGENTS.md`, every Markdown syntax module in `src/modules/*.ts` must clearly document (with concrete examples) both **Supported syntax** and **Not supported** edge cases — pointing users to the separate module that handles any split-out syntax (e.g., `bold`/`italics` → `emphasis`, `links`/`images` → `referenceLinks`, `tables` → `headerlessTables`, `codeBlocks` → `indentedCodeBlocks`, `htmlWhitelist` → `htmlUnrestricted`).

**Action Steps:**
1. Audit every `src/modules/*.ts` file (after Wave 2 modules land) and add/standardize concise `Supported syntax:` and `Not supported:` JSDoc lists with concrete examples and cross-module pointers.
2. Verify zero runtime/bundle-size impact (`npm run size:check`) and 100% test pass (`npm run typecheck`, `npx vitest run --no-color`).

## Scope & Acceptance Criteria
1. Every module in `src/modules/*.ts` has clear **Supported syntax** examples and **Not supported** notes (with cross-module pointers wherever another TinyMarkdown module covers the missing syntax) in its exported plugin JSDoc.
2. Zero behavior changes, zero Core/Presets/Full bundle size changes (`npm run size:check`).
3. `npm run typecheck` and `npx vitest run --no-color` pass 100%.

## Completion checklist (do not skip)
- [ ] All acceptance criteria verified
- [ ] Typecheck passes (`npm run typecheck`)
- [ ] Full test suite passes (`npx vitest run --no-color`)
- [ ] Bundle size check passes (`npm run size:check`)
- [ ] Fresh `/verify-simon` subagent returned `PASS`
