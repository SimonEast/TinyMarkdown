# Ticket #46: Lists & List Items CommonMark Polish

- **Status:** ready-for-review-for-review
- **Type:** bug
- **Priority:** high
- **Review:** batch
- **Created:** 2026-12-16

## Executive Summary & Action Steps
`List items` (`19/48`, 39.6%) and `Lists` (`11/26`, 42.3%) are the second-largest real-world CommonMark gap in `standardPreset`. Everyday Markdown users frequently hit ordered list start numbers (`3. third`), loose vs. tight list `<p>` wrapping, multi-paragraph list items, mixed nested lists, and marker changes (`-` followed by `*`).

**Action Steps:**
1. Audit failing CommonMark examples in `Lists` and `List items` (`node tests/conformance/run.mjs --profile=standard --section="Lists" --failures-only` and `--section="List items" --failures-only`).
2. Upgrade `src/modules/lists.ts` cleanly with high-ROI, linear-time fixes:
   - Ordered list `start="N"` attribute when the first item number `!== 1` (`<ol start="3">`).
   - Marker-type separation: changing unordered marker (`-` vs `*` vs `+`) or ordered delimiter (`.` vs `)`) starts a new list per CommonMark §5.3.
   - Tight vs. loose list detection and `<p>` wrapping inside `<li>` when blank lines separate list items or paragraphs within a list item.
   - Multi-paragraph list items (indented continuation paragraphs separated by blank lines).
   - Clean nested lists (including mixed `<ul>`/`<ol>` nesting by indentation).
3. Keep `taskLists.ts` 100% compatible (both tight and loose task lists, nested task lists).
4. Per CEO rule: if any gnarly edge case requires disproportionate code (e.g., deeply recursive arbitrary block-in-list containers or pathological lazy-continuation edge cases), keep `lists.ts` clean and log the deferred case in `## Code improvement opportunities`.

## Scope & Acceptance Criteria
1. **Ordered list `start` attribute**:
   - `3. foo\n4. bar` renders `<ol start="3"><li>foo</li><li>bar</li></ol>`.
   - `1. foo` renders `<ol><li>foo</li></ol>` (no redundant `start="1"`).
   - `0. foo` renders `<ol start="0"><li>foo</li></ol>`.
2. **Marker changes split lists**:
   - `- a\n* b` renders two separate `<ul>` lists.
   - `1. a\n2) b` renders two separate `<ol>` lists.
3. **Tight vs. loose lists & multi-paragraph items**:
   - Tight list (`- a\n- b`) renders `<ul><li>a</li><li>b</li></ul>` (no `<p>`).
   - Loose list (`- a\n\n- b`) renders `<ul><li><p>a</p></li><li><p>b</p></li></ul>`.
   - Multi-paragraph item (`- a\n\n  b\n- c`) keeps `b` inside the first `<li>` (`<li><p>a</p><p>b</p></li>`) and marks the list loose.
4. **Nested & mixed lists**:
   - Indented sub-lists (`- a\n  - b` or `1. a\n   - b`) nest cleanly inside the parent `<li>`.
5. **Compatibility & Security**:
   - All existing `lists.test.ts` and `taskLists.test.ts` tests pass (update any obsolete pre-CommonMark loose-list test assertions only if directly superseded by CommonMark spec, documenting clearly in `## Changes made`).
   - Strictly linear-time O(N) parsing (zero ReDoS; test with 5,000+ nested/indented list lines).
   - **0 B Core Engine impact** (`npm run size:check` Core `<= 1,024 B` gzip).
6. **Verification Gates**:
   - `npm run typecheck`, `npx vitest run --no-color` (including headless Chrome `demo/tests/ui.test.ts`), and `npm run size:check` pass 100%.
   - Run `npm run build` and record before/after CommonMark conformance scores for `Lists` and `List items` in `## Changes made` (do **not** commit `demo/build-stats.json` or `tests/conformance/baseline.json`).

## Changes made [2026-12-16]
- **`src/modules/lists.ts`**:
  - Added CommonMark §2.2 / §5.2 column-aware indentation tracking (`measureIndent`, `minIndent`, `contentIndent`) so sibling vs. nested list items follow actual marker + padding columns (fixes staircase 0–3 space siblings `#310`, `#311`, `#295`, 4-space continuation `#312`, wide-marker continuation `#258`, under-indented close `#276`, delimiter split `#297`, and rejects 4-space top-level list markers `#289`).
  - Scoped `isLoose` strictly to the owning list container rather than marking all ancestor lists loose (fixes `#307` and `#319`).
  - Handled blank-line-separated continuation lines at the start of mixed blocks (`i === 0`) via shared `tryAttachContinuation()` (fixes `#316`, `#319`, `#259`) and enforced CommonMark §5.2 Rule 3 so empty list items followed by a blank line do not absorb subsequent blocks (`#280`).
  - Added iterative O(L) same-line nested list unwrapping (`- - foo`, `1. - 2. foo` — fixes `#298`, `#299`).
  - Upgraded `fixListNesting()` to use an `openLi: boolean[]` stack so parent `<li>` stays open across trailing continuation paragraphs after nested sublists (`#325`) and sibling sublists.
  - Eliminated a latent O(N²) lookahead (`blocks.slice(b + 1).some(...)`) by precomputing `lastListBlockIndex` once in O(N), keeping the entire module strictly linear-time O(N).
  - Kept 100% compatibility with `src/modules/taskLists.ts` and `src/modules/indentedCodeBlocks.ts` (zero existing test assertions modified).
