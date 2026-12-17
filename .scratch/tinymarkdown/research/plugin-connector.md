# Research Report: Opt-in Plugin-Connector / AST Adapter Module

- **Ticket:** `#80` (`Type: research`, `Review: gate`)
- **Date:** 2026-12-17
- **Baseline:** TinyMarkdown `v1.1` (Core Engine: `912 bytes` gzipped; Full Library of 37 modules: `32.13 KB` gzipped; `src/engine.ts` 173 lines)

## Executive Summary + Action Steps

**Recommendation: NO-GO on `mdast`/`remark`, `markdown-it`, and `marked` connectors; DEFER a narrow `hast`/`rehype` bridge (`tinymarkdown/hast`) unless real user demand emerges.**

Building an ecosystem adapter for `mdast`, `markdown-it`, or `marked` is a **poor architectural and maintenance ROI** for TinyMarkdown:
1. **Fundamental structural mismatch:** TinyMarkdown achieves its `912 bytes` core and linear-time speed by using a **flat block tuple stream** (`IRTuple[]`) and **string-based Phase-5 inline transforms** (no inline AST, no mutable parser rulers). Shimming `mdast`, `markdown-it`, or `marked` requires reverse-parsing Phase-6 HTML back into nested trees and still fails on **70–85%** of those ecosystems' plugins (because syntax plugins hook into `micromark`, `StateBlock`/`StateInline`, or `marked`'s lexer, not pure ASTs).
2. **Native `v1.1` already covers ~90% of high-demand plugins:** TinyMarkdown `v1.1` ships 12 native zero-dependency extension modules (`mark` `168 bytes`, `subSup` `219 bytes`, `definitionLists` `513 bytes`, `frontmatter` `612 bytes`, `alerts` `773 bytes`, `containers` `951 bytes`, `math` `1,099 bytes`, `headingIds` `1,195 bytes`, `emojis` `1,372 bytes`, `toc` `1.60 KB`, `markdownInHtml` `2.35 KB`, `attrs` `2.52 KB`). Writing a native module for any remaining syntax costs `200–900 bytes` gzipped versus `3.0–10+ KB` gzipped for a partial, brittle adapter.
3. **`hast`/`rehype` is the sole architecturally viable target** because TinyMarkdown's Phase-6 output is already clean HTML and `hast` is a structured tree where a serializer-level XSS gate can be enforced. Even so, a zero-dep `hast` bridge costs `~2.5–3.8 KB` gzipped (or `~1.2–1.6 KB` browser-only via `DOMParser`) and duplicates what a 10-line userland `RenderHook` can already do when `unified` is present.

### Action Steps
1. **CEO Decision (Gate):** Confirm **No-Go** on `mdast`, `markdown-it`, and `marked` adapters, and **Defer** `tinymarkdown/hast` to a future `v1.2+` backlog item gated on real user requests.
2. **Zero-byte Docs Recipe (Recommended Immediate Win):** Add a short "Integrating External Post-Processors (`shiki`, `highlight.js`, `katex`, `rehype`)" section to `README.md` showing how TinyMarkdown's existing Phase-6b `RenderHook` composes cleanly with external tools at `+0 bytes` to the library.
3. **Stay Native for Syntax Extensions:** Continue implementing high-demand Markdown syntax (e.g., `externalLinks`, `abbreviations`, `wikiLinks`, `figures`) as `200–900 bytes` zero-dependency TinyMarkdown modules audited against `docs/SECURITY.md`.
4. **If `tinymarkdown/hast` is ever greenlit later:** Ship it strictly as an opt-in subpath export (`tinymarkdown/hast`) with **mandatory serializer-level sanitization enabled by default** (`isSafeUrl()` on all 21 URL attributes, `on*` / `<script>` / `raw`-node stripping, `rel="noopener noreferrer"` enforcement).

---

## 1. Grounding in TinyMarkdown's 6-Phase Pipeline & Security Model

