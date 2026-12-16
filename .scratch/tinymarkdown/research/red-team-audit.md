# Pre-v1.0 Red Team Security, Fuzzing & Edge-Case Audit (Ticket #53)

- **Date**: 2026-12-16
- **Baseline commit**: `b021ddd` (`7014a59` local ticket closeout)
- **Methodology**: 4 parallel specialized security auditors covering (1) Cross-Library Breakouts & Real Chromium DOM/mXSS (`242` payloads / `1,894` Chromium DOM checks), (2) 6-Phase Pipeline Chaining, Sentinels & Prototype Pollution, (3) URL Sanitization & `htmlWhitelist` Parser Differentials (`81` live Vitest assertions), and (4) ReDoS, Stack Overflows & 10,000-Document Seeded Fuzzing (`50,000` renders across 5 safe presets).

## Executive Summary & Action Steps

TinyMarkdown's core safe presets passed **242/242** cross-library XSS/mXSS breakout payloads from `marked`, `markdown-it`, `showdown`, `remarkable`, `micromark`, `DOMPurify`, `sanitize-html`, and OWASP/PortSwigger in real headless Chromium (`0` script executions, `0` live `on*` handlers, `0` dangerous URLs). However, white-box pipeline chaining, algorithmic stress testing, and live Vitest differential testing uncovered **14 real defects** (**2 Critical**, **4 High**, **4 Medium**, **4 Low**), including:

1. **Critical XSS (`RT-01`)**: Phase-5 bare `autolink` emits unstashed `href="..."` attributes, allowing downstream `italics` (`*`/`_`) or `footnotes` (`[^1]`) + `typography` to break out of `href` and turn a following link into a live `onmouseover=` event handler (confirmed in `tinyMarkdownQa` and `autolink + footnotes + typography`).
2. **Critical ReDoS (`RT-02`)**: Core `src/engine.ts:104` has exponential $O(2^N)$ regex backtracking (`.replace(/^(\s*\n)+|(\n\s*)+$/g, '')`) where a 30-byte input (`'x' + '\n'.repeat(28) + 'a'`) takes **2,453 ms** and 35 bytes hangs for ~5 minutes across **every preset and zero-plugin core**.
3. **High `htmlWhitelist` Custom Attribute & `srcdoc` Bypass (`RT-03`)**: Only `href`, `src`, and `poster` are URL-validated; custom `tagAttributes` (`action`, `formaction`, `data`, `cite`, `background`, `longdesc`, `srcset`, `imagesrcset`, `ping`, `xlink:href`, etc.) and `iframe srcdoc` bypass sanitization (JS execution confirmed in Chromium on `<button formaction="javascript:...">`).
4. **High Sentinel Leak & Raw HTML-in-Attr (`RT-04`)**, **High Blockquote Stack Overflow (`RT-05`)**, and **High $O(N^2)$ `indentedCodeBlocks` DoS (`RT-06`)**, plus **4 Medium** (`htmlWhitelist` tabnabbing `rel="opener"`, default unprefixed `id`/arbitrary `class`, $O(N^2)$ in `footnotes` & `lists`) and **4 Low** (`htmlWhitelist` duplicate attributes, malformed closing tags / non-HTML5 `\s`, backslash-authority/protocol-relative URLs, nested `<a>` with `autolink`).

### Action Steps
1. Fix all **14 confirmed findings (`RT-01`–`RT-14`)** on branch `agent/t53-red-team-fixes` while keeping Core Engine `<= 1,024 bytes` gzipped.
2. Add permanent regression suites:
   - `src/tests/url-and-whitelist-audit.test.ts` (81 tests covering `RT-01`, `RT-03`, `RT-07`, `RT-08`, `RT-11`–`RT-14`).
   - `src/tests/cross-library-security.test.ts` (cross-library security breakout corpus from `marked`, `markdown-it`, `showdown`, `micromark`, `DOMPurify`, `sanitize-html`, OWASP/PortSwigger).
   - Pipeline chaining, sentinel isolation, ReDoS timing (`< 50 ms`), and stack-overflow regression tests.
