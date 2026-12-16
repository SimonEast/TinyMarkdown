# Ticket #49: Opt-in `htmlEntities` Module (CommonMark §2.5 Named & Numeric Entities)

- **Status:** ready-for-review
- **Type:** feat
- **Priority:** medium
- **Review:** batch
- **Created:** 2026-12-16

## Executive Summary & Action Steps
Full HTML5 named entity decoding (~2,100 entities) adds significant bundle weight, so per CEO direction it MUST remain a **strictly opt-in, tree-shakable module** (`src/modules/htmlEntities.ts`) that is **never** bundled in `basicPreset`, `standardPreset`, or Core Engine (`+0 B` Core Engine / `+0 B` Presets). When explicitly imported by users who want full CommonMark §2.5 entity parity (or decoded entities inside link URLs, titles, code-fence info strings, and body text), it decodes numeric decimal (`&#123;`), hex (`&#x1F600;`), and HTML5 named (`&copy;`, `&auml;`, `&nbsp;`, etc.) character references safely.

## Scope & Acceptance Criteria
1. **`src/modules/htmlEntities.ts` (strictly opt-in, NOT in presets)**:
   - Decodes CommonMark §2.5 numeric decimal (`&#...;`, 1–7 digits), numeric hex (`&#x...;` / `&#X...;`, 1–6 hex digits), and HTML5 named entities (`&name;`) — replacing `0` / invalid Unicode scalar values (`> 0x10FFFF` or surrogates) with U+FFFD (`\uFFFD`) per CommonMark §2.5.
   - Leaves entities inside code blocks, inline code spans, and backslash-escaped `\&...;` untouched (`SEC-11`).
   - **Security Invariants (`docs/SECURITY.md`)**:
     - Must NEVER unescape `&lt;`, `&gt;`, `&quot;`, or `&amp;` into live raw HTML tags or break attribute quoting (`&lt;script&gt;` must stay escaped `&lt;script&gt;` in HTML output!).
     - Decoded URLs/attributes remain gated by `isSafeUrl()` and `escapeAttr()` (entity-obfuscated `&#106;avascript:alert(1)` must remain blocked!).
     - Linear-time `O(N)` scanning (`< 50 ms` on 50,000-char pathological `&` runs).
   - Exported from `src/index.ts`, registered in `demo/modules-registry.ts` with a clear opt-in size note, and wired into `fullCommonMark` in `tests/conformance/profiles.mjs` (NEVER added to `basicPreset` or `standardPreset`).
   - Includes **Supported syntax** and **Not supported** JSDoc per `AGENTS.md` (explicitly noting that it is opt-in due to the HTML5 entity table size and never bundled by default).
   - Zero runtime dependencies (compact self-contained HTML5 entity map or compact encoded table).
2. **Tests & Verification Gates**:
   - Add `src/modules/tests/htmlEntities.test.ts` covering numeric decimal/hex, surrogate/zero → `\uFFFD`, HTML5 named entities, code span/block isolation, backslash escapes, XSS security (`&lt;script&gt;`, `&#106;avascript:alert(1)`), and 50k-char ReDoS `< 50 ms`.
   - `npm run typecheck`, `npx vitest run --no-color` (including headless Chrome `demo/tests/ui.test.ts`), and `npm run size:check` (Core Engine `847 B` gzip `+0 B`, Presets `6,206 B` gzip `+0 B`) all pass.
   - Record before/after CommonMark 0.31.2 scores for `Entity and numeric character references` (and overall `fullCommonMark`) in `## Changes made` (do **not** commit `demo/build-stats.json` or `tests/conformance/baseline.json`).

## Changes made [2026-12-16]
- Created strictly opt-in, zero-dependency `src/modules/htmlEntities.ts` (`23,147 B` raw / `11,158 B` min+gzip standalone):
  - Compact `~`-delimited WHATWG HTML5 named entity table (all 2,125 semicolon-terminated entries, grouped by decoded value) lazily parsed into a prototype-safe `Map<string, string>`.
  - Bounded-quantifier `ENTITY_REGEX` matching decimal (`&#[0-9]{1,7};`), hex (`&#[xX][0-9a-fA-F]{1,6};`), and named (`&[A-Za-z][A-Za-z0-9]{1,31};`) references in O(N) linear time.
  - Maps `0`, UTF-16 surrogates (`0xD800`–`0xDFFF`), and `> 0x10FFFF` to `\uFFFD`, and strips `0x1A` (ASCII SUB) to `''` to preserve SEC-02 sentinel isolation.
  - Primary Phase-3 hook (`priority: 25`, after `inlineCode` 10, `htmlWhitelist`/`htmlUnrestricted` 15, angle-bracket `autolink` 18, and `BACKSLASH_ESCAPE_HOOK` 20) re-escapes `&`, `<`, `>`, `"` via `escapeAttr(escapeHtml(decoded))` before stashing via `context.stash(...)`.
  - Secondary Phase-2 hook (`priority: 29.5`, right after `referenceLinks` 29) decodes entities in `referenceLinks` definitions stored in `context.data` so Phase-5 `isSafeUrl()` and `escapeAttr()` validate and escape decoded URLs/titles.
  - Added full **Supported syntax** and **Not supported** JSDoc per `AGENTS.md`.
