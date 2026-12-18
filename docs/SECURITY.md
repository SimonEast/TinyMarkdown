# Security Policy

## Supported Versions

Security fixes are released on the latest `1.x` minor/patch version. Earlier pre-1.0 versions are not supported.

| Version | Supported |
| :--- | :--- |
| `1.x` (latest) | Yes |
| `< 1.0` | No |

## Reporting a Vulnerability

**Please do not open a public GitHub issue for security vulnerabilities.**

Instead, report vulnerabilities privately through GitHub Security Advisories:
https://github.com/SimonEast/TinyMarkdown/security/advisories

To help reproduce and resolve the issue quickly, please include:
- The minimal Markdown input that triggers the issue.
- The TinyMarkdown version and enabled preset or module list (plus any custom plugin options).
- The expected safe HTML output versus the actual HTML output (and browser/environment details if relevant).

### Response & Disclosure Process
- **Acknowledgement:** Maintainers aim to acknowledge private reports within **3 business days**.
- **Triage & Fix:** Confirmed vulnerabilities are prioritized for a patch release along with regression tests and an entry in the audit log below.
- **Coordinated Disclosure:** Please allow time for a fix and npm release before public disclosure. Credit will be given in the advisory and release notes unless you prefer to remain anonymous.

## Security Scope

TinyMarkdown is designed to safely render **untrusted Markdown by default**:
- Core and all standard modules escape raw HTML, neutralize dangerous URL schemes (`javascript:`, `vbscript:`, `data:`, `file:`, protocol-relative `//`, and backslash-authority variants), and guard against ReDoS and stack-overflow DoS vectors.
- **`htmlUnrestricted` is explicitly unsafe for untrusted input:** opting into `htmlUnrestricted` bypasses HTML escaping by design and should only be used with trusted content or paired with a downstream HTML sanitizer (such as DOMPurify).
- Custom `htmlWhitelist` overrides (such as adding `script`/`iframe` tags or unsafe attributes) weaken the default policy at the caller's discretion.

---

# TinyMarkdown Security & Audit Log

Living reference of security invariants, historical vulnerabilities, fixes (with ticket & commit references), and mutation patterns for future security audits. Agents performing code reviews or security audits should read this file and adapt past vectors to probe for novel bypasses.

## Core Security Invariants
1. **Untrusted Markdown by default**: Core + standard modules must never emit executable scripts, `on*` event handlers, or dangerous URL schemes (`javascript:`, `vbscript:`, `data:`, `file:`) unless the developer explicitly opts into `htmlUnrestricted`.
2. **Sentinel stash isolation**: User input must never be able to forge or collide with internal `\u001A<id>\u001A` stash tokens, and Phase-3 plugins must never nest another plugin's `\u001A` sentinel inside a newly stashed tag.
3. **Decode before validate**: Any attribute or URL sanitizer running before browser HTML parsing must decode HTML entities (decimal, hex, named, with or without trailing semicolons) and strip ASCII control characters before checking `isSafeUrl()`.
4. **No raw fallbacks after Phase 4**: Render/post-processing hooks must never fall back to unescaped Phase 2 text if a rendered lookup misses.
5. **Linear-time regexes & iterative nesting (DoS safety)**: Inline/block regexes must avoid overlapping alternations or nested quantifiers on untrusted input (`< 50ms` worst-case budget), and recursive block parsers must use explicit iterative stacks to prevent call-stack overflows.

## Historical Findings & Fixes

