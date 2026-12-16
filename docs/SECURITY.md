# TinyMarkdown Security & Audit Log

Living reference of security invariants, historical vulnerabilities, fixes (with ticket & commit references), and mutation patterns for future security audits. Agents performing code reviews or security audits should read this file and adapt past vectors to probe for novel bypasses.

## Core Security Invariants
1. **Untrusted Markdown by default**: Core + standard modules must never emit executable scripts, `on*` event handlers, or dangerous URL schemes (`javascript:`, `vbscript:`, `data:`, `file:`) unless the developer explicitly opts into `htmlUnrestricted`.
2. **Sentinel stash isolation**: User input must never be able to forge or collide with internal `\u001A<id>\u001A` stash tokens.
3. **Decode before validate**: Any attribute or URL sanitizer running before browser HTML parsing must decode HTML entities (decimal, hex, named, with or without trailing semicolons) and strip ASCII control characters before checking `isSafeUrl()`.
4. **No raw fallbacks after Phase 4**: Render/post-processing hooks must never fall back to unescaped Phase 2 text if a rendered lookup misses.
5. **Linear-time regexes (ReDoS safety)**: Inline/block regexes must avoid overlapping alternations or nested quantifiers on untrusted input (`< 50ms` worst-case budget).

## Historical Findings & Fixes

| ID | Category | Component | Summary & Minimal Repro | Status | Fixed In |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **SEC-01** | XSS (Critical) | `src/modules/footnotes.ts` | Footnote IDs containing `"` or `&` (e.g., `[^a"b]: <script>alert(1)</script>`) caused an `escapeAttr` mismatch between `data-fn-id` and `referencedOrder`, falling back to raw unescaped `state.definitions.get(id)`. | **Fixed** | Ticket `#31` (`764366b`) |
| **SEC-02** | XSS (Critical) | `src/engine.ts` | Literal `\u001A` characters in user input were not stripped in Phase 1. Injecting `\u001A0\u001A` inside link titles/URLs or fenced code blocks restored stashed HTML from other plugins, enabling attribute breakout and `<pre><code>` HTML injection. | **Fixed** | Ticket `#31` (`764366b`) |
| **SEC-03** | XSS (Critical) | `src/modules/htmlWhitelist.ts` | HTML entity-encoded protocols (`<a href="&#106;avascript:alert(1)">`, `javascript&colon;alert(1)`, omitted semicolons) bypassed `isSafeUrl()` because `&` was neither decoded before validation nor escaped in `escapeAttr()`. | **Fixed** | Ticket `#31` (`764366b`) |
| **SEC-04** | XSS (High) | `src/modules/htmlWhitelist.ts` | `<video poster="javascript:alert(1)">` was permitted by `DEFAULT_TAG_ATTRIBUTES.video` while URL validation only checked `href` and `src`. | **Fixed** | Ticket `#31` (`764366b`) |
| **SEC-05** | ReDoS (Medium) | `src/modules/links.ts`, `src/modules/images.ts` | Escaped-bracket pattern `((?:\\.|[^\]])*)` had overlapping alternation on `\`, causing exponential backtracking on long backslash runs without a closing `]`. Fixed to `((?:\\.|[^\]\\])*)`. | **Fixed** | Ticket `#31` (`764366b`) |
| **SEC-06** | XSS / Order (Medium) | `src/modules/htmlUnrestricted.ts` | Shared inline priority `10` with `inlineCode`; registering `htmlUnrestricted` before `inlineCode` allowed raw HTML inside backtick code spans to bypass escaping. Bumped priority to `15`. | **Fixed** | Ticket `#31` (`764366b`) |
| **SEC-07** | Hardening (Open) | Core & HTML plugins | Systematic adversarial matrix for unusual/obfuscated HTML tags with spaces, tabs, entities, control chars (`\x00`–`\x1F`), and line returns injected into odd locations. | **Queued** | Ticket `#37` |

## Mutation Ideas for Future Security Audits
When auditing new or existing modules, morph the findings above along these axes:
- **From SEC-01 (lookup-key mismatch / raw fallback)**: Check every `Map`/`Record` lookup in render hooks (`footnotes`, `tables`, future `citations`/`abbreviations`) — what happens if a user-supplied key contains `"`, `'`, `&`, `<`, `>`, or prototype keys (`__proto__`, `constructor`, `toString`)?
- **From SEC-02 (sentinel & control-char injection)**: Probe any module that uses custom delimiters, placeholders, or `context.stash` with `\u001A`, `\u0000`–`\u001F`, Unicode surrogates, and cross-plugin combinations (`htmlWhitelist` + `links` + `autolink` + `typography`).
- **From SEC-03 & SEC-04 (entity/whitespace obfuscation & new URL attributes)**: Test mixed decimal/hex/named entities (with omitted semicolons, leading zeros `&#0000106;`, embedded tabs/newlines `java&#x09;script:`) on *every* URL-accepting attribute — including custom `tagAttributes` (`formaction`, `xlink:href`, `srcset`, `cite`, `action`, `background`).
- **From SEC-05 (ReDoS)**: Fuzz every new regex (especially `autolink`, `typography`, `codeBlocks`, `tables`) with 500–2,000 repeated delimiters, unmatched brackets/quotes, and trailing punctuation under a `< 50ms` timing assertion.
- **From SEC-06 (plugin registration order)**: Test security-sensitive plugins registered in *reverse* order relative to `inlineCode`, `codeBlocks`, `links`, and `htmlWhitelist`.

## Regression Test Suite
- Hard-fail security regressions live in `src/tests/security.test.ts` (runs on every `npm test`), supplemented by module-level XSS tests in `src/modules/tests/*.test.ts`.
