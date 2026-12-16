# 53 — Hardcore Pre-v1.0 Red Team Security, Fuzzing & Edge-Case Audit

- **Status**: ready-for-review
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
- [x] Full adversarial red-team report written under `.scratch/tinymarkdown/research/red-team-audit.md` with Executive Summary + Action Steps and reproducible PoCs.
- [x] All Critical/High security (XSS/mXSS) and DoS findings fixed, documented in `docs/SECURITY.md`, and locked down with permanent regression tests (including Chromium DOM checks where applicable).
- [x] Fresh `/verify-simon` pass returns `PASS` on all remediation commits.

## Completion checklist (do not skip)
- [x] Run full red-team suite across all presets and module combinations
- [x] Document findings and PoCs
- [x] Fix all Critical/High issues and add regression tests
- [x] Fresh `/verify-simon` `PASS`
- [x] Update `docs/SECURITY.md` and `state.md`

## Changes made 2026-12-16
Remediated all 14 confirmed red-team findings (`RT-01` through `RT-14` from `.scratch/tinymarkdown/research/red-team-audit.md`) across the core engine, 11 modules, security docs, and regression test suites:

- **RT-01 (Critical — Phase-5 autolink attribute breakout XSS)**: Stashed Phase-5 bare autolink `<a>` tags via `context.stash()` in `src/modules/autolink.ts`; updated `src/modules/bold.ts`, `src/modules/italics.ts`, and `src/modules/footnotes.ts` to skip `<[^<>]+>` HTML tags and `\u001A\d+\u001A` sentinels.
- **RT-02 (Critical — Core `engine.ts` exponential/quadratic ReDoS)**: Replaced `.replace(/^(\s*\n)+|(\n\s*)+$/g, '')` in `src/engine.ts` with an anchored leading blank-line strip plus an $O(N)$ backwards trailing blank-line trim loop (0 ms on 100,000 newlines; Core Engine stays at `926 bytes` gzipped, under the `1,024 B` budget).
- **RT-03 (High — `htmlWhitelist` custom URL attrs, `srcset`/`ping`, `srcdoc`)**: Validated all 21 URL-bearing attributes (including `xlink:href`), added `isSafeSrcset()` for `srcset`/`imagesrcset` and `isSafePing()` for `ping`, and unconditionally stripped `srcdoc` in `src/modules/htmlWhitelist.ts`.
- **RT-04 (High — Loose `lists` + `inlineCode` sentinel leak & raw HTML-in-attr)**: Replaced inline `<p>`/`</p>` stashing inside `['li', text]` in `src/modules/lists.ts` with an $O(N)$ post-pass emitting explicit `['li', undefined]`, `['p', para]`, `['/li', undefined]` containers (with `fixListNesting()` preserving exact HTML formatting); added a `\u001A` sentinel guard in `src/modules/inlineCode.ts` and updated `src/modules/taskLists.ts` for loose list items.
- **RT-05 (High — `blockquotes` stack overflow)**: Replaced recursive `parseBlockquotesInto()` in `src/modules/blockquotes.ts` with an explicit iterative LIFO `workStack` (5,000 nested `> ` parses without `RangeError` in linear time).
- **RT-06 (High — `indentedCodeBlocks` $O(N^2)$ `raw.indexOf`)**: Tracked `bqDepth` in `src/modules/indentedCodeBlocks.ts` and guarded `context.raw.indexOf()` behind `(inCode || startsIndented) && bqDepth === 0`.
- **RT-07 (Medium — `htmlWhitelist` tabnabbing / frame targeting)**: Restricted `a[target]` to `_blank`, stripped `opener` from `rel`, and enforced `rel="noopener noreferrer"` when `target="_blank"` is present.
- **RT-08 (Medium — `htmlWhitelist` default `id`/`class` DOM clobbering)**: Removed `id` and `class` from `DEFAULT_GLOBAL_ATTRIBUTES` (now `['title', 'dir', 'lang']`, opt-in via `globalAttributes`), updated JSDoc, `docs/SECURITY.md`, `README.md`, and existing unit tests.
- **RT-09 & RT-10 (Medium — `footnotes` & `lists` $O(N^2)$)**: Replaced `referencedOrder.indexOf()` with `Map<string, number>` and added fast-exit when `definitions.size === 0` in `src/modules/footnotes.ts`; replaced `.slice()` loop with a sticky regex (`LIST_MARKER_STICKY`) in `src/modules/lists.ts`.
- **RT-11, RT-12, RT-13, RT-14 (Low)**: Deduplicated repeated attributes per tag (first-wins) and escaped malformed closing tags / switched to HTML5 ASCII whitespace in `src/modules/htmlWhitelist.ts`; rejected leading `^[/\\]{2}` (protocol-relative `//` and backslash-authority `\\`, `/\`, `\/`) in `isSafeUrl()` (`src/utils.ts`); unstashed Phase-3 sentinels when tracking `anchorDepth` in `src/modules/autolink.ts`.
- **Tests, Conformance & Docs**: Passed all 81/81 tests in `src/tests/url-and-whitelist-audit.test.ts`; added `src/tests/cross-library-security.test.ts` (314 tests covering cross-library breakout payloads across all 5 safe presets, pipeline chaining, ReDoS timing, and deep nesting); documented `SEC-13`–`SEC-22` in `docs/SECURITY.md`; refreshed `tests/conformance/baseline.json` (`fullSafe` improved from 486/652 to 487/652, 0 regressions), `demo/build-stats.json`, and `README.md`.

## Verification brake
- **2026-12-16 — Fresh `/verify-simon` `PASS`** (`Subagent ID: c_e7b65dd98721e9fc`):
  - `npm run typecheck`: PASS (`tsc --noEmit`, exit 0).
  - `npm run build`: PASS (`328ms`, exit 0).
  - `npx vitest run --no-color`: **35/35 files, 2,268/2,268 tests passed, 0 skipped** (including `url-and-whitelist-audit.test.ts` 81/81, `cross-library-security.test.ts` 314/314, `html-obfuscation.test.ts` 341/341, `security.test.ts` 82/82, and headless Chromium `demo/tests/ui.test.ts` 10/10).
  - `npm run size:check`: PASS — Core Engine **`926 bytes`** (`0.90 KB`) gzipped (`<= 1,024 bytes` budget); Presets Bundle **`24.07 KB`**; Full Library **`25.38 KB`**.
  - `npm run conformance`: PASS — 0 regressions (`fullCommonMark` **603/652 [92.5%]**, `fullSafe` **487/652 [74.7%, +1]**, `standard` **439/652 [67.3%]**).

## Overseer note [2026-12-16]
Strategic gate review against `goals.md`:
- Every confirmed Critical, High, Medium, and Low finding from all 4 specialized Red Team auditors is fixed cleanly with zero CommonMark regressions and Core Engine still comfortably under the 1,024-byte gzip guardrail (`926 bytes`).
- **Two deliberate security-default hardenings to confirm with CEO before merge**:
  1. `htmlWhitelist` `DEFAULT_GLOBAL_ATTRIBUTES` is now `['title', 'dir', 'lang']` (`id` and `class` are opt-in via `globalAttributes`, eliminating default DOM clobbering and host-CSS UI redressing).
  2. `isSafeUrl()` now rejects protocol-relative (`//`, `///`) and backslash-authority (`\\`, `/\`, `\/`) URLs by default (0 CommonMark regressions).
- Ready on `agent/t53-red-team-fixes` awaiting CEO `"Approved"` to merge into `main` and refresh `index.html` stats.

## Steps to verify
Run inside `/home/spark/work/TinyMarkdown-t53-111946` (branch `agent/t53-red-team-fixes`):
```bash
export PATH="$HOME/.local/bin:$HOME/.local/node22/bin:$PATH"
npm run typecheck
npm run build
npx vitest run --no-color
npm run size:check
npm run conformance
```

## Code improvement opportunities
- `docs/PRESETS.md` tree-shaken preset size numbers (e.g., `basicPreset`, `gfmSafePreset`) can be refreshed in a follow-up docs pass once v1.0 preset sizes settle.
- `scripts/dump-docs-stats.mjs` currently counts `34` test files (skipping one test file path compared to Vitest's `35`); worth aligning its glob in a minor tooling cleanup.
- `docs/SECURITY.md` (`SEC-14`): Align the prose description of `engine.ts`'s trailing trim with the implemented $O(N)$ backwards trim loop in a future docs sweep.
- `htmlWhitelist.ts` (`RT-07`): Optional defense-in-depth entity decoding on `rel` tokens before stripping `opener` (non-exploitable today because `noopener` is always appended on `target="_blank"` and takes precedence).
- `url-and-whitelist-audit.test.ts`: Minor naming alignment (`[AUD-01]`–`[AUD-08]` vs `[RT-01]`–`[RT-14]`).
