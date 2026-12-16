# Issue #34: External Markdown Conformance Test Suites Research & Harness Plan

- **Type:** research
- **Status:** ready-for-review
- **Review:** batch
- **Created:** 2026-12-16

## Executive Summary + Action Steps
Researched importing CommonMark, GFM, `markdown-it`, `marked`, MultiMarkdown-7, and XSS test suites into TinyMarkdown. Importing them as dev-only dependencies/fixtures adds **0 bytes** to production bundles (`package.json` ships only `"files": ["dist"]`) and avoids any `CC-BY-SA-4.0` vs. `ISC` license conflict.

**CommonMark 0.31.2 Baseline Results (652 examples, 26 sections):**
- **`standard`** (`tinyMarkdownStandard`): **211/652 (32.4%)**
- **`fullSafe`** (`standardPreset` + `tables`, `indentedCodeBlocks`, `footnotes`, `headerlessTables`, `htmlWhitelist()`): **218/652 (33.4%)**
- **`fullCommonMark`** (`standardPreset` + `tables`, `indentedCodeBlocks`, `htmlUnrestricted`): **227/652 (34.8%)**

**Top Failing Sections (by failure count in `fullCommonMark`):**
1. **Links**: 20/90 (22.2%, 70 failed)
2. **Emphasis and strong emphasis**: 65/132 (49.2%, 67 failed)
3. **HTML blocks**: 3/44 (6.8%, 41 failed; 0/44 in `standard`)
4. **List items**: 13/48 (27.1%, 35 failed)
5. **Fenced code blocks**: 3/29 (10.3%, 26 failed)
6. **Link reference definitions**: 4/27 (14.8%, 23 failed)
7. **Lists**: 7/26 (26.9%, 19 failed)
8. **Images**: 4/22 (18.2%, 18 failed)

**Action Steps (Phase 1 Implementation):**
1. Add `commonmark-spec@0.31.2` (652 tests, 26 sections) as a `devDependency`.
2. Build a standalone, dev-only conformance runner (`npm run conformance`) under `tests/conformance/` (`normalize-html.mjs`, `profiles.mjs`, `run.mjs`) evaluating 3 TinyMarkdown profiles (`standard`, `fullSafe`, `fullCommonMark`) against CommonMark 0.31.2.
3. Support CLI filtering (`--section="..."`, `--failures-only`, `--profile=...`, `--write-baseline`) and emit a per-section pass/fail summary table plus a tracked `tests/conformance/baseline.json` for v1 gap triage (`fix-v1` | `opt-in` | `security-intentional` | `defer`).
4. Ensure `npm test` remains unaffected (conformance runner is invoked explicitly via `npm run conformance`) and `dist/` bundle size is 0-byte impacted.

## Candidate Suites Evaluated
| Suite | Source / Package | License | Count | Format | Effort | Value |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| CommonMark 0.31.2 | `commonmark-spec@0.31.2` (npm) | CC-BY-SA-4.0 | 652 (26 sections) | JS export (`tests`) | Low | High — primary core parity baseline |
| GFM 0.29 Extensions | `marked` `gfm.0.29.json` + `cmark-gfm/extensions.txt` | CC-BY-SA-4.0 / BSD-2 | 28 + 30 | JSON / `.txt` | Low | High — validates `tables` & GFM opt-ins |
| `markdown-it` Fixtures | `markdown-it/test/fixtures/markdown-it/` | MIT | ~214 (13 XSS, 38 tables) | Dot-delimited `.txt` | Low–Med | High — best Markdown XSS & table edge cases |
| `marked` Specs & ReDoS | `markedjs/marked` `test/specs/` | MIT | 48 ReDoS; 339 `new/` | `.md`/`.html` + JS | Medium | High (ReDoS) / Med (`new/`) |
| MultiMarkdown-7 | `fletcher/MultiMarkdown-7` `tests/MMD7Tests/` | MIT | Dozens | Full `.text`/`.html` | Low (cherry-pick) | Medium — footnotes & headerless tables |
| XSS / Security Vectors | `markdown-it` `xss.txt` + `stavares843/markdown-testing` + OWASP | MIT | ~50–80 | JSON / Vitest | Low | Critical — hard-fail gate in `npm test` |

## Acceptance Criteria
- [x] `commonmark-spec` added as `devDependency` (0-byte impact on `dist/`).
- [x] `npm run conformance` runs CommonMark 0.31.2 against `standard`, `fullSafe`, and `fullCommonMark` profiles without failing `npm test`.
- [x] Outputs per-section pass rates and writes `tests/conformance/baseline.json` for v1 gap triage.
- [x] `npm run typecheck`, `npm test`, and `npm run size` pass; fresh `/verify-simon` returns `PASS`.

