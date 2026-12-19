# Ticket #65: Research — Making TinyMarkdown Streamable (Progressive LLM Rendering)

- **Status:** resolved
- **Type:** research
- **Priority:** medium
- **Review:** batch
- **Created:** 2026-12-17
- **Research Report:** [`.scratch/tinymarkdown/research/streaming-markdown.md`](../research/streaming-markdown.md)

## Executive Summary + Action Steps

**Verdict:** Making TinyMarkdown streamable for LLM chat UIs and progressive document rendering requires **zero changes to `src/engine.ts`**, adds **0 bytes** to Core (`912 bytes` gzipped) or non-streaming bundles, and can ship as **two small, tree-shakable opt-in modules** (Option C — Hybrid) totaling **~1,150–1,450 bytes gzipped** combined (or **~650–850 bytes gzipped** for the stateless auto-closer alone).

### Key Findings
1. **TinyMarkdown already handles several streaming cases cleanly:** Fenced code blocks auto-close at EOF (including blank lines inside), GFM tables stream row-by-row once the delimiter row arrives, adversarial 10 KB unclosed inputs run in `0.17–3.13 ms` (zero ReDoS), and partial XSS payloads (`[click](javascript:alert(1)`, `<script`, `\u001A`) stay safely escaped/neutralized.
2. **Real visual defects on truncated input are concentrated in 5 inline/block edges:** Unclosed bold/italic/strikethrough/inline code flashing raw delimiters (e.g., `**bold*` briefly rendering as `*<em>bold</em>`), half-typed `[label](https://ex` triggering `autolink` into a broken mid-stream `<a>` tag, partial image URLs, partial table header/delimiter lines, and trailing incomplete `<tag` fragments.
3. **No `preprocess` hook exists in `src/engine.ts` — and we should NOT add one:** `src/types.ts` supports `'block' | 'inline' | 'render'` only. Shipping streaming helpers as **standalone opt-in functions** (`completePartialMarkdown` and `createMarkdownStream`) rather than baked-in parser plugins keeps Core untouched (`912 bytes`), avoids inflating non-streaming bundles, and lets consumers reuse a single `ParserInstance` cleanly between streaming frames (healed) and final flush (unhealed raw Markdown).
4. **Performance ceiling:** `tinyMarkdownGfmSafe` parses `5 KB` in `1.44 ms` and `20 KB` in `3.95 ms` (desktop V8), crossing the `16.6 ms` 60 fps frame budget only around `~80 KB` desktop (`~20–25 KB` mobile). The real bottleneck for naive full re-rendering is **DOM `innerHTML` replacement** destroying user text selection and triggering full layout reflows — which Option B's block-buffered stream solves.

### Action Steps
1. **Approve Option C (Hybrid, two-phase rollout)** in review:
   - **Phase 1 (Immediate, ~0.5–1 day):** Implement `completePartialMarkdown(markdown, options?)` (`src/streaming/completePartialMarkdown.ts`, ~650–850 bytes gzipped) with strict XSS/privacy rules (never blindly append `)` to partial links/images; never auto-close HTML tags; scope scans to the trailing block outside open fences).
   - **Phase 2 (Fast follow-up, ~1–1.5 days):** Implement `createMarkdownStream(parser, options?)` (`src/streaming/createMarkdownStream.ts`, ~700–950 bytes gzipped; ~1,150–1,450 bytes combined with Phase 1 via shared fence scanner) exposing `append()`, `set()`, `blocks()` (`{ committed, active }`), `html()`, `flush()`, and `reset()`.
2. **Expose via subpath export `"./streaming"`** in `package.json` (plus optional re-export from `src/index.ts`, tree-shakable via `sideEffects: false`) so existing bundle budgets remain untouched.
3. **Add a dedicated streaming security & conformance test suite** (`src/streaming/tests/streaming.test.ts`) verifying character-by-character prefix streaming invariants against `docs/SECURITY.md` (no partial `javascript:` execution, no premature `<img src>` network firing, no `\u001A` sentinel leakage, `< 50 ms` adversarial timing).
4. **Update `README.md`, `demo/` (optional live "Simulate LLM Stream" toggle), and `scripts/verify-size.mjs`** once implemented.

## Scope & Research Questions Answered
- [x] Industry landscape benchmarked (`streamdown`/`remend`, `streaming-markdown`/`smd.js`, `marked` block memoization / `svelte-streamdown`, `markdown-it` via `Comark`/`Markstream`, `stream-md`, `@pierre/words`).
- [x] Empirical audit of TinyMarkdown's current output across 34 truncated/incomplete Markdown inputs.
- [x] Empirical parse-time benchmarks (1 KB–100 KB) and adversarial ReDoS timing checks on `tinyMarkdownStandard`, `tinyMarkdownGfmSafe`, and `tinyMarkdownGfm`.
- [x] Architectural evaluation and empirical minified+gzipped prototype sizing for Options A, B, and C.
- [x] Security / XSS threat analysis mapped to `docs/SECURITY.md` invariants.
- [x] Exact file/line change scope (`src/engine.ts` untouched).

## Comments
- **2026-12-17**: Completed full research report at `.scratch/tinymarkdown/research/streaming-markdown.md`. Ready for CEO/Overseer review to green-light implementation tickets.

## Overseer Closeout [2026-12-18]
- Research complete; Phase 1 (#66) shipped, Phase 2 (#67) deferred to v1.2.
