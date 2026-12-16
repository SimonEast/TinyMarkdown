# Ticket #42: Opt-in `strikethrough` Module (GFM `~~text~~`)

- **Status:** ready-for-review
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
- [x] All acceptance criteria verified
- [x] Typecheck passes (`npm run typecheck`)
- [x] Full test suite passes (`npx vitest run --no-color`)
- [x] Bundle size check passes (`npm run size:check`)
- [x] Security invariants verified (`security.test.ts` + `html-obfuscation.test.ts` + ReDoS check)
- [x] Fresh `/verify-simon` subagent returned `PASS`

## Changes made 2026-12-16
- Added opt-in GFM strikethrough plugin in `src/modules/strikethrough.ts` (Phase 5 `inline`, priority `69`, right after `images`/`links` and before `bold`/`autolink`/`italics`; standalone bundle `185 B` minified / `174 B` gzip; `0 B` Core gzip impact).
  - Uses a disjoint, linear-time regex `/(<[^<>]+>)|(?<!~)~~(?!~|\s)((?:[^~]|~(?!~))*?[^\s~])~~(?!~)/g` that skips existing HTML tags/attributes verbatim, rejects space-padded (`~~ foo ~~`) and 3+ tilde (`~~~`, `~~~~`) runs, allows inner single tildes (`~~a~b~~`), and preserves Phase-3 stashed sentinels (`\u001A<id>\u001A`).
- Exported `strikethrough` from `src/index.ts` while keeping it out of `standardPreset`.
- Registered `strikethrough: 'Strikethrough'` in `demo/modules-registry.ts` and updated `demo/tests/modules-registry.test.ts` and `demo/tests/app-check.test.ts` to include the 20th module (`#39` had not yet merged to `main` in this worktree).
- Added 45 unit, composition, opt-in, XSS/sentinel isolation, reverse-registration-order, and 2,000-char ReDoS tests in `src/modules/tests/strikethrough.test.ts`.
- Verified `npm run typecheck`, `npx vitest run --no-color` (24 files / 941 tests passing), and `npm run size:check` (Core `730 B`, Full `6339 B`, Presets `3124 B` gzip; `demo/build-stats.json` untouched).

## Steps to verify
1. Run `npm run dev` and open the interactive demo playground.
2. Confirm **Strikethrough** appears in the Modules dropdown and is **off** by default in the Standard preset (`~~text~~` renders literally until enabled).
3. Enable **Strikethrough** and test happy paths: `~~deleted~~`, `~~hello world~~`, `~~a~b~~`, `~~**bold**~~`, `**~~bold~~**`, `~~[link](https://example.com)~~`, `[~~deleted~~](https://example.com)`, and `` ~~`code`~~ ``.
4. Test rejected / edge cases: `~~ foo ~~`, `~~foo ~~`, `~~~~`, `~~~foo~~~`, `~single~`, `` `~~code~~` ``, and `[link](https://example.com/~~keep~~)` (verify URL is not corrupted).
5. Test XSS payload: `~~<script>alert(1)</script>~~` renders escaped `<del>&lt;script&gt;alert(1)&lt;/script&gt;</del>` with no script execution.

## Verification brake
*(Pending fresh `/verify-simon` subagent — handed back to parent Overseer because subagent spawning is unavailable in this subagent runtime.)*

## Code improvement opportunities
- Once Ticket `#39` merges to `main`, rebase/resolve `demo/tests/modules-registry.test.ts` and `demo/tests/app-check.test.ts` so they use the dynamic discovery assertions instead of the 20-module static list.
- Refresh `demo/build-stats.json` via `npm run size` on `main` after merge so the demo dropdown displays the `174 B` gzip badge for `strikethrough`.


### Verification Result (2026-12-16)
- **Verdict:** PASS (fresh `/verify-simon` subagent `c_39ff61da538a8590`; 24/24 test files, 941/941 tests; Core 730 B gzip, standalone `strikethrough` 174 B gzip; worst-case ReDoS 0.16 ms).
