# Issue #36: Typography (`typography`) Plugin Module (Smart Quotes, En/Em-Dashes & Ellipsis)

- **Type:** feature
- **Status:** ready-for-review
- **Review:** batch
- **Created:** 2026-12-16

## Executive Summary + Action Steps
Add a lightweight, tree-shakable `typography` module (`src/modules/typography.ts`) in the late inline phase (`priority: 90`) that applies common typographic enhancements — smart curly quotes (`“...”`, `‘...’`, apostrophes `don’t`), en-dashes (`--` → `–`), em-dashes (`---` → `—`), and ellipsis (`...` → `…`) — while strictly skipping HTML tags/attributes, stashed code spans/blocks, and URLs so it never breaks generated markup or introduces XSS.

**Action Steps:**
1. Implement `src/modules/typography.ts` running at inline priority `90` (after `links`, `images`, `bold`, `italics`, `autolink`, and `htmlWhitelist`), operating **only on text segments outside HTML tags (`<...>`) and sentinel tokens (`\u001A\d+\u001A`)** so `href="..."`, `class="..."`, and code spans are never mangled.
2. Support:
   - Em-dash: `---` → `—` (`\u2014`)
   - En-dash: `--` → `–` (`\u2013`) (applied after `---` so triple dashes become em-dash, not en-dash + hyphen)
   - Ellipsis: `...` → `…` (`\u2026`)
   - Smart double quotes (`"..."` → `“...”`) and smart single quotes / apostrophes (`'...'` → `‘...’`, `don't` → `don’t`, `'90s` → `’90s`)
3. Ensure block-level `---` (Setext H2 and `<hr>`) are unaffected (they resolve in Phase 2 before inline hooks).
4. Export from `src/index.ts`, register in `demo/modules-registry.ts`, add comprehensive unit + HTML-attribute-safety tests in `src/modules/tests/typography.test.ts`, and verify bundle size (`< 350 B` min+gzip target).

## Acceptance Criteria
- [x] Converts `---` → `—`, `--` → `–`, `...` → `…`, and straight quotes/apostrophes to smart curly quotes in prose.
- [x] Never modifies quotes or dashes inside HTML tags/attributes (`<a href="..." title="...">`), inline code spans, or fenced code blocks.
- [x] Does not break Setext H2 (`---`) or horizontal rules (`---`).
- [x] Exported in `src/index.ts` and available in the demo UI.
- [x] `npm run typecheck`, `npm test`, `npm run size` pass and fresh `/verify-simon` returns `PASS`.

## Completion checklist (do not skip)
- [x] Implementation matches acceptance criteria
- [x] Unit tests covering quotes, apostrophes, dashes, ellipsis, code/tag isolation added
- [x] `npm run typecheck`, `npm test`, `npm run size` pass
- [x] Fresh `/verify-simon` `PASS` recorded in `## Verification brake
- **Subagent ID:** `c_1aafdc54837d3926`
- **Verdict:** `PASS (2026-12-16) — Verified smart quotes, apostrophes, `'90s`, dashes, ellipsis, tag/attribute/URL/code isolation, standalone 332 B min+gzip (< 350 B target), 45/45 typography tests, 439/439 full suite, and live headless Chrome check.`


## Changes made 2026-12-16
- Created `src/modules/typography.ts` exporting `typography: Plugin` (inline phase, `priority: 90`, **512 B min / 332 B min+gzip**, well under the 350 B target):
  - Splits inline text on HTML tags (`<[^>]+>`), stash sentinels (`\u001A\d+\u001A`), and bare HTTP(S) URLs (`https?:\/\/[^\s<"']+`) using linear-time ReDoS-safe regexes, leaving protected segments untouched.
  - Preserves opening/closing quote boundary context across inline HTML tags (e.g., `**"hello"**` → `<strong>“hello”</strong>` and `"**hello**"` → `“<strong>hello</strong>”`).
  - Applies `---` → `—`, `--` → `–`, `...` → `…`, decade/year apostrophes (`'90s` → `’90s`, `"'90s"` → `“’90s”`), smart double quotes (`“...”`), and smart single quotes/apostrophes (`‘...’`, `don’t`).
- Exported `typography` from `src/index.ts`.
- Registered `typography: 'Typography'` in `demo/modules-registry.ts` and updated `demo/tests/modules-registry.test.ts` and `demo/tests/app-check.test.ts` for all 18 exported modules.
- Added 45 unit tests in `src/modules/tests/typography.test.ts` covering dashes, ellipsis, double/single quotes, nested quotes, contractions, `'90s` decades, Setext H2/`<hr>` compatibility, HTML tag/attribute/URL isolation, inline/fenced code isolation, and XSS escaping safety.
- Verified `npm run typecheck`, `npx vitest run --no-color` (21 files, 439 tests passing), and `npm run size:check` (Core 725 B, Full 5,565 B, Presets 2,980 B gzip).

## Steps to verify
1. Run `npm run typecheck`, `npx vitest run --no-color`, and `npm run size:check` inside the worktree — all 21 test files (439 tests) and bundle budgets should pass.
2. Start the demo (`npm run dev`), enable **Typography** in the module sidebar, and test:
   - Happy path: `She said "don't wait..." in the '90s --- pages 10--20.` → renders curly quotes, `’90s`, `—`, `–`, and `…`.
   - Block compatibility: `Title\n---` (Setext H2) and standalone `---` (`<hr>`) still render as `<h2>` and `<hr>`.
   - Attribute & URL isolation: `[don't -- test](https://example.com/a--b "don't -- test")` and `Visit https://example.com/a--b` keep `href`, `title`, and bare URL intact while typographizing visible link text.
   - Code isolation: `` `don't -- test ... "hi"` `` and fenced code blocks preserve straight quotes, dashes, and dots verbatim.
   - XSS safety: `<script>alert("hi")</script>` remains HTML-escaped (`&lt;script&gt;...`).

## Code improvement opportunities
- Run `npm run size` (without `--check`) when merging to `main` so `demo/build-stats.json` includes the individual `typography` byte count badge in the demo UI.
- Consider adding an optional `typography` toggle or sample snippet to the demo's default showcase text so users can immediately see smart quotes and dashes in action.
- Whitelisted inline opening tags stashed by `htmlWhitelist()` (e.g., `<span>"hello"</span>` where `<span>` becomes a sentinel `\u001A0\u001A`) currently treat the post-sentinel boundary as non-opening; if needed later, `typography` could inspect or track sentinel context, though doing so would add bundle bytes for a rare edge case.

### Verifier Notes (`c_1aafdc54837d3926`)
- Use `<[^<>]+>` in `SKIP_REGEX` for unconditional O(N) safety even outside `tinyMarkdown()`.
- Allow `<br>` in `OPEN_TAG_REGEX` (`/^<(?!\/|img)/i`) to handle whitelisted `foo<br>"bar"` without newline.
