# UX User Research Report — TinyMarkdown Public Docs (`docs/vitepress-guide`)

**Date:** 2027-01-01
**Researcher Models:** `unknown` (3 parallel clean-room persona subagents)
**Entry Points Reviewed:** `README.md`, `docs/index.md`, `docs/quick-start/*.md` (3), `docs/learn/*.md` (8), `docs/guides/*.md` (8), `docs/reference/*.md` (5)
**Isolation Mode:** `True Clean-Room` (no `AGENTS.md`, `.agents/`, `GLOSSARY.md`, specs, tests, or `src/` accessed by researchers)
**Expected Baseline Floor:** JavaScript/TypeScript web developer (knows basic JS/TS, npm, and HTML, and uses Markdown as an author — does **not** know parser/compiler internals, CommonMark spec terminology, IR/AST theory, or deep browser security jargon). Secondary 16-year-old ESL lens assumes basic HTML/JS only.
**Overall New-User Readiness:** **Usable with Friction** — Strong product story, crisp Quick Starts, and interactive examples, held back by two real P0 doc accuracy bugs, dense unexplained parser/security jargon, English idioms that slow down ESL readers, and missing Reference/plugin-authoring details.

## Executive Summary + Action Steps
- **What works well:** The core value proposition (minimal, zero-dependency, safe-by-default Markdown parser with opt-in plugins and built-in streaming) lands clearly; `<LiveMarkdownExample>` / `<LiveStreamExample>` widgets and `docs/reference/streaming.md` / `docs/reference/presets.md` scored very high.
- **Biggest friction points discovered:**
  1. **P0 — Contradictory inline hook phase cutoff:** `docs/guides/writing-a-custom-plugin.md` stated `< 40` / `>= 40` while `docs/reference/core.md` (and `src/engine.ts:102-105`) actually uses `< 50` / `>= 50`.
  2. **P0 — Deprecated v1.1 alias in `README.md`:** Quickstart step 4 still imported `tinyMarkdownGfmSafe` instead of `gfmSafe`.
  3. **P0 — Confusing `stream.blocks()` `committed` timing:** `docs/learn/streaming.md` and `docs/guides/llm-streaming-chat.md` appeared contradictory without explaining the 1-block boundary lookahead rule.
  4. **P0/P1 — Jargon wall & English idioms:** Front-door (`docs/index.md`) and Learn/Guide pages dropped unexplained terms (`XSS`, `ReDoS`, `mXSS`, `gzipped`, `tree-shakable`, `IR Tuples`, `Sentinel Stashes`, `tabnabbing`, `DOM clobbering`, `Phase-6b`, `Rule of 3`, `setext`, `info strings`, `CDATA`, `hast`/`rehype`, `O(N^2)` in raw `$...$`) and idioms (*"batteries included"*, *"cherry-picking"*, *"bolt on"*, *"blast radius"*, *"stay honest"*, *"bleeds into"*).
  5. **P1 — Missing power-user & Reference contracts:** No built-in hook priority/ID map in `core.md`, missing 43 default `htmlWhitelist` tags + inherited `LinkRelPolicyOptions` in `modules-core.md`, missing module interaction notes (`headingIds` + `safeOutput`, `codeAnnotations` + `codeHighlight`, `commonmarkSpec` warnings), and thin `marked`/`markdown-it` option mapping.
- **Explicitly rejected finding:** Persona 1 suggested re-adding exact byte/KB bundle stats inline to VitePress pages. Rejected per CEO directive (keep exact bundle size stats out of VitePress prose and link to `https://simoneast.github.io/TinyMarkdown/#stats`).
- **Action Steps (3 tickets, all `<= 8` pages, executed autonomously on `docs/vitepress-guide`):**
  - **Ticket `#126`:** P0 `README.md` fixes + jargon/ESL simplification across `docs/index.md`, 3 Quick Starts, and 4 Core Learn pages.
  - **Ticket `#127`:** P0 plugin priority & streaming buffer fixes + jargon/ESL cleanup across 4 Deep Learn pages and 4 Guides.
  - **Ticket `#128`:** Remaining 3 Guides (`custom-components-without-mdx`, `node-ssr-and-rehype`, `migrating-to-tinymarkdown`) + 5 Reference pages completeness (hook priority/ID table, `htmlWhitelist` defaults & link-rel options, module interactions, jargon glosses).

