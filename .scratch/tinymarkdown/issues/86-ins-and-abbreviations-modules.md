# 86 — Opt-in `ins` (`++inserted++`) & `abbreviations` (`*[HTML]: ...`) Modules (`v1.1`)

- **Type:** feat
- **Status:** ready
- **Target:** v1.1
- **Review:** auto

## Executive Summary + Action Steps

**Goal:** Implement the final two opt-in `markdown-it` demo syntax extensions as lightweight, zero-dependency, XSS-safe TinyMarkdown `v1.1` modules: `ins` and `abbreviations`.

**Action Steps:**
1. **`src/modules/ins.ts`:** Inline `++Inserted text++` → `<ins>Inserted text</ins>` (mirrors `mark.ts` `==highlight==`, ~`170 bytes` gzipped, respects backslash escapes, code spans, and HTML escaping; no empty `++++` or leading/trailing whitespace inside delimiters).
2. **`src/modules/abbreviations.ts`:** MultiMarkdown/markdown-it `*[HTML]: Hyper Text Markup Language` definitions stripped in block phase and applied as `<abbr title="Hyper Text Markup Language">HTML</abbr>` on whole-word matches in inline/render phase — safely escaping `title` via `escapeAttr()`, never replacing inside HTML tags, attributes, code spans, or sentinel stashes, linear O(N) scanning, no regex injection from arbitrary abbreviation keys!
3. Export both from `src/index.ts`, register both in `demo/modules-registry.ts` (friendly names, descriptions, presets), and add comprehensive unit + XSS + O(N) ReDoS tests in `src/modules/tests/ins.test.ts` and `src/modules/tests/abbreviations.test.ts`.

## Acceptance Criteria
- [ ] `ins` and `abbreviations` implemented with mandatory Module Syntax JSDoc (`Supported syntax` + `Not supported`).
- [ ] Exported from `src/index.ts` and registered cleanly in `demo/modules-registry.ts`.
- [ ] Full unit, XSS/escaping, and O(N) ReDoS tests pass; `npm run typecheck`, `npx vitest run --no-color`, and `npm run size:check` pass (Core `<= 1,024 bytes`).

## Verification brake
- [ ] Fresh `/verify-simon` subagent returns `PASS`

## Completion checklist (do not skip)
- [ ] Implementation complete and tested
- [ ] `/verify-simon` PASS recorded
- [ ] Merged to `v1.1`