## Changes made [2026-12-16]
- Added `commonmark-spec@^0.31.2` as a `devDependency` in `package.json` / `package-lock.json` (zero extra transpiler/runtime deps; plain ESM `.mjs` scripts running on Node 22 against the built `dist/index.js`).
- Added `"conformance": "npm run build --silent && node tests/conformance/run.mjs"` script to `package.json`.
- Created `tests/conformance/normalize-html.mjs`: canonical HTML normalizer that converts CRLF to LF, normalizes `<br />` / `<hr />` to `<br>` / `<hr>`, collapses insignificant newlines around block-level tags, trims outer whitespace, and preserves `<pre>...</pre>` blocks and inline spacing verbatim.
- Created `tests/conformance/profiles.mjs`: configures the 3 TinyMarkdown profiles (`standard`, `fullSafe`, `fullCommonMark`) against `dist/index.js`.
- Created `tests/conformance/run.mjs`: loads all 652 CommonMark 0.31.2 examples (converting the spec's `→` tab glyphs to literal `\t`), supports `--profile=<name>`, `--section="<name>"`, `--failures-only`, `--write-baseline`, and `--help`, prints a per-section pass/fail table plus baseline delta, and writes deterministic JSON to `tests/conformance/baseline.json`.
- Generated `tests/conformance/baseline.json` with headline pass rates: `standard` **211/652 (32.4%)**, `fullSafe` **218/652 (33.4%)**, `fullCommonMark` **227/652 (34.8%)**.
- Verified `npm run typecheck`, `npx vitest run --exclude demo/tests/ui.test.ts --no-color` (18 files, 310 tests passed; conformance suite untouched by `npm test`), `npm run build`, and `npm run size` (0-byte `rawBytes` impact across all bundles and modules).

## Steps to verify
1. Run `npm run conformance` and confirm it builds `dist/` and prints the 26-section CommonMark 0.31.2 summary table for `standard` (211/652, 32.4%), `fullSafe` (218/652, 33.4%), and `fullCommonMark` (227/652, 34.8%) with `0 vs baseline` delta.
2. Test CLI filters:
   - `npm run conformance -- --profile=fullCommonMark --section="ATX headings" --failures-only` (prints only `fullCommonMark` ATX headings summary + detailed failing examples).
   - `npm run conformance -- --help` (prints usage and exits 0).
3. Test error handling edge cases:
   - `node tests/conformance/run.mjs --profile=invalid` (exits 1 with clear error listing available profiles).
   - `node tests/conformance/run.mjs --profile=standard --write-baseline` (exits 1 refusing to overwrite the full baseline with a filtered run).
   - `node tests/conformance/run.mjs --section="NonExistent"` (exits 1 reporting 0 matching examples).
4. Run `npm run typecheck`, `npx vitest run --exclude demo/tests/ui.test.ts --no-color`, `npm run build`, and `npm run size` to confirm all checks pass and `dist/` minified raw byte sizes are unchanged.

## Verification brake
- **Subagent ID:** `c_febc67b49caf4a0f`
- **Verdict:** `PASS (2026-12-16) — Verified `commonmark-spec@0.31.2` devDep (0-byte `dist/` impact), `npm run conformance` (652 examples, 3 profiles, 0 vs baseline), CLI filters/error paths, typecheck, and 310/310 tests.`


## Code improvement opportunities
- **Trailing newline inside `<pre><code>` blocks**: Many `Indented code blocks` and `Fenced code blocks` failures (e.g., #107, #114) stem purely from TinyMarkdown omitting the trailing `\n` before `</code></pre>` that CommonMark expects — a high-leverage, low-byte v1 parity candidate.
- **Phase 2 suites (GFM, `markdown-it` XSS, MultiMD)**: Extending `tests/conformance/` to ingest GFM 0.29 table fixtures and a hard-fail Vitest XSS suite from `markdown-it`'s `xss.txt` is a natural follow-up ticket.
- **Normalizer unit tests**: Adding lightweight Vitest unit tests for `normalizeHtml` (e.g. `<pre>` preservation, inline space preservation, void tag normalization) could harden the harness against future refactors without running the 652-example suite inside `npm test`.
- **Example-level baseline diffing**: `run.mjs` currently prints the net pass count delta vs `baseline.json`; adding a `--diff-baseline` flag to list newly passing / newly regressing example numbers from `failedExamples` would speed up iterative spec-fix PRs.

## Completion checklist (do not skip)
- [x] Conformance runner implemented and documented
- [x] Baseline report generated in `tests/conformance/baseline.json`
- [x] `npm run typecheck`, `npm test`, `npm run size` pass
- [x] Fresh `/verify-simon` `PASS` recorded in `## Verification brake`

### Verifier Notes (`c_febc67b49caf4a0f`)
- Handle adjacent stashed `<pre>` blocks in `normalize-html.mjs` newline collapsing.
- Use `Object.hasOwn(PROFILES, name)` in `tests/conformance/run.mjs` for prototype-safe lookup.
- Consider `engines.node >= 20.11` or `fileURLToPath` fallback for `import.meta.dirname`.
