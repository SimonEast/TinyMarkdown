# Ticket #95: Opt-In `codeHighlight` Module (Zero-Dependency Shiki & Prism Connector)

- **ID:** 95
- **Type:** feature
- **Status:** ready
- **Review:** auto
- **Target:** v1.2

## Goal
Create an ultra-lightweight, zero-dependency opt-in `src/modules/codeHighlight.ts` module (`0 bytes` when unused; **never** imports or bundles `shiki` or `prismjs`) that lets developers plug in **Shiki** (`shiki` v1+ — note `shikiji` was merged back into `shiki`), **Prism** (`prismjs`), or any custom synchronous highlighter in 2–3 lines of code:

1. **Core plugin**: `codeHighlight(options: CodeHighlightOptions): Plugin`
   - Runs as a linear-time $O(N)$ `render` hook (`priority: 50`, before `safeOutput` at `95`) scanning `<pre><code class="language-<lang>">...</code></pre>` blocks (decoding the HTML-escaped code text back to raw source, calling `options.highlight(code, lang)`, and replacing the block cleanly).
   - Supports returning either:
     - **Inner `<code>` HTML** (e.g. Prism / highlight.js output) — injected inside `<pre><code class="language-<lang>">...</code></pre>`, OR
     - **Full `<pre ...>...</pre>` HTML** (e.g. Shiki's `highlighter.codeToHtml(...)` output) — replaces the `<pre>...</pre>` element cleanly!
   - **Graceful fallback**: If `highlight(code, lang)` returns `null`/`undefined` or throws (e.g. unloaded Shiki language or missing Prism grammar), falls back safely to the original escaped `<pre><code>` block without crashing (optional `onError` hook).
   - **Language aliases & default lang**: Optional `aliases?: Readonly<Record<string, string>>` (e.g. `{ ts: 'typescript', sh: 'bash' }`) and `fallbackLang?: string`.
2. **Zero-Dependency Convenience Adapters** (pure structural TypeScript interfaces — zero imports from `shiki` or `prismjs`!):
   - `shikiHighlighter(highlighter: ShikiHighlighterLike, options: ShikiAdapterOptions)`: wraps a pre-initialized Shiki `Highlighter` (`await createHighlighter({ themes, langs })`) calling `highlighter.codeToHtml(code, { lang, theme })` or dual-theme `{ lang, themes }` synchronously, safely falling back to plain escaped code if `lang` is not in `getLoadedLanguages()` (when present) or throws.
   - `prismHighlighter(prism: PrismLike)`: wraps `Prism` (`Prism.languages[lang]` + `Prism.highlight(code, grammar, lang)`), safely falling back when the grammar is not loaded.
3. **Exports & Docs**:
   - Export `codeHighlight`, `shikiHighlighter`, `prismHighlighter`, and their option/duck-type interfaces from `src/index.ts`.
   - Include crystal-clear copy-paste Shiki & Prism usage examples in the module JSDoc (explicitly noting `npm install shiki` / `npm install prismjs` is separate and never bundled).

## Acceptance Criteria
- [ ] `src/modules/codeHighlight.ts` implemented with zero external dependencies (zero `import` from `shiki` or `prismjs`; verified `package.json` `dependencies` remains empty).
- [ ] Full JSDoc (`Supported syntax` + `Not supported`) + Shiki & Prism examples per `AGENTS.md`.
- [ ] Handles HTML entity round-trip (`&lt;`, `&gt;`, `&amp;`, `&quot;`, `&#39;`), Shiki full-`<pre>` output, Prism inner-HTML output, unloaded languages / thrown errors (safe fallback), language aliases, and blocks without a `language-*` class.
- [ ] Security: linear-time $O(N)$ scanner (no catastrophic backtracking on adversarial `<pre><code>` inputs), preserves `safeLang` hygiene, never executes unescaped code on fallback.
- [ ] Exported from `src/index.ts`; comprehensive unit tests with mock Shiki & Prism instances in `src/modules/tests/codeHighlight.test.ts`; `npm run typecheck`, `npx vitest run --no-color`, and `npm run size:check` all pass.

## Executive Summary + Action Steps
- **Scope:** Ultra-lightweight (< 1 KB gzipped) zero-dep syntax-highlighter connector for Shiki, Prism, and custom highlighters.
- **Action Steps:** Implement in isolated worktree `agent/t95-code-highlight`, verify via fresh `/verify-simon`, merge to `main` via `--no-ff`.

## Completion checklist (do not skip)
- [ ] Implementation complete and self-tested (`typecheck`, `vitest run`, `size:check`)
- [ ] Fresh `/verify-simon` subagent returned `PASS`
- [ ] Merged to `main` and pushed