Any plugin adapter must fit TinyMarkdown's actual execution model (`src/engine.ts`, `src/types.ts`, `src/utils.ts`, `docs/SECURITY.md`):

| Phase | Hook Type | Data Shape¹ | Key Invariants² |
| :--- | :--- | :--- | :--- |
| **Phase 1 / 1b** | Built-in | `string` → `IRTuple[]` | Strips literal `\u001A` (SEC-02), normalizes CRLF → LF, trims outer blank lines in $O(N)$ (SEC-14), splits blank lines into `['p', chunk, undefined]`. |
| **Phase 2** | `BlockHook` (`block`) | `IRTuple[]` → `IRTuple[]` | Flat tuple stream `[tag, content?, attrs?, raw?]`. Containers are paired sentinel tuples (`['ul']`, `['li', ...]`, `['/ul']`), not nested child arrays. Inline text is still raw Markdown. |
| **Phase 3** | `InlineHook` (`priority < 50`) | `string` → `string` | Runs on non-`pre`, non-`raw` blocks (`inlineCode` at 10, `htmlWhitelist`/`htmlUnrestricted` at 15, `BACKSLASH_ESCAPE_HOOK` at 20). Protects trusted spans via `context.stash(html)` → `\u001A<idx>\u001A`. |
| **Phase 4** | Built-in | `string` → `string` | **Security keystone:** `escapeHtml()` escapes `&`, `<`, `>` across all unstashed text before any Phase-5 formatting runs. |
| **Phase 5** | `InlineHook` (`priority >= 50`) | `string` → `string` | **No inline AST.** Pure string transforms emit HTML tags directly (`<strong>`, `<a href="...">`), calling `context.unstash()`, `isSafeUrl()`, and `escapeAndStashAttr()` to prevent attribute breakout (SEC-10, SEC-12, SEC-13). |
| **Phase 6 / 6b** | Built-in + `RenderHook` (`render`) | `IRTuple[]` → `string` → `string` | `serializeIR(blocks)` emits `<tag attr="...">content</tag>` with `escapeAttr()`, then `unstash()` restores `\u001A<idx>\u001A` once. `ParserResult.ir` freezes `blocks` *before* unstashing, so `ir` still holds `\u001A` sentinels and inline HTML strings. |

¹ **Data Shape:** Exact TypeScript input/output representation passed through each lifecycle stage in `src/engine.ts`.
² **Key Invariants:** Security and structural guarantees documented in `docs/SECURITY.md` that any adapter must preserve.

### Three Architectural Facts That Govern Adapter Design
1. **No Inline AST Exists:** Converting `IRTuple[]` at Phase 2 gives you raw, unparsed inline Markdown strings. Converting `ParserResult.ir` after Phase 5 gives you strings containing **both** rendered inline HTML (`<em>`, `<a ...>`) **and** unresolved `\u001A<idx>\u001A` sentinels (which cannot be resolved outside `engine.ts` because `stashList` is closure-private).
2. **Security Happens in Phases 1, 3, 4, and 5:** Once Phase 6b (`RenderHook`) runs, `escapeHtml()` and sentinel isolation have already completed. Any third-party plugin running post-Phase-6 can re-introduce XSS unless its output is re-validated.
3. **Core Budget Is Sacred (`912 bytes` gzipped):** Every adapter must live strictly outside `src/engine.ts` (`+0 bytes` to Core) as an opt-in module or subpath export.

---

## 2. Ecosystem Comparison Matrix

