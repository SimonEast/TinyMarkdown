# Ticket #45: Reference-Style Links & Images (`referenceLinks` Module + Image Plain-Text Alt)

- **Status:** ready-for-review
- **Type:** feat
- **Priority:** high
- **Review:** batch
- **Created:** 2026-12-16

## Executive Summary & Action Steps
Reference-style links and images (`[text][id]`, `[id][]`, `[id]`, `![alt][id]`, plus `[id]: url "title"`) are the single largest remaining CommonMark gap in TinyMarkdown (`Link reference definitions`: `4/27`, `Links`: `32/90`, `Images`: `5/22`). Implementing them as a clean, modular `src/modules/referenceLinks.ts` plugin (included in `standardPreset` while keeping `links` and `images` lean when imported standalone) plus plain-text `alt` stripping in `images.ts` closes a huge everyday README/documentation gap.

**Action Steps:**
1. Create modular `src/modules/referenceLinks.ts` (block phase to collect & strip `[label]: destination "title"` definitions into `context` / per-parse map; inline phase to resolve full, collapsed, and shortcut reference links/images).
2. Add plain-text `alt` extraction in `src/modules/images.ts` so `![foo *bar*](url)` and `![foo [bar](url1)](url2)` strip inner Markdown/HTML markup inside `alt="..."` per CommonMark §6.4.
3. Export `referenceLinks` from `src/index.ts`, add to `standardPreset` in `src/presets/index.ts`, and register in `demo/modules-registry.ts`.
4. Enforce all `docs/SECURITY.md` invariants (`isSafeUrl()`, `sanitizeLinkAttr()`, sentinel isolation, linear-time scanning).
5. Per CEO rule: if any gnarly spec corner case requires disproportionate code (e.g., pathological multi-line definition continuations inside paragraphs), keep the implementation clean and log the deferred corner case in `## Code improvement opportunities`.

## Scope & Acceptance Criteria
1. **`src/modules/referenceLinks.ts` (modular plugin)**:
   - **Block-level definition collection (Phase 2)**:
     - Parses `[label]: destination` with optional `"title"`, `'title'`, or `(title)` (including next-line title when unambiguous).
     - Supports `<destination>` angle-bracket destinations and balanced parentheses in bare destinations.
     - Normalizes labels (trim, collapse internal whitespace to single space, case-insensitive `toLowerCase()`).
     - First definition wins on duplicate labels (CommonMark §4.7).
     - Strips consumed definition lines from block output so they do not render as `<p>`.
     - Does **not** consume definitions inside fenced/indented code blocks or when preceded by `\`.
     - Must be **per-parse isolated** (no cross-call global mutable state leaking definitions between `md(doc1)` and `md(doc2)`!).
   - **Inline reference resolution (Phase 5)**:
     - Supports full (`[text][id]`, `![alt][id]`), collapsed (`[id][]`, `![id][]`), and shortcut (`[id]`, `![id]`) syntax.
     - Respects backslash escapes (`\[id]`, `\![id]`) and ignores `[id]` inside code spans / HTML tags / existing `<a>`/`<img>` tags.
     - Does **not** conflict with `footnotes` (`[^1]` / `[^1]: ...`) or inline `[text](url)` / `![alt](url)` syntax.
     - Validates every destination via `isSafeUrl()` and escapes `href`/`src`/`alt`/`title` via `sanitizeLinkAttr()` / `escapeHtml()` (`docs/SECURITY.md` Invariants #1, #3, #4; zero `SEC-10` attribute breakout).
2. **Image plain-text `alt` extraction (`src/modules/images.ts`)**:
   - Strip inner emphasis/code/link/HTML markup when populating the `alt="..."` attribute (`![foo *bar*](url)` → `<img src="url" alt="foo bar">`, `![foo **bar** `baz`](url)` → `alt="foo bar baz"`), while preserving HTML-escaped literal text safely.
3. **Exports, Presets & Demo Registry**:
   - Export `referenceLinks` from `src/index.ts`.
   - Include `referenceLinks` in `standardPreset` (`src/presets/index.ts`).
   - Register `referenceLinks` in `demo/modules-registry.ts` (dynamic demo tests in `demo/tests/` verify 1-to-1 registry parity).
4. **Tests & Verification Gates**:
   - Create `src/modules/tests/referenceLinks.test.ts` (definitions, full/collapsed/shortcut links & images, case-insensitivity, duplicate first-wins, footnote non-collision, XSS protocol/attribute breakout, cross-call isolation, ReDoS stress).
   - Add plain-text `alt` tests in `src/modules/tests/images.test.ts`.
   - `npm run typecheck`, `npx vitest run --no-color` (including headless Chrome `demo/tests/ui.test.ts`), and `npm run size:check` (Core Engine `<= 1,024 B` gzip) all pass.
   - Run `npm run build` and record before/after CommonMark conformance scores for `Link reference definitions`, `Links`, and `Images` in `## Changes made` (do **not** commit `demo/build-stats.json` or `tests/conformance/baseline.json`).

