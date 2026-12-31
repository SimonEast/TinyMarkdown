---
ID: 115
Title: Composable commonmarkSpec IR Output, Extension Compatibility & Incompatible-Plugin Warnings
Status: resolved
Priority: high
Review: auto
Type: feature
Track: tinymarkdown
---

# Ticket #115: Composable `commonmarkSpec` IR Output, Extension Compatibility & Incompatible-Plugin Warnings

## Executive Summary + Action Steps
- **Goal**: Replace `commonmarkSpec`'s opaque `['\u001Acm', ...]` + render-override shortcut with real `IRTuple[]` emission so TinyMarkdown extension plugins (`frontmatter`, `tables`, `taskLists`, `headingIds`, `toc`, `codeHighlight`, `strikethrough`, `mark`, `ins`, `subSup`, `math`, `emojis`, `typography`, `footnotes`, `safeOutput`, etc.) compose cleanly on top of `commonmarkSpec()`, while keeping `652/652` (`100.0%`) CommonMark 0.31.2 spec parity and Core Engine `<= 1,024 bytes` gzipped.
- **Secondary goals**:
  1. Emit a clear runtime warning (`console.warn`) when `commonmarkSpec` is paired with incompatible core syntax plugins that it already implements (e.g., `bold`, `italics`, `emphasis`, `inlineCode`, `links`, `images`, `referenceLinks`, `headings`, `lists`, `blockquotes`, `codeBlocks`, `indentedCodeBlocks`, `hr`, `brs`, `htmlUnrestricted`, `htmlWhitelist`, `autolink`).
  2. Audit whether any helpers in `src/internal/commonmark/` can cleanly reuse existing shared utilities (e.g., `src/utils.ts` or `#114` helpers) without regressing `652/652` parity, security, or tree-shaking, and document the findings in `## Changes made`.
