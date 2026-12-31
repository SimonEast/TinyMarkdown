# Ticket #122: Deep Learn Track — Pipeline, CommonMark, HTML Entities, Streaming & Security (5 Pages)

- **Track:** `tinymarkdown`
- **Status:** `resolved`
- **Priority:** `high`
- **Type:** `docs`
- **Review:** `auto` *(lands on feature branch `docs/vitepress-guide`)*
- **Branch / Worktree:** `docs/vitepress-guide` (`$HOME/work/TinyMarkdown-docs-vitepress-guide`)
- **Depends on:** `#121`

## Executive Summary + Action Steps
- **Goal:** Author the 5 deep **Learn** pages — including Simon's dedicated **HTML Entities** page and the comprehensive **Security & Threat Models** guide — completing the entire Learn track in strict learning-graph order with interactive live widgets, an inline SVG 6-phase pipeline diagram, verified live outputs, and edge-case Asides.
- **Action Steps:**
  1. Write `docs/learn/pipeline-and-ir.md` (with a clean, valid XML 1.0 inline SVG diagram of the 6-phase pipeline).
  2. Write `docs/learn/commonmark-parity.md` (modular `commonmark` `95.4%` vs. composable `commonmarkSpec` `99.1%` safe / `100.0%` opt-in, incompatible-plugin warnings, and live `<LiveMarkdownExample>`).
  3. Write `docs/learn/html-entities.md` (dedicated deep dive on when & why `htmlEntities` / `htmlEntitiesLite` is required, browser decoding vs. Markdown-level decoding, `+7.67 KB` vs. `1,056 bytes` repercussions, and security/escaping behavior).
  4. Write `docs/learn/streaming.md` (deep dive on `createMarkdownStream` block buffering, `completePartialMarkdown`, `incomplete*` options, late-arriving `[id]:` reference definitions, and `<LiveStreamExample>`).
  5. Write `docs/learn/security.md` (dedicated Security & Threat Models guide: XSS + interactive `<LiveMarkdownExample>` XSS sandbox, ReDoS & algorithmic CPU DoS, output amplification / heap OOM, streaming DoS, tabnabbing & DOM clobbering, Client vs. Server/SSR threat model, and defense-in-depth checklist).
  6. Wire all 5 pages into `docs/.vitepress/config.mts` sidebar and `docs/index.md`, verify all snippets against `dist/`, run `lint-docs`, and confirm `npm run build:site` + `npm test` + `npm run size:check` pass.

## Pages in Scope (5 Pages — Deep Attention to Detail)
1. **`docs/learn/pipeline-and-ir.md` — How the 6-Phase Pipeline & IR Work**
   - Homes for **IR Tuple** (`[tag, content, attrs?]`) and **Sentinel Stash** (`\u001A<id>\u001A`).
   - Clean, dark-mode-friendly inline SVG diagram (using CSS variables / `currentColor` and strict XML 1.0) showing the 6 phases: Phase 1 Pre-process (`\r\n` normalization, stripping user `\u001A`, trimming outer blank lines) → Phase 2 Block Parsing (IR tuples) → Phase 3 Pre-escape Inline (`inlineCode`, `htmlWhitelist`, `htmlUnrestricted`, angle-bracket `autolink`, backslash escapes — stashed) → Phase 4 HTML Escaping (`&`, `<`, `>`) → Phase 5 Post-escape Inline (`bold`, `italics`, `links`, `brs`, etc.) → Phase 6 Unstash & `RenderHook` (`safeOutput`, `rehype`).
   - Explains *why* this flat IR design keeps the Core Engine at **982 bytes** gzipped and prevents cross-plugin XSS by construction.
   - Collapsible `::: details` Aside on inspecting `.ir()` tuples directly in code.
2. **`docs/learn/commonmark-parity.md` — CommonMark Parity: Modular vs. Spec Mode**
   - Explains the exact CommonMark 0.31.2 trade-off ladder (verified against `tests/conformance/baseline.json` and `README.md`):
     - `standard` (**455 / 652**, `69.8%`) — everyday safe formatting.
     - Modular `commonmark` + `htmlEntities` (**622 / 652**, `95.4%`) — tree-shakable modular rules.
     - `commonmarkSpec({ allowRawHtml: true })` + `htmlEntities` (**646 / 652**, `99.1%`) — full CommonMark structure with URL & info-string security gates still active (the intentional 6-test XSS-safe difference!).
     - `commonmarkSpec({ allowRawHtml: true, allowAnyScheme: true, allowEntityInfoString: true })` + `htmlEntities` (**652 / 652**, `100.0%`, trusted input only).
   - Explains how `commonmarkSpec` emits real composable **IR Tuples**, so it works seamlessly with TinyMarkdown extensions like `tables`, `frontmatter`, `headingIds`, `alerts`, and `safeOutput` — and why passing incompatible core block/inline plugins alongside `commonmarkSpec` logs a one-time console warning.
   - Interactive `<LiveMarkdownExample>` comparing `commonmarkSpec()` (safe default) on nested links and list containers.
