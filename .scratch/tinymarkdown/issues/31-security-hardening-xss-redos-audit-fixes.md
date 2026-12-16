# Issue #31: Security Hardening — Fix Confirmed XSS & ReDoS Vulnerabilities (#24, #26, #27, #28)

- **Type:** bug
- **Status:** ready
- **Review:** batch
- **Priority:** Critical (blocks resolving #24, #26, #27, #28)
- **Created:** 2026-12-16

## Executive Summary + Action Steps
During the Focus (a) and (c) audits of `ready-for-review` tickets `#22`–`#30`, three live XSS vulnerabilities and one ReDoS regex bug were verified against the current `main` branch (`22f4063`).

**Action Steps:**
1. Strip literal `\u001A` sentinel characters from user input in Phase 1 (`src/engine.ts`) so attackers cannot trigger sentinel spoofing / attribute breakout XSS or inject HTML inside `<pre><code>`.
2. Remove the raw unescaped `state.definitions.get(id)` fallback in `src/modules/footnotes.ts:184` (key rendered definitions by numeric index or escape fallback) so footnote IDs containing `"` or `&` cannot inject raw `<script>` tags.
3. Harden `src/modules/htmlWhitelist.ts`: decode HTML entities before `isSafeUrl()` (and escape `&` or reject entity-obfuscated dangerous schemes) and add `'poster'` to the URL-validated attributes alongside `'href'` and `'src'`.
4. Fix overlapping backslash alternation in `src/modules/links.ts:16` and `src/modules/images.ts:15` (`(?:\\.|[^\]])*` → `(?:\\.|[^\]\\])*`) to eliminate exponential ReDoS backtracking.
5. Bump `src/modules/htmlUnrestricted.ts` inline priority from `10` to `15` so it runs *after* `inlineCode` (`10`) and cannot execute raw HTML inside backtick code spans.
6. Add a dedicated hard-fail `src/tests/security.test.ts` covering all of the above plus `markdown-it`'s `xss.txt` vectors, and verify via a fresh `/verify-simon` pass.

## Verified Repros
1. **Footnote Raw Fallback XSS (`src/modules/footnotes.ts:184`)**:
   - Input: `See note[^a"b].\n\n[^a"b]: <script>alert(1)</script>`
   - Current output: `<li id="fn-1"><script>alert(1)</script> ...</li>`
2. **Sentinel Stash Injection (`src/engine.ts:86-90, 127`)**:
   - Input (with `links` + `htmlWhitelist`): `<b class="x" title="y">z</b> [click](https://example.com "a\u001A0\u001A")`
   - Current output: Breaks out of `title="..."` attribute.
   - Input (with `codeBlocks` + `inlineCode`): ```` ```\n\u001A0\u001A\n```\n\n`hello` ````
   - Current output: Injects `<code>hello</code>` inside `<pre><code>`.
3. **HTML Whitelist Protocol Bypass (`src/modules/htmlWhitelist.ts:197`)**:
   - Input 1: `<a href="&#106;avascript:alert(1)">click</a>` and `<a href="javascript&colon;alert(1)">click</a>`
   - Input 2: `<video poster="javascript:alert(1)"></video>`
4. **ReDoS (`src/modules/links.ts:16`, `src/modules/images.ts:15`)**:
   - Pattern `\[((?:\\.|[^\]])*)\]` backtracks exponentially on `'[' + '\\'.repeat(30)`.
5. **Priority Collision (`src/modules/htmlUnrestricted.ts`)**:
   - `tinyMarkdown(htmlUnrestricted, inlineCode)('`<script>alert(1)</script>`')` stashes raw `<script>` before `inlineCode` escapes it.

## Acceptance Criteria
- [ ] All 5 repros above are eliminated and covered by automated regression tests in `src/tests/security.test.ts`.
- [ ] `npm run typecheck`, `npm test`, and `npm run size` pass with minimal bundle impact (target `< 120 B` gzip net delta across all fixes).
- [ ] Fresh `/verify-simon` subagent returns `PASS`.

## Completion checklist (do not skip)
- [ ] Implementation matches acceptance criteria
- [ ] Security / XSS tests added and passing
- [ ] `npm run typecheck`, `npm test`, `npm run size` pass
- [ ] Fresh `/verify-simon` `PASS` recorded in `## Verification brake`
