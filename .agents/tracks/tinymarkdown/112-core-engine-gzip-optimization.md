# Ticket #112: Readable Core Engine Gzip Size Optimization

- **Track:** `tinymarkdown`
- **Type:** `refactor`
- **Status:** `resolved`
- **Review:** `auto` (CEO explicitly requested a readable, non-cryptic optimization pass on `src/engine.ts` to reclaim gzip headroom under `1,024 bytes`)

## Executive Summary & Action Steps
- **Goal:** Reclaim Core Engine gzipped headroom (currently `1,016 bytes` / `1,024 bytes`, only `8 bytes` free after `#111`) using clean, readable, maintainable simplifications in `src/engine.ts` — zero cryptic code-golfing, zero behaviour changes, and zero security regressions.
- **Action Steps:**
  1. Benchmark and apply readable simplifications in `src/engine.ts` (keeping only changes that genuinely reduce minified+gzipped size while keeping code clear and well-commented).
  2. Verify zero behavioural changes across the full test suite (`npm run typecheck`, `npx vitest run --no-color`, `npm run build`, `npm run size:check`, `node tests/conformance/run.mjs`).
  3. Record exact before/after raw & gzipped byte counts in the ticket.

## Candidate Readable Optimizations to Evaluate (Keep Only What Clearly Helps)
1. **Extract a shared hook-runner helper (`run`)** to replace the 4 identical `for (const hook of ...) val = hook.transform(val, context)` loops (`blockHooks`, `preInlineHooks`, `postInlineHooks`, `renderHooks`):
   - `const run = <T>(hooks: { transform: (v: T, c: ParseContext) => T }[], val: T): T => hooks.reduce((v, h) => h.transform(v, context), val);`
2. **Extract a shared `makeResult(html, ir)` helper** to eliminate the duplicate `{ html, toString, ir }` object literal on empty vs. non-empty inputs, and eliminate the duplicate `String(input)` call (`const raw = input ? String(input) : ''; if (!raw.trim()) return makeResult('', []);`).
3. **Remove redundant checks:**
   - `if (end < normalized.length) normalized = normalized.slice(0, end)` → `normalized = normalized.slice(0, end)` (keep the linear $O(N)$ backward loop intact — do NOT replace with a regex that could ReDoS!).
   - `if (x.length && x.every(isHook))` → `if (x.every(isHook))` (for `[]`, `.filter(...).concat([])` is a safe no-op).
   - `stashList.length > 0` → `stashList.length` and `Number(idx)` → `+idx`.
   - `[...flattened, BACKSLASH_ESCAPE_HOOK].sort(...)` → `flattened.push(BACKSLASH_ESCAPE_HOOK); flattened.sort(...)`.
4. **Simplify `serializeIR` & `BACKSLASH_ESCAPE_HOOK`:**
   - `escapeAttr(escapeHtml(ch))` instead of `ch === '"' ? '&quot;' : escapeHtml(ch)` (eliminates duplicate `'&quot;'` literal; identical behaviour on ASCII punctuation).
   - Combine the duplicate `` `<${tag}${attrStr}>` `` return paths in `serializeIR`:
     `if (tag[0] === '/') return \`<${tag}>\`;`
     `return \`<${tag}${attrStr}>${content === undefined ? '' : \`${content}</${tag}>\`}\`;`
5. **Preserve readability & invariants:**
   - Do NOT shorten descriptive variable names (Terser already mangles all local identifiers to 1 letter).
   - Do NOT hoist single-use string literals (`'object'`, `'function'`) into constants (adds overhead without gzip wins).
   - Keep `isRaw !== undefined ? [tag, text, attrs, isRaw] : [tag, text, attrs]` and `['p', chunk, undefined]` intact unless verified safe against all IR tuple tests.
   - Keep linear $O(N)$ normalization and all security invariants intact.
   - Keep clear comments explaining each phase and branch.

## Changes made [2026-12-31]
- **Model:** unknown
- **Why:** Reclaim Core Engine gzipped headroom under the `1,024 bytes` budget with readable, non-cryptic simplifications in `src/engine.ts` while preserving all security, CommonMark conformance, and linear $O(N)$ normalization invariants.
- **Size Impact (`npm run size:check`):**
  - **Core Engine:** `1,856 B` → **`1,852 B`** minified (`-4 B`); `1,016 B` (`0.99 KB`) → **`974 B` (`0.95 KB`)** min+gzip (**`-42 B`**, leaving **`50 B` headroom** under `1,024 B`).
  - **Full Library:** `139,223 B` → `139,211 B` min (`-12 B`); `50,242 B` → `50,226 B` min+gzip (`-16 B`).
  - **Presets Bundle:** `84,872 B` → `84,860 B` min (`-12 B`); `33,139 B` → `33,121 B` min+gzip (`-18 B`).
