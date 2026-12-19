# Retrospective: Recent TinyMarkdown Tickets (`#53`, `#59`, `#61`, `#63`, `#64`) & Bundle Optimization (`115b8c5`)

- **Date:** 2026-12-17
- **Scope:** Tickets `#53`, `#59`, `#61`, `#63`, `#64`; 4-batch bundle-size optimization pass (`115b8c5`, `5cfa37e`, `.scratch/tinymarkdown/research/bundle-optimization-and-micromark.md`); recent `git log -n 20`; and `.agents/overseer/friction.md`.
- **Evidence Mode:** Artifact-based retrospective (no Antigravity `transcript.jsonl` present in this subagent harness; grounded in git history, ticket `## Changes made` / `## Verification brake` / `## Code improvement opportunities` / `## Overseer note` logs, and research docs).

---

## Executive Summary & Action Steps

Across Tickets `#59`–`#64`, `#53`, and optimization pass `115b8c5`, TinyMarkdown reached pre-v1.0 readiness: **92.5% CommonMark 0.31.2 (`603/652`)**, **`fullSafe` 75.2% (`490/652`)**, **14/14 red-team security findings remediated** (`2,263` tests, `99.58%` line / `100%` function coverage), **clean dual ESM/CJS `.d.ts`/`.d.cts` rollups**, and a **`-4.24 KB` (`-16.3%`) Full Library gzip reduction** (`25.38 KB` → `21.24 KB`, Core Engine `912 bytes`).

The biggest process win was **fresh `/verify-simon` brakes and 4-way parallel specialist Red Team auditing**, which caught genuine Critical/High bugs before v1.0. The biggest friction sources were: (1) a known HTML-tag-skipping gap parked in `friction.md` later becoming Critical XSS (`RT-01`), (2) O(N²)/recursion bugs and `WeakMap<IRTuple>` edge cases surfacing during verification instead of implementation (`#59` required 3 verification passes; `#53` found 5 more DoS/stack bugs), (3) tight `< 50ms` timing assertions flaking under V8 coverage (`071079e`), and (4) repeated manual stats/docs syncs across 4 commits (`563dae2`, `8ce34a9`, `071079e`, `5cfa37e`).