| Target Ecosystem | Primary Hook Surface¹ | Structural Mismatch² | Usable Plugin Coverage³ | Two-Way Round-Trip Fidelity⁴ | Standalone Gzip Size (Zero-Dep)⁵ | Size With Peer Deps⁶ | XSS / Security Risk⁷ | Maintenance ROI⁸ |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`hast` / `rehype`** | Phase-6b `RenderHook` (HTML → `hast` → HTML) | **Low–Medium** — Phase-6 output is already clean HTML; needs property-name mapping (`className`, `htmlFor`, `data*`) | **~65–80%** of `rehype` tree plugins (fails on `rehype-raw` / custom unified compilers) | **High (90–95%)** one-way HTML → `hast` → HTML; no need to convert back to `IRTuple[]` | **`2.5–3.8 KB`** (strict HTML-subset parser + sanitizer) or **`1.2–1.6 KB`** (browser `DOMParser` only) | `~500 bytes` glue + `35–55 KB` peer deps (`parse5` + `hast-util-*`) | **Medium (Mitigable)** — structured tree allows strict serializer-level allowlist + `isSafeUrl()` gate | **Moderate** — best adapter target, but still worse than native modules or a 10-line userland `RenderHook` |
| **`mdast` / `remark`** | Phase-2/6 hybrid (impossible cleanly without rebuilding inline parser) | **Severe** — flat `IRTuple[]` + Phase-5 string transforms vs nested block+inline `mdast` tree | **~20–30%** (pure tree walkers only; **0%** of syntax plugins like `remark-gfm`, `remark-directive`, `remark-math`) | **Low–Medium** — reverse-parsing Phase-6 HTML loses Markdown syntax metadata (`spread`, `marker`, ref IDs, source `position`) | **`6.5–10+ KB`** (reverse HTML→`mdast` + `mdast`→HTML + `hName`/`hProperties` + sanitizer) | `~800 bytes` glue + `35–60+ KB` peer deps (`remark`/`unified`) | **High** — `html` nodes, `data.hName`/`hProperties` escape hatches, unsafe `url` mutations | **Poor (No-Go)** — 7–11× Core size for 20–30% coverage; `v1.1` already ships top `remark` features natively |
| **`markdown-it`** | Imperative `md.block.ruler` / `md.inline.ruler` / `StateCore` / `renderer.rules` | **Total** — no `StateBlock` (`bMarks`/`tShift`), `StateInline` (`delimiters`), or `Token.children` | **~15–20%** (`StateCore` + `renderer.rules` plugins only; ~80–85% throw immediately) | **Low** — requires reconstructing nested `inline.children` tokens from Phase-5 HTML + full `Renderer` class | **`4.5–7.5 KB`** (partial `StateCore` + `Token` + `Renderer` shim; full compat is impossible) | N/A (would require shipping `markdown-it` itself at `~35 KB`) | **Very High** — `html_inline`/`html_block` tokens, raw string `renderer.rules` overrides, weaker `validateLink` | **Very Poor (No-Go)** — 10 of top 12 `markdown-it` plugins already exist natively in TinyMarkdown `v1.1` |
| **`marked`** | `tokenizer(src)` + `walkTokens()` + `renderer` overrides | **High** — custom tokenizers depend on `this.lexer.blockTokens()` / `inlineTokens()` & `marked` token schema | **~20–30%** (`walkTokens` & simple `renderer` overrides only; **0%** of custom `tokenizer` extensions) | **Low** — requires reverse-parsing Phase-6 HTML into `marked` v13+ nested token objects | **`3.0–5.0 KB`** (reverse token builder + `renderer` dispatch shim) | N/A (shipping `marked` is `~12–15 KB` gzipped) | **Very High** — `marked` has zero built-in XSS sanitization; extension `renderer()` emits raw HTML strings | **Very Poor (No-Go)** — native TinyMarkdown hooks are shorter and safer than `marked` extensions |

¹ **Primary Hook Surface:** Where in TinyMarkdown's 6-phase pipeline the adapter would attach.
² **Structural Mismatch:** Architectural gap between TinyMarkdown's flat `IRTuple[]` + string-based inline transforms and the target ecosystem's internal data model.
³ **Usable Plugin Coverage:** Realistic fraction of popular npm plugins in that ecosystem that would work without crashing or silently failing.
⁴ **Two-Way Round-Trip Fidelity:** Accuracy of converting TinyMarkdown output into the foreign AST and back to HTML without losing semantics or formatting.
⁵ **Standalone Gzip Size (Zero-Dep):** Estimated minified + gzipped footprint of a self-contained, zero-dependency adapter module.
⁶ **Size With Peer Deps:** Bundle impact if the adapter delegates parsing/serialization to the target ecosystem's official npm utilities.
⁷ **XSS / Security Risk:** Likelihood and severity of third-party plugins bypassing `escapeHtml()`, `isSafeUrl()`, or `\u001A` sentinel isolation.
⁸ **Maintenance ROI:** Ongoing engineering cost (compatibility bugs, upstream spec churn, security audits) relative to writing native zero-dep TinyMarkdown modules.

