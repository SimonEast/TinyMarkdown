# Ticket #49: Opt-in `htmlEntities` Module (CommonMark §2.5 Named & Numeric Entities)

- **Status:** open
- **Type:** feat
- **Priority:** low
- **Review:** batch
- **Created:** 2026-12-16

## Executive Summary & Action Steps
Full HTML5 named entity decoding (~2,100 entities) adds significant bundle weight for minimal client-side benefit (browsers already decode HTML entities in rendered HTML; only URL destinations, titles, and code-fence info strings are affected). Per CEO direction, TinyMarkdown will **not** bundle HTML5 entity decoding by default, and tracks it here as a low-priority opt-in module idea.

**Action Steps (when prioritized):**
1. Evaluate a lightweight numeric-only (`&#123;`, `&#x1F600;`) + top-30 common named entities mode vs. full HTML5 table as a strictly opt-in tree-shakable module (`src/modules/htmlEntities.ts`).
2. Ensure decoded characters in URLs/attributes are re-validated through `isSafeUrl()` and `escapeHtml()` (never weakening `docs/SECURITY.md` Invariants #1 and #3).
3. Keep 0 B impact on Core Engine and `standardPreset`.

## Completion checklist (do not skip)
- [ ] All acceptance criteria verified
- [ ] Typecheck passes (`npm run typecheck`)
- [ ] Full test suite passes (`npx vitest run --no-color`)
- [ ] Bundle size check passes (`npm run size:check`)
- [ ] Security invariants verified (`security.test.ts` + `html-obfuscation.test.ts`)
- [ ] Fresh `/verify-simon` subagent returned `PASS`
