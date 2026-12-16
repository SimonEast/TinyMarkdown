# Issue #37: Unusual & Obfuscated HTML Tag Security Test Suite (Spaces, Tabs, Entities, Control Chars & Line Returns)

- **Type:** feature
- **Status:** ready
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
- [ ] Comprehensive obfuscated HTML tag test matrix added covering spaces, tabs, entities, control chars, and line returns in odd locations.
- [ ] All payloads handled safely (zero XSS bypasses) and gracefully (no throws, no hangs, valid HTML output) under both core and `htmlWhitelist()`.
- [ ] Any uncovered `htmlWhitelist` / `isSafeUrl` / parser gaps fixed with minimal bundle delta.
- [ ] `npm run typecheck`, `npx vitest run --no-color` (including `ui.test.ts`), and `npm run size:check` pass; fresh `/verify-simon` returns `PASS`.

## Completion checklist (do not skip)
- [ ] Adversarial HTML obfuscation test matrix implemented
- [ ] Any uncovered security/parsing gaps fixed
- [ ] `npm run typecheck`, `npm test`, `npm run size:check` pass
- [ ] Fresh `/verify-simon` `PASS` recorded in `## Verification brake`
