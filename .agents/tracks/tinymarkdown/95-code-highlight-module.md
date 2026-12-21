# Ticket #95: Opt-In `codeHighlight` Module (Zero-Dependency Shiki & Prism Connector)

- **ID:** 95
- **Type:** feature
- **Status:** resolved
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
- [x] `src/modules/codeHighlight.ts` implemented with zero external dependencies (zero `import` from `shiki` or `prismjs`; verified `package.json` `dependencies` remains empty).
- [x] Full JSDoc (`Supported syntax` + `Not supported`) + Shiki & Prism examples per `AGENTS.md`.
- [x] Handles HTML entity round-trip (`&lt;`, `&gt;`, `&amp;`, `&quot;`, `&#39;`), Shiki full-`<pre>` output, Prism inner-HTML output, unloaded languages / thrown errors (safe fallback), language aliases, and blocks without a `language-*` class.
- [x] Security: linear-time $O(N)$ scanner (no catastrophic backtracking on adversarial `<pre><code>` inputs), preserves `safeLang` hygiene, never executes unescaped code on fallback.
- [x] Exported from `src/index.ts`; comprehensive unit tests with mock Shiki & Prism instances in `src/modules/tests/codeHighlight.test.ts`; `npm run typecheck`, `npx vitest run --no-color`, and `npm run size:check` all pass.

## Executive Summary + Action Steps
- **Scope:** Ultra-lightweight (< 1 KB gzipped) zero-dep syntax-highlighter connector for Shiki, Prism, and custom highlighters.
- **Action Steps:** Implement in isolated worktree `agent/t95-code-highlight`, verify via fresh `/verify-simon`, merge to `main` via `--no-ff`.

## Completion checklist (do not skip)
- [x] Implementation complete and self-tested (`typecheck`, `vitest run`, `size:check`)
- [x] Fresh `/verify-simon` subagent returned `PASS`
- [x] Merged to `main` (queued for end-of-round batch push)

## Changes made 2026-12-22
- **Why:** Provide an opt-in, zero-dependency syntax-highlighting connector so users can plug in Shiki (`shiki` v1+), Prism (`prismjs`), or any custom synchronous highlighter without bloating TinyMarkdown core or adding runtime dependencies.
- **Special things to note:**
  - `codeHighlight` (`1,697 B` minified, `943 B` gzipped standalone; `0 bytes` when unused) uses structural duck-type interfaces (`ShikiHighlighterLike`, `PrismLike`) and never imports `shiki` or `prismjs`. `package.json` `dependencies` remains empty.
  - `options` is optional (`codeHighlight()`) and acts as a safe no-op when `highlight` is omitted so `demo/modules-registry.ts` can instantiate it uniformly via `FACTORY_MODULES`.
  - Own-property lookup (`hasOwn`) guards both `aliases` and `prism.languages` against prototype keys (`constructor`, `toString`, `__proto__`), and `decodeCodeEntities` decodes `&amp;` last for lossless round-tripping with `escapeHtml()`.
- **Change outline:**
  - Added `src/modules/codeHighlight.ts` (`codeHighlight`, `shikiHighlighter`, `prismHighlighter`, and types; `render` hook at priority `50`, before `safeOutput` at `95`).
  - Exported functions and types from `src/index.ts`.
  - Registered `codeHighlight` in `demo/modules-registry.ts`.
  - Added `src/modules/tests/codeHighlight.test.ts` (15 unit tests covering Shiki single/dual theme, Prism, lossless entity round-trip, fallbacks, `onError`, aliases, prototype-key guards, `fallbackLang`, priority order, and linear-time adversarial input `< 50ms`).

## Steps to verify
1. Run `npm run typecheck`, `npx vitest run --no-color`, and `npm run size:check` inside the worktree.
2. Confirm `package.json` has zero runtime `dependencies` and zero references to `shiki` or `prismjs`.
3. Inspect `src/modules/codeHighlight.ts` JSDoc (`Supported syntax`, `Not supported`, Shiki & Prism copy-paste examples) and verify `src/index.ts` exports all functions and types.
4. Open the demo UI (or rely on `demo/tests/ui.test.ts`) and verify the `Code Highlight (Connector)` module card renders with zero console/page errors.
5. Edge cases to spot-check: `&amp;lt;` round-trip, unloaded Shiki/Prism language fallback, thrown error calling `onError` and falling back to escaped HTML, and `` ```constructor `` / `` ```toString `` prototype keys.

## Verification brake
- **2026-12-22 — Fresh `/verify-simon` Subagent (`c_c585d6e02e2de8b5`): PASS**
  - `npm run typecheck`: exit 0
  - `npx vitest run --no-color`: 54/54 test files, 3,612/3,612 tests passed (including 15/15 `codeHighlight.test.ts`, 15/15 `demo/tests/ui.test.ts`, 26/26 `package-exports.test.ts`)
  - `npm run size:check`: Core Engine `912 B` gzipped (`<= 1,024 B` PASS), Full Library `36.83 KB` gzipped, Presets `20.46 KB` gzipped
  - Confirmed zero runtime dependencies, full JSDoc + Shiki/Prism examples, linear-time scanner, lossless entity round-trip, `safeLang` allowlist, prototype-key guards, and safe error fallback.

## Code improvement opportunities
- Update `src/tests/package-exports.test.ts` consumer `tsc --noEmit` tests with a slightly higher per-test timeout (e.g. `15000`) to avoid sporadic 5,000ms timeouts under full parallel test runs (tracked for Wave 2 / #96).
- Update `README.md` / `npm run size` / `npm run docs:stats` and website (`index.html`) stats in Wave 2 (#96).
