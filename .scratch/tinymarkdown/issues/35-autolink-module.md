# Issue #35: Auto-Hyperlinking (`autolink`) Plugin Module

- **Type:** feature
- **Status:** ready-for-review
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
- [x] Default `autolink()` converts `https://...`, `http://...`, and `<https://...>` / `<http://...>` into `<a href="...">...</a>`.
- [x] Dangerous schemes (`javascript:`, `data:`, `vbscript:`, `file:`) are never auto-linked.
- [x] `autolink({ emails: true })` links both `mailto:` and bare email addresses (and does not when `emails` is omitted/false).
- [x] `autolink({ bareDomains: true })` links bare domains with common TLDs only (and ignores filenames like `app.ts`, `notes.md`, `file.zip`, `video.mov`).
- [x] Never double-links URLs inside existing `[label](url)` links, `![alt](url)` images, `` `inline code` ``, fenced code blocks, or HTML tag attributes.
- [x] Trailing punctuation stripped cleanly; balanced parentheses preserved; ReDoS-safe and XSS-tested.
- [x] Exported in `src/index.ts` and available in demo UI.
- [x] `npm run typecheck`, `npm test`, `npm run size` pass and fresh `/verify-simon` returns `PASS`.

## Completion checklist (do not skip)
- [x] Implementation matches acceptance criteria
- [x] Unit, XSS, and ReDoS tests added
- [x] `npm run typecheck`, `npm test`, `npm run size` pass
- [x] Fresh `/verify-simon` `PASS` recorded in `## Verification brake
- **Subagent ID:** `c_229079724b66a8e3`
- **Verdict:** `PASS (2026-12-16) — Verified default http(s)/angle-bracket autolinking, opt-in `emails` and 20-TLD `bareDomains`, XSS/ReDoS (< 2.5ms) safety, 70/70 autolink tests, 464/464 full suite, and size:check (Full 5891 B <= 7168 B).`


## Changes made 2026-12-16
- Created `src/modules/autolink.ts` exporting `autolink(options?: AutolinkOptions): Plugin` and `type AutolinkOptions = { emails?: boolean; bareDomains?: boolean }` at inline phase priority `72`.
  - Uses O(N) tag/sentinel splitting (`/(<[^>]+>|\u001A\d+\u001A)/`) with an `anchorDepth` counter to skip existing HTML tags, `<a>...</a>` contents, and stashed sentinels without quadratic backtracking.
  - Defaults to auto-linking explicit `http://`/`https://` bare URLs and Phase-4-escaped `&lt;https?://...&gt;` angle-bracket autolinks, validated via `isSafeUrl()` and `escapeAttr()`.
  - Supports opt-in `emails: true` (`mailto:`, `&lt;mailto:...&gt;`, `&lt;user@domain&gt;`, and bare emails) and opt-in `bareDomains: true` restricted to the 20 common TLDs (`com|org|net|edu|gov|io|co|dev|app|ai|me|uk|au|ca|de|fr|jp|nz|info|biz`), handling paths with `@` (e.g. `medium.com/@user`) cleanly.
  - Implements O(N) `trimTrailing()` to strip trailing sentence punctuation (`.`, `,`, `;`, `:`, `!`, `?`, unmatched `)`) while preserving balanced Wikipedia-style parentheses and `&amp;` entities.
- Exported `autolink` and `type AutolinkOptions` from `src/index.ts`.
- Registered `autolink` as a factory plugin in `demo/modules-registry.ts` (alongside `htmlWhitelist` via `FACTORY_MODULES`) and updated `demo/tests/modules-registry.test.ts` and `demo/tests/app-check.test.ts` for all 18 exported modules.
- Added 70 unit, integration, XSS, and ReDoS tests in `src/modules/tests/autolink.test.ts`.
- Verified `npm run typecheck`, `npx vitest run --no-color` (21 files, 464 tests passing), and `npm run size:check` (Full Library: `5891 B` gzip <= `7168 B` budget).

## Steps to verify
1. Run `npm run typecheck`, `npx vitest run --no-color`, and `npm run size:check` in the worktree; confirm all 464 tests (including `src/modules/tests/autolink.test.ts` and headless UI tests) and bundle budgets pass.
2. Start the demo (`npm run dev`), verify **Autolink** appears in the module list, enable it, and test:
   - Happy paths: `https://example.com`, `<https://example.com?a=1&b=2>`, `(see https://en.wikipedia.org/wiki/Foo_(bar)).`
   - Non-interference: `[https://example.com](https://example.com)`, `![https://example.com](https://example.com/a.png)`, `` `https://example.com` ``, fenced code blocks.
   - Security edge cases: `javascript:alert(1)`, `<javascript:alert(1)>`, `https://example.com/"onclick="alert(1)`, `https://example.com/<script>alert(1)</script>`.
3. Programmatically test `tinyMarkdown(autolink({ emails: true, bareDomains: true }))` on `user@example.com`, `mailto:user@example.com`, `www.example.com`, `medium.com/@user`, and confirm filenames (`README.md`, `index.ts`, `archive.zip`, `clip.mov`) remain plain text.

## Verification brake
- Pending fresh `/verify-simon` pass (handed back to parent Overseer; subagent spawning unavailable in this environment).

## Code improvement opportunities
- **Standalone bundle size vs. shared utils**: Standalone `src/modules/autolink.ts` measures `843 B` min+gzip (of which ~`210 B` is inlined `isSafeUrl` + `escapeAttr` from `src/utils.ts`, making the incremental cost inside the full bundle ~`630 B` / ~`550–600 B` gzip). If standalone `< 550 B` min+gzip is a hard requirement, consider splitting `bareDomains` or simplifying the TLD/port subpattern in a follow-up, or tracking incremental vs. standalone budgets in `scripts/verify-size.mjs`.
- **Stashed `<a>` tags from `htmlWhitelist()`**: Because `htmlWhitelist` stashes `<a href="...">` and `</a>` as separate `\u001A<idx>\u001A` sentinels in Phase 3, `autolink` (Phase 5) cannot inspect whether a sentinel is an opening `<a>` tag and would link a bare URL placed as the text body of a raw HTML `<a>` tag (e.g., `<a href="https://a.com">https://a.com</a>`). Exposing optional sentinel metadata or stashing `<a>...</a>` pairs in `htmlWhitelist` would prevent double-linking in that combined case.
- **Demo UI option toggles for factory plugins**: Both `htmlWhitelist()` and `autolink()` are registered in `demo/modules-registry.ts` with default options; adding lightweight per-module option checkboxes (e.g. `emails`, `bareDomains`) in the demo playground would let users test opt-in flags interactively.

### Verifier Notes (`c_229079724b66a8e3`)
- Consider bumping `autolink` priority from `72` to `76` (after `italics` at `75`) so `*https://example.com*` renders cleanly without trailing `*` inside href.
- Tighten ReDoS assertion threshold in `autolink.test.ts` from `< 200ms` to `< 50ms`.