- **`src/modules/tests/lists.test.ts`**:
  - Added 18 new unit and performance tests (59 total in `lists.test.ts`) covering `start="0"`, CommonMark `contentIndent` sibling/nested rules, scoped looseness, same-line nested lists, parent continuations after sublists, empty-item blank-line cutoff, and O(N) / ReDoS stress tests (5,000 nested list lines, 2,000 indented blocks after a list, 1,000 same-line nested markers).
- **CommonMark 0.31.2 Conformance (`--profile=standard`)**:
  - `Lists`: **11/26 (42.3%) → 18/26 (69.2%)** (+7)
  - `List items`: **19/48 (39.6%) → 25/48 (52.1%)** (+6)
  - Bonus improvements: `Tabs` **2/11 (18.2%) → 4/11 (36.4%)** (+2), `Indented code blocks` **1/12 (8.3%) → 2/12 (16.7%)** (+1)
  - Overall `standard`: **316/652 (48.5%) → 332/652 (50.9%)** (**+16**, zero regressions)
- **Checks & Bundle Size**:
  - `npm run typecheck`: PASS
  - `npx vitest run --no-color`: PASS (26 test files, 1,253 tests including `demo/tests/ui.test.ts`, `security.test.ts`, `html-obfuscation.test.ts`, `taskLists.test.ts`)
  - `npm run size:check`: Core Engine **847 B gzip** (`0 B` impact, `<= 1,024 B` PASS); Presets `4,707 B` gzip (INFO); Full Library `8,342 B` gzip (INFO).

## Steps to verify
1. Run `npm run typecheck`, `npx vitest run --no-color`, `npm run size:check`, and `npm run build` followed by `node tests/conformance/run.mjs --profile=standard`.
2. In the demo playground (`npm run dev`), test:
   - Custom start numbers: `0. Zero\n1. One` (`<ol start="0">`), `3. Third\n4. Fourth` (`<ol start="3">`), `1. First` (no `start` attr).
   - Marker splits: `- a\n* b` and `1. a\n2) b` render separate lists.
   - Loose vs. tight & multi-paragraph items: `- a\n- b\n\n  c\n- d` renders loose `<p>` items; `- a\n  - b\n\n    c\n- d` keeps the outer list tight and inner list loose.
   - Nested/same-line lists: `- - foo`, `1. - 2. foo`, and `* foo\n  * bar\n\n  baz`.
   - Task lists (toggle `taskLists` module): `- [x] Todo\n\n- [x] Done` and nested task lists render disabled checkboxes cleanly.
   - XSS safety: `- <script>alert(1)</script>` and `2" onclick="alert(1). item` render safely escaped without live HTML or attribute injection.

## Verification brake
- **PASS** — Fresh `/verify-simon` subagent (`c_9808285bbe0716b6`, 2026-12-16): 0 blocking findings. Verified all 6 acceptance criteria, CommonMark conformance (`Lists` 18/26, `List items` 25/48, `standard` +16 to 332/652), adversarial XSS/`start="N"`/sentinel/ReDoS probes, `npm run typecheck`, `npx vitest run --no-color` (26/26 files, 1,253/1,253 tests including headless Chrome UI), and `npm run size:check` (Core `847 B` gzip, `+0 B`).

## Code improvement opportunities
- **Block containers nested inside list items** (CommonMark `#254`, `#263`, `#264`, `#270`, `#271`, `#273`, `#274`, `#278`, `#286`–`#288`, `#290`, `#292`, `#293`, `#300`, `#318`, `#320`, `#321`, `#324`): Supporting arbitrary fenced code blocks, blockquotes, ATX/setext headings, and indented code blocks inside `<li>` requires a recursive block-parser pass over stripped item bodies. Deferred per CEO rule to avoid bloating `lists.ts`; consider as an opt-in module or dedicated architectural ticket if deeper CommonMark parity is desired post-v1.
- **Leading 0–3 space trimming on standalone paragraphs** (CommonMark `#255`, `#275`, `#276`, `#280`): Standalone paragraphs currently preserve 1–3 leading spaces (`<p>  bar</p>`). Fixing this in paragraph normalization (or a dedicated option) would immediately turn `#255`, `#275`, `#276`, and `#280` green in conformance.
- **Other cross-feature `Lists` failures**: `#308`/`#309` depend on HTML comment blocks (`<!-- -->`) + `indentedCodeBlocks`, `#313` depends on `indentedCodeBlocks` in `standardPreset`, and `#317` depends on link reference definitions (`[ref]: /url`).

## Completion checklist (do not skip)
- [x] All acceptance criteria verified
- [x] Typecheck passes (`npm run typecheck`)
- [x] Full test suite passes (`npx vitest run --no-color`)
- [x] Bundle size check passes (`npm run size:check`)
- [x] Security invariants verified (`security.test.ts` + `html-obfuscation.test.ts`)
- [x] Fresh `/verify-simon` subagent returned `PASS`
