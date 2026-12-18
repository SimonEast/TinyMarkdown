# 80 — Research: Opt-in Plugin-Connector / AST Adapter Module

- **Type:** research
- **Status:** resolved
- **Target:** v1.1+ (exploratory)
- **Review:** gate
- **Research Report:** [`.scratch/tinymarkdown/research/plugin-connector.md`](../research/plugin-connector.md)

## Executive Summary + Action Steps

**Goal:** Assess feasibility, bundle-size impact, security risks, and DX trade-offs of building an opt-in adapter module that converts TinyMarkdown's flat tuple IR into another Markdown ecosystem's IR/AST (e.g., `mdast` / `remark`, `hast` / `rehype`, `markdown-it` Token stream, or `marked` tokens) so users can reuse popular existing plugins.

**Action Steps:**
1. Survey the 3 most likely adapter targets: `hast` (HTML AST — arguably easiest because it maps directly from TinyMarkdown's rendered Phase-6 output), `mdast` (`remark` AST), and `markdown-it` token streams.
2. Evaluate two-way round-trip costs, bundle footprint, and security hazards (especially plugins that inject raw HTML or bypass `isSafeUrl()` / sentinel isolation).
3. Produce a go/no-go recommendation (or narrow "recommended subset" like a tiny `hast` adapter) in `.scratch/tinymarkdown/research/plugin-connector.md` with concrete byte estimates and an API sketch.

## Key Questions to Answer
- **Which target ecosystems give the best ROI?**
  - `hast` (`rehype-*` plugins): runs post-HTML or from Phase-6 IR — how much cleaner/smaller is it vs converting Phase-2 block IR?
  - `mdast` (`remark-*` plugins): requires full block + inline AST nodes (TinyMarkdown runs inline parsing as string transforms in Phase 5 rather than building a nested inline AST!).
  - `markdown-it` plugins: most `markdown-it` plugins mutate `md.block.ruler` / `md.inline.ruler` / `StateCore` directly during parsing rather than operating on a pure AST — is token-stream-only compatibility even useful?
  - `marked` extensions: similarly coupled to `marked`'s lexer/renderer hooks.
- **Security boundary**: How do we prevent third-party plugins from breaking TinyMarkdown's security guarantees (XSS sanitization, URL protocol allowlists, `\u001A` sentinel isolation, ReDoS)?
- **Bundle size**: Can a minimal `irToHast()` / `fromHast()` or `irToMdast()` helper stay small (`<= 2–3 KB` gzip) with zero runtime dependencies?
- **Maintenance cost**: Would adapting external ASTs be simpler to maintain than porting the top 5–10 requested plugins directly as native zero-dep TinyMarkdown modules?

## Acceptance Criteria
- [x] Written research report at `.scratch/tinymarkdown/research/plugin-connector.md` with Executive Summary + Action Steps.
- [x] Concrete comparison matrix covering `hast`/`rehype`, `mdast`/`remark`, `markdown-it`, and `marked` (feasibility, fidelity, bundle size, security risk, plugin coverage).
- [x] Prototype sketch (if viable) or clear recommendation on whether to build a connector vs stay native.

## Completion checklist (do not skip)
- [x] Research doc created and linked from this ticket ([`plugin-connector.md`](../research/plugin-connector.md))
- [x] CEO review & go/no-go decision recorded

## CEO Decision [2026-12-18]
- **Approved:** No-Go on `mdast`/`remark`, `markdown-it`, and `marked` connectors; defer `tinymarkdown/hast` unless user demand emerges. Added brief mention in `README.md` linking to [`docs/RECIPES.md`](../../../docs/RECIPES.md).