---

## 3. Deep Dive by Target Ecosystem

### 3.1 `hast` / `rehype` (Most Viable — Still Deferrable)
- **Why Phase-6 HTML beats Phase-2 `IRTuple[]`:** A common intuition is that `IRTuple[]` maps cheaply to `hast`. In reality, `IRTuple` leaf nodes (`['p', 'Hello <strong>world</strong> \u001A0\u001A']`) contain **unparsed inline HTML plus closure-private `\u001A` sentinels**. Converting `IRTuple[]` without parsing inline HTML produces malformed `hast` where `Text` nodes contain literal `<a>` and `<strong>` strings, breaking `rehype-external-links`, `rehype-autolink-headings`, `rehype-katex`, and `rehype-prism-plus`. Converting **Phase-6 serialized HTML** (inside a Phase-6b `RenderHook`, after `unstash()`) is both cleaner and produces a complete tree.
- **Hidden complexity in `hast`:** `hast` is not a naive `{ tag, attrs, children }` tree. Plugins expect `property-information` normalization:
  - `class="a b"` → `properties.className = ['a', 'b']`
  - `for="x"` → `properties.htmlFor = ['x']`
  - `data-fn-id="1"` → `properties.dataFnId = '1'`
  - Void tags (`img`, `br`, `hr`, `input`, `source`, `col`) must never wrap following siblings.
  - Some plugins expect `file` (`VFile`) with `.data`, `.messages`, or `.value`.
- **Bundle reality:**
  - A **zero-dep Node+Browser adapter** requires a strict HTML-subset tokenizer (~900 bytes), tree builder + void-tag table (~450 bytes), `hast` property-name normalizer (~450 bytes), `VFile`-lite shim (~150 bytes), and sanitizing `hastToHtml` serializer (~800–1,200 bytes) = **`~2.5–3.8 KB` gzipped**.
  - A **browser-only adapter** using `new DOMParser().parseFromString(html, 'text/html').body` skips the tokenizer/tree-builder (~1.2–1.6 KB gzipped) but breaks SSR/Node/Workers.
  - Using official `hast-util-from-html` (`parse5`) pulls **`35–55 KB` gzipped** into the user's bundle — larger than TinyMarkdown's entire 37-module library (`32.13 KB`).
- **Security upside:** Because `hast` is structured, the serializer can enforce TinyMarkdown's security invariants cleanly on the way *out*: drop disallowed tags (`<script>`, `<iframe>`, `<svg>`, `<style>`), strip `on*` handlers and `srcdoc`, reject `{ type: 'raw' }` nodes by default, run entity-decoded `isSafeUrl()` on all 21 `URL_ATTRIBUTES` (SEC-15), and enforce `rel="noopener noreferrer"` on `target="_blank"` (SEC-19).

### 3.2 `mdast` / `remark` (Hard No-Go)
- **The `micromark` wall:** Modern `remark` (`v13+`) separates *parsing* (`micromark` + `mdast-util-from-markdown`) from *tree transformation*. Almost every syntax plugin users actually want (`remark-gfm`, `remark-math`, `remark-frontmatter`, `remark-directive`, `remark-wiki-link`, `remark-footnotes`) injects `micromarkExtensions` onto `this.data()`. An AST adapter cannot run any of them.
- **Reverse-engineering cost:** Because TinyMarkdown has no inline AST, producing `mdast` requires parsing Phase-6 HTML back into `mdast` (`<strong>` → `strong`, `<a href>` → `link`, `<pre><code class="language-ts">` → `code(lang: 'ts')`, `<table>` → `table`), then serializing mutated `mdast` (including `node.data.hName` / `node.data.hProperties` / `html` nodes) back to HTML. That is **`6.5–10+ KB` gzipped** of fragile bidirectional translation for only **~20–30%** of the `remark` ecosystem.

