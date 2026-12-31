# Ticket #129: Pre-v2.0.0 Delta Security Hardening (`VULN-014` + Defense-in-Depth)

- **Track:** `tinymarkdown`
- **Status:** `resolved`
- **Priority:** `high`
- **Type:** `security`
- **Review:** `auto`
- **Source Audit:** `../.agents/security-audits/tinymarkdown/2027-01-01-v2-delta-audit.md`

## Executive Summary + Action Steps
- **Goal:** Fix the single confirmed Medium CPU DoS regression (`VULN-014`) and 3 defense-in-depth hardening items (`CAND-A-01`, `C-01`, `C-02`) plus dev-only `ws` advisory (`D-02`) surfaced by the pre-`v2.0.0` delta security audit (`v1.2.1..ad7ae8f`).
- **Action Steps:**
  1. **`VULN-014` (`src/modules/lists.ts:431-469`):** Eliminate $O(N^2)$ `line.slice(restStart)` + `HR_REST_REGEX.test(rest)` inside the same-line nested list marker `while (true)` loop. Precompute trailing HR-eligibility once per line from the right so each loop iteration checks thematic breaks in $O(1)$ with zero substring allocations, and only call `line.slice(restStart)` on terminal branches (ATX heading or final leaf item text). Preserve 100% CommonMark parity (including `- * * *` and `- - - -`). Add a permanent $O(N)$ scaling + parity regression test in `src/modules/tests/lists.test.ts`.
  2. **`CAND-A-01` (`src/internal/commonmark/render.ts:61-73`):** Defensively strip `\u001A` inside `stashText` (e.g., include `\u001A` in `TEXT_STASH_REGEX` and map it to `''`) so even a custom `ENTITY_DECODER_KEY` provider that omits `0x1A` stripping cannot inject forged sentinels. Add a unit test in `src/modules/tests/commonmarkSpec.test.ts`.
  3. **`C-01` (`docs/.vitepress/theme/components/example-engine.ts:76-91`):** Update `isUnsafeRawHtmlConfig()` to also return `true` when `commonmarkSpec` options set `allowAnyScheme === true` (alongside `allowRawHtml === true`). Add a unit test in `docs/.vitepress/theme/components/example-engine.test.ts`.
  4. **`C-02` (`.github/workflows/deploy-pages.yml:27-30`):** Keep top-level `permissions: { contents: read }` and move `pages: write` and `id-token: write` onto the `deploy` job only.
  5. **`D-02` (`package-lock.json`):** Run `npm audit fix` (without `--force`) to resolve the dev-only `ws` advisory cleanly.
  6. Update `docs/SECURITY.md` with a concise sanitized `SEC-27` entry covering the `lists.ts` $O(N)$ same-line nested marker hardening.
  7. Run `npm run typecheck`, `npm run build:site`, `npm run docs:check`, `npm test`, `npm run size:check`, and `npm pack --dry-run`.

## Acceptance Criteria
- [x] `src/modules/lists.ts` same-line nested marker loop runs in linear $O(N)$ time (2x scaling `< 2.5x` on repeated `- ` prefixes) with zero CommonMark conformance regressions (`622/652` modular, `652/652` spec).
- [x] `src/internal/commonmark/render.ts` strips `\u001A` defensively inside `stashText` + regression test.
- [x] `docs/.vitepress/theme/components/example-engine.ts` flags `commonmarkSpec` with `allowAnyScheme: true` as unsafe/sandboxed + regression test.
- [x] `.github/workflows/deploy-pages.yml` scopes `pages: write` and `id-token: write` to the `deploy` job only.
- [x] `npm audit fix` resolves the `ws` advisory cleanly without breaking builds or tests.
- [x] `docs/SECURITY.md` records `SEC-27`, and `npm run typecheck`, `npm run build:site`, `npm run docs:check`, `npm test`, `npm run size:check` (Core `<= 1,024 B`, Streaming `<= 1,024 B`), and `npm pack --dry-run` all pass.

## Changes made [2027-01-01]
- **Model:** unknown
- **Why:** Remediate pre-`v2.0.0` delta security audit findings (`VULN-014`, `CAND-A-01`, `C-01`, `C-02`, `D-02`) with regression tests and `SEC-27` documentation.
- **Special things to note:**
  - Removed the now-unused `HR_REST_REGEX` constant from `src/modules/lists.ts` after replacing it with the right-to-left precomputed HR check (`hrChar`, `hrRunStart`, `hrThirdLast`).
  - `npm audit fix --package-lock-only` bumped dev-only `ws` from `8.23.2` to `8.23.4`; the remaining 3 `npm audit` entries are the upstream dev-only `vitepress -> vite -> esbuild` chain with `No fix available`.
  - Per the Verification Handoff Rule, status remains `claimed` and no commit was created; ready for fresh `/verify-simon`.
