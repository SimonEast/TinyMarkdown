# Issue #35: Auto-Hyperlinking (`autolink`) Plugin Module

- **Type:** feature
- **Status:** ready
- **Review:** batch
- **Created:** 2026-12-16

## Executive Summary + Action Steps
Add a tree-shakable, security-hardened `autolink` module (`src/modules/autolink.ts`) following the factory-plugin pattern (`autolink(options?)`, similar to `htmlWhitelist`), defaulting to safe `http://` and `https://` URLs with opt-in flags for emails (`mailto:` + bare emails) and bare domains (common TLDs only).

**Action Steps:**
1. Implement `autolink(options?: AutolinkOptions): Plugin` in `src/modules/autolink.ts` (running at inline priority `72`, *after* `links` at `68` and `images`, operating strictly outside HTML tags `<...>`, existing `<a>...</a>` contents, and sentinel tokens `\u001A\d+\u001A`).
2. **Default behavior (always on)**:
   - Auto-links explicit `https://...` and `http://...` bare URLs and `<https://...>` / `<http://...>` angle-bracket autolinks (note: angle brackets are escaped to `&lt;...&gt;` in Phase 4, so match `&lt;(https?:\/\/[^&<>\s]+)&gt;` safely!).
   - Enforces strict safe-protocol allowlist (`isSafeUrl` + `escapeAttr`) — never links `javascript:`, `data:`, `vbscript:`, `file:`, etc.
3. **Opt-in `emails?: boolean` (default `false`)**:
   - Enables both explicit `mailto:user@example.com` (and `&lt;mailto:...&gt;`) and raw email addresses (`user@example.com` → `<a href="mailto:user@example.com">user@example.com</a>`).
4. **Opt-in `bareDomains?: boolean` (default `false`)**:
   - Enables raw URLs without `http://`/`https://` (e.g., `www.example.com`, `example.com/path`, `docs.dev/guide`), prepending `https://` in `href`.
   - **Restrict strictly to the most common TLDs** (e.g. `com`, `org`, `net`, `edu`, `gov`, `io`, `co`, `dev`, `app`, `ai`, `me`, `uk`, `au`, `ca`, `de`, `fr`, `jp`, `nz`, `info`, `biz`) so filenames like `README.md`, `index.ts`, `archive.zip`, or `clip.mov` are NEVER falsely hyperlinked.
5. Handle trailing sentence punctuation (`.`, `,`, `;`, `:`, `!`, `?`, unmatched `)`) cleanly while keeping balanced Wikipedia-style parentheses (`https://en.wikipedia.org/wiki/Foo_(bar)`).
6. Guard against ReDoS (linear-time regex, no nested overlapping quantifiers) and XSS.
7. Export `autolink` and `type AutolinkOptions` from `src/index.ts`, register in `demo/modules-registry.ts`, add thorough unit + XSS + ReDoS tests in `src/modules/tests/autolink.test.ts`, and verify bundle size (`< 550 B` min+gzip target).

## Acceptance Criteria
- [ ] Default `autolink()` converts `https://...`, `http://...`, and `<https://...>` / `<http://...>` into `<a href="...">...</a>`.
- [ ] Dangerous schemes (`javascript:`, `data:`, `vbscript:`, `file:`) are never auto-linked.
- [ ] `autolink({ emails: true })` links both `mailto:` and bare email addresses (and does not when `emails` is omitted/false).
- [ ] `autolink({ bareDomains: true })` links bare domains with common TLDs only (and ignores filenames like `app.ts`, `notes.md`, `file.zip`, `video.mov`).
- [ ] Never double-links URLs inside existing `[label](url)` links, `![alt](url)` images, `` `inline code` ``, fenced code blocks, or HTML tag attributes.
- [ ] Trailing punctuation stripped cleanly; balanced parentheses preserved; ReDoS-safe and XSS-tested.
- [ ] Exported in `src/index.ts` and available in demo UI.
- [ ] `npm run typecheck`, `npm test`, `npm run size` pass and fresh `/verify-simon` returns `PASS`.

## Completion checklist (do not skip)
- [ ] Implementation matches acceptance criteria
- [ ] Unit, XSS, and ReDoS tests added
- [ ] `npm run typecheck`, `npm test`, `npm run size` pass
- [ ] Fresh `/verify-simon` `PASS` recorded in `## Verification brake`
