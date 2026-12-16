# Issue #34: External Markdown Conformance Test Suites Research & Harness Plan

- **Type:** research
- **Status:** ready
- **Review:** batch
- **Created:** 2026-12-16

## Executive Summary + Action Steps
Researched importing CommonMark, GFM, `markdown-it`, `marked`, MultiMarkdown-7, and XSS test suites into TinyMarkdown. Importing them as dev-only dependencies/fixtures adds **0 bytes** to production bundles (`package.json` ships only `"files": ["dist"]`) and avoids any `CC-BY-SA-4.0` vs. `ISC` license conflict.

**Action Steps (Phase 1 Implementation):**
1. Add `commonmark-spec@0.31.2` (652 tests, 26 sections) as a `devDependency`.
2. Build a standalone, dev-only conformance runner (`npm run conformance`) under `tests/conformance/` (`normalize-html.ts`, `profiles.ts`, `run.ts`) evaluating 3 TinyMarkdown profiles (`standard`, `fullSafe`, `fullCommonMark`) against CommonMark 0.31.2.
3. Support CLI filtering (`--section="..."`, `--failures-only`, `--profile=...`) and emit a per-section pass/fail summary table plus a tracked `tests/conformance/baseline.json` for v1 gap triage (`fix-v1` | `opt-in` | `security-intentional` | `defer`).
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
- [ ] `commonmark-spec` added as `devDependency` (0-byte impact on `dist/`).
- [ ] `npm run conformance` runs CommonMark 0.31.2 against `standard`, `fullSafe`, and `fullCommonMark` profiles without failing `npm test`.
- [ ] Outputs per-section pass rates and writes `tests/conformance/baseline.json` for v1 gap triage.
- [ ] `npm run typecheck`, `npm test`, and `npm run size` pass; fresh `/verify-simon` returns `PASS`.

## Completion checklist (do not skip)
- [ ] Conformance runner implemented and documented
- [ ] Baseline report generated in `tests/conformance/baseline.json`
- [ ] `npm run typecheck`, `npm test`, `npm run size` pass
- [ ] Fresh `/verify-simon` `PASS` recorded in `## Verification brake`
