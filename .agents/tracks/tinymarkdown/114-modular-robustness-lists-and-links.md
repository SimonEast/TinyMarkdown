# Ticket #114: Modular Robustness Upgrades — Container Blocks in List Items & Balanced/Innermost-Bracket Links

- **Track:** `tinymarkdown`
- **Type:** `feature`
- **Status:** `resolved`
- **Review:** `auto` (CEO explicitly approved the 4-ticket sequence `#113` → `#114` → `#115` → `#116` on 2026-12-31)

## Executive Summary & Action Steps
- **Goal:** Port the two highest-value real-world CommonMark robustness upgrades (Clusters A & D from `.agents/tracks/tinymarkdown/research/commonmark-full-parity-gap-analysis.md`) into TinyMarkdown's modular plugins (`src/modules/lists.ts`, `src/internal/inlineLinkParser.ts`, `src/modules/referenceLinks.ts`) with **0 bytes added to Core Engine**:
  1. **Cluster A (Container blocks inside list items):** Support indented fenced code blocks, blockquotes, thematic breaks (`<hr>`), and headings inside list items in `src/modules/lists.ts` (so common real-world & LLM Markdown like numbered steps containing `` ```js ... ``` `` code blocks or `> quotes` render cleanly inside `<li>` instead of breaking the list!).
  2. **Cluster D (Balanced brackets & innermost-bracket link precedence):** Update `src/internal/inlineLinkParser.ts` (and `src/modules/referenceLinks.ts` if needed) so balanced brackets inside link text (e.g. `[array[0]](/docs)`) work cleanly and nested links (`[foo [bar](/a)](/b)`) resolve the innermost link rather than breaking or nesting `<a>` inside `<a>` (CommonMark examples `#518`, `#519`, `#520`, `#533`).
- **Action Steps:**
  1. Inspect `src/modules/lists.ts`, `src/modules/codeBlocks.ts`, `src/modules/blockquotes.ts`, `src/internal/inlineLinkParser.ts`, and `src/modules/referenceLinks.ts`, plus the exact Cluster A & D failing CommonMark examples via `node tests/conformance/run.mjs --profile=fullCommonMark --failures-only`.
  2. Implement clean, well-bounded, linear-time fixes for Cluster D (`#518`, `#519`, `#520`, `#533`) and as much of Cluster A (indented fenced code blocks, blockquotes, `<hr>`, headings inside list items) as fits cleanly and modularly without bloating `lists.ts` or introducing ReDoS / O(N²) complexity.
  3. Preserve **0 bytes** added to Core Engine (`974 bytes` gz) and **0** regressions across all existing tests, security tests, and `652/652` `commonmarkSpec` conformance.
  4. Refresh `tests/conformance/baseline.json` (`node tests/conformance/run.mjs --write-baseline`) if modular profiles improved, and add targeted unit tests for real-world LLM/docs list-with-code/blockquote cases and bracketed/nested link cases.

## Detailed Acceptance Criteria
- **0 bytes added to Core Engine** (`974 bytes <= 1,024 bytes` gz); `createMarkdownStream` remains `1,008 bytes <= 1,024 bytes` gz.
- **Cluster D (`inlineLinkParser.ts` / `referenceLinks.ts`):**
  - `[array[0]](/docs)` → `<p><a href="/docs">array[0]</a></p>`.
  - Nested links (`[foo [bar](/uri)](/uri)`, `[foo *[bar [baz](/uri)](/uri)*](/uri)`) resolve the innermost link and NEVER emit nested `<a>` tags (`#518`, `#519`, `#520`, `#533` pass in `fullCommonMark`).
- **Cluster A (`lists.ts`):**
  - Fenced code blocks indented inside list items (e.g., `1. Step one\n\n   \`\`\`js\n   const x = 1;\n   \`\`\`\n\n2. Step two`) render `<pre><code class="language-js">...</code></pre>` *inside* `<li>` without splitting the list!
  - Blockquotes indented inside list items (`* a\n  > b\n* c`) render `<blockquote><p>b</p></blockquote>` *inside* `<li>` without splitting the list!
  - Thematic breaks inside list items (`- Foo\n- * * *`) render `<li><hr></li>` instead of 4 nested empty lists (`#61`).
  - Headings inside list items (`- # Foo`) render cleanly when `headings` is active (or gracefully without breaking lists).
  - Keep `lists.ts` clean, readable, and linear-time (no catastrophic regex backtracking; existing deep-nesting & security tests pass).
- **No regressions:**
  - `npm run typecheck`, `npx vitest run --no-color`, `npm run build`, `npm run size:check`, `node tests/conformance/run.mjs` all pass.
  - `commonmarkSpecFull` stays `652/652 (100.0%)` and `commonmarkSpecSafe` stays `646/652 (99.1%)`.
  - Modular profiles (`standard`, `fullSafe`, `commonmark`, `commonmarkWithFullEntities`, `fullCommonMark`) strictly improve (zero regressions on previously passing examples).