3. Document new vulnerability classes in `docs/SECURITY.md` (`SEC-13`+).
4. Run full verification (`typecheck`, `build`, `vitest`, `size:check`, `conformance`, headless Chromium `test:ui`) via fresh `/verify-simon`, then present Ticket `#53` (`Review: gate`) for CEO `"Approved"`.

---

## Findings Summary

| ID | Severity | Area | File & Line | Summary |
| --- | --- | --- | --- | --- |
| **RT-01** | **Critical** | XSS / Pipeline | `src/modules/autolink.ts:186–212`, `italics.ts:52–56`, `footnotes.ts:164` | Phase-5 bare `autolink` emits unstashed `href`; `italics`/`footnotes` + `typography` break out of `href` into live event handlers (`tinyMarkdownQa`, `bareDomains`). |
| **RT-02** | **Critical** | ReDoS (Core) | `src/engine.ts:104` | Exponential $O(2^N)$ backtracking in `/^(\s*\n)+|(\n\s*)+$/g`; 30-byte input takes `2,453 ms`. |
| **RT-03** | **High** | XSS / Whitelist | `src/modules/htmlWhitelist.ts:238–260` | Custom URL attributes (`action`, `formaction`, `data`, `cite`, `background`, `longdesc`, `srcset`, `imagesrcset`, `ping`, `xlink:href`, etc.) and `iframe srcdoc` bypass validation. |
| **RT-04** | **High** | Sentinels / XSS-adjacent | `src/modules/lists.ts:104–114`, `inlineCode.ts:68–102` | Loose multi-paragraph `lists` + `inlineCode` leaks raw `\u001A` sentinels and injects raw `</p> <p>` inside `alt="..."`. |
| **RT-05** | **High** | Crash / DoS | `src/modules/blockquotes.ts:271` | Recursive `parseBlockquotesInto()` throws uncaught `RangeError: Maximum call stack size exceeded` on ~2,650 nested `> ` prefixes (5.3 KB). |
| **RT-06** | **High** | $O(N^2)$ DoS | `src/modules/indentedCodeBlocks.ts:85` | `context.raw.indexOf()` miss storm on `'> a\n> b\n\n'.repeat(5000)` (`165–177 ms` at 5k, `686 ms` at 10k). |
| **RT-07** | **Medium** | Tabnabbing | `src/modules/htmlWhitelist.ts:93` | Default `<a>` allows `target="_blank"` without enforcing `rel="noopener noreferrer"`, allows `rel="opener"`, and allows arbitrary `target="_top"`. |
| **RT-08** | **Medium** | DOM Clobbering / CSS | `src/modules/htmlWhitelist.ts:89` | `DEFAULT_GLOBAL_ATTRIBUTES` allows unprefixed `id` and arbitrary `class` by default across all 43 tags. |
| **RT-09** | **Medium** | $O(N^2)$ DoS | `src/modules/footnotes.ts:25, 172` | `referencedOrder.indexOf(id)` (`128 ms` at 10k) and unclosed `'[^'.repeat(10000)` (`62 ms`). |
| **RT-10** | **Medium** | $O(N^2)$ DoS | `src/modules/lists.ts:304` | Repeated `.slice()` in loop on `'- '.repeat(10000)` (`57 ms`). |
| **RT-11** | **Low** | Parser Diff | `src/modules/htmlWhitelist.ts:231–268` | Duplicate attributes on the same tag are not deduplicated (HTML5 first-attribute-wins). |
| **RT-12** | **Low** | Parser Diff | `src/modules/htmlWhitelist.ts:120–121, 226–228` | Malformed closing tags (`</b title=">visible">`) swallow text; JS `\s` normalizes non-HTML5 `\v` and `\u00A0`. |
| **RT-13** | **Low** | URL Policy | `src/utils.ts:80–91` | `isSafeUrl()` allows backslash-authority (`\\`, `/\`, `\/`) and protocol-relative (`//`, `///`) URLs. |
| **RT-14** | **Low** | HTML Validity | `src/modules/autolink.ts:192–200` | Nested `<a>` tags emitted when `htmlWhitelist` wraps a bare URL because `anchorDepth` ignores Phase-3 stashed sentinels. |

---

## Detailed Findings & Minimal PoCs

### RT-01 (Critical): Phase-5 `autolink` Unstashed `href` Attribute-Breakout XSS
- **PoCs**:
  - `tinyMarkdownQa('https://example.com/*a* [x](onmouseover=alert(1)//)')`
  - `tinyMarkdownQa('https://example.com/_foo_ [x](onmouseover=alert(1)//)')`
  - `autolink() + footnotes + typography + links` on `https://example.com/[^a] [x](onmouseover=alert(1)//)\n\n[^a]: note`
  - `autolink({ bareDomains: true }) + italics + typography + links` on `example.com/a*b*c [x](onmouseover=alert(1)//)`
- **Emitted HTML**: `<p><a href="https://example.com/<em>a</em>”>https://example.com/<em>a</em></a> <a href="onmouseover=alert(1)//">x</a></p>`
- **Fix**: Stash Phase-5 bare autolink opening `<a href="...">` tags (or `href` attribute via `context.stash()`), and make `bold`/`italics`/`footnotes` skip `<[^<>]+>` HTML tags and `\u001A\d+\u001A` sentinels.

### RT-02 (Critical): Exponential $O(2^N)$ ReDoS in Core Engine
- **PoC**: `tinyMarkdown()('x' + '\n'.repeat(28) + 'a')` → **2,453.17 ms** (`N=35` hangs ~5 min).
- **Root cause**: `src/engine.ts:104` `.replace(/^(\s*\n)+|(\n\s*)+$/g, '')` — `\s` overlaps with `\n`.
- **Fix**: `.replace(/^(?:[^\S\n]*\n)+|(?:\n[^\S\n]*)+$/g, '')` (linear $O(N)$, `< 0.1 ms` at `N=100,000`).

### RT-03 (High): `htmlWhitelist` Custom URL-Bearing Attributes, `srcset`/`ping`, and `srcdoc`
- **PoCs** (with custom `tagAttributes` allowing the tag/attr):
  - `<button formaction="javascript:alert(1)">go</button>` (confirmed JS execution on click in headless Chromium)
  - `<form action="&#106;avascript:alert(1)">go</form>`
  - `<object data="data:text/html,<script>alert(1)</script>"></object>`
  - `<img srcset="https://example.com/1.png 1x, &#106;avascript:alert(1) 2x">`
  - `<a href="https://example.com" ping="https://ok.example javascript:alert(1)">x</a>`
  - `<iframe srcdoc="<script>alert(1)</script>"></iframe>`
- **Fix**: Validate full URL-bearing attribute set (`href`, `src`, `poster`, `action`, `formaction`, `data`, `cite`, `background`, `longdesc`, `lowsrc`, `dynsrc`, `codebase`, `classid`, `profile`, `manifest`, `icon`, `itemid`, `itemtype`, `usemap`, `archive`, `xlink:href`), split & validate every candidate URL in `srcset`/`imagesrcset`/`ping`, and unconditionally strip `srcdoc`.

### RT-04 (High): Nested Sentinel Leak & Raw HTML-in-Attr in Loose `lists` + `inlineCode`
- **PoCs**:
  - `- first \`para\n\n  second\` para` → emits literal `\u001A1\u001A \u001A0\u001A` in HTML.
  - `- ![a \`b\n\n  c\` d](https://x.com/i.png)` → emits raw `</p> <p>` inside `alt="..."`.
- **Fix**: Emit loose multi-paragraph list items as separate `['p', ...]` IR tuples inside `['li']`/`['/li']` containers (or avoid stashing `<p>`/`</p>` inside inline text) AND reject any `inlineCode` span whose inner content contains `\u001A`.

### RT-05 (High): Stack Overflow in Recursive `blockquotes.ts`
- **PoC**: `'> '.repeat(2650) + 'x'` (5.3 KB) → throws `RangeError: Maximum call stack size exceeded`.
- **Fix**: Replace recursion in `parseBlockquotesInto()` with an explicit iterative work stack.

### RT-06 (High): $O(N^2)$ `raw.indexOf()` Miss Storm in `indentedCodeBlocks.ts`
- **PoC**: `'> a\n> b\n\n'.repeat(5000)` → `164.98 ms` (`177.25 ms` on `tinyMarkdownGfmSafe`, `685.90 ms` at 10k).
- **Fix**: Only run `context.raw.indexOf()` when `inCode || startsIndented`, and disable raw-gap recovery when inside blockquotes.

### RT-07 through RT-14 (Medium & Low)
- **RT-07**: Restrict `a[target]` to `_blank`, strip `opener` from `rel`, and enforce `rel="noopener noreferrer"` whenever `target="_blank"` is present.
- **RT-08**: Remove `id` and `class` from `DEFAULT_GLOBAL_ATTRIBUTES` (opt-in via `globalAttributes` option when a host explicitly wants them) to eliminate default DOM clobbering and host-CSS UI redressing.
- **RT-09**: Replace `referencedOrder.indexOf(id)` with `Map<string, number>` in `footnotes.ts`, fast-exit when `definitions.size === 0`, and use `/\[\^([^\]\[\n]+)\]/g`.
- **RT-10**: Replace `.slice()` loop in `lists.ts:304` with a sticky regex `/([ \t]*)([-*+]|\d{1,9}[.)])(?:([ \t]+)|$)/y` advancing `lastIndex` in-place.
- **RT-11**: Track `seenAttrs = new Set<string>()` per tag in `htmlWhitelist.ts` (first-attribute-wins).
- **RT-12**: Escape malformed closing tags with attributes/self-closing slashes (`isClosing && (rawAttrs || isSelfClosing)`) and use HTML5 ASCII whitespace `[ \t\n\f\r]` instead of JS `\s`.
- **RT-13**: Reject leading backslash-authority (`\\`, `/\`, `\/`) and protocol-relative (`//`, `///`) URLs in `isSafeUrl()` (checking CommonMark conformance impact).
- **RT-14**: Unstash Phase-3 sentinel segments when tracking `anchorDepth` in `autolink.ts`.

---

## Attack Surfaces That Held Firm
- **Cross-Library Breakout Corpus (242/242 PASS in headless Chromium)** across all 6 default safe presets (`tinyMarkdownStandard`, `tinyMarkdownGfmSafe`, `tinyMarkdownMinimal`, `tinyMarkdownBlog`, `tinyMarkdownDocs`, `tinyMarkdownQa` for standard corpus): `marked` (55), `markdown-it` (25), `showdown`/`remarkable`/`micromark`/`remark` (25), `DOMPurify`/`sanitize-html` (45), OWASP/PortSwigger (50), foreign-content/SVG/MathML/noscript/textarea mXSS (42).
- **`htmlEntities` + Safe Presets**: `&#26;` / `&#x1A;` stripped cleanly (no sentinel spoofing); `&lt;script&gt;`, `&#106;avascript:`, `&quot;` held firm.
- **Prototype Pollution & Special Keys**: `__proto__`, `constructor`, `toString`, `valueOf`, `hasOwnProperty`, `prototype` across footnotes, reference links, `htmlWhitelist`, and tables held firm.
- **Plugin Registration Order**: Reversed and scrambled plugin registration held firm.
- **10,000-Document Seeded Fuzzer**: 50,000 renders across 5 safe presets — 0 crashes, 0 hangs, 0 `\u001A` leaks (only hit was `RT-01` on `tinyMarkdownQa`).
