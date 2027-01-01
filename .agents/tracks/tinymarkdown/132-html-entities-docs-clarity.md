# Ticket #132: Revise `docs/learn/html-entities.md` for Clarity, Source-vs-Rendered Labels & Security Rationale

- **Track:** `tinymarkdown`
- **Status:** `resolved`
- **Priority:** `medium`
- **Type:** `docs`
- **Review:** `auto`

## Executive Summary + Action Steps
- **Goal:** Make `docs/learn/html-entities.md` immediately scannable and crystal clear on (1) what to do right away, (2) what is Markdown input vs. raw HTML source vs. what the browser renders on screen, (3) *why* TinyMarkdown encodes every `&` (with a simple concrete security example), and (4) current options for small entity subsets (noting `htmlEntitiesLite` covers 80 curated entities and how to build a tiny custom plugin if you only want a handful today).
- **Action Steps:**
  1. **Top paragraph TL;DR ("If X then do Y... If not then do Z..."):**
     - Open with a clear, immediate decision rule in the first paragraph: *"If your authors write HTML entities like `&copy;` or `&mdash;` (or import Markdown from a CMS that uses them), add `htmlEntitiesLite` (or `htmlEntities` for full HTML5 coverage). If your authors type Unicode characters directly (`©`, `—`, `😀`), you don't need an entity decoder — keep the default zero-byte setup."*
  2. **Unmistakable Markdown vs. HTML Source vs. Browser Display labels:**
     - Audit every single example in `docs/learn/html-entities.md` (opening example, Phase 4 explanation, 3-way comparison, link URL example, security example, code span example) and explicitly label **Markdown input**, **HTML source**, and **Browser displays** so readers never confuse `&amp;copy;` (HTML source) with `&copy;` (what appears on screen) vs `©` (decoded output).
  3. **Explain *why* TinyMarkdown encodes all `&` (with a simple security example):**
     - Add a concise, clear explanation of why TinyMarkdown escapes *every* `&` to `&amp;` by default rather than skipping things that "look like" entities (`&something;`) or only encoding spaced ` & `:
       - Concrete attack example 1: If a parser left anything matching `&...;` alone, `&#60;script&#62;alert(1)&#60;/script&#62;` or `javascript&colon;alert(1)` could slip past simple checks and be decoded by the browser into live `<script>` tags or executable `javascript:` links.
       - Concrete attack example 2: Inside HTML attributes (like `href="..."` or `title="..."`), an unescaped `&quot;` can close the attribute early and inject event handlers if the consumer double-decodes or injects into an attribute context.
       - Contrast this with `htmlEntitiesLite` / `htmlEntities`, which decode entities *before* URL protocol validation and immediately re-escape `<`, `>`, and `"` so attacks are caught and neutralized.
  4. **Small custom entity subset note:**
     - Clearly note that today `htmlEntitiesLite` is the smallest built-in decoder (80 curated entities — 37 security/URL syntax + 43 common publishing symbols), and that if a project only needs 3–5 specific entities (like `&copy;` and `&mdash;`), they can either use `htmlEntitiesLite` or register a tiny Phase-3 inline plugin (linking to `/guides/writing-a-custom-plugin`), while noting that a built-in custom-subset option is tracked for a future release (do NOT mention internal ticket numbers in published docs!).
  5. **Verify:** Run `npm run build:site`, `npm run docs:check`, and `npx vitest run --no-color` (must pass `docs:check` with zero exact byte/KB bundle stats and zero internal leaks!).

## Acceptance Criteria
- [x] Top paragraph opens with a clear *"If X then do Y... If not then do Z..."* decision summary.
- [x] Every example in `docs/learn/html-entities.md` clearly distinguishes **Markdown input**, **HTML source**, and **Browser displays**.
- [x] Includes a clear, concrete explanation (with simple attack examples) of *why* TinyMarkdown encodes every `&` instead of skipping `&something;` patterns or only encoding spaced ` & `.
- [x] Clearly explains the built-in options (`none` vs `htmlEntitiesLite` vs `htmlEntities`) and how to handle a tiny custom subset of entities today without mentioning internal ticket IDs.
- [x] `npm run build:site` and `npm run docs:check` pass cleanly (no exact byte/KB bundle stats in VitePress prose).