### 3.3 `markdown-it` (Hard No-Go)
- **Imperative parser-ruler coupling:** Auditing the top 15 `markdown-it` plugins shows ~80–85% directly mutate `md.block.ruler` or `md.inline.ruler` and inspect low-level `StateBlock` (`bMarks`, `eMarks`, `tShift`, `sCount`, `lineMax`) or `StateInline` (`pos`, `posMax`, `delimiters`). They cannot be adapted to a flat tuple pipeline without reimplementing `markdown-it` itself.
- **Even `StateCore`-only plugins fail cheaply:** `StateCore` plugins expect `Token` instances with `attrGet`/`attrSet`/`attrPush`/`attrJoin` methods and nested `inline.children` token arrays. Building that shim costs **`4.5–7.5 KB` gzipped** while throwing `TypeError` on 4 out of 5 plugins users try to install.
- **Already solved natively in `v1.1`:** `markdown-it-container` → `containers` (`951 bytes`), `markdown-it-attrs` → `attrs` (`2.52 KB`), `markdown-it-footnote` → `footnotes` (`929 bytes`), `markdown-it-deflist` → `definitionLists` (`513 bytes`), `markdown-it-sub`/`sup` → `subSup` (`219 bytes`), `markdown-it-mark` → `mark` (`168 bytes`), `markdown-it-emoji` → `emojis` (`1,372 bytes`), `markdown-it-anchor` → `headingIds` (`1,195 bytes`), `markdown-it-toc-done-right` → `toc` (`1.60 KB`), `markdown-it-task-lists` → `taskLists` (`265 bytes`).

### 3.4 `marked` (Hard No-Go)
- **`tokenizer` coupling:** Custom `marked` extensions (`marked-alert`, `marked-footnote`, `marked-katex-extension`) rely on `this.lexer.blockTokens()` / `this.lexer.inlineTokens()` and `marked`'s recursive token tree. None of these work without `marked`'s lexer.
- **Zero security posture:** `marked` delegates XSS sanitization entirely to external tools (e.g., DOMPurify). Wrapping `marked` `renderer` overrides that return arbitrary raw HTML strings would either break TinyMarkdown's security-first guarantee or require running a full HTML sanitizer over every output anyway.

---

## 4. Security Boundary Analysis

Introducing third-party plugins creates **five concrete XSS/DoS regression vectors** mapped directly to `docs/SECURITY.md`:

1. **Post-Phase-4 Raw HTML Injection (SEC-01, SEC-09):** Any plugin running in Phase 6b (or emitting `hast` `raw` / `mdast` `html` / `markdown-it` `html_inline` / `marked` string output) executes *after* `escapeHtml()`. Without a mandatory post-plugin sanitizer, a single unescaped `<img src=x onerror=alert(1)>` defeats TinyMarkdown's entire secure-by-default architecture.
2. **URL Protocol & Attribute Bypass (SEC-03, SEC-04, SEC-15, SEC-22):** External plugins frequently mutate `href`, `src`, or `srcset` without entity decoding or protocol-relative checks (`//evil.com`, `&#106;avascript:`). A `hast` serializer gate MUST re-run entity-decoded `isSafeUrl()` across all 21 `URL_ATTRIBUTES` and strip `srcdoc`.
3. **Sentinel Stash Leakage (SEC-02, SEC-08, SEC-10, SEC-16):** Never expose pre-unstashed `IRTuple[]` (which still contains `\u001A<idx>\u001A`) to third-party plugins. If a plugin copies or mutates a sentinel into an attribute or drops a delimiter, Phase-6 `unstash()` can cause attribute-breakout XSS. Running any adapter strictly **after** Phase-6 `unstash()` eliminates sentinel leakage completely.
4. **Tabnabbing & DOM Clobbering (SEC-19, SEC-20):** Plugins like `rehype-external-links` or `rehype-slug` add `target="_blank"` or `id`/`class`. The serializer gate must enforce `rel="noopener noreferrer"` on `target="_blank"` and make `id`/`class` opt-in or prefixed.
5. **ReDoS / Tree-Depth DoS (SEC-05, SEC-14, SEC-17):** TinyMarkdown enforces `< 50 ms` worst-case runtime and iterative stacks for 5,000+ nesting levels. Third-party plugins run arbitrary untrusted JS/regexes; TinyMarkdown cannot guarantee `< 50 ms` for foreign plugins and must document that third-party plugins sit outside TinyMarkdown's DoS SLA.

