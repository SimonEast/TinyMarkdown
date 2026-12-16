# Issue #35: Auto-Hyperlinking (`autolink`) Plugin Module

- **Type:** feature
- **Status:** ready
- **Review:** batch
- **Created:** 2026-12-16

## Executive Summary + Action Steps
Add a tree-shakable, security-hardened `autolink` module (`src/modules/autolink.ts`) that automatically turns plain-text URLs (and angle-bracket autolinks like `<https://example.com>`) into clickable `<a>` links while strictly enforcing safe protocols (`http://`, `https://`, `mailto:` — never `javascript:`, `data:`, `vbscript:`, `file:`, etc.) and preventing HTML/attribute injection or double-linking inside existing `<a>` tags, code spans, or HTML attributes.

**Action Steps:**
1. Design `autolink` as an inline plugin running *after* `links` (`68`) / `images` (so `[text](https://...)` and `<img src="https://...">` are never corrupted — either by stashing rendered tags or skipping inside `<...>` / `<a>...</a>` safely).
2. Enforce strict safe-protocol allowlist (`http://`, `https://`, and optional `mailto:` email addresses) via `isSafeUrl()` + `escapeAttr()`.
3. Handle trailing punctuation cleanly (e.g., `Visit https://example.com.` should not include `.` in the href; balanced parentheses like Wikipedia URLs `https://en.wikipedia.org/wiki/Foo_(bar)` should stay intact).
4. Guard against ReDoS (linear-time regex, no nested overlapping quantifiers) and XSS (escaped quotes/angle brackets, no double-linking, no sentinel spoofing).
5. Export from `src/index.ts`, register in `demo/modules-registry.ts`, add thorough unit + XSS + ReDoS tests in `src/modules/tests/autolink.test.ts`, and verify bundle size (`< 400 B` min+gzip target).

## Acceptance Criteria
- [ ] Bare `https://...` and `http://...` URLs (and `<https://...>` angle-bracket autolinks) convert to `<a href="...">...</a>`.
- [ ] Dangerous schemes (`javascript:`, `data:`, `vbscript:`, `file:`) are never auto-linked.
- [ ] URLs inside existing `[label](url)` links, `![alt](url)` images, `` `inline code` ``, fenced code blocks, and HTML tag attributes are left untouched.
- [ ] Trailing sentence punctuation (`.`, `,`, `;`, `:`, `!`, `?`, unmatched `)`) is excluded from the link href.
- [ ] ReDoS-safe and XSS-tested; exported in `src/index.ts` and demo UI.
- [ ] `npm run typecheck`, `npm test`, `npm run size` pass and fresh `/verify-simon` returns `PASS`.

## Completion checklist (do not skip)
- [ ] Implementation matches acceptance criteria
- [ ] Unit, XSS, and ReDoS tests added
- [ ] `npm run typecheck`, `npm test`, `npm run size` pass
- [ ] Fresh `/verify-simon` `PASS` recorded in `## Verification brake`
