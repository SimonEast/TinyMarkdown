# Issue #36: Typography (`typography`) Plugin Module (Smart Quotes, En/Em-Dashes & Ellipsis)

- **Type:** feature
- **Status:** ready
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
- [ ] Converts `---` → `—`, `--` → `–`, `...` → `…`, and straight quotes/apostrophes to smart curly quotes in prose.
- [ ] Never modifies quotes or dashes inside HTML tags/attributes (`<a href="..." title="...">`), inline code spans, or fenced code blocks.
- [ ] Does not break Setext H2 (`---`) or horizontal rules (`---`).
- [ ] Exported in `src/index.ts` and available in the demo UI.
- [ ] `npm run typecheck`, `npm test`, `npm run size` pass and fresh `/verify-simon` returns `PASS`.

## Completion checklist (do not skip)
- [ ] Implementation matches acceptance criteria
- [ ] Unit tests covering quotes, apostrophes, dashes, ellipsis, code/tag isolation added
- [ ] `npm run typecheck`, `npm test`, `npm run size` pass
- [ ] Fresh `/verify-simon` `PASS` recorded in `## Verification brake`