- **Module Syntax Docs (`AGENTS.md`):** Keep `**Supported syntax:**` and `**Not supported:**` accurate in any modified syntax module JSDoc.
- Record exact before/after `lists.ts` & `links.ts` gzipped sizes and exact before/after CommonMark pass counts in `## Changes made`.

## Changes made [2026-12-31]
- **Model:** `unknown`
- **Why:** Bring the two highest-ROI real-world CommonMark robustness upgrades — container blocks inside list items (Cluster A) and balanced/innermost-bracket nested link resolution (Cluster D) — into TinyMarkdown's modular plugins with **0 bytes** added to Core Engine.
- **Special things to note:**
  - `codeBlocks.ts` and `blockquotes.ts` share leading-indent metadata via a `WeakMap<IRTuple, number>` under `Symbol.for('tinymarkdown.blockIndent')` (same repo pattern as `BQ_LAZY_LINES_KEY`), avoiding any Core Engine changes or cross-module imports.
  - `links` / `inlineLinkParser.ts` and `referenceLinks.ts` use an O(N) innermost-first bracket stack for `!isImage` so `[array[0]](/docs)` works and nested links (`#518`, `#519`, `#520`, `#533`) resolve innermost-first without nesting `<a>` tags, while preserving outermost-first scanning for images (`extractPlainAlt`) and VULN-008 self-contained sentinel anchor detection (`autolink`).
  - Intentionally left out of `lists.ts` (handled by `commonmarkSpec`): same-line fenced code blocks after list markers (`#318`, `#324`), 6-space indented code blocks inside 3-space-indented ordered list items (`#254`, `#286–#290`), and Setext headings after list markers (`#300` item 2).
- **Change outline:**
  - `src/internal/inlineLinkParser.ts`: extracted `parseDestAndTitle()` and `renderInlineMatch()`; added innermost-first bracket stack for `!isImage`; preserved outermost-first scan for `isImage`.
  - `src/modules/referenceLinks.ts`: added `renderDef()` helper and innermost-first bracket stack for `!isImage` with per-entry `hasAnchor` propagation and self-contained `<a>...</a>` sentinel detection (VULN-008).
  - `src/modules/links.ts`: updated JSDoc `Supported syntax` / `Not supported`.
  - `src/modules/codeBlocks.ts` & `src/modules/blockquotes.ts`: record leading column indent in `BLOCK_INDENT_KEY` WeakMap on `context.data`.
  - `src/modules/lists.ts`: added `stripIndent()`, `HR_REST_REGEX`, `ATX_HEADING_REST_REGEX`, `FENCE_OPEN_REST_REGEX`, `FENCE_CLOSE_REST_REGEX`; absorbed indented `pre`/`blockquote` tuples without forcing loose mode (`justAbsorbedContainer`); parsed raw 4+ space indented fences/blockquotes in `tryAttachContinuation` with `safeLang` + `escapeHtml()`; handled `- * * *` (`#61`) and `- # Foo`; updated `fixListNesting` for `<pre>`, `<blockquote>`, `<hr>`, `<h1>`–`<h6>` and multi-line `</code></pre>`.
  - `src/modules/tests/{lists,linksImages,referenceLinks}.test.ts`: added unit + XSS tests for Cluster A & D.
  - `tests/conformance/baseline.json` & `demo/build-stats.json`: refreshed via `node tests/conformance/run.mjs --write-baseline` and `node scripts/verify-size.mjs`.
- **Bundle sizes (before → after, `node scripts/verify-size.mjs`):**
  - Core Engine: `974 bytes` gz → **`974 bytes` gz** (+0 bytes, `<= 1,024 bytes` PASS)
  - Streaming (`createMarkdownStream`): `1,008 bytes` gz → **`1,008 bytes` gz** (+0 bytes, `<= 1,024 bytes` PASS)
  - `lists`: `1,615 bytes` gz (3,587 B min) → **`2,430 bytes` gz** (5,852 B min) (+815 bytes gz)
  - `links`: `987 bytes` gz (1,930 B min) → **`1,023 bytes` gz** (2,037 B min) (+36 bytes gz)
  - `referenceLinks`: `2,879 bytes` gz (6,877 B min) → **`3,174 bytes` gz** (8,249 B min) (+295 bytes gz)
  - `codeBlocks`: `769 bytes` gz (1,317 B min) → **`871 bytes` gz** (1,450 B min) (+102 bytes gz)
  - `blockquotes`: `1,347 bytes` gz (2,694 B min) → **`1,432 bytes` gz** (2,914 B min) (+85 bytes gz)