3. **`docs/learn/html-entities.md` — HTML Entities: When You Need Them & Trade-Offs** *(Dedicated page requested by CEO)*
   - Home for **HTML Entity Decoder**.
   - **Problem → Sting:** Why does `&copy; 2026` or `&#x1F600;` render as literal `&amp;copy;` instead of `©` or `😀` when you use default TinyMarkdown?
   - **Why browsers don't decode it for you:** Because Phase 4 escapes `&` → `&amp;` to keep raw HTML safe, browsers see `&amp;copy;` (literal text) rather than `&copy;`.
   - **When you actually need `htmlEntities` (or `htmlEntitiesLite`):**
     1. Authoring workflows that rely on named entities (`&mdash;`, `&nbsp;`, `&copy;`, `&trade;`, math symbols) instead of direct UTF-8 characters.
     2. Entities inside Markdown-parsed positions where the parser itself must decode them — link URLs (`[site](https://example.com/?a=1&amp;b=2)`), link titles, image `alt` text, and fenced code info strings.
     3. Reaching `95.4%`–`100.0%` CommonMark 0.31.2 conformance (and why `htmlEntities` is intentionally decoupled from `commonmarkSpec`).
   - **The Repercussions & Trade-Offs (be concrete and honest):**
     - **Bundle size:** Full `htmlEntities` (all 2,125 HTML5 named entities + numeric decimal/hex entities) adds **7.67 KB** gzipped — nearly 8× the Core Engine. `htmlEntitiesLite` (numeric entities + ~45 common named entities like `&copy;`, `&mdash;`, `&nbsp;`) is only **1,056 bytes** gzipped.
     - **Security & double-escaping:** Explain clearly that `htmlEntities` does **not** weaken XSS protection — decoded `<` / `>` / `"` characters are still safely escaped in HTML output and URL schemes are decoded *before* protocol allowlist validation (`&#106;avascript:` stays blocked).
     - **Code blocks & inline code:** Entities inside backtick code spans and fenced code blocks are intentionally **not** decoded (so writing `` `&copy;` `` displays `&copy;`).
   - Interactive `<LiveMarkdownExample>` comparing output with `htmlEntitiesLite` vs. without entity decoding.
4. **`docs/learn/streaming.md` — LLM Streaming & Auto-Healing**
   - Home for **Streaming Buffer**.
   - Explains how `createMarkdownStream` splits incoming chunks into immutable `committed` blocks (parsed once, never re-rendered) + a tiny `pending` tail (re-parsed only as tokens arrive), keeping O(1) work per token.
   - Explains `completePartialMarkdown` and its 6 configurable `incomplete*` options (check exact option names in `src/streaming/completePartialMarkdown.ts` before documenting!).
   - Explains why `tinymkdown/streaming` is a standalone subpath with zero dependency on the Core Engine (`1,008 bytes` gzipped for `createMarkdownStream`, `4.38 KB` combined).
   - Interactive `<LiveStreamExample>` with Play/Pause, Step, Reset, and live Auto-heal toggle.
   - Edge-case `::: details` Asides:
     - Late-arriving `[id]:` reference link or `[^1]:` footnote definitions (lazy `needsReparse` triggers a clean re-render only on `flush()`).
     - Bounding stream memory on servers (`reset()` / `flush()` on abort).
