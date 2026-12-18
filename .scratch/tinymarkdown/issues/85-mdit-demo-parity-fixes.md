# 85 — Fix `markdown-it` Demo Parity Bugs & Existing-Module Gaps (`v1.1`)

- **Type:** bug
- **Status:** ready
- **Target:** v1.1
- **Review:** auto

## Executive Summary + Action Steps

**Goal:** Close all existing-module bugs and gaps identified in `.scratch/tinymarkdown/research/markdown-it-demo-audit.md` so TinyMarkdown `v1.1` matches the `markdown-it` demo cleanly.

**Action Steps:**
1. **`src/modules/frontmatter.ts` (P0 bug):** Only treat a leading `---...---` or `+++...+++` block as frontmatter when its non-empty, non-comment interior lines contain at least one valid YAML (`key: value` / `key:`) or TOML (`key = value` / `[table]`) line — so a leading horizontal-rule banner (`---\n__Advertisement :)__\n---`) renders as normal Markdown + `<hr>`.
2. **`src/modules/footnotes.ts` (P1 bug + inline footnotes):**
   - Deduplicate repeated reference IDs (`fnref-2`, `fnref-2-2`, etc.) and render a separate backlink (`↩`) per reference in the footnote list item (valid HTML, no duplicate IDs).
   - Wrap multi-paragraph footnote bodies in proper `<p>...</p>` tags instead of joining paragraphs with raw `\n`.
   - Support inline footnotes (`^[inline footnote text]`), respecting escapes and code spans, numbered alongside regular footnotes.
3. **`src/modules/definitionLists.ts` (P1 bug + compact `~`):**
   - Keep indented continuation blocks (indented paragraphs and 8-space indented code blocks) inside the active `<dd>` instead of closing `</dl>` early.
   - Support compact `~ definition` syntax alongside `: definition`.
4. **`src/modules/emojis.ts`:** Add `:yum:` (`😋`) to the default shortcode map (so all 4 classic shortcodes in the `markdown-it` demo pass).
5. **`src/modules/typography.ts`:** Add `(c)`/`(C)` → `©`, `(r)`/`(R)` → `®`, `(tm)`/`(TM)` → `™`, `+-` → `±`, dot-run normalization (`..` / `.....` → `…`, `?.....` → `?..`, `!....` → `!..`), and repeated punctuation collapsing (`!!!!!!` → `!!!`, `????` → `???`, `,,` → `,`), respecting code spans and escapes.

## Acceptance Criteria
- [ ] All 5 module fixes/enhancements implemented with clean, minimal, XSS-safe, O(N) code and updated Module Syntax JSDoc.
- [ ] Regression tests added for every fixed bug and new syntax case.
- [ ] `npm run typecheck`, `npx vitest run --no-color`, and `npm run size:check` pass (Core `<= 1,024 bytes`).

## Verification brake
- [ ] Fresh `/verify-simon` subagent returns `PASS`

## Completion checklist (do not skip)
- [ ] Implementation complete and tested
- [ ] `/verify-simon` PASS recorded
- [ ] Merged to `v1.1`