## Personas Tested
- **Persona 1 — Pragmatic Web Developer (Core Target Evaluator):** JS/TS developer building comments/AI chat with 5 minutes to evaluate fit, install, and go deeper (`README.md`, `index.md`, Quick Starts, Learn).
- **Persona 2 — 16-Year-Old ESL Newcomer (Language Clarity & Jargon Lens):** Student with beginner HTML/JS and English as a second language auditing all 20 prose pages for jargon, acronyms, idioms, and dense sentences.
- **Persona 3 — Migrator / Power-Path Developer + Agent-Consumer Lens:** Experienced JS/TS dev migrating from `marked`/`markdown-it` or writing custom plugins/SSR integrations across `README.md`, Guides, and Reference.

## Consolidated Prioritised Findings

### P0 — Blockers
1. **Inline hook Phase 3 vs. Phase 5 priority contradiction (`40` vs. `50`)** (`writing-a-custom-plugin.md` vs. `reference/core.md`; verified against `src/engine.ts:102-105`: **`< 50` / `>= 50`** is authoritative) → Ticket `#127`.
2. **Deprecated `tinyMarkdownGfmSafe` in `README.md` Quickstart step 4** → Ticket `#126`.
3. **Unexplained `stream.blocks()` `committed` timing mismatch** (`learn/streaming.md` vs. `guides/llm-streaming-chat.md`) → Ticket `#127`.
4. **Front-door jargon wall on `docs/index.md` & dense security jargon in `docs/learn/security.md`** → Tickets `#126`, `#127`.

### P1 — High-Impact Friction
5. **Unexplained jargon & idioms across Quick Starts, Learn, and Guides** (`XSS`, `tree-shakable`, `gzipped`, `bundler`/`ESM`, `SSR`/`hydration`, `LLM`, `IR`/`AST`, `Sentinel Stash`, `Factory Plugin`, `CommonMark`, `ReDoS`, `mXSS`, `tabnabbing`, `DOM clobbering`, `setext`, `info strings`, `Phase-6b`, `Rule of 3`, `lazy continuation`, `frontmatter`/`YAML`/`TOML`, plus idioms) → Tickets `#126`, `#127`, `#128`.
6. **Mixed `'tinymkdown'` vs. `'tinymkdown/presets'` import paths without tree-shaking note** → Ticket `#126`.
7. **Missing built-in hook priority & `id` table in `docs/reference/core.md`** → Ticket `#128`.
8. **Missing `htmlWhitelist` 43 default tags / `tagAttributes` & inherited `LinkRelPolicyOptions` (`allowOpener`, `noopener`, `noreferrer`, `nofollow`) in `docs/reference/modules-core.md`** (verified in `src/modules/htmlWhitelist.ts:15`) → Ticket `#128`.
9. **Undocumented module interactions** (`headingIds` + `safeOutput` `idPrefix`, `codeAnnotations` + `codeHighlight`, `commonmarkSpec` redundant-plugin warning list) → Ticket `#128`.
10. **Missing `commonmark` preset vs. `commonmarkSpec()` decision box** (`docs/learn/commonmark-parity.md`) → Ticket `#127`.
11. **Missing DOM / React mounting hint in Quick Starts** (`docs/quick-start/browser.md`, `streaming.md`) → Ticket `#126`.
12. **Thin `marked`/`markdown-it` option mapping in `docs/guides/migrating-to-tinymarkdown.md`** → Ticket `#128`.
13. **`mark` mislabeled as a Factory Plugin in `writing-a-custom-plugin.md` + missing container `IRTuple` example in `core.md`** → Tickets `#127`, `#128`.

### P2 — Polish & Deeper Clarity
14. **Raw LaTeX `$O(N^2)$` in `docs/learn/security.md`** → Ticket `#127`.
15. **`116` vs. `117` emoji count in `README.md`** → Ticket `#126`.
16. **Internal source filenames (`src/modules/mark.ts`, `codeHighlight.ts`) in public guides** → Ticket `#127`.
17. **Missing Reference details** (`containers.titles` default, `ShikiAdapterOptions`/`PrismLike` types, `safeOutput.referrerPolicy` valid tokens, `context.unstash?` optionality, `\u001A<index>\u001A` consistency, `prismHighlighter` snippet) → Tickets `#127`, `#128`.
18. **`&colon;` / `&Tab;` security rationale delayed in `docs/learn/html-entities.md`** → Ticket `#126`.