- **Change outline:**
  - `src/modules/lists.ts` — Replaced per-iteration `line.slice(restStart)` + `HR_REST_REGEX.test(rest)` inside the same-line nested list marker loop with an O(1) trailing HR-eligibility check precomputed once per line from the right; sliced only on ATX heading or leaf item branches.
  - `src/modules/tests/lists.test.ts` — Added `10,000` repeated `- ` timing case, HR parity assertions (`- * * *`, `- - - -`, `- _ _ _   `, `- - - - x`, `- * *`), and 20k-vs-10k linear scaling assertion.
  - `src/internal/commonmark/render.ts` — Added `\u001A` to `TEXT_STASH_REGEX` and mapped it to `''` inside `stashText()`.
  - `src/modules/tests/commonmarkSpec.test.ts` — Added `CAND-A-01` test with a custom `ENTITY_DECODER_KEY` provider emitting unstripped `\u001A`.
  - `docs/.vitepress/theme/components/example-engine.ts` — Extended `isUnsafeRawHtmlConfig()` to return `true` when `commonmarkSpec` options set `allowAnyScheme === true`.
  - `docs/.vitepress/theme/components/example-engine.test.ts` — Added `allowAnyScheme: false` and `allowAnyScheme: true` cases to `isUnsafeRawHtmlConfig` matrix.
  - `.github/workflows/deploy-pages.yml` — Kept top-level `permissions: { contents: read }` and moved `pages: write` / `id-token: write` to the `deploy` job.
  - `package-lock.json` — Updated dev-only `ws` from `8.23.2` to `8.23.4` via `npm audit fix --package-lock-only`.
  - `docs/SECURITY.md` — Added `SEC-27` audit log entry.

## Steps to verify
1. Run `npm run typecheck`, `npx vitest run --no-color`, and `npm run conformance` — confirm zero type errors, all `4,050` tests pass, and CommonMark baselines show `0` delta (`622/652` `fullCommonMark`, `652/652` `commonmarkSpecFull`).
2. Run `npm run build:site && npm run docs:check` — confirm Vite + VitePress build cleanly and `60/60` exports / `25` pages pass.
3. Run `npm run size:check && npm pack --dry-run` — confirm Core Engine `<= 1024 B` (`982 B`), Streaming `<= 1024 B` (`1008 B`), and `tinymkdown-1.2.1.tgz` packages cleanly.
4. Edge cases checked:
   - `lists.ts`: `- * * *`, `- - - -`, `- _ _ _   ` emit `<li><hr></li>`; `- - - - x` and `- * *` remain nested lists; `'- '.repeat(20000) + 'deep'` scales linearly.
   - `commonmark/render.ts`: custom `ENTITY_DECODER_KEY` provider returning `\u001A` cannot inject sentinels (`<p>a0b</p>`).
   - `example-engine.ts`: `commonmarkSpec` with `allowAnyScheme: true` triggers `isUnsafeRawHtml: true` and sandbox warning.
   - `deploy-pages.yml`: `build` job only inherits `contents: read`; `deploy` job holds `pages: write` and `id-token: write`.

## Verification brake
- **2027-01-01 — Fresh `/verify-simon` (`PASS`)**: Subagent ID `c_4585e47bbb0e94aa` (Model: `unknown`) independently audited `b3c804a..HEAD` (`10` files, `+149 / -18`), verified exact CommonMark equivalence and $O(N)$ scaling of the right-to-left HR precomputation in `src/modules/lists.ts`, verified `\u001A` stripping in `src/internal/commonmark/render.ts`, `allowAnyScheme` check in `example-engine.ts`, least-privilege `deploy-pages.yml` permissions, `ws@8.23.4` lockfile bump, and `SEC-27` in `docs/SECURITY.md`. All checks passed: `npm run typecheck`, `npx vitest run --no-color` (`63/63` files, `4,050/4,050` tests), `npm run conformance` (`0` delta; `622/652` modular, `652/652` spec), `npm run build:site`, `npm run docs:check` (`60/60` exports, `25` pages), `npm run size:check` (Core `982 B`, Streaming `1,008 B`), and `npm pack --dry-run` (`30` files).

## Code improvement opportunities
- `src/modules/lists.ts`: Consider extracting the right-to-left trailing HR check into a tiny module-level helper (`findTrailingHrRun(line, minIndex)`) if the same-line marker loop grows further.
- Upstream dev dependency: Track `vitepress` v2 upgrade (when ready) to clear the remaining `vitepress -> vite -> esbuild` moderate dev-only advisory chain.
- `.github/workflows/deploy-pages.yml`: Glance at the next `Deploy GitHub Pages` run on `main` to confirm `actions/configure-pages@v5` succeeds in `build` with `contents: read` only (some repo configs request `pages: read`).

## Completion checklist (do not skip)
- [x] All acceptance criteria verified against real commands and built output
- [x] Fresh `/verify-simon` `PASS` recorded in `## Verification brake`
- [x] Ticket status updated and committed
