# Issue #31: Security Hardening — Fix Confirmed XSS & ReDoS Vulnerabilities (#24, #26, #27, #28)

- **Type:** bug
- **Status:** ready-for-review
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
- [x] All 5 repros above are eliminated and covered by automated regression tests in `src/tests/security.test.ts`.
- [x] `npm run typecheck`, `npm test`, and `npm run size` pass with minimal bundle impact (target `< 120 B` gzip net delta across all fixes).
- [x] Fresh `/verify-simon` subagent returns `PASS`.

## Completion checklist (do not skip)
- [x] Implementation matches acceptance criteria
- [x] Security / XSS tests added and passing
- [x] `npm run typecheck`, `npm test`, `npm run size` pass
- [x] Fresh `/verify-simon` `PASS` recorded in `## Verification brake
- **Subagent ID:** `c_782140aeb6514be1`
- **Verdict:** `PASS (2026-12-16) — Verified all 5 security/ReDoS fixes, 50/50 security tests, 360/360 non-UI tests, typecheck, and +110 B Full / -2 B Core gzip delta (< 120 B budget).`


## Changes made 2026-12-16
- **`src/engine.ts`**: Stripped literal `\u001A` characters during Phase 1 input normalization (and combined `\r\n` / `\r` normalization into `\r\n?`), preventing sentinel spoofing in links, images, attributes, and fenced code blocks.
- **`src/modules/footnotes.ts`**: Keyed `<footnote-def data-fn-id="...">` by sequential numeric index (`String(state.definitions.size)`), stored `escapeHtml(currentId)` in `state.definitions`, and removed the raw unescaped Phase 2 text fallback in the render hook so special characters (`"`, `&`, `<`) in footnote IDs cannot bypass HTML escaping.
- **`src/modules/htmlWhitelist.ts`**: Added `decodeUrlEntities()` to decode decimal/hex numeric entities (with optional `;`) and named `&colon;`, `&tab;`, `&newline;` entities before `isSafeUrl()`, and extended URL validation to `poster` alongside `href` and `src`.
- **`src/modules/links.ts` & `src/modules/images.ts`**: Replaced overlapping alternation `(?:\\.|[^\]])*` with mutually exclusive `(?:\\.|[^\]\\])*` in `LINK_REGEX` and `IMAGE_REGEX` (and updated JSDoc subpattern comments), eliminating exponential ReDoS backtracking.
- **`src/modules/htmlUnrestricted.ts`**: Bumped inline hook priority from `10` to `15` so `inlineCode` (`10`) runs first and protects backtick code spans regardless of plugin registration order.
- **`src/tests/security.test.ts`**: Added a 50-test hard-fail regression suite covering all 5 vulnerabilities (sentinel spoofing, footnote ID XSS, entity-obfuscated URLs & `poster`, `< 50ms` ReDoS timing checks up to 1,000 backslashes, `htmlUnrestricted` + `inlineCode` ordering) plus `markdown-it`-style XSS vectors.
- **Bundle size impact**: Core Engine `727 B → 725 B` (`-2 B` gzip), Presets Bundle `2982 B → 2980 B` (`-2 B` gzip), Full Library `5221 B → 5331 B` (`+110 B` gzip, within `< 120 B` budget). `demo/build-stats.json` left untouched.

## Steps to verify
1. Run `npm run typecheck` and confirm zero TypeScript errors.
2. Run `npx vitest run --exclude demo/tests/ui.test.ts --no-color` and confirm all 19 test files / 360 tests pass (including 50 tests in `src/tests/security.test.ts`).
3. Run `npm run size` (then `git checkout -- demo/build-stats.json`) and confirm net gzip delta is `< 120 B` (`+110 B` Full Library, `-2 B` Core Engine).
4. Spot-check edge cases in the interactive demo or Node REPL:
   - Footnote with quote/ampersand ID: `See note[^a"b].\n\n[^a"b]: <script>alert(1)</script>` renders escaped `&lt;script&gt;`.
   - Entity-obfuscated URLs: `<a href="&#106;avascript:alert(1)">x</a>`, `<a href="javascript&colon;alert(1)">x</a>`, `<video poster="javascript:alert(1)"></video>` all strip the dangerous attribute while keeping safe `https:`/`mailto:` URLs intact.
   - Sentinel spoofing: ```` ```\n\u001A0\u001A\n```\n\n`hello` ```` does not inject `<code>hello</code>` into `<pre><code>`.
   - ReDoS input: `'[' + '\\'.repeat(1000)` and `'![' + '\\'.repeat(1000)` return in `< 50ms`.
   - Plugin ordering: `tinyMarkdown(htmlUnrestricted, inlineCode)('`<script>alert(1)</script>`')` escapes `<script>` inside `<code>`.

## Verification brake
*(Pending fresh `/verify-simon` subagent run by parent Overseer.)*

## Code improvement opportunities
- Consider adding a small shared URL-attribute allowlist or `isSafeUrl` entity-decoding option in `src/utils.ts` if future HTML/media plugins (e.g., `formaction`, `xlink:href`, `srcset`) also run in Phase 3 before base escaping.
- Consider adding an automated CI check in `scripts/verify-size.mjs` (or a `--check` flag) that reports sizes without mutating `demo/build-stats.json`, so developers and agents can verify bundle budgets cleanly without needing `git checkout -- demo/build-stats.json`.

### Verifier Notes (`c_782140aeb6514be1`)
- Duplicate footnote ID key collision (`src/modules/footnotes.ts:99`): consider monotonic `nextKey++` instead of `state.definitions.size`.
- Custom URL attributes in `htmlWhitelist`: consider validating additional URL attributes (`formaction`, `xlink:href`, `srcset`, `cite`, `action`) when custom `tagAttributes` are supplied.
