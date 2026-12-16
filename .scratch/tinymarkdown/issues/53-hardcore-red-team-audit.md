# 53 — Hardcore Pre-v1.0 Red Team Security, Fuzzing & Edge-Case Audit

- **Status**: open
- **Type**: security / audit
- **Priority**: high (pre-v1.0 gate, run once feature set is mostly stable)
- **Review**: gate
- **Depends on**: Wave 2 feature stabilization (`#45`–`#51`) and any remaining pre-v1.0 modules

## Executive Summary & Action Steps
Once TinyMarkdown's pre-v1.0 feature set stabilizes, run an adversarial, no-holds-barred red-team campaign designed to break the library across every attack surface: XSS / HTML injection, cross-module interaction bugs, ReDoS / algorithmic complexity DoS, parser crashes / stack overflows, and browser DOM mutation XSS (mXSS). Every confirmed break will be documented in `docs/SECURITY.md` (`SEC-XX`), turned into permanent regression tests, and fixed before v1.0 ships.

## Goal
Purposely try to break TinyMarkdown as hard as possible across all presets, individual modules, and unusual module combinations, then close every real-world security, stability, and spec-breaking gap discovered.

## Scope & Attack Vectors
1. **Cross-Module Interaction & Pipeline Chaining (like `SEC-11` / `SEC-12`)**
   - Test every pairwise and full-stack combination of modules (`links`, `images`, `referenceLinks`, `autolink`, `brs`, `typography`, `emphasis`, `bold`, `italics`, `strikethrough`, `tables`, `headerlessTables`, `footnotes`, `taskLists`, `htmlWhitelist`, `htmlUnrestricted`, `fencedCodeBlocks`, `indentedCodeBlocks`, `inlineCode`).
   - Hunt for Phase-3 sentinel (`\u001A`) spoofing/leaks, Phase-4 escaping gaps, and Phase-5 HTML attribute breakout via later-priority modules.
2. **XSS & Mutation XSS (mXSS) in Real Chromium**
   - Mutate every vector in `docs/SECURITY.md` (`SEC-01`–`SEC-12`+) plus OWASP / PortSwigger XSS cheat sheets: protocol obfuscation (`javascript:`, `vbscript:`, `data:`, whitespace/control chars, numeric/named entities), malformed HTML comments, SVG/MathML namespace confusion, `<noscript>`/`<style>`/`<textarea>`/`<title>` rawtext traps, and DOM-verified execution checks in headless Chromium.
3. **Algorithmic Complexity & ReDoS Stress Testing**
   - Adversarial O(N²) / exponential backtracking payloads (nested brackets, unclosed emphasis/link/table/blockquote chains, pathological whitespace/backslashes, 50k–200k char inputs) across every module and preset, asserting strict linear-time bounds.
4. **Property-Based / Differential Fuzzing**
   - Automated corpus fuzzing (random Unicode, surrogate pairs, null bytes, CRLF/CR/LF mixes, deeply nested blockquotes/lists/code fences, 0-length and huge inputs) checking for uncaught exceptions, infinite loops, raw sentinel leakage, or unescaped `<script>`/`on*=` attributes in safe presets.
5. **Remediation & Hardening**
   - Triage every confirmed finding by severity (`Critical` XSS / DoS → fix immediately; minor edge cases → fix or split into opt-in module / document in `Not supported`).
   - Update `docs/SECURITY.md` with new `SEC-XX` entries and add permanent regression tests.

## Acceptance Criteria
- [ ] Full adversarial red-team report written under `.scratch/tinymarkdown/research/red-team-audit.md` with Executive Summary + Action Steps and reproducible PoCs.
- [ ] All Critical/High security (XSS/mXSS) and DoS findings fixed, documented in `docs/SECURITY.md`, and locked down with permanent regression tests (including Chromium DOM checks where applicable).
- [ ] Fresh `/verify-simon` pass returns `PASS` on all remediation commits.

## Completion checklist (do not skip)
- [ ] Run full red-team suite across all presets and module combinations
- [ ] Document findings and PoCs
- [ ] Fix all Critical/High issues and add regression tests
- [ ] Fresh `/verify-simon` `PASS`
- [ ] Update `docs/SECURITY.md` and `state.md`
