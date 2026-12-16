# Issue #37: Unusual & Obfuscated HTML Tag Security Test Suite (Spaces, Tabs, Entities, Control Chars & Line Returns)

- **Type:** feature
- **Status:** ready-for-review
- **Review:** batch
- **Priority:** High (Security / XSS hardening)
- **Created:** 2026-12-16

## Executive Summary + Action Steps
Create a comprehensive security test suite (and fix any gaps uncovered) verifying that TinyMarkdown — across core (no HTML plugin), `htmlWhitelist`, and `htmlUnrestricted` — handles unusual and obfuscated HTML tags safely and gracefully when spaces, tabs, HTML entities, control characters (`\x00`–`\x1F`), and line returns (`\n`, `\r`, `\r\n`) are injected into odd locations.

**Action Steps:**
1. Build a systematic adversarial test matrix in `src/tests/security.test.ts` (or `src/tests/html-obfuscation.test.ts`) covering:
   - **Spaces / tabs / newlines in odd tag positions**: `< a href="...">`, `<script\t>alert(1)</script>`, `<img\n src=x\n onerror=alert(1)>`, `<a\r\n href="javascript:alert(1)">`, `<svg/\tonload=alert(1)>`, `<a/href="javascript:alert(1)">`.
   - **Spaces / tabs / newlines around `=` and attribute names/values**: `<a href \t=\n "javascript:alert(1)">`, `<a on\nclick="alert(1)">`, `<a href="java\tscript:alert(1)">`, `<a href="java\nscript:alert(1)">`, `<a href=" \x01javascript:alert(1)">`.
   - **HTML entities in odd locations**: `<a href="&#x6a;&#x61;vascript:alert(1)">`, `<a href="&#106&#97vascript&colon;alert(1)">`, `<a href="java&#x09;script:alert(1)">`, `<a href="java&#x0a;script:alert(1)">`, `<&#115;cript>alert(1)</script>`, `<img src=x on&#101;rror=alert(1)>`.
   - **Control characters & null bytes**: `\x00` (NUL), `\x01`–`\x08`, `\x0B` (VT), `\x0C` (FF), `\x0E`–`\x1F` (including `\u001A` sentinel), `\x7F` (DEL) inside tag names, attribute names, URL schemes, and attribute delimiters.
   - **Malformed / split / nested tag confusion**: unclosed `<a href="...`, nested `<a <script>>`, mismatched quotes (`href='javascript:alert(1)"`), slash-as-separator (`<img/src=x/onerror=alert(1)>`), backtick attributes (`` <img src=`x` onerror=alert(1)> ``), and multi-line tags split across blank lines.
2. Verify that under core (default) and `htmlWhitelist()`:
   - **Zero** executable scripts, event handlers (`on*`), `javascript:`/`vbscript:`/`data:` URLs, or unescaped dangerous tags ever survive into HTML output.
   - Parser never throws, hangs (ReDoS `< 50ms`), or corrupts surrounding valid Markdown.
3. Fix any edge-case bypasses or parser quirks uncovered in `src/modules/htmlWhitelist.ts`, `src/utils.ts`, or `src/engine.ts` while preserving minimal bundle size.

## Acceptance Criteria
- [x] Comprehensive obfuscated HTML tag test matrix added covering spaces, tabs, entities, control chars, and line returns in odd locations.
- [x] All payloads handled safely (zero XSS bypasses) and gracefully (no throws, no hangs, valid HTML output) under both core and `htmlWhitelist()`.
- [x] Any uncovered `htmlWhitelist` / `isSafeUrl` / parser gaps fixed with minimal bundle delta.
- [x] `npm run typecheck`, `npx vitest run --no-color` (including `ui.test.ts`), and `npm run size:check` pass; fresh `/verify-simon` returns `PASS`.

## Completion checklist (do not skip)
- [x] Adversarial HTML obfuscation test matrix implemented
- [x] Any uncovered security/parsing gaps fixed
- [x] `npm run typecheck`, `npm test`, `npm run size:check` pass
- [x] Fresh `/verify-simon` `PASS` recorded in `## Verification brake
- **Subagent ID:** `c_010f0aec517fb53f`
- **Verdict:** `PASS (2026-12-16) — Verified 341 persistent adversarial HTML obfuscation tests (873/873 total passing), SEC-08 sentinel leak fix, SEC-09 Phase-3 angle-bracket attribute escaping (+14 B Full gzip, +0 B Core), and docs/SECURITY.md updates.`


## Changes made 2026-12-16
- Created persistent hard-fail adversarial test suite `src/tests/html-obfuscation.test.ts` (341 tests) covering:
  - Spaces, tabs, CR/LF, VT/FF in odd tag, attribute, `=`, and URL scheme positions across core, `htmlWhitelist()`, and combined preset (`standardPreset` + `htmlWhitelist()` + `autolink({ emails: true, bareDomains: true })` + `typography`).
  - HTML entities (decimal, hex, uppercase `&#X`, leading zeros, semicolon-less, `&colon;`, `&Tab;`, `&NewLine;`, out-of-range numeric entities) in URLs, tag names, and event handlers.
  - Exhaustive control-character matrix (`\x00`–`\x1F` including `\u001A` sentinel, plus `\x7F`) across tag names, attribute names, delimiters, and URL schemes.
  - Malformed, split, nested, mismatched-quote, slash-separated, and backtick-quoted tags, plus `< 50ms` ReDoS timing checks across all safe parsers and `htmlUnrestricted`.
