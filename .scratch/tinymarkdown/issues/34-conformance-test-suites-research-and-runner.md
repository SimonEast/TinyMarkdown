# Issue #34: External Markdown Conformance Test Suites Research & Harness Plan

- **Type:** research
- **Status:** open
- **Review:** batch
- **Created:** 2026-12-16

## Executive Summary + Action Steps
Researched importing CommonMark, GFM, `markdown-it`, `marked`, MultiMarkdown-7, and XSS test suites into TinyMarkdown. Importing them as dev-only dependencies/fixtures adds **0 bytes** to production bundles (`package.json` ships only `"files": ["dist"]`) and avoids any `CC-BY-SA-4.0` vs. `ISC` license conflict.

**Action Steps (Phased Integration):**
1. **Phase 1 (Immediate):** Add `commonmark-spec@0.31.2` (652 tests, 26 sections) as a `devDependency` and build a standalone `npm run conformance` runner under `tests/conformance/` evaluating 3 profiles (`standard`, `fullSafe`, `fullCommonMark`) with HTML normalization, per-section pass rates, and a tracked `baseline.json` + `triage.json` (`fix-v1` | `opt-in` | `security-intentional` | `defer`).
2. **Phase 1B (Security Gate — tracked in #31):** Vendor `markdown-it`'s `xss.txt` (13 cases, MIT) + curated OWASP/TinyMarkdown XSS vectors directly into `src/tests/security.test.ts` as hard-failing tests in `npm test`.
3. **Phase 2:** Vendor `marked`'s `gfm.0.29.json` (28 GFM extension cases), `cmark-gfm/test/extensions.txt` (30 cases), and `markdown-it`'s `tables.txt` (38) + `commonmark_extras.txt` (75).
4. **Phase 3 (v1 Hardening):** Port `marked`'s `test/specs/redos/` timing tests (`< 50ms` per case) to guard against catastrophic regex backtracking, and cherry-pick targeted MultiMarkdown-7 fixtures for `footnotes` and `headerlessTables`.

## Candidate Suites Evaluated
| Suite | Source / Package | License | Count | Format | Effort | Value |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| CommonMark 0.31.2 | `commonmark-spec@0.31.2` (npm) | CC-BY-SA-4.0 | 652 (26 sections) | JS export (`tests`) | Low | High — primary core parity baseline |
| GFM 0.29 Extensions | `marked` `gfm.0.29.json` + `cmark-gfm/extensions.txt` | CC-BY-SA-4.0 / BSD-2 | 28 + 30 | JSON / `.txt` | Low | High — validates `tables` & GFM opt-ins |
| `markdown-it` Fixtures | `markdown-it/test/fixtures/markdown-it/` | MIT | ~214 (13 XSS, 38 tables) | Dot-delimited `.txt` | Low–Med | High — best Markdown XSS & table edge cases |
| `marked` Specs & ReDoS | `markedjs/marked` `test/specs/` | MIT | 48 ReDoS; 339 `new/` | `.md`/`.html` + JS | Medium | High (ReDoS) / Med (`new/`) |
| MultiMarkdown-7 | `fletcher/MultiMarkdown-7` `tests/MMD7Tests/` | MIT | Dozens | Full `.text`/`.html` | Low (cherry-pick) | Medium — footnotes & headerless tables |
| XSS / Security Vectors | `markdown-it` `xss.txt` + `stavares843/markdown-testing` + OWASP | MIT | ~50–80 | JSON / Vitest | Low | Critical — hard-fail gate in `npm test` |

## Acceptance Criteria (when promoted to `ready`)
- [ ] `npm run conformance` runs CommonMark 0.31.2 against `standard`, `fullSafe`, and `fullCommonMark` profiles without failing `npm test`.
- [ ] Outputs per-section pass rates and saves a baseline report for v1 gap triage.
- [ ] Zero impact on `dist/` bundle size or published npm files.

## Completion checklist (do not skip)
- [ ] Conformance runner implemented and documented
- [ ] Baseline report generated for CEO triage
- [ ] `npm run typecheck`, `npm test`, `npm run size` pass
- [ ] Fresh `/verify-simon` `PASS` recorded in `## Verification brake`
