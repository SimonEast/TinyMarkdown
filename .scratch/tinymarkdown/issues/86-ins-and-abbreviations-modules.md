# 86 — Opt-in `ins` (`++inserted++`) & `abbreviations` (`*[HTML]: ...`) Modules (`v1.1`)

- **Type:** feat
- **Status:** resolved
- **Target:** v1.1
- **Review:** auto

## Executive Summary + Action Steps

**Goal:** Implement the final two opt-in `markdown-it` demo syntax extensions as lightweight, zero-dependency, XSS-safe TinyMarkdown `v1.1` modules: `ins` and `abbreviations`.

**Action Steps:**
1. **`src/modules/ins.ts`:** Inline `++Inserted text++` → `<ins>Inserted text</ins>` (mirrors `mark.ts` `==highlight==`, ~`170 bytes` gzipped, respects backslash escapes, code spans, and HTML escaping; no empty `++++` or leading/trailing whitespace inside delimiters).
2. **`src/modules/abbreviations.ts`:** MultiMarkdown/markdown-it `*[HTML]: Hyper Text Markup Language` definitions stripped in block phase and applied as `<abbr title="Hyper Text Markup Language">HTML</abbr>` on whole-word matches in inline/render phase — safely escaping `title` via `escapeAttr()`, never replacing inside HTML tags, attributes, code spans, or sentinel stashes, linear O(N) scanning, no regex injection from arbitrary abbreviation keys!
3. Export both from `src/index.ts`, register both in `demo/modules-registry.ts` (friendly names, descriptions, presets), and add comprehensive unit + XSS + O(N) ReDoS tests in `src/modules/tests/ins.test.ts` and `src/modules/tests/abbreviations.test.ts`.

## Acceptance Criteria
- [x] `ins` and `abbreviations` implemented with mandatory Module Syntax JSDoc (`Supported syntax` + `Not supported`).
- [x] Exported from `src/index.ts` and registered cleanly in `demo/modules-registry.ts`.
- [x] Full unit, XSS/escaping, and O(N) ReDoS tests pass; `npm run typecheck`, `npx vitest run --no-color`, and `npm run size:check` pass (Core `<= 1,024 bytes`).

## Changes made [2026-12-18]
- **`src/modules/ins.ts`** (`171 bytes` gzipped): Added opt-in `ins` (`Plugin`) converting `++inserted text++` into `<ins>inserted text</ins>` at Phase-5 inline priority `69` with strictly disjoint O(N) `INS_REGEX`, HTML tag/sentinel preservation, and mandatory Module Syntax JSDoc (`Supported syntax` + `Not supported`).
- **`src/modules/abbreviations.ts`** (`928 bytes` gzipped): Added opt-in `abbreviations` (`Plugin`) with a Phase-2 block hook (priority `29`) stripping `*[TERM]: Expansion` definitions into per-render `context.data` state (HTML- and `escapeAttr()`-escaped) and a Phase-5 inline hook (priority `96`) using a `Map`-backed prefix Trie scanner for guaranteed O(N) whole-word, longest-match `<abbr title="...">` expansion. Zero dynamic regexes (immune to regex injection & prototype keys like `__proto__`/`constructor`), skips `<...>` HTML tags, `\u001A<id>\u001A` sentinels, and `&...;` HTML entities, and stashes emitted `<abbr>` elements. Includes mandatory Module Syntax JSDoc.
- **`src/index.ts`**: Exported `ins` and `abbreviations`.
- **`demo/modules-registry.ts`**: Registered `ins` (`Inserted Text`) and `abbreviations` (`Abbreviations`) in `FRIENDLY_NAMES` and `MODULE_DESCRIPTIONS` (auto-discovered as plain `Plugin` arrays).
- **`src/modules/tests/ins.test.ts`** (65 tests) & **`src/modules/tests/abbreviations.test.ts`** (44 tests): Added unit, composition, opt-in, XSS/attribute-breakout, prototype-key, sentinel-isolation, and O(N) ReDoS stress tests (500ms ceilings).
- **Checks passed**:
  - `npm run typecheck` — PASS (0 errors)
  - `npm run build` — PASS (`dist/index.js` + `dist/index.cjs` + `.d.ts` built cleanly)
  - `npm run size:check` — PASS (Core Engine: `912 bytes` gzipped `<= 1,024 bytes`; `src/engine.ts` untouched)
  - `npx vitest run --no-color` — PASS (`51` test files, `3,295` tests passed, including `demo/tests/ui.test.ts` and `src/tests/package-exports.test.ts`)
- **Pass 1 DoS fix (`src/modules/abbreviations.ts` & `src/modules/tests/abbreviations.test.ts`)**: Added `MAX_ABBR_KEY_LEN = 128` cap on abbreviation keys (documented in JSDoc `Not supported`) so worst-case Trie scanning is strictly bounded to $O(128 \cdot N) = O(N)$, plus long-key DoS regression tests (`'!'.repeat(5000)` and `'a '.repeat(5000)`) and 128/129-char boundary tests.

## Steps to verify
1. Run `npm run typecheck && npm run build && npm run size:check && npx vitest run --no-color` in the worktree.
2. In the demo (`npm run dev`), enable **Inserted Text** (`ins`) and test `++inserted++`, `++ text ++` (literal), `C++ and G++` (literal), and `` `++code++` `` (literal).
3. Enable **Abbreviations** (`abbreviations`) and test:
   - `The HTML spec is maintained by W3C.\n\n*[HTML]: Hyper Text Markup Language\n*[W3C]: World Wide Web Consortium` → renders `<abbr title="...">` and strips definitions.
   - `XHTML`, `HTML5`, `` `HTML` ``, `[HTML](https://example.com/HTML)` → partial words, code spans, and `href` attributes are untouched.
   - `*[HTML]: "><script>alert(1)</script>` → `title` attribute is safely escaped with zero XSS.

## Verification brake
- Pass 1 (`c_1b230b17268f3db5`): FAIL
  - [x] `[security]` Quadratic $O(N \cdot L)$ algorithmic DoS in `src/modules/abbreviations.ts` on unbounded long multi-word/punctuation abbreviation keys (fixed in `5b7bd47` with `MAX_ABBR_KEY_LEN = 128` + long-key DoS tests)
- [x] Pass 2 (`c_b1fe92cd90c39980`): **PASS** — fresh `/verify-simon` verified `5b7bd47` (`0.15–0.17 ms` on 40 KB repros), XSS/escaping/sentinel safety, exports, demo registration, Module Syntax JSDoc, `typecheck`, `3,295/3,295` tests, `build`, and `size:check` (Core `912 bytes` gzip).

## Code improvement opportunities
- **`demo/modules-registry.ts` duplicate key**: Pre-existing duplicate `htmlEntities` key in `FRIENDLY_NAMES` (lines 74 and 77) should be deduplicated in a small cleanup pass.
- **`README.md` & `demo/build-stats.json` sync**: Once verified and merged to `v1.1`, run `npm run size` and `npm run docs:stats` and add `ins` and `abbreviations` to the README module table and demo showcase presets (covered in Ticket `#84`).
- **Check `MAX_ABBR_KEY_LEN` after `escapeHtml()`**: Checking `escapedTerm.length <= MAX_ABBR_KEY_LEN` would also cap contrived 128-char `&`-only keys (which expand 5× to 640 chars) to a 128-char post-escape Trie depth.

## Completion checklist (do not skip)
- [x] Implementation complete and tested
- [x] `/verify-simon` PASS recorded
- [x] Merged to `v1.1`