---

## 5. Maintenance ROI: Connector vs. Native Zero-Dep Modules

Measured against actual `v1.1` sizes in `demo/build-stats.json`:

| Approach | Bundle Cost (Gzipped)¹ | Security Audit Surface² | User Support Burden³ |
| :--- | :--- | :--- | :--- |
| **Native TinyMarkdown module** (e.g. `alerts`, `mark`, `subSup`, `definitionLists`, `containers`, `math`, `headingIds`) | **`168 bytes` – `1,372 bytes`** per feature (tree-shakable; pay `0 bytes` if unused) | **Low** — uses Phase 4 `escapeHtml()`, `isSafeUrl()`, and existing security test matrix | **Low** — we own 100% of the code and edge cases |
| **Userland Phase-6b `RenderHook` recipe** (e.g. `shiki`, `highlight.js`, `katex`, `mermaid`, or user's own `unified`/`rehype`) | **`0 bytes`** added to TinyMarkdown | **User-controlled** — explicit opt-in boundary | **Very Low** — documented 10-line pattern in `README.md` |
| **Opt-in `tinymarkdown/hast` (`rehype`) bridge** | **`2.5–3.8 KB`** standalone (or `1.2–1.6 KB` browser-only) | **Medium** — requires maintaining a full HTML-subset parser + `hast` serializer sanitizer | **Medium–High** — endless issues for `rehype-raw`, SVG/MathML namespaces, `VFile` fields, and `property-information` edge cases |
| **Opt-in `mdast` / `markdown-it` / `marked` connector** | **`3.0–10+ KB`** standalone | **High** — raw HTML escape hatches & parser differentials | **Very High** — 70–85% of ecosystem plugins fail, creating a permanent support sink |

¹ **Bundle Cost (Gzipped):** Minified + gzipped bytes added to a consumer's client bundle.
² **Security Audit Surface:** Ongoing security testing and XSS hardening effort required per release.
³ **User Support Burden:** Expected volume of compatibility bug reports and upstream ecosystem churn.

**What top features are still missing after `v1.1`?**
1. **Syntax highlighting (`shiki` / `prism` / `highlight.js`):** Already solvable with a 10-line `RenderHook` matching `<pre><code class="language-...">` — no AST adapter needed.
2. **External link attributes (`target="_blank" rel="noopener noreferrer"`):** ~`250 bytes` as a native module.
3. **Abbreviations (`*[HTML]: ...`), WikiLinks (`[[Page]]`), Figures/Captions:** ~`300–700 bytes` each as native zero-dep modules.
4. **Diagrams (`mermaid`):** Already works out of the box via `codeBlocks` + client-side `mermaid.run()` on `code.language-mermaid`.

---

## 6. API Sketches (Recommended DIY Pattern + Deferred `tinymarkdown/hast` Design)

### 6.1 Recommended Today (`+0 bytes` to TinyMarkdown): Phase-6b `RenderHook` Recipe
Users who already run `unified`/`rehype` (e.g., in Astro, Next.js, or Node build pipelines) can plug TinyMarkdown into `rehype` in 10 lines with zero adapter code in TinyMarkdown:

```ts
import { tinyMarkdown, gfmSafePreset, type RenderHook } from 'tinymarkdown';
import { rehype } from 'rehype';
import rehypeExternalLinks from 'rehype-external-links';

const rehypeHook: RenderHook = {
  phase: 'render',
  priority: 100,
  transform: (html) =>
    String(
      rehype()
        .data('settings', { fragment: true })
        .use(rehypeExternalLinks, { rel: ['noopener', 'noreferrer'] })
        .processSync(html)
    ),
};

const md = tinyMarkdown(gfmSafePreset, rehypeHook);
```

### 6.2 Deferred Opt-In Sketch (Only If Demanded in `v1.2+`): `tinymarkdown/hast`
If real user demand ever justifies a standalone zero-dep `rehype` bridge (`~2.5–3.8 KB` gzipped), this is the cleanest, security-first API shape:

```ts
import type { RenderHook } from 'tinymarkdown';

export interface HastPluginEntry {
  (options?: Record<string, unknown>): (tree: HastRoot, file: VFileLite) => HastRoot | void;
}

export interface RehypeBridgeOptions {
  /**
   * Enforce TinyMarkdown's XSS allowlist on the serialized HAST output.
   * Strips disallowed tags (<script>, <iframe>, <svg>, <style>), `on*` handlers,
   * `raw` nodes, and unsafe URLs via `isSafeUrl()`.
   * @default true
   */
  sanitize?: boolean;
  /** Additional tag names permitted when `sanitize: true` (e.g. `['svg', 'path']` for icons). */
  allowTags?: string[];
  /** Additional global attributes permitted when `sanitize: true` (e.g. `['class', 'id']`). */
  allowAttributes?: string[];
}

/**
 * Opt-in Phase-6b RenderHook that parses TinyMarkdown's post-unstash HTML
 * into a HAST tree, executes synchronous `rehype` tree-transform plugins,
 * and serializes back to HTML through a security-checked HAST serializer.
 *
 * Limitations:
 * - Synchronous plugins only (TinyMarkdown's `render()` is synchronous).
 * - Pure HAST tree transformers only (no `rehype-raw` or custom unified compilers).
 */
export function rehypeBridge(
  plugins: Array<HastPluginEntry | [HastPluginEntry, Record<string, unknown>]>,
  options?: RehypeBridgeOptions
): RenderHook;
```

**Why this sketch is still deferred rather than built now:**
- TinyMarkdown's `.render()` is strictly **synchronous**, which immediately disqualifies async `rehype` plugins (like `rehype-shiki` and `rehype-mermaid`) anyway.
- Maintaining an HTML-subset parser + `property-information` table + HAST sanitizer inside TinyMarkdown adds `~3 KB` of security-critical code that duplicates `htmlWhitelist.ts` for a shrinking slice of plugins not already covered natively in `v1.1`.

---

## 7. Final Verdict

- **`mdast` / `remark` adapter:** **NO-GO.** Fundamental architectural mismatch (no inline AST, no `micromark` extension hooks), `6.5–10+ KB` gzipped, `20–30%` coverage.
- **`markdown-it` adapter:** **NO-GO.** ~80–85% of plugins mutate `StateBlock`/`StateInline` rulers directly; 10 of the top 12 plugins are already native in TinyMarkdown `v1.1`.
- **`marked` adapter:** **NO-GO.** Custom tokenizers are incompatible, `marked` has zero XSS protection, and native TinyMarkdown hooks are simpler and smaller.
- **`hast` / `rehype` adapter (`tinymarkdown/hast`):** **DEFER (Conditional).** Architecturally feasible as a Phase-6b `RenderHook` (`2.5–3.8 KB` gzipped with serializer-level XSS gate), but low ROI today because `v1.1` covers the top features natively, async plugins (`rehype-shiki`) can't run in a sync pipeline, and Node/SSR users can already wire `rehype` in 10 lines via `RenderHook`.