- Fixed two newly uncovered bugs in `src/modules/htmlWhitelist.ts` (+14 B gzipped on Full Library; +0 B on Core and Presets):
  - **SEC-08 (Sentinel leak)**: Excluded `\u001A` from attribute values in `HTML_TAG_REGEX` so tags wrapping Phase-3 `inlineCode` backtick spans (e.g. `` <a href=`javascript:alert(1)`> `` or `` <a href="`javascript:alert(1)`"> ``) cannot nest sentinels and leak raw `\u001A0\u001A` into emitted HTML attributes.
  - **SEC-09 (Phase-3 angle-bracket escaping)**: Escaped `<` and `>` alongside `"` when serializing `htmlWhitelist` attribute values so payloads like `<a title="><script>alert(1)</script>">` never emit raw `<script>` markup inside attributes.
- Updated `docs/SECURITY.md`: marked `SEC-07` as Fixed and documented `SEC-08` and `SEC-09` (plus updated Core Security Invariant #2, mutation ideas, and Regression Test Suite pointers).

## Steps to verify
1. Run `npm run typecheck` and confirm zero TypeScript errors.
2. Run `npx vitest run --no-color` and confirm all 23 test files (873 tests, including `src/tests/html-obfuscation.test.ts` and `demo/tests/ui.test.ts`) pass.
3. Run `npm run size:check` and confirm Core (`730 B`), Full Library (`6235 B`), and Presets (`3096 B`) all pass their gzipped budgets.
4. Spot-check the demo playground or CLI with:
   - `` <a href=`javascript:alert(1)`>click</a> `` (with `inlineCode` + `htmlWhitelist`): should render escaped `<a href=` with `<code>javascript:alert(1)</code>` and zero `\u001A` characters.
   - `<a title="><script>alert(1)</script>" href="https://example.com">click</a>` (with `htmlWhitelist`): should render `title="&gt;&lt;script&gt;alert(1)&lt;/script&gt;"`.
   - `<a href="java&#x09;script:alert(1)">click</a>` and `<img\n src=x\n onerror=alert(1)>`: should strip dangerous `href`/`onerror` with zero executable JS.

## Verification brake
- Pending fresh `/verify-simon` pass (handed off to parent Overseer because subagent spawning is unavailable in this subagent environment).

## Code improvement opportunities
- **`autolink` + `htmlWhitelist` nested `<a>` tags**: When `htmlWhitelist()` stashes `<a href="https://example.com">` as `\u001A0\u001A` in Phase 3, `autolink` (Phase 5) cannot see that it is inside an anchor tag when tracking `anchorDepth`, so `<a href="https://example.com">https://example.com</a>` can produce nested `<a><a ...>` tags. Not an XSS vector, but worth a small follow-up ticket if anchor nesting is undesirable.
- **`htmlUnrestricted` + `inlineCode` sentinel nesting**: `HTML_ANY_TAG_REGEX` in `src/modules/htmlUnrestricted.ts` uses `[^>]*`, which can similarly match `\u001A` from `inlineCode` if someone writes `` <a href=`foo`>bar</a> `` under `htmlUnrestricted` + `inlineCode`. Excluding `\u001A` (i.e. `[^>\u001A]*`) would prevent sentinel leaks there too.
- **Custom URL attributes in `htmlWhitelist`**: Currently `htmlWhitelist` validates `href`, `src`, and `poster` with `isSafeUrl()`. If users configure custom `tagAttributes` containing other URL-bearing attributes (`action`, `formaction`, `xlink:href`, `cite`, `srcset`), validating a broader URL-attribute set or exposing a `urlAttributes` option could harden custom configurations further.

### Verifier Notes (`c_010f0aec517fb53f`)
- Add regex subpattern comments to `assertNoXssInHtml` helper.
- Document safe trade-off: backtick pairs inside quoted whitelisted attributes are escaped as text when `inlineCode` is active.