| ID | Category | Component | Summary & Minimal Repro | Status | Fixed In |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **SEC-01** | XSS (Critical) | `src/modules/footnotes.ts` | Footnote IDs containing `"` or `&` (e.g., `[^a"b]: <script>alert(1)</script>`) caused an `escapeAttr` mismatch between `data-fn-id` and `referencedOrder`, falling back to raw unescaped `state.definitions.get(id)`. | **Fixed** | Ticket `#31` (`764366b`) |
| **SEC-02** | XSS (Critical) | `src/engine.ts` | Literal `\u001A` characters in user input were not stripped in Phase 1. Injecting `\u001A0\u001A` inside link titles/URLs or fenced code blocks restored stashed HTML from other plugins, enabling attribute breakout and `<pre><code>` HTML injection. | **Fixed** | Ticket `#31` (`764366b`) |
| **SEC-03** | XSS (Critical) | `src/modules/htmlWhitelist.ts` | HTML entity-encoded protocols (`<a href="&#106;avascript:alert(1)">`, `javascript&colon;alert(1)`, omitted semicolons) bypassed `isSafeUrl()` because `&` was neither decoded before validation nor escaped in `escapeAttr()`. | **Fixed** | Ticket `#31` (`764366b`) |
| **SEC-04** | XSS (High) | `src/modules/htmlWhitelist.ts` | `<video poster="javascript:alert(1)">` was permitted by `DEFAULT_TAG_ATTRIBUTES.video` while URL validation only checked `href` and `src`. | **Fixed** | Ticket `#31` (`764366b`) |
| **SEC-05** | ReDoS (Medium) | `src/modules/links.ts`, `src/modules/images.ts` | Escaped-bracket pattern `((?:\\.|[^\]])*)` had overlapping alternation on `\`, causing exponential backtracking on long backslash runs without a closing `]`. Fixed to `((?:\\.|[^\]\\])*)`. | **Fixed** | Ticket `#31` (`764366b`) |
| **SEC-06** | XSS / Order (Medium) | `src/modules/htmlUnrestricted.ts` | Shared inline priority `10` with `inlineCode`; registering `htmlUnrestricted` before `inlineCode` allowed raw HTML inside backtick code spans to bypass escaping. Bumped priority to `15`. | **Fixed** | Ticket `#31` (`764366b`) |
| **SEC-07** | Hardening (High) | Core & HTML plugins | Systematic adversarial matrix (`src/tests/html-obfuscation.test.ts`, 341 tests) for unusual/obfuscated HTML tags with spaces, tabs, entities, control chars (`\x00`–`\x1F`, `\x7F`), line returns, malformed/nested tags, and ReDoS timing checks (`< 50ms`) across core, `htmlWhitelist()`, combined presets, and `htmlUnrestricted`. | **Fixed** | Ticket `#37` |
| **SEC-08** | Sentinel Leak (High) | `src/modules/htmlWhitelist.ts` | Backtick-quoted attributes (`` <a href=`javascript:alert(1)`> ``, `` <img src=`x` onerror=alert(1)> ``) or quoted backticks inside attributes were stashed by `inlineCode` (priority 10) into `\u001A0\u001A`, then matched by `HTML_TAG_REGEX` (priority 15) and re-stashed inside a second sentinel, leaking raw `\u001A0\u001A` into emitted HTML attributes. Fixed by excluding `\u001A` from attribute values in `HTML_TAG_REGEX`. | **Fixed** | Ticket `#37` |
| **SEC-09** | HTML Escaping (Medium) | `src/modules/htmlWhitelist.ts` | Because `htmlWhitelist` runs in Phase 3 (before Phase 4 `escapeHtml`), `escapeAttr()` only escaped `"` and emitted raw `<` and `>` verbatim inside attribute values (e.g. `<a title="><script>alert(1)</script>">`), breaking XML/XHTML parsers and downstream tag regexes. Fixed by escaping `<` and `>` alongside `"` in `htmlWhitelist` attribute serialization. | **Fixed** | Ticket `#37` |
| **SEC-10** | XSS (Critical) | `src/internal/inlineLinkParser.ts`, `src/modules/links.ts`, `src/modules/images.ts` | Phase-3 sentinels from `inlineCode` (priority 10) and `htmlWhitelist` (priority 15) containing raw `"`, `<`, `>` (e.g. `` ![`"onerror="alert(1)`](https://x.com/a.png) ``, `` [click](https://x.com/`"onclick="alert(1)`) ``, `[click](https://x.com/<a title="foo">)`) bypassed Phase-5 `escapeAttr()` and restored verbatim inside double-quoted attributes in Phase 6, enabling zero-click attribute-breakout XSS. Fixed by resolving sentinels via `context.unstash()` before escaping `"`, `<`, and `>` in `sanitizeLinkAttr()` (preserving inner HTML in link labels). | **Fixed** | Ticket `#40` |
| **SEC-11** | HTML Escape Bypass (Medium) | `src/modules/htmlWhitelist.ts`, `src/modules/htmlUnrestricted.ts`, `src/modules/inlineCode.ts`, `src/modules/autolink.ts` | Phase-3 inline plugins ran before `BACKSLASH_ESCAPE_HOOK` (priority 20) without checking preceding backslash parity, allowing backslash-escaped HTML tags (`\<script>alert(1)\</script>`, `\<img src=x onerror=alert(1)>`, `\<b>`) to bypass escaping and emit live HTML elements. Fixed via shared O(k) `isEscaped(text, index)` helper in `src/utils.ts` across all Phase-3 opening delimiters, plus Phase-3 angle-bracket `autolink` hardening (sentinel/quote rejection, `isSafeUrl()`, `%5C` encoding, and `escapeHtml()`). | **Fixed** | Ticket `#44` |
| **SEC-12** | XSS (Critical) | `src/internal/inlineLinkParser.ts`, `src/modules/referenceLinks.ts` | Multi-line `alt`/`title` attributes containing trailing `  \n` or `\\\n` were not stashed by `sanitizeLinkAttr()`, `extractPlainAlt()`, or `sanitizeDefAttr()`. When `brs` (priority 90) and `typography` (priority 90) ran, `brs` injected `<br>\n` inside the attribute and `typography` treated `>` as closing the tag, converting the closing ASCII `"` to curly `”` and leaving the attribute unclosed so a following `[c](onerror=alert(1)//)` executed zero-click JS on `<img>`. Fixed via shared `ATTR_STASH_TRIGGER` (`/[*_`~[\]\n]/`) stashing across all three attribute sanitizers. | **Fixed** | Ticket `#45` |
| **SEC-13** | XSS (Critical) | `src/modules/autolink.ts`, `src/modules/bold.ts`, `src/modules/italics.ts`, `src/modules/footnotes.ts` | **RT-01**: Phase-5 bare `autolink` emitted unstashed `<a href="...">` tags, allowing downstream `italics` (`*`/`_`) or `footnotes` (`[^a]`) + `typography` to inject `<em>`/`<sup>` inside `href`, convert the closing `"` to curly `”`, and promote a following `[x](onmouseover=alert(1)//)` into a live event handler (`tinyMarkdownQa`, `bareDomains`). Fixed by stashing Phase-5 bare autolink anchors via `context.stash()` and making `bold`, `italics`, and `footnotes` skip `<[^<>]+>` HTML tags and `\u001A\d+\u001A` sentinels. | **Fixed** | Ticket `#53` |
| **SEC-14** | ReDoS (Critical) | `src/engine.ts` | **RT-02**: Core Phase-1 outer blank-line trimming `.replace(/^(\s*\n)+|(\n\s*)+$/g, '')` suffered exponential $O(2^N)$ backtracking because `\s` overlapped `\n` (`'x' + '\n'.repeat(28) + 'a'` took `2,453 ms` across every preset and zero-plugin core). Fixed to linear $O(N)$ `.replace(/^(?:[^\S\n]*\n)+|(?:\n[^\S\n]*)+$/g, '')`. | **Fixed** | Ticket `#53` |
| **SEC-15** | XSS (High) | `src/modules/htmlWhitelist.ts` | **RT-03**: URL validation only checked `href`, `src`, and `poster`; custom `tagAttributes` (`action`, `formaction`, `data`, `cite`, `background`, `longdesc`, `lowsrc`, `dynsrc`, `codebase`, `classid`, `profile`, `manifest`, `icon`, `itemid`, `itemtype`, `usemap`, `archive`, `xlink:href`, `srcset`, `imagesrcset`, `ping`) and `iframe srcdoc` bypassed sanitization. Fixed by validating all 21 single-URL attributes, validating every candidate URL in `srcset`/`imagesrcset`/`ping` after entity decoding, and unconditionally stripping `srcdoc`. | **Fixed** | Ticket `#53` |
| **SEC-16** | Sentinel Leak (High) | `src/modules/lists.ts`, `src/modules/inlineCode.ts`, `src/modules/taskLists.ts` | **RT-04**: Loose multi-paragraph `lists` stashed `<p>`/`</p>` sentinels inside `['li', text]`, allowing `inlineCode` to match backticks across paragraph boundaries (`- first \`para\n\n  second\` para`), leaking literal `\u001A` sentinels and injecting raw `</p> <p>` inside `alt="..."`. Fixed by expanding loose items into separate `['li']`, `['p', ...]`, `['/li']` IR tuples and rejecting `\u001A` inside `inlineCode` spans. | **Fixed** | Ticket `#53` |
| **SEC-17** | Crash / DoS (High) | `src/modules/blockquotes.ts` | **RT-05**: Recursive `parseBlockquotesInto()` threw uncaught `RangeError: Maximum call stack size exceeded` on ~2,650 nested `> ` prefixes (5.3 KB). Fixed by replacing recursion with an explicit iterative LIFO work stack handling 5,000+ nesting levels in linear time. | **Fixed** | Ticket `#53` |
| **SEC-18** | Algorithmic DoS (High) | `src/modules/indentedCodeBlocks.ts` | **RT-06**: Unconditional `context.raw.indexOf(content, rawPos)` caused an $O(N^2)$ miss storm on blockquote-stripped blocks (`'> a\n> b\n\n'.repeat(5000)` took `165–177 ms`). Fixed by only querying `context.raw` when `inCode || startsIndented` outside blockquotes. | **Fixed** | Ticket `#53` |
| **SEC-19** | Tabnabbing (Medium) | `src/modules/htmlWhitelist.ts` | **RT-07**: Default `<a>` allowed `target="_blank"` without `rel="noopener noreferrer"`, permitted `rel="opener"`, and allowed arbitrary frame targets (`target="_top"`). Fixed by restricting `a[target]` to `_blank`, stripping `opener` from `rel`, and enforcing `rel="noopener noreferrer"` whenever `target="_blank"` is present. | **Fixed** | Ticket `#53` |
| **SEC-20** | DOM Clobbering / UI Redressing (Medium) | `src/modules/htmlWhitelist.ts` | **RT-08**: `DEFAULT_GLOBAL_ATTRIBUTES` permitted unprefixed `id` and arbitrary `class` by default across all 43 tags. Hardened default `globalAttributes` to `['title', 'dir', 'lang']`; hosts that need `id` or `class` opt in explicitly via `htmlWhitelist({ globalAttributes: [...] })`. | **Fixed** | Ticket `#53` |
| **SEC-21** | Algorithmic DoS (Medium) | `src/modules/footnotes.ts`, `src/modules/lists.ts` | **RT-09 & RT-10**: `footnotes.ts` used $O(N)$ `referencedOrder.indexOf(id)` and non-disjoint `/\[\^([^\]]+)\]/g` (`128 ms` / `62 ms` at 10k); `lists.ts` repeatedly sliced `itemText` on `'- '.repeat(10000)` (`57 ms`). Fixed with O(1) `Map<string, number>`, fast-exit when `definitions.size === 0`, `/\[\^([^\]\[\n]+)\]/g`, and a sticky `LIST_MARKER_STICKY` regex advancing `lastIndex` in-place. | **Fixed** | Ticket `#53` |
| **SEC-22** | Parser Differentials & URL Policy (Low) | `src/modules/htmlWhitelist.ts`, `src/utils.ts`, `src/modules/autolink.ts` | **RT-11–RT-14**: Deduplicated repeated attributes per tag (HTML5 first-attribute-wins); escaped malformed closing tags (`</b title="...">`) and restricted tag/attr separators to HTML5 ASCII whitespace `[ \t\n\f\r]` (rejecting `\v`, `\u00A0`); rejected protocol-relative (`//`, `///`) and backslash-authority (`\\`, `/\`, `\/`) URLs in `isSafeUrl()`; unstashed Phase-3 sentinels when tracking `anchorDepth` in `autolink.ts` to prevent nested `<a>` tags. | **Fixed** | Ticket `#53` |

## Mutation Ideas for Future Security Audits
When auditing new or existing modules, morph the findings above along these axes:
- **From SEC-01 (lookup-key mismatch / raw fallback)**: Check every `Map`/`Record` lookup in render hooks (`footnotes`, `tables`, future `citations`/`abbreviations`) — what happens if a user-supplied key contains `"`, `'`, `&`, `<`, `>`, or prototype keys (`__proto__`, `constructor`, `toString`)?
- **From SEC-02, SEC-08, SEC-10 & SEC-16 (sentinel & control-char injection / nested stashes / unescaped sentinels in attributes)**: Probe any module that uses custom delimiters, placeholders, or `context.stash` with `\u001A`, `\u0000`–`\x1F`, Unicode surrogates, and cross-plugin combinations (`inlineCode` + `htmlWhitelist` + `lists` + `links` + `autolink` + `typography`). Ensure Phase-2/Phase-3 plugins never stash block boundary tags inside inline text, Phase-3 regexes never match `\u001A` produced by earlier plugins, and Phase-5 attribute serializers always resolve sentinels via `context.unstash()` before escaping `"`, `<`, and `>`.
- **From SEC-03, SEC-04, SEC-09, SEC-15, SEC-19, SEC-20 & SEC-22 (entity/whitespace obfuscation, Phase-3 escaping, URL attrs & HTML5 parser differentials)**: Test mixed decimal/hex/named entities (with omitted semicolons, leading zeros `&#0000106;`, embedded tabs/newlines `java&#x09;script:`) on *every* URL-accepting attribute — including custom `tagAttributes` (`formaction`, `xlink:href`, `srcset`, `imagesrcset`, `ping`, `cite`, `action`, `background`, `data`) — plus `srcdoc`, duplicate attributes, malformed closing tags, non-HTML5 whitespace (`\v`, `\u00A0`), and protocol-relative/backslash-authority URLs (`//`, `\\`, `/\`, `\/`).
- **From SEC-05, SEC-14, SEC-17, SEC-18 & SEC-21 (ReDoS & Algorithmic DoS)**: Fuzz every regex and block/inline loop (especially `engine`, `blockquotes`, `lists`, `indentedCodeBlocks`, `footnotes`, `autolink`, `typography`, `codeBlocks`, `tables`) with 5,000–100,000 repeated delimiters, blank lines, deep nesting, and unmatched brackets/quotes under a `< 50ms` timing assertion.
- **From SEC-06 & SEC-13 (plugin registration order & Phase-5 chaining)**: Test security-sensitive plugins registered in *reverse* order relative to `inlineCode`, `codeBlocks`, `links`, and `htmlWhitelist`, and verify every Phase-5 plugin emitting HTML tags stashes attributes or skips `<[^<>]+>` tags so downstream `italics`/`bold`/`footnotes`/`typography` cannot break out of quotes.

## Regression Test Suite
- Hard-fail security regressions live in `src/tests/security.test.ts`, `src/tests/html-obfuscation.test.ts`, `src/tests/url-and-whitelist-audit.test.ts`, and `src/tests/cross-library-security.test.ts` (all run on every `npm test`), supplemented by module-level XSS tests in `src/modules/tests/*.test.ts`.