## Completion checklist (do not skip)
- [x] All acceptance criteria verified against real commands and built output
- [x] Fresh `/verify-simon` `PASS` recorded in `## Verification brake`
- [x] Ticket status updated and committed

## Changes made [2027-01-01]
- **Model:** unknown
- **Why:** Make `docs/learn/html-entities.md` immediately scannable with a 5-second decision TL;DR, unmistakable Markdown/HTML source/Browser display labels, a concrete security explanation for encoding every `&`, and clear guidance for small custom entity subsets.
- **Special things to note:**
  - All example `.html()` outputs were verified directly against the built `./dist/index.js` bundle (`none`, `htmlEntitiesLite`, and `htmlEntities`) rather than hand-typed.
  - Zero exact byte/KB bundle sizes and zero internal ticket numbers appear in `docs/learn/html-entities.md` (passes `docs:check`).
  - Ticket remains `Status: claimed` and uncommitted pending independent `/verify-simon` verification by the parent Overseer.
- **Change outline:**
  - `docs/learn/html-entities.md`:
    - Added opening `**TL;DR:**` paragraph with the *"If X then do Y... If not then do Z..."* decision rule.
    - Reworked every example (opening example, security examples, 3-way comparison, link URLs, code spans) to explicitly label **Markdown input**, **HTML source**, and **Browser displays**.
    - Added a dedicated *Why TinyMarkdown encodes every `&`* section with concrete tag/URL bypass (`&#60;script&#62;alert(1)&#60;/script&#62;`, `javascript&colon;alert(1)`) and attribute-quote (`&quot;`) examples, contrasted against decode-then-validate-then-re-escape in `htmlEntitiesLite` / `htmlEntities`.
    - Added a `::: tip Only need a handful of entities?` callout noting `htmlEntitiesLite` (80 curated entities) as the smallest built-in decoder, linking to `/guides/writing-a-custom-plugin` for tiny Phase-3 inline plugins, and mentioning a planned custom-subset option without referencing internal ticket IDs.

## Steps to verify
1. Open `docs/learn/html-entities.md` (or `/TinyMarkdown/docs/learn/html-entities` after `npm run build:site`).
2. Confirm the first paragraph gives an immediate *"If your authors write HTML entities... If your authors type Unicode characters directly..."* decision rule.
3. Verify every example distinguishes **Markdown input**, **HTML source**, and **Browser displays** (including the opening example, `&#60;script&#62;` and `&quot;` security examples, 3-way comparison, link URLs, `javascript&colon;` decoder example, and backtick code span).
4. Confirm the *Only need a handful of entities?* callout links cleanly to `/guides/writing-a-custom-plugin` with no internal ticket numbers.
5. Run `npm run build:site`, `npm run docs:check`, and `npx vitest run --no-color docs/.vitepress/theme/components/example-engine.test.ts` and confirm all pass.

## Verification brake
- **2027-01-01 — Fresh `/verify-simon` (`PASS`)**: Subagent ID `c_7d5c9428a65c551d` (Model: `unknown`) independently audited `e2ad856..HEAD` (`2` files, `+103 / -22`), verified all 13 code/HTML output examples directly against `./dist/index.js` (`12/12` exact-match assertions passed), verified top TL;DR, source-vs-rendered labels, security rationale, zero internal leaks/exact byte stats, and passed `npm run build:site`, `npm run docs:check`, and `example-engine.test.ts` (`34/34`).

## Code improvement opportunities
- A reusable `docs:verify-snippets` check could automatically execute TypeScript/HTML output examples in `docs/learn/` against `./dist/index.js` so doc outputs cannot drift from runtime behavior.
- Add a brief worked code snippet showing a 3-entity Phase-3 inline plugin on `docs/guides/writing-a-custom-plugin.md` (or link directly to a section anchor once one exists).