- **CommonMark 0.31.2 conformance (before → after, `node tests/conformance/run.mjs`):**
  - `standard`: `447/652 (68.6%)` → **`455/652 (69.8%)`** (+8)
  - `fullSafe`: `498/652 (76.4%)` → **`506/652 (77.6%)`** (+8)
  - `commonmark`: `602/652 (92.3%)` → **`610/652 (93.6%)`** (+8)
  - `fullCommonMark`: `614/652 (94.2%)` → **`622/652 (95.4%)`** (+8)
  - `commonmarkWithFullEntities`: `614/652 (94.2%)` → **`622/652 (95.4%)`** (+8)
  - `commonmarkSpecSafe`: `646/652 (99.1%)` → **`646/652 (99.1%)`** (0 regressions)
  - `commonmarkSpecFull`: `652/652 (100.0%)` → **`652/652 (100.0%)`** (0 regressions)
  - Newly passing examples (8): `#61`, `#263`, `#320`, `#321`, `#518`, `#519`, `#520`, `#533`. `Thematic breaks` is now `19/19 (100.0%)` on `fullSafe`, `commonmark`, `fullCommonMark`, and `commonmarkWithFullEntities`.

## Steps to verify
1. Run `npm run typecheck && npx vitest run --no-color && npm run build && npm run size:check && node tests/conformance/run.mjs`.
2. Verify Core Engine remains `974 B` gz and all 7 conformance profiles show `0 vs baseline` with zero regressions.
3. Spot-check real-world LLM Markdown: `1. Step one\n\n   \`\`\`js\n   const x = 1;\n   \`\`\`\n\n2. Step two` renders `<pre><code class="language-js">...</code></pre>` inside `<li>` without splitting `<ol>`.
4. Spot-check nested/bracketed links: `[array[0]](/docs)`, `[foo [bar](/uri)](/uri)`, `[foo *[bar [baz](/uri)](/uri)*](/uri)`, `![[[foo](uri1)](uri2)](uri3)`, and `[foo *bar [baz][ref]*][ref]\n\n[ref]: /uri`.
5. Spot-check security: `src/tests/security-audit-2026-12-30.test.ts` (54/54) and `src/tests/cross-library-security.test.ts` (334/334) pass.

## Verification brake
- **2026-12-31 — Fresh `/verify-simon` subagent (`c_1171571c400239da`, Model: `unknown`): `PASS`** on diff `b329b37..3ea0c25`.
  - `npm run typecheck`: PASS (`0` errors)
  - `npx vitest run --no-color`: PASS (`61/61` files, `3,973/3,973` tests, including `18/18` headless UI tests, `54/54` `security-audit-2026-12-30`, `334/334` `cross-library-security`)
  - `npm run build`: PASS
  - `npm run size:check`: PASS (`Core Engine` `974 B` min+gz `<= 1,024 B`, `+0 B`; `createMarkdownStream` `1,008 B` min+gz `<= 1,024 B`)
  - `node tests/conformance/run.mjs`: PASS (`+8` examples across modular profiles → `622/652` = `95.4%`; `Thematic breaks` `19/19` = `100.0%`; `commonmarkSpecFull` `652/652` = `100.0%`; `0` regressions)
  - Live XSS/escaping, `VULN-008`, and linear $O(N)$ scaling probes verified.

## Code Improvement Opportunities
- Consider trimming `lists.ts` size slightly in a follow-up if desired (e.g., sharing `FENCE_OPEN_REGEX`/`FENCE_CLOSE_REGEX` helper with `codeBlocks.ts` via `src/internal/` to avoid duplicating the fence regexes and `safeLang` filter).
- Update `index.html` and `demo/showcase.ts` stats/copy in Ticket #116 as planned.
- Note: `src/modules/lists.ts` test helper in `lists.test.ts` could add a test for deeply nested blockquotes inside a list item (`- item\n  > outer\n  > > inner`) to stress `nestedBlockDepth` in `fixListNesting`.
- Verifier non-blocking observations: (1) pre-existing same-line `while (true)` list marker nesting loop (`"- ".repeat(n)`) scales super-linearly (`n=6000: 220ms`) — worth a depth cap in a future hardening pass; (2) CommonMark §5.2 Rule 3 empty-list-item ordering in `tryAttachContinuation` for raw 4-space fences after `-\n\n`.

## Completion checklist (do not skip)
- [x] Cluster D (balanced brackets & innermost-bracket link precedence: `#518`, `#519`, `#520`, `#533`) implemented and tested
- [x] Cluster A (fenced code blocks, blockquotes, `<hr>`, headings inside list items in `lists.ts`) implemented cleanly in linear time and tested
- [x] `tests/conformance/baseline.json` updated (zero regressions on any profile; `commonmarkSpecFull` stays `652/652`)
- [x] Exact before/after bundle sizes and CommonMark scores recorded; Core Engine remains `974 bytes <= 1,024 bytes` gz
- [x] Full suite passes (`npm run typecheck`, `npx vitest run --no-color`, `npm run build`, `npm run size:check`, `node tests/conformance/run.mjs`)
- [x] Fresh `/verify-simon` subagent `PASS` recorded