- **Individual Benchmark Deltas (measured in isolation against `1,856 B` / `1,016 B` baseline):**
  - `escapeAttr(escapeHtml(ch))` in `BACKSLASH_ESCAPE_HOOK` (biggest win): `-6 B` raw / **`-14 B` gz** (eliminates duplicate `'&quot;'` literal so Terser shares `escapeAttr`).
  - Drop redundant `end < normalized.length` guard: `-14 B` raw / **`-6 B` gz** (linear $O(N)$ backward loop kept intact).
  - `stashList[+idx]` instead of `stashList[Number(idx)]`: `-7 B` raw / **`-6 B` gz**.
  - `tag[0] === '/'` instead of `tag.startsWith('/')`: `-8 B` raw / **`-6 B` gz**.
  - Bucket hooks via `.filter()` after `flattened.push()` + `sort()`: `+44 B` raw / **`-4 B` gz** (and synergizes cleanly in the combined bundle).
  - `makeResult(html, ir)` helper + single `raw = input ? String(input) : ''`: `-1 B` raw / **`-3 B` gz**.
  - Drop redundant `x.length &&` before `x.every(isHook)`: `-10 B` raw / **`-3 B` gz** (`.filter(...).concat([])` is a safe no-op for `[]`).
  - `stashList.length` instead of `stashList.length > 0`: `-2 B` raw / **`-2 B` gz**.
  - `flattened.push(BACKSLASH_ESCAPE_HOOK); flattened.sort(...)` instead of spread: `+4 B` raw / **`-2 B` gz**.
- **Special things to note:**
  - Intentionally **omitted** the candidate `run()` hook-runner helper: in isolation it gave `-65 B` raw / `+0 B` gz, and in the combined bundle it *regressed* gzip by `+2 B` (`976 B` vs `974 B`) because Terser/gzip compresses the explicit `for..of` loops better alongside `.filter()`.
  - Intentionally **kept** the 3-line return structure in `serializeIR` (switching only `tag.startsWith('/')` → `tag[0] === '/'`), because combining the template ternary regressed gzip by `+3 B` (`986 B` vs `983 B` in ablation).
  - Empty inputs now pass through `makeResult('', [])`, so empty `ir` is `Object.freeze([])` for consistency with non-empty results.
- **Change outline:**
  - `src/engine.ts`: `BACKSLASH_ESCAPE_HOOK` uses `escapeAttr(escapeHtml(ch))`; `serializeIR` uses `tag[0] === '/'`; `unpack` drops redundant `x.length &&`; hook bucketing uses `flattened.push()` + `sort()` + `.filter()`; `makeResult(html, ir)` helper + single `String(input)` coercion; dropped redundant `end < normalized.length`, `stashList.length > 0`, and `Number(idx)`.

## Steps to verify
1. Run `npm run typecheck && npx vitest run --no-color` — verify all 61 test files (3,961 tests) pass.
2. Run `npm run build && npm run size:check` — verify Core Engine reports `1852 B` min / `974 B (0.95 KB)` min+gzip (`PASS`, `50 B` under `1024 B`).
3. Run `node tests/conformance/run.mjs` — verify `0` baseline delta across all 7 presets.
4. Spot-check edge cases: empty/whitespace/falsy input returns `{ html: () => '', toString: () => '', ir: [] }` (frozen); escaped `\"` inside links/attributes stays `&quot;`; trailing blank lines trim in $O(N)$ without regex backtracking.

## Verification brake
- **2026-12-31 — Fresh `/verify-simon` subagent (`c_34ce2dfd19770160`, Model: `unknown`): `PASS`** on diff `ba5c5bc..694080a`.
  - `npm run typecheck`: PASS (`0` errors)
  - `npx vitest run --no-color`: PASS (`61/61` files, `3,961/3,961` tests, including `18/18` headless UI tests)
  - `npm run build`: PASS
  - `npm run size:check`: PASS (`Core Engine` `1,852 B` min / **`974 B` min+gz**, `-42 B` gz vs `1,016 B` baseline, `50 B` headroom under `1,024 B`; `createMarkdownStream` `1,008 B` min+gz)
  - `node tests/conformance/run.mjs`: PASS (`commonmarkSpecFull` `652/652` = `100.0%`, `0` delta across all 7 presets)
  - Readability, `escapeAttr(escapeHtml(ch))` equivalence, linear $O(N)$ normalization, and empty-array `x.every(isHook)` behaviour verified.

## Code Improvement Opportunities
- Run `npm run size` (without `--check`) in a follow-up or release prep step to refresh `demo/build-stats.json`, and queue website/README stats refresh per `AGENTS.md` once merged (since Core Engine dropped `42 bytes` gz).

## Completion checklist (do not skip)
- [x] Readable optimizations applied to `src/engine.ts` with clear comments preserved
- [x] Exact before/after raw & gzipped sizes measured via `npm run size:check` (Core Engine measurably smaller than `1,016 bytes` gz)
- [x] Full test suite, typecheck, build, and CommonMark conformance pass (`npm run typecheck`, `npx vitest run --no-color`, `npm run build`, `npm run size:check`, `node tests/conformance/run.mjs`)
- [x] Fresh `/verify-simon` subagent `PASS` recorded