5. **`docs/learn/security.md` — Security & Threat Models** *(Dedicated comprehensive Security guide requested by CEO)*
   - Grounded in `docs/SECURITY.md` (without exposing internal ticket numbers, commit hashes, or agent audit logs!).
   - **1. XSS & HTML Injection:** Default **Safe Mode** vs. opt-in danger zones (`htmlUnrestricted`, `commonmarkSpec({ allowRawHtml, allowAnyScheme, allowEntityInfoString })`), URL protocol allowlists + entity/whitespace obfuscation, sentinel stash isolation, safe allowlisted HTML (`htmlWhitelist` & `markdownInHtml`: 21 URL attributes validated, `srcdoc` stripped, `on*` blocked).
   - **Interactive XSS Sandbox (`<LiveMarkdownExample>`):** Pre-filled with real XSS test payloads (`<script>alert(1)</script>`, `<img src=x onerror=alert(1)>`, `[click](javascript:alert(1))`, `[click](&#106;avascript:alert(1))`) so readers can inspect both Rendered and HTML tabs live!
   - **2. ReDoS & Algorithmic CPU DoS:** What catastrophic backtracking & $O(N^2)$ nesting look like; TinyMarkdown's linear-time regexes, iterative block stacks (5,000+ nested blockquotes without stack overflow), early bracket deactivation, and EOF-miss caching; **Caller guardrails** (cap input size at `64–256 KB`, request timeouts / worker isolation).
   - **3. Output Amplification (Heap OOM) & Streaming DoS:** Markdown "billion laughs" via reference links and abbreviations (`MAX_ABBR_TITLE_LEN = 512`, per-parse expansion budget `Math.max(inputLen * 10, 65_536)`), plus `createMarkdownStream` memory capping & abort cleanup.
   - **4. Tabnabbing, DOM Clobbering & UI Redressing:** Automatic `rel="noopener"` on `target="_blank"` (blocking `rel="opener"` unless `allowOpener: true`), `safeOutput()` (`noreferrer`, `nofollow`, `ugc`, `referrerPolicy`, global `idPrefix`), why `htmlWhitelist` omits `id`/`class` by default, and `headingIds({ prefix, prefixExistingIds: true })`.
   - **5. Client-Side vs. Server-Side (Node.js / SSR / Edge) Threat Model:** Clear comparison table covering CPU DoS, heap OOM, stream memory, SSR `<script>` `</script>` breakout (`\u003c` escaping), `typeof input === 'string'` validation, and `\0` / lone UTF-16 surrogates.
   - **6. Defense-in-Depth Checklist:** Strict CSP (`script-src 'self'`), DOMPurify when pairing with `htmlUnrestricted`, and private vulnerability reporting via GitHub Security Advisories (`https://github.com/SimonEast/TinyMarkdown/security/advisories`).

## Verification & Quality Standards
- Inspect exact source files (`src/modules/htmlEntities.ts`, `src/modules/htmlEntitiesLite.ts`, `src/streaming/completePartialMarkdown.ts`, `src/modules/commonmarkSpec.ts`, `src/modules/safeOutput.ts`, `docs/SECURITY.md`) before quoting any option name, default, or limit.
- Verify every code snippet against real `dist/` execution.
- Verify the inline SVG diagram in `pipeline-and-ir.md` parses cleanly as strict XML 1.0 (`DOMParser` or Python `xml.etree.ElementTree`).
- Run `lint-docs` on all 5 new pages + `docs/index.md` (zero warnings/findings).
- Run `npm run build:site`, `npm test`, `npm run size:check`, and `npm pack --dry-run`.

## Acceptance Criteria
- [x] All 5 deep Learn pages created (`pipeline-and-ir.md`, `commonmark-parity.md`, `html-entities.md`, `streaming.md`, `security.md`).
- [x] `pipeline-and-ir.md` includes a valid XML 1.0 inline SVG diagram of the 6-phase pipeline.
- [x] `html-entities.md` thoroughly explains when/why `htmlEntities` (and `htmlEntitiesLite`) is required, browser vs. Markdown decoding, bundle size (`7.67 KB` vs. `1,056 bytes`), and security/escaping repercussions, with a live `<LiveMarkdownExample>`.
- [x] `security.md` covers XSS (with interactive `<LiveMarkdownExample>` XSS sandbox), ReDoS/CPU DoS, output amplification/OOM, streaming DoS, tabnabbing/DOM clobbering, Client vs. Server/SSR threat model, and Defense-in-Depth checklist — with zero internal ticket/commit/agent leaks.
- [x] `docs/.vitepress/config.mts` sidebar and `docs/index.md` link all 5 pages with zero dead links.
- [x] Every code snippet verified against real `dist/` output; `lint-docs`, `npm run build:site`, `npm test`, `npm run size:check`, and `npm pack --dry-run` all pass.