## Changes made [2026-12-16]
- Created `src/modules/referenceLinks.ts`:
  - **Phase 2 block hook (priority `29`)**: parses CommonMark §4.7 `[label]: destination "title"` definitions in linear time (`O(N)`) after `codeBlocks` (`20`/`28`) and `blockquotes` (`25`) and before `headings` (`30`) and `footnotes` (`35`). Supports 0–3 leading spaces (leaving 4-space indented code blocks untouched), `<angle-bracket>` and balanced-paren bare destinations, `"..."`/`'...'`/`(...)` titles (including multi-line titles and next-line title fallback per CommonMark #209/#210), case-insensitive whitespace-collapsed label normalization, first-definition-wins semantics, footnote `[^id]:` non-collision, and strict per-parse isolation via `context.data` (`Map<string, RefLinkDef>`).
  - **Phase 5 inline hooks (priority `66` for reference images, `68.5` for reference links)**: resolves full (`[text][id]`, `![alt][id]`), collapsed (`[id][]`, `![id][]`), and shortcut (`[id]`, `![id]`) forms while skipping `<...>` tags, preventing nested `<a>` tags, ignoring `[^id]` footnotes, and enforcing `isSafeUrl()` + `escapeHtml()`/`escapeAttr()` attribute escaping + `extractPlainAlt()`.
- Updated `src/internal/inlineLinkParser.ts` and `src/modules/images.ts`:
  - Added `extractPlainAlt(rawAlt, context)` to strip nested inline links/images (reusing `replaceInlineLinks`), CommonMark emphasis delimiters (`**`, `__`, `*`, `_`), and restored HTML tags (`<code>`, `<b>`, etc.) while preserving backslash-escaped punctuation, `snake_case`, and HTML-escaped literal text (`&lt;script&gt;`), with `SEC-10` attribute escaping and delimiter stashing.
- Wired exports and registration:
  - Exported `referenceLinks` from `src/index.ts`, added `referenceLinks` to `standardPreset` in `src/presets/index.ts`, and registered `referenceLinks: 'Reference Links'` in `demo/modules-registry.ts`.
- Added/updated tests:
  - Created `src/modules/tests/referenceLinks.test.ts` (75 tests covering definitions, full/collapsed/shortcut links & images, interop with `footnotes`/`autolink`/`indentedCodeBlocks`/`htmlWhitelist`, per-parse isolation, XSS protocol & attribute breakout, prototype keys, and ReDoS `< 50ms`).
  - Added 9 plain-text `alt` tests to `src/modules/tests/linksImages.test.ts` (the existing links/images test suite).
  - Updated the 2 `alt` expectations in `src/tests/security.test.ts` (`SEC-10`) to match CommonMark §6.4 plain-text `alt` stripping while preserving all XSS & attribute-breakout assertions.
- **Pass 1 `/verify-simon` remediation (`SEC-12` + JSDoc)**:
  - Added shared `ATTR_STASH_TRIGGER` (`/[*_`~[\]\n]/`) in `src/internal/inlineLinkParser.ts` and applied it across `sanitizeLinkAttr()`, `extractPlainAlt()`, and `sanitizeDefAttr()` (`src/modules/referenceLinks.ts`) so newlines (`brs`) and inline delimiters inside `href`/`src`/`alt`/`title` are stashed and cannot break HTML-tag boundaries for `typography` (`SEC-12`).
  - Added 9 `SEC-12` regression tests (4 in `src/modules/tests/referenceLinks.test.ts`, 5 in `src/tests/security.test.ts`) covering multi-line `alt` and `title` with `  \n` / `\\\n` under `standardPreset` + `typography`.
  - Documented `SEC-12` in `docs/SECURITY.md`.
  - Removed inaccurate "strikethrough" wording from `extractPlainAlt()` comments and added **Supported syntax** / **Not supported** sections to `referenceLinks` exported JSDoc (`AGENTS.md` Module Syntax Documentation Rule).
- **Verification checks (developer run after Pass 1 fix)**:
  - `npm run typecheck`: PASS
  - `npx vitest run --no-color`: 27/27 files, 1,328/1,328 tests PASS (including `demo/tests/ui.test.ts` headless Chrome)
  - `npm run size:check`: Core Engine `847 B` gzip (`<= 1,024 B`, PASS); Presets `5,798 B` gzip; Full Library `9,347 B` gzip.
- **CommonMark 0.31.2 Conformance (`--profile=standard`)**:
  - `Link reference definitions`: `4/27 (14.8%)` → **`21/27 (77.8%)`** (`+17`)
  - `Links`: `32/90 (35.6%)` → **`63/90 (70.0%)`** (`+31`)
  - `Images`: `5/22 (22.7%)` → **`20/22 (90.9%)`** (`+15`)
  - `TOTAL`: `316/652 (48.5%)` → **`381/652 (58.4%)`** (`+65`)

## Steps to verify
1. Open the interactive demo (`npm run dev`) and confirm **Reference Links** appears in the module sidebar and is enabled under the **Standard** preset.
2. Enter reference-style links and images (full `[text][id]`, collapsed `[id][]`, shortcut `[id]`, `![foo *bar*][img]`) with definitions `[id]: https://example.com "Title"` and `[img]: https://example.com/a.png` — verify rendered HTML links/images work, definition lines are stripped, and image `alt` strips `*bar*` to `foo bar`.
3. Test edge cases:
   - Duplicate definitions (`[a]: /first` then `[a]: /second`) → first definition wins.
   - Case-insensitive & whitespace-collapsed labels (`[FOO  BAR]: /url` matched by `[foo bar]`).
   - Escaped brackets (`\[id]`, `!\[img]`, `\![id]`) and definitions inside fenced code blocks or 4-space indented blocks.
   - Coexistence with footnotes (`[^1]` and `[^1]: ...`) when `footnotes` is enabled.
   - Security: `[click][xss]` with `[xss]: javascript:alert(1)` renders plain `click`; `![`"onerror="alert(1)`][img]` escapes quotes with zero attribute breakout.

## Verification brake
- Pass 1 (parent `/verify-simon`): FAIL
  - [x] `[security]` `SEC-12`: Unstashed `\n` in `sanitizeLinkAttr()`, `extractPlainAlt()`, and `sanitizeDefAttr()` allowed `brs` to inject `<br>\n` inside multi-line `alt`/`title` attributes, breaking `typography`'s tag boundary so closing `"` became `”` and enabled zero-click `onerror=` XSS in Chromium.
  - [x] `[tests]` Missing `SEC-12` regression tests for multi-line `alt`/`title` under `standardPreset` + `typography` and missing `SEC-12` entry in `docs/SECURITY.md`.
  - [x] `[style]` Stale "strikethrough" mention in `extractPlainAlt()` JSDoc and missing Supported/Not-supported syntax sections in `referenceLinks` JSDoc.
- Pass 2 (Subagent ID: `c_be2e1bd47bd871c6`): **PASS** (2026-12-16) — Verified `SEC-12` fix across all 3 attribute sanitizers + 24 adversarial Chromium DOM combos (0 XSS / 0 sentinel leaks), `docs/SECURITY.md` + 9 tests, `Supported syntax`/`Not supported` JSDoc, `npm run typecheck`, 27/27 test files (1,328/1,328 tests incl. headless Chrome), and Core Engine `847 B` gzip (`<= 1,024 B`).

## Code improvement opportunities
- **URL percent-encoding of backslashes & non-ASCII characters (CommonMark #202, #206, #502)**: Neither `links.ts` nor `referenceLinks.ts` percent-encodes `\` (`%5C`) or non-ASCII characters in URLs yet. Adding a small shared URL-encoding helper in `src/internal/inlineLinkParser.ts` would close those remaining CommonMark link/reference-definition gaps in one place.
- **Reference labels containing inline code spans (`[`code`]: /url`)**: Because `inlineCode` stashes `` `code` `` as `<code>code</code>` in Phase 3, `normalizeInlineLabel()` currently sees `<code>code</code>` rather than `` `code` `` when matching a shortcut/collapsed reference whose label contains backticks. Rare in practice, but worth noting if full CommonMark §6.5 parity is pursued later.
- **Nested reference links inside image `alt` (`![foo [bar][ref]](url)`)**: `extractPlainAlt()` strips nested inline links/images (`[bar](url)` / `![bar](url)`) but does not expand nested reference links inside an inline image's `alt` text. Low impact in everyday Markdown; defer unless conformance priority calls for it.

## Completion checklist (do not skip)
- [x] All acceptance criteria verified
- [x] Typecheck passes (`npm run typecheck`)
- [x] Full test suite passes (`npx vitest run --no-color`)
- [x] Bundle size check passes (`npm run size:check`)
- [x] Security invariants verified (`security.test.ts` + `html-obfuscation.test.ts`)
- [x] Fresh `/verify-simon` subagent returned `PASS`
