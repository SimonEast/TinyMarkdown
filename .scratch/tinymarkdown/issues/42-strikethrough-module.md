# Ticket #42: Opt-in `strikethrough` Module (GFM `~~text~~`)

- **Status:** ready
- **Type:** task
- **Priority:** medium
- **Review:** batch
- **Created:** 2026-12-16

## Goal
Add a minimal, tree-shakable, opt-in `strikethrough` module implementing GFM strikethrough (`~~text~~` → `<del>text</del>`) with **0 B Core gzip impact**, keeping it **opt-in** (NOT added to `standardPreset`).

## Scope & Acceptance Criteria
1. Create `src/modules/strikethrough.ts`:
   - Matches `~~...~~` (rejecting space-padded `~~ foo ~~` and empty `~~~~` / `~~~` runs, linear-time regex `< 50 ms` on 2,000-char pathological input per `docs/SECURITY.md` Invariant #5).
   - Emits `<del>...</del>` in Phase 5 (`afterEscape`, priority around 65 — alongside `bold`/`italics`).
   - Respects Phase-3 stashed code spans and raw HTML (`\u001A<id>\u001A`) and does not corrupt HTML tags or attributes.
   - Keep bundle size ultra-minimal (target `<= 200 B` standalone gzip).
2. Export `strikethrough` from `src/index.ts` (do **not** add to `standardPreset`).
3. Register `strikethrough` in `demo/modules-registry.ts` (and `demo/app.ts` if needed) so the interactive demo and dynamic module tests pick it up automatically.
4. Add thorough unit + security + ReDoS tests in `src/modules/tests/strikethrough.test.ts` (valid cases, nested with bold/italics/links, code spans ignored, XSS payloads escaped, 2,000-char pathological `~~` ReDoS check).
5. Run `npm run typecheck`, `npx vitest run --no-color`, and `npm run size:check` (do **not** commit `demo/build-stats.json`).

## Completion checklist (do not skip)
- [ ] All acceptance criteria verified
- [ ] Typecheck passes (`npm run typecheck`)
- [ ] Full test suite passes (`npx vitest run --no-color`)
- [ ] Bundle size check passes (`npm run size:check`)
- [ ] Security invariants verified (`security.test.ts` + `html-obfuscation.test.ts` + ReDoS check)
- [ ] Fresh `/verify-simon` subagent returned `PASS`