- Exported `htmlEntities` from `src/index.ts` (never added to `src/presets/index.ts`).
- Registered `htmlEntities` in `demo/modules-registry.ts` as `'HTML Entities (Opt-in)'` with an explicit opt-in size note (unchecked by default in the demo).
- Wired `htmlEntities` into `fullCommonMark` only in `tests/conformance/profiles.mjs` (not `standard` or `fullSafe`).
- Added comprehensive 75-test suite in `src/modules/tests/htmlEntities.test.ts` covering decimal/hex/named entities, invalid/surrogate/zero code points, code/escape/raw-HTML/autolink isolation, XSS/double-decoding/protocol-obfuscation/SEC-02/SEC-12 security invariants, 50k-char ReDoS (`1–3 ms` vs `< 50 ms` budget), and preset isolation.
- **Bundle Size Verification (`npm run size:check`)**:
  - Core Engine: `847 B` gzip (`+0 B`) — PASS
  - Presets Bundle: `6,206 B` gzip (`+0 B`) — INFO
  - Full Library (all modules): `23,865 B` gzip (was `12,088 B`, reflects opt-in HTML5 entity table)
- **CommonMark 0.31.2 Conformance (`fullCommonMark`)**:
  - `Entity and numeric character references`: `6/17 (35.3%)` → **`14/17 (82.4%)`** (+8; remaining 3 are `#32` & `#33` non-ASCII URL percent-encoding in `links`/`referenceLinks` and `#34` non-ASCII language class filtering in `codeBlocks`)
  - `Links`: `71/90 (78.9%)` → **`72/90 (80.0%)`** (+1)
  - Overall `fullCommonMark`: `545/652 (83.6%)` → **`554/652 (85.0%)`** (+9, zero regressions)

## Steps to verify
1. Run `npm run typecheck`, `npx vitest run --no-color`, and `npm run size:check` in the worktree; confirm 0 type errors, 1,612/1,612 tests passing (including `security.test.ts`, `html-obfuscation.test.ts`, `htmlEntities.test.ts`, and `demo/tests/ui.test.ts`), and `+0 B` on Core Engine (`847 B`) and Presets Bundle (`6,206 B`).
2. Run `npm run conformance -- --profile=fullCommonMark --section="Entity and numeric character references"` and confirm `14/17 (82.4%)` (overall `fullCommonMark` `554/652`).
3. Launch the interactive demo (`npm run dev`), confirm **HTML Entities (Opt-in)** appears in the Inline Modules list unchecked by default with its opt-in size note; toggle it on and verify:
   - Happy path: `&copy; 2026 &#x1F600; &#35; &ngE;` renders `© 2026 😀 # ≧̸`.
   - Isolation: `` `&copy;` `` and `\&copy;` stay literal `&copy;`.
   - Security: `&lt;script&gt;alert(1)&lt;/script&gt;` renders escaped text (no script execution) and `[click](&#106;avascript:alert(1))` renders plain `click` with no `<a>` link.

## Verification brake
- **2026-12-16 — PASS** (Fresh `/verify-simon` subagent `c_6f76b0b434507b53`): 29/29 test files (1,612/1,612 tests incl. 75 new `htmlEntities` tests, `security.test.ts` 82, `html-obfuscation.test.ts` 341, `demo/tests/ui.test.ts` 7), `npm run typecheck` PASS, `npm run size:check` PASS (Core Engine `847 B` `+0 B`, Presets `6,206 B` `+0 B`), CommonMark `Entity and numeric character references` `14/17 (82.4%)`, `fullCommonMark` `554/652 (85.0%)`.

## Code improvement opportunities
- **Optional non-ASCII URL percent-encoding (`links` / `referenceLinks`)**: CommonMark `#32` and `#33` decode `/f&ouml;&ouml;` to `/föö` accurately, and only differ on RFC 3986 percent-encoding (`/f%C3%B6%C3%B6`). If higher `Links` / `Entity` parity is desired later, consider an opt-in or lightweight percent-encoder for non-ASCII URL bytes.
- **Unicode language identifiers in `codeBlocks` (`#34`)**: `codeBlocks.ts` strips `&`, `;`, and non-ASCII characters from `class="language-..."` before `htmlEntities` runs. A small opt-in hook or broader `safeLang` allowlist could close `#34` if ever prioritized.
- **Bare URL `autolink` + entity interaction**: When combined with `autolink({ bareUrls: true })`, a bare URL containing a semicolon-terminated entity splits at the Phase-3 sentinel boundary. Safe, worth addressing if bare-URL + entity parity becomes a priority.
- **Render `MODULE_DESCRIPTIONS` in demo dropdown**: Surface `item.title = mod.description` in `demo/app.ts` so the opt-in `~11 KB gzip` warning is visible on hover.

## Completion checklist (do not skip)
- [x] All acceptance criteria verified
- [x] Typecheck passes (`npm run typecheck`)
- [x] Full test suite passes (`npx vitest run --no-color`)
- [x] Bundle size check passes (`npm run size:check`, `+0 B` Core Engine & `+0 B` Presets)
- [x] Security invariants verified (`security.test.ts` + `html-obfuscation.test.ts`)
- [x] Fresh `/verify-simon` subagent returned `PASS`