- **Action Steps**:
  1. Emit real `IRTuple[]` blocks from `src/internal/commonmark/render.ts` (e.g., `renderToIR`) using `context.stash(...)` for rendered CommonMark inline HTML (`<em>`, `<strong>`, `<code>...</code>`, `<a ...>`, `<img ... />`, `<br />`, `<br>`, raw inline HTML) and CommonMark-escaped `"` (`&quot;`) / backslash-before-ASCII-punctuation so Phase 3–5 extension inline hooks run safely on unstashed prose without corrupting code spans, URLs, attributes, or CommonMark escaping.
  2. Coordinate `frontmatter` (block priority `5`) with `commonmarkSpec` (move from block priority `1` → `6`, reading stripped post-frontmatter raw source from `context.data` when `frontmatter` stripped YAML/TOML).
  3. Keep `serializeIR()` in `src/engine.ts` clean and Core Engine `<= 1,024 bytes` gzipped (current: `974 bytes`, `50 bytes` headroom). Any CommonMark-specific whitespace/tag normalization (e.g., tight-list `<li>` unwrap, raw `html_block` unwrapping, `<hr />` if required by conformance) should live in a lightweight `commonmarkSpec` render hook (or clean general `serializeIR()` improvement if it fits comfortably under `1,024 bytes` and doesn't break any existing tests).
  4. Add incompatible-core-plugin detection + `console.warn` when `commonmarkSpec` is combined with core syntax plugins it supersedes (ensure warning fires once per `tinyMarkdown(...)` instance or clearly per invalid composition, and is covered by unit tests).
  5. Evaluate deduplication opportunities between `src/internal/commonmark/` and `src/utils.ts` / `#114` modular code; adopt any clean wins and note why remaining CommonMark AST state machines stay self-contained.
  6. Update `src/modules/commonmarkSpec.ts` JSDoc (**Supported syntax** / **Not supported** per `AGENTS.md`) and add comprehensive composition, IR inspection, security, and warning tests.

## Architectural Constraints & Guardrails
- **Core Engine size**: MUST stay `<= 1,024 bytes` min+gzip (`npm run size:check` MUST pass).
- **`createMarkdownStream` size**: MUST stay `<= 1,024 bytes` min+gzip.
- **CommonMark 0.31.2 conformance**:
  - `tinyMarkdown(commonmarkSpec({ allowRawHtml: true, allowAnyScheme: true, allowEntityInfoString: true }), htmlEntities)` MUST stay **`652/652` (`100.0%`)**.
  - `tinyMarkdown(commonmarkSpec(), htmlEntities)` (safe defaults) MUST stay **`646/652` (`99.1%`)**.
- **Security-first (top priority)**:
  - Never weaken `allowRawHtml: false`, `allowAnyScheme: false`, `allowEntityInfoString: false`, `VULN-012` expansion budget, or `VULN-013` linear-time O(N) rendering.
  - Ensure sentinel characters (`\u001A`) cannot be spoofed via user input or extension plugins when `commonmarkSpec` stashes inline HTML.
  - Verify `safeOutput()` composes cleanly on top of `commonmarkSpec()` (since `commonmarkSpec` no longer overwrites HTML at render priority `99`, `safeOutput` at priority `95` runs on the real serialized HTML!).
- **Already ruled out**:
  - Do NOT use `run()` loop helpers or combined `serializeIR` ternary refactors in `src/engine.ts` (proved to regress gzip size in `#112`).
  - Do NOT re-bundle `htmlEntities` into `commonmarkSpec` (`#113` decoupled it intentionally).
- **Obstacle Escalation**: If any part of IR emission or extension composition hits a genuinely messy architectural conflict that threatens Core Engine size or `652/652` parity, stop and report `BLOCKED` / `DONE_WITH_CONCERNS` with concrete evidence so the Overseer can consult the CEO.

## Acceptance Criteria
- [x] `tinyMarkdown(commonmarkSpec()).parse(md).ir` (i.e. `md(input).ir`) returns real `IRTuple[]` tuples (`h1`–`h6`, `p`, `ul`/`ol`/`li`, `blockquote`, `pre`, `hr`, etc.) rather than a single opaque `['\u001Acm', ...]` placeholder.
- [x] CommonMark 0.31.2 conformance stays `652/652` (`100.0%`) with `htmlEntities` and `646/652` (`99.1%`) safe default.
- [x] Extension plugins compose cleanly with `commonmarkSpec()`: verified by unit tests for `frontmatter`, `tables`, `taskLists`, `headingIds`, `toc`, `codeHighlight`, `strikethrough`, `math`, `emojis`, `typography`, `footnotes`, and `safeOutput` (including verifying code spans and link URLs inside `commonmarkSpec` are NOT corrupted by extension inline hooks).
- [x] Combining `commonmarkSpec` with incompatible core syntax plugins (e.g., `bold`, `italics`, `lists`, `headings`, `links`, `codeBlocks`, `blockquotes`, `standard`, `gfm`) emits a clear `console.warn` naming the conflicting plugin(s) and explaining that `commonmarkSpec` already implements core CommonMark syntax.
- [x] Security invariants preserved: `VULN-002`–`VULN-004`, `VULN-009`, `VULN-012`, `VULN-013`, and all `security-audit-2026-12-30.test.ts` + `cross-library-security.test.ts` tests pass.
- [x] Reuse/deduplication evaluation against `src/utils.ts` and `#114` modular code is documented in `## Changes made`.
- [x] `src/modules/commonmarkSpec.ts` top-level JSDoc updated with accurate **Supported syntax** and **Not supported** sections.
- [x] `npm run typecheck`, `npm run build`, `npm run size:check`, and `npx vitest run --no-color` all pass with 0 failures.

## Changes made [2026-12-31]
- **Model**: `unknown`
- **Why**: Replace `commonmarkSpec`'s opaque `['\u001Acm', ...]` placeholder and render-priority-99 override with real composable `IRTuple[]` emission so TinyMarkdown extension plugins (`frontmatter`, `tables`, `taskLists`, `headingIds`, `toc`, `codeHighlight`, `strikethrough`, `mark`, `ins`, `subSup`, `math`, `emojis`, `typography`, `footnotes`, `safeOutput`) compose cleanly while keeping `652/652` (`100.0%`) / `646/652` (`99.1%`) CommonMark 0.31.2 parity and Core Engine `<= 1,024 bytes` gzipped.
- **Special things to note**:
  - `src/engine.ts` only adds `hooks: flattened` to `ParseContext` (+8 bytes gzipped: `974 B` → `982 B`, `42 B` headroom below `1,024 B`; `createMarkdownStream` unchanged at `1,008 B`). No `run()` helpers or `serializeIR` refactors were used.
  - `commonmarkSpec` still does **not** statically import `htmlEntities` (`#113`) or `frontmatter` — both coordinate through `Symbol.for(...)` keys (`ENTITY_DECODER_KEY` and `FRONTMATTER_BODY_KEY`).
  - Stashing `&`, `<`, `>`, `"`, and `\` inside `text` nodes in `renderToIR()` prevents Core Engine's `BACKSLASH_ESCAPE_HOOK` (priority `20`), `htmlEntities` (priority `25`), and Phase 4 `escapeHtml` from double-unescaping/double-decoding/double-escaping CommonMark output.
  - Internal unforgeable sentinel tags (`\u001Acmh` for raw HTML blocks when `allowRawHtml: true`, `\u001Acmp` for tight paragraphs inside multi-child `<li>` containers, and `\u001Acmb` for empty list blank lines) are unwrapped at render priority `1` — before `headingIds` (`30`), `codeHighlight` (`50`), `footnotes` (`60`), `toc` (`70`), and `safeOutput` (`95`).
- **Reuse / Deduplication evaluation**:
  - Already reused from `src/utils.ts`: `escapeHtml`, `escapeAttr`, and `isSafeUrl` (re-exported via `src/internal/commonmark/syntax.ts`).
  - Reused within `src/internal/commonmark/render.ts`: `renderAltText`, `isInTightList`, and `ExpandBudget` (`VULN-012`) are shared directly between `renderHtml` and `renderToIR`.
  - Intentionally kept separate: CommonMark's `blocks.ts` / `inlines.ts` AST state machines (4-column tab stops, Unicode flanking & Rule of 3 delimiter stack, bracket stack, §4.6 HTML block Type 1–7 rules) and `#114`'s flat-IR `lists.ts` / `links.ts` cannot be merged without either regressing `652/652` parity or bloating tree-shaken modular bundles.
- **Change outline**:
  - `src/types.ts` & `src/engine.ts` — expose optional `hooks?: readonly Hook[]` on `ParseContext`.
  - `src/modules/frontmatter.ts` — export `FRONTMATTER_BODY_KEY` and store stripped post-frontmatter body in `context.data`.
  - `src/modules/{bold,italics,emphasis,inlineCode,links,images,headings,blockquotes,indentedCodeBlocks,hr,codeBlocks,lists,referenceLinks,htmlUnrestricted}.ts` — add hook `id` strings matching module names for compatibility detection.
  - `src/internal/commonmark/render.ts` — add `stashText`, `renderInlinesToIR`, `renderToIR`, and `normalizeCommonMarkHtml`.
  - `src/modules/commonmarkSpec.ts` — move block hook to priority `6`, read `FRONTMATTER_BODY_KEY`, warn once per parser instance on incompatible core plugins, emit real `IRTuple[]`, move render hook to priority `1`, update **Supported syntax** / **Not supported** JSDoc.
  - `src/modules/tests/commonmarkSpec.test.ts` — add tests for real IR tuples, 12+ extension plugin compositions (incl. code-span and link-URL protection), incompatible-plugin warnings (single plugins, `standard`, `gfm`, warn-once, zero false positives), and sentinel/escape/entity isolation.

## Verification brake
- **2026-12-31 — Fresh `/verify-simon` Subagent: `PASS`** (commit `4cbcf78`, `bde7b9f..HEAD`, Model: `unknown`).
  - `npm run typecheck` (`0`), `npm run build` (`0`), `npm run size:check` (Core **`982 B` min+gz** `<= 1,024 B`, Streaming **`1,008 B` min+gz** `<= 1,024 B`), `commonmarkSpecFull` **`652/652` (`100.0%`)**, `commonmarkSpecSafe` **`646/652` (`99.1%`)**, `npx vitest run --no-color`: **`61/61` files, `3,996/3,996` tests**.
  - Security probe confirmed raw and entity-encoded `\u001Acmh` sentinel spoofing attempts stay escaped.
  - 0 Critical, 0 Major, 4 Minor non-blocking notes (`renderHtml` unused export, standalone `<hr>` inside `allowRawHtml: true` HTML blocks rewritten to `<hr />`, regex comment nit, ticket checkboxes checked off on close).

## Code improvement opportunities
- Track backslash-escaped extension triggers (e.g. `\~`, `\$`, `\:`) on CommonMark AST text nodes or stash escaped punctuation during `parseInlines` so `\$x^2$` stays literal when `math()` is composed with `commonmarkSpec()`.
- Remove the legacy `renderHtml` helper in `src/internal/commonmark/render.ts` once confirmed no external/internal callers need it (it is currently unused after `commonmarkSpec` switched to `renderToIR`).
- Check if `tables` cell splitting needs awareness of stashed backslashes (`\|` inside a table cell rendered through `commonmarkSpec`).

## Steps to verify
1. `export PATH="$HOME/.local/node22/bin:$HOME/.local/bin:$PATH"`
2. `npm run typecheck`
3. `npm run build`
4. `npm run size:check`
5. `node tests/conformance/run.mjs --profile=commonmarkSpecFull && node tests/conformance/run.mjs --profile=commonmarkSpecSafe`
6. `npx vitest run --no-color`

## Completion checklist (do not skip)
- [x] Implementation complete and committed on worktree branch
- [x] Fresh `/verify-simon` subagent returned `PASS`
- [x] All acceptance criteria checked off individually
- [x] Merged `--no-ff` onto `main` and post-merge gates verified