## Changes made 2026-12-31
- **Model:** `unknown`
- **Why:** Complete the deep **Learn** track (5 pages) covering TinyMarkdown's 6-phase pipeline & IR, CommonMark parity ladder, HTML entity decoding trade-offs, streaming auto-healing, and security & threat models.
- **Special things to note:**
  - Source inspection caught several exact API/spec details that differ from rough ticket shorthand and were documented accurately: `result.ir` is a property (not a method); `createMarkdownStream(parser, { heal: completePartialMarkdown })` returns `blocks()` with `{ committed, active }`; `htmlEntitiesLite` bundles **80 curated named entities** (37 security/URL syntax + 43 publishing) and passes unknown valid-syntax named entities through for browser rendering; `completePartialMarkdown()` leaves open fenced code blocks untouched and accepts 7 `incomplete*` options (`incompleteLinks`, `incompleteHtml`, `incompleteTables`, `incompleteHeadings`, `incompleteTaskLists`, `incompleteAlerts`, `incompleteSetext`) plus `stripTrailing`, `inlineCode`, `emphasis`, `strikethrough`, `links`, `mark`, and `math`.
  - Under `gfmSafe` (without `htmlEntities`), `[obfuscated](&#106;avascript:alert(1))` escapes `&` to `&amp;#106;avascript:alert(1)` (a harmless relative URL); with `htmlEntities`/`htmlEntitiesLite`, it decodes `&#106;` before `isSafeUrl()` and unwraps to plain text.
  - Inline SVG in `docs/learn/pipeline-and-ir.md` uses `--vp-c-*` tokens and parses cleanly as strict XML 1.0.
  - Subagent spawning is unavailable in this environment, so execution stops here at Step 7 without self-verifying, changing ticket status, or committing — ready for parent Overseer to spawn a fresh `/verify-simon` subagent.
- **Change outline:**
  - Created `docs/learn/pipeline-and-ir.md` (homes for **IR Tuple** and **Sentinel Stash**, XML 1.0 inline SVG 6-phase pipeline diagram, `.ir` inspection Aside).
  - Created `docs/learn/commonmark-parity.md` (CommonMark 0.31.2 652-example ladder from `tests/conformance/baseline.json`, composable `commonmarkSpec()` examples, duplicate-plugin warning, live `<LiveMarkdownExample>`).
  - Created `docs/learn/html-entities.md` (home for **HTML Entity Decoder**, browser vs. Markdown decoding, `htmlEntitiesLite` **1,056 bytes** vs. `htmlEntities` **7.67 KB**, security/double-escaping & code-span behavior, live `<LiveMarkdownExample>`).
  - Created `docs/learn/streaming.md` (home for **Streaming Buffer**, `createMarkdownStream(parser, { heal })`, `completePartialMarkdown()` options table, late-definition & server-memory Asides, live `<LiveStreamExample>`).
  - Created `docs/learn/security.md` (XSS + live `<LiveMarkdownExample>` sandbox, ReDoS/CPU DoS, output amplification & streaming DoS, tabnabbing/DOM clobbering/`safeOutput()`, Client vs. Server/SSR threat model table, Defense-in-Depth checklist; zero internal ticket/`SEC-*`/`VULN-*`/commit leaks).
  - Updated `docs/.vitepress/config.mts` sidebar and `docs/index.md` Learn links for all 5 pages.

## Verification brake
- **Verdict:** `PASS` (2026-12-31, fresh `/verify-simon` re-verifier `c_1d37ab5a2e9673e7`, Model: `unknown`; initial pass `c_011283b4e5c2eda6` caught `html-entities.md:52` inline-code output comment mismatch, fixed and re-verified)
- **Commands verified:** `dist/` snippet checks (all verbatim matches), XML 1.0 SVG check (`OK`), zero internal/audit/ticket leaks, `lint-docs` (exit 0), `npm run build:site` (PASS, zero dead links), `npm test` (`63/63` files, `4,045/4,045` tests), `npm run size:check` (Core `982 B`, Streaming `1,008 B`), `npm pack --dry-run` (30 files, zero `docs/`).

## Code improvement opportunities
- Optional polish: trim 1–2 em dashes in `docs/learn/html-entities.md` (6) and `docs/learn/security.md` (5).
- Separately sync stale JSDoc size comment in `src/modules/htmlEntitiesLite.ts:90` (`1,022` → `1,056 bytes`).

## Completion checklist (do not skip)
- [x] All acceptance criteria verified against real commands and built output
- [x] `lint-docs` run on touched `.md` files
- [x] Fresh `/verify-simon` `PASS` recorded in `## Verification brake`
- [x] Ticket status updated and committed on `docs/vitepress-guide`