### Highest-Impact Action Steps
1. **[Agent — Code/Tooling] Single-source docs/website stats & fix test-file glob drift**: Derive `demo/showcase.ts` `MODULE_META` presets from `src/presets/index.ts`, share `formatSize()`, align `scripts/dump-docs-stats.mjs` test-file glob (`34` vs Vitest's `35`), and add a `npm run docs:check` drift check so `README.md`, `index.html`, and `docs/PRESETS.md` stop requiring manual multi-file sync commits.
2. **[Agent — Tests] Standardize ReDoS/complexity test budgets for coverage mode**: Set timing ceilings to `>= 150ms` (or relative scaling ratios) and verify any new performance test under `npm run test:coverage` before handoff so V8 instrumentation never flakes `main` (as in `071079e`).
3. **[Agent — Process/Overseer] Enforce Security-Boundary Triage on `friction.md` & refresh it each wave**: Immediately promote any backlog note touching HTML tag/attribute boundaries, URL validation, or sentinel stashing to a security ticket (preventing a repeat of `RT-01`), and update `.agents/overseer/friction.md` at wave close (currently stale since `#38`).
4. **[Agent — Small Pre-v1.0 Cleanup Batch] Clear queued low-risk debt**: Remove unused `vite-plugin-dts` devDependency (`#64`), add fail-fast guards to `scripts/bundle-dts.ts` (`#64`), align `docs/SECURITY.md` `SEC-14` prose (`#53`), and batch-clean merged branches/worktrees (`agent/t53-red-team-fixes`, `agent/bundle-optimization`, `.old-wt-merged`, `.redteam-scratch`).
5. **[Human/CEO — Skill Updates] Apply 4 targeted skill refinements** (listed in **Skills & Overseer Workflow** below) to `implement-simon`, `verify-simon`, `overseer`, and `retro-simon`.

---

## 1. Security & Pipeline Safety (Highest Impact)

### What went well
- **4-way parallel specialist Red Team audit (`#53`) worked exceptionally well**: Splitting the audit across (1) Chromium DOM/mXSS (`242` cross-library payloads / `1,894` checks), (2) 6-phase pipeline chaining & sentinels, (3) URL/`htmlWhitelist` differentials, and (4) ReDoS/stack-overflow/10k-doc fuzzing uncovered **14 real defects** (`RT-01`–`RT-14`, 2 Critical, 4 High) that standard unit tests missed.
- **Permanent regression lock-in**: All 14 findings were turned into `395` permanent tests (`src/tests/cross-library-security.test.ts` + `src/tests/url-and-whitelist-audit.test.ts`) and `SEC-13`–`SEC-22` in `docs/SECURITY.md`.
- **Clean `Review: gate` escalation**: Ticket `#53` cleanly surfaced the two deliberate security-default hardenings (`id`/`class` opt-in in `htmlWhitelist`; rejecting protocol-relative/backslash-authority URLs in `isSafeUrl`) in `## Overseer note` for explicit CEO `"Approved"` before merging (`61f6cde`).

### What failed / caused rework
- **Known security-adjacent gap sat in `friction.md` until weaponized (`RT-01`)**: `.agents/overseer/friction.md` (line 20, from the earlier `regexExceptWhen.js` audit) explicitly noted that `bold.ts`, `italics.ts`, and `footnotes.ts` did not skip Phase-5 `<a>`/`<img>` tags — and parked it as an optional refactor. In `#53`, that exact gap combined with unstashed Phase-5 `autolink` `href` attributes to produce **Critical XSS `RT-01`**.
  - **Fix**: Never park HTML-boundary, attribute-escaping, or sentinel-isolation gaps as "optional refactors." Triage them immediately as security tickets.
- **Core regex backtracking (`RT-02`) and recursion depth (`RT-05`) slipped past normal reviews**: `src/engine.ts:104` had `/^(\s*\n)+|(\n\s*)+$/g` (`2,453 ms` on 30 bytes), and `parseBlockquotesInto()` — just refactored in `#59` — threw `RangeError: Maximum call stack size exceeded` at ~2,650 nested `> ` prefixes.

---

## 2. Verification & Testing

### What went well
- **Fresh `/verify-simon` brakes caught real bugs before merge**:
  - **Ticket `#59`** needed **3 passes** (`c_832c835b74fbd525` FAIL → `c_8385fea6ea7288a4` FAIL → `c_b593733e3272f130` PASS). Pass 1 caught an O(N²) backward scan in `headings.ts`, an O(D³) nested-blockquote scan in `blockquotes.ts`, and a string-key collision in `BQ_LAZY_LINES_KEY`. Pass 2 caught two subtle `WeakMap<IRTuple>` reference-drop edge cases (`> a > b\n===` and split post-nested paragraphs). Catching all 5 before `main` saved painful post-merge debugging.
  - **Tickets `#53`, `#61`, `#63`, `#64`** all passed fresh `/verify-simon` on Pass 1 with real browser DOM checks (`demo/tests/ui.test.ts`), consumer `tsc --noEmit` matrix tests (`bundler`, `node16` ESM, `node16` CJS), and read-only `npm run size:check`.

### What failed / caused rework
- **3-pass verification churn in `#59`**: Complexity and cross-phase IR-identity bugs were found *at verification time* instead of during implementation.
- **Coverage-mode timing flakes (`071079e`)**: Tight `< 50ms` ReDoS assertions added in `#53` (`src/tests/cross-library-security.test.ts`) passed under `npx vitest run` but flaked under `npm run test:coverage` due to V8 instrumentation overhead, forcing follow-up commit `071079e` to relax them to `< 150ms`.
- **Minor test-name drift**: `#53` logged `[AUD-01]`–`[AUD-08]` vs `[RT-01]`–`[RT-14]` naming mismatch in `url-and-whitelist-audit.test.ts`.

---

## 3. Tooling, Build & Stats Sync Automation

### What went well
- **Zero-dependency declaration bundler (`#64`)**: Replacing silently-broken `vite-plugin-dts` v5 with `scripts/bundle-dts.ts` (using the installed `typescript` compiler API) produced clean `dist/index.d.ts`, `dist/index.d.cts`, `dist/presets.d.ts`, and `dist/presets.d.cts` with zero leaked internal types and cut `vite build` from `~1.55s` → `~270ms`.
- **Read-only `npm run size:check` discipline**: Kept parallel worktrees (`#59`, `#61`, `#63`, `#64`) completely free of merge conflicts on `demo/build-stats.json` and `tests/conformance/baseline.json`.
- **Structured 4-batch bundle optimization (`115b8c5`)**: Combining base-36 delta encoding in `htmlEntities.ts` (`-3,308 B`), tuple-based internal structures (`DelimNode`, `WorkItem`, footnote state), and shared helpers cut `-4.24 KB` gzip across 28 files (`+955 / -1,784` lines) with zero regressions and `+3` `fullSafe` conformance gains.

### What failed / caused rework
- **Repeated manual stats/docs sync churn**: Four separate commits in the last 20 (`563dae2`, `8ce34a9`, `071079e`, `5cfa37e`) manually refreshed `README.md`, `index.html`, `demo/build-stats.json`, and `tests/conformance/baseline.json`. Meanwhile, `docs/PRESETS.md` still drifted behind `#53`/`115b8c5`, `demo/showcase.ts` duplicates `MODULE_META` and `formatSize()`, and `scripts/dump-docs-stats.mjs` counts `34` test files vs Vitest's `35`.
- **Silent third-party plugin failure (`#62`/`#64`)**: `vite-plugin-dts` v5 silently ignored `rollupTypes: true` (renamed to `bundleTypes` + requiring `@microsoft/api-extractor`) without throwing an error, leaving 30 broken `.d.ts` files until a dedicated DX audit (`#62`) ran consumer `tsc --noEmit` checks. `vite-plugin-dts` also remains an unused devDependency in `package.json`.

---

## 4. Documentation & Release Readiness

### What went well
- **Crisp, verified runbooks (`#63`)**: `docs/RELEASE.md` and `CHANGELOG.md` were cross-checked line-by-line against `package.json` scripts and `docs/deploy-pages.yml` and passed `/verify-simon` on Pass 1.
- **Consistent public size formatting (`#61`)**: Enforcing `bytes` (`<= 1,536 B`) vs `KB` (`> 1.5 KB`) and removing internal JSON file-path mentions from `index.html` immediately improved public copy clarity.
- **Grounded `micromark` architecture research (`bundle-optimization-and-micromark.md`)**: Prevented a counterproductive state-machine rewrite by proving isolated module state machines would *increase* gzip size (`+120` to `+700 B` per module).

### What failed / caused rework
- **Minor doc drift across fast waves**: `#53` left `docs/SECURITY.md` `SEC-14` prose slightly out of sync with the implemented backwards trim loop in `engine.ts`, and `docs/PRESETS.md` tree-shaken preset numbers still need a post-`115b8c5` pass.

---

## 5. Skills, Overseer Workflow & Repo Hygiene

### What went well
- **Isolated worktrees + `Review: batch` / `Review: gate` tiers**: Kept parallel waves (`#61`, `#63`, `#64`, `#59`) conflict-free with clean per-ticket git history (no squashing onto `main`).
- **Consistent ticket audit sections**: Every ticket (`#53`, `#59`, `#61`, `#63`, `#64`) preserved `## Changes made`, `## Verification brake`, and `## Code improvement opportunities`, making this retrospective fast and auditable.

### What failed / caused rework
- **Stale `.agents/overseer/friction.md`**: Has not been updated since Ticket `#38`, missing all learnings from `#53`–`#64` and `115b8c5`.
- **Deferred cleanup backlog**: Merged branches (`agent/t53-red-team-fixes`, `agent/bundle-optimization`) and scratch/worktree directories (`.old-wt-merged`, `.redteam-scratch`, `regexExceptWhen-audit`) accumulate under `/home/spark/work/`.

### Suggested Skill Updates (for CEO / Parent Overseer Review)
- `implement-simon`: Add a pre-handoff **Complexity, Recursion & Coverage-Timing Gate** (audit new regexes for overlapping quantifiers like `(\s*\n)+`, use iterative stacks for arbitrarily nested constructs, and verify timing assertions under `npm run test:coverage` with `>= 150ms` or scaling-ratio bounds) — prevents `#59`'s 3-pass rework, `#53` `RT-05` stack overflow, and `071079e`'s coverage timing flake.
- `verify-simon`: Add conditional checks to (1) run `npm run test:coverage` whenever performance timing tests are added/modified, and (2) verify built `dist/` declarations via isolated consumer `tsc --noEmit` (`bundler` + `node16` ESM/CJS) whenever `package.json`, `vite.config.ts`, or `tsconfig.json` changes — catches silent build-tool regressions (`vite-plugin-dts` v5 in `#62`/`#64`) and coverage timing flakes (`071079e`) before merge.
- `overseer`: Add a **Security-Boundary Triage Rule** requiring any `friction.md` or `## Code improvement opportunities` item touching HTML/tag/attribute boundaries, URL validation, or sentinel stashing to be promoted immediately to a security ticket, plus a mandatory wave-end `friction.md` refresh — prevents a known gap from turning into a Critical XSS (`RT-01`) and stops `friction.md` from going stale past `#38`.
- `retro-simon`: Add an explicit **Artifact-Only / Subagent Mode** clause under `## ⚠️ Mandatory Prerequisite` clarifying that when invoked in a scoped repo-artifact retro without an Antigravity `transcript.jsonl`, citing commit SHAs, ticket audit sections, and verification subagent IDs satisfies full-timeline evidence requirements — removes harness friction in cloud subagent runs.
