# Ticket #129: Pre-v2.0.0 Delta Security Hardening (`VULN-014` + Defense-in-Depth)

- **Track:** `tinymarkdown`
- **Status:** `ready`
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
- [ ] `src/modules/lists.ts` same-line nested marker loop runs in linear $O(N)$ time (2x scaling `< 2.5x` on repeated `- ` prefixes) with zero CommonMark conformance regressions (`622/652` modular, `652/652` spec).
- [ ] `src/internal/commonmark/render.ts` strips `\u001A` defensively inside `stashText` + regression test.
- [ ] `docs/.vitepress/theme/components/example-engine.ts` flags `commonmarkSpec` with `allowAnyScheme: true` as unsafe/sandboxed + regression test.
- [ ] `.github/workflows/deploy-pages.yml` scopes `pages: write` and `id-token: write` to the `deploy` job only.
- [ ] `npm audit fix` resolves the `ws` advisory cleanly without breaking builds or tests.
- [ ] `docs/SECURITY.md` records `SEC-27`, and `npm run typecheck`, `npm run build:site`, `npm run docs:check`, `npm test`, `npm run size:check` (Core `<= 1,024 B`, Streaming `<= 1,024 B`), and `npm pack --dry-run` all pass.

## Completion checklist (do not skip)
- [ ] All acceptance criteria verified against real commands and built output
- [ ] Fresh `/verify-simon` `PASS` recorded in `## Verification brake`
- [ ] Ticket status updated and committed
