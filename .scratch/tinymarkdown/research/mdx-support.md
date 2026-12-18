# Research Report: MDX Support (Client-Side Feasibility & Scoped Module Options)

- **Ticket:** `#81` (`Type: research`, `Review: gate`)
- **Date:** 2026-12-17
- **Baseline:** TinyMarkdown `v1.1` (Core Engine: `912 bytes` gzipped; `markdownInHtml`: `2.35 KB` gzipped; `htmlWhitelist`: `1.56 KB` gzipped; Full Library: `32.13 KB` gzipped)

---

## Executive Summary + Action Steps

**Direct Answer to Simon's Core Question:**
**Full MDX is *not* a realistic client-side use case** — the overwhelming majority of MDX runs at build time (`@mdx-js/mdx`, Next.js, Astro, Docusaurus, Fumadocs) or in server components because MDX is executable JavaScript ("docs as code"). Shipping a full MDX compiler to the browser costs ~`129 KB` gzipped (25 dependencies, ~45% `acorn` JS parser alone), requires `'unsafe-eval'` (`new Function`) which violates strict Content Security Policies, and turns untrusted content into XSS/RCE (exemplified by `CVE-2026-0969` in `next-mdx-remote`, which forced v6 to disable JS expressions by default via `blockJS: true`).

**However, Layer 1 of MDX — declarative JSX-like component tags (`<Callout type="warn">`, `<Badge label="New" />`) without JS execution — *is* a real, growing client-side use case** in AI/LLM generative UIs, live CMS/docs previews, and Web Component / HTMX / vanilla JS apps. Even there, TinyMarkdown's **HTML-string output boundary** (`md(input).html() -> string`) means it cannot natively return live React/Vue component trees with `onClick` closures — only safe HTML strings or Custom Element (`<my-callout>`) markup.

**Go / No-Go Verdict:**
- **Option A — Full MDX:** **Hard NO-GO.** Directly contradicts TinyMarkdown's zero-dependency, `912 bytes` core, strict-CSP, security-first mission.
- **Option C — Existing `markdownInHtml` (`#78`) + `htmlWhitelist` + Web Components:** **SHIP AS DOCS RECIPE NOW (`+0 bytes`).** Already works in `v1.1` for HTML-native / Web Component apps (`<my-callout markdown="1">`), though it has ergonomic gaps for LLM/MDX syntax (mandatory `markdown="1"`, no self-closing tags in `markdownInHtml`, no braced literal props `count={3}`, no render callback).
- **Option B — Safe Declarative `customComponents` ("MDX-lite") Opt-In Module (~`1.5–2.1 KB` gzipped):** **CONDITIONAL GO (Defer to v1.2+ / demand-gated).** Worth building *only* if TinyMarkdown actively targets the **AI/LLM Generative UI + live-preview** niche (pairing naturally with `#65` Streaming Markdown). If built, name it `customComponents` (not `mdx`) to set accurate expectations around HTML-string rendering and zero JS execution.

### Action Steps
1. **CEO Decision (`#81`):** Confirm **No-Go on Full MDX (Option A)** and choose between:
   - **Path 1 (Recommended near-term):** Document the **Option C** Web Components + `markdownInHtml` recipe in `README.md` / docs (`+0 bytes`), and keep **Option B (`customComponents`)** parked in backlog for v1.2+ unless user demand or `#65` streaming adoption pulls it forward.
   - **Path 2 (AI/LLM Generative UI wedge):** Queue a scoped v1.2 implementation ticket for **Option B (`customComponents`)** using the security model and API sketch in Section 6, paired with `#65` streaming support.
2. **Never use the name `mdx` for a Layer-1-only module:** Naming a safe HTML-string tag renderer `mdx` invites bug reports from React/Next.js users expecting `{expr}`, `import`, and live React VDOM hooks. Prefer `customComponents` (or `componentTags`).
3. **Reuse security primitives from `markdownInHtml` and `htmlWhitelist`:** If Option B is ever implemented, enforce strict allowlisting, JSON-safe literal prop parsing (zero `eval`), entity-decoded `isSafeUrl()` on URL props, iterative stack nesting, and linear $O(N)$ scanning per `docs/SECURITY.md`.

---

## 1. Real-World Demand: Build-Time Dominance vs. Client-Side Reality

Understanding where MDX actually runs in production prevents building for a phantom audience.

### Where Full MDX Actually Runs (90%+ Build-Time or Server-Side)
- **Static Site Generators & Docs Frameworks:** Next.js (`@next/mdx`), Astro (`@astrojs/mdx`), Docusaurus, Fumadocs, Storybook, and Mintlify compile `.mdx` files **at build time** via Vite/Rollup/esbuild/Webpack into standard ES modules. Zero compiler bytes reach the browser.
- **Server-Side Remote MDX:** Next.js App Router (`next-mdx-remote/rsc`) compiles database/CMS MDX on the server into React Server Component payloads. Even here, HashiCorp's **HCSEC-2026-01 (`CVE-2026-0969`, Feb 2026)** demonstrated critical RCE when untrusted MDX with JS expressions was compiled server-side, prompting `next-mdx-remote` v6.0.0 to flip `blockJS: true` by default.
- **Why engineers choose build-time MDX:** Because `.mdx` is **"docs as code"** — trusted engineers write `import { Chart } from './Chart'` alongside Markdown, and the bundler type-checks, tree-shakes, and statically optimizes the JS bundle.

### Where Client-Side "JSX-in-Markdown" *Does* Show Up
Client-side parsing of component tags inside Markdown is real, but concentrated in **three specific niches** — none of which actually want full `import`/`export` or arbitrary JS `eval`:

1. **AI / LLM Generative UI & Streaming Chat:**
   - LLMs are heavily trained on JSX/MDX and naturally emit declarative tags like `<Callout type="warning">`, `<Citation id="3" />`, or `<MetricCard label="ARR" value="$1.2M" />` inline in Markdown streams.
   - *Honest caveat:* Many production AI stacks (Vercel AI SDK, CopilotKit/A2UI, assistant-ui) increasingly use **structured tool calls / JSON UI schemas** rather than raw JSX-in-Markdown for complex interactive widgets (charts, forms, state machines). Inline component tags remain popular for lightweight prose-embedded UI (citations, callouts, badges, cards, audio/video embeds).
2. **Live CMS, Knowledge Base & Docs Previews:**
   - SaaS apps (help centers, changelogs, internal wikis, Notion/Linear-like editors) let non-engineer authors preview allowlisted components (`<Note>`, `<Tabs>`, `<Video>`) live in the browser as they type, without round-tripping to a server compiler.
   - Stripe's **Markdoc** (`3.6M` monthly npm downloads vs `@mdx-js/mdx`'s `68.5M` as of Nov 2026) exists specifically because multi-author/CMS content needs **"docs as data"** (strictly declarative tags, zero embedded JS, machine-readable validation) rather than executable MDX.
3. **Interactive Widgets in Framework-Agnostic / Lightweight Web Apps:**
   - Vanilla JS, Web Components (Lit, Shoelace, FAST), HTMX, Alpine.js, and Astro Islands apps that want rich widgets inside user- or admin-authored Markdown without importing React (`~45 KB` gzipped) plus `markdown-to-jsx` (`27.8 KB` gzipped) or `react-markdown` (`~36–48 KB` gzipped with unified/remark).

### Crucial Architectural Reality Check for TinyMarkdown
TinyMarkdown is a **Markdown-to-HTML-string** renderer (`md(input).html() -> string`), not a virtual DOM (VDOM) renderer.
- In React/Vue/Solid, libraries like `react-markdown` and `markdown-to-jsx` produce VDOM elements, allowing live event handlers (`onClick={() => ...}`), React context, and stateful hooks.
- An HTML-string library **cannot** attach JS closures to rendered output without either (a) emitting **Web Components** (`<my-chart data-values="...">`) that upgrade automatically in the browser DOM, (b) emitting static HTML with `data-*` attributes hydrated by a host script, or (c) returning an IR/AST that a separate framework adapter walks.
- Therefore, React-first teams looking for interactive React components inside Markdown will almost always stay on `react-markdown` / `markdown-to-jsx` / build-time `@mdx-js/mdx`. TinyMarkdown's real addressable audience for component tags is **HTML-first, Web Component, SSR, and ultra-lightweight AI chat UIs**.

---

## 2. Breakdown of the 3 Layers of MDX Syntax

MDX is not a monolith. Separating its three syntax layers exposes an exact boundary between "safe and tiny" vs. "dangerous and massive":

| MDX Layer | Concrete Syntax Examples | Client-Side Feasibility¹ | Runtime / Bundle Cost² | Security & CSP Risk³ | Fits TinyMarkdown?⁴ |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Layer 1: Declarative Component Tags & Literal Props** | `<Callout type="warn" open count={3}>**Hi**</Callout>`, `<Badge label="New" />` | **High** — pure lexical/stack parsing; zero JS runtime needed | **~`1.5–2.1 KB` gzipped** (opt-in, zero deps) | **Low (Safe by design)** — strict tag allowlist, JSON-safe literal props only, `isSafeUrl()`, zero `eval`, full strict-CSP compliance | **Yes (Opt-in)** — matches zero-dep & security-first philosophy |
| **Layer 2: JavaScript Expressions** | `{count + 1}`, `{items.map(x => <li>{x}</li>)}`, `{isAdmin && <Panel />}` | **Poor** — requires a JS parser (`acorn`) + evaluator (`new Function` or custom AST interpreter) | **~`50–129+ KB` gzipped** (`acorn` alone is ~`45%` of `@mdx-js/mdx`) | **Critical** — `new Function()` violates CSP (`'unsafe-eval'`); arbitrary JS execution = instant XSS on client & RCE on server (`CVE-2026-0969`) | **Hard No** — violates core size, zero-dep, and XSS invariants |
| **Layer 3: ESM `import` / `export` Statements** | `import Chart from './Chart'`, `export const meta = { title: 'Hi' }` | **Very Poor** — browsers cannot resolve bare specifiers or bundle local files without a bundler or import-map loader | **~`130–300+ KB` gzipped** (compiler + module resolver / esbuild-wasm) | **Critical** — arbitrary module loading / SSRF / supply-chain execution if untrusted; meaningless for untrusted strings | **Hard No** — strictly a build-time bundler concern |

¹ **Client-Side Feasibility:** How cleanly the syntax layer can run directly in a browser without a build step or server compiler.
² **Runtime / Bundle Cost:** Estimated minified + gzipped JavaScript payload required in the browser.
³ **Security & CSP Risk:** Exposure to Cross-Site Scripting (XSS), Remote Code Execution (RCE), and Content Security Policy (`script-src`) breakage.
⁴ **Fits TinyMarkdown?:** Alignment with TinyMarkdown's `AGENTS.md` and `goals.md` invariants (ultra-minimal core, zero dependencies, untrusted-input safety).

### Layer-by-Layer Deep Dive
- **Layer 1 (Declarative Tags):** Captures ~80% of what non-build-time users actually want from MDX (embedding structured UI components with typed attributes and Markdown children). Props can be restricted strictly to **static literals**: strings (`"warn"`, `'warn'`), booleans (`open`, `open={true}`), finite numbers (`count={3}`), and `JSON.parse`-validated arrays/objects (`data={[1, 2, 3]}`), with **zero** identifier evaluation or function execution.
- **Layer 2 (JS Expressions):** Even "sandboxed" JS expression evaluators in JavaScript are notoriously hard to secure (prototype chain escapes like `constructor.constructor('return this')()`), bloat bundle size by tens of kilobytes, and break strict CSP if backed by `Function`/`eval`. Notably, `markdown-to-jsx` keeps function/complex expressions as plain strings by default for security, and `next-mdx-remote` v6 disables JS expressions by default (`blockJS: true`).
- **Layer 3 (ESM `import` / `export`):** Requires a module graph, file resolver, and bundler (`esbuild`, Rollup, Vite). In client-side strings (chat messages, CMS fields), components are **injected by the host application** via a component registry, never imported by the untrusted document.

---

## 3. Comparison of the 3 Concrete Options for TinyMarkdown

| Dimension | Option A: Full MDX (`@mdx-js/mdx`-class) | Option B: Safe Declarative `customComponents` (MDX-lite, Layer 1) | Option C: Existing `markdownInHtml` (`#78`) + `htmlWhitelist` + Web Components |
| :--- | :--- | :--- | :--- |
| **Supported Syntax**¹ | Full JSX tags, `{jsExpr}`, `import`/`export`, nested Markdown | PascalCase or custom tags (`<Callout type="warn" count={3}>`), self-closing (`<Badge />`), multi-line opening tags, inline & block modes, Markdown children | Lowercase/hyphenated HTML tags with explicit `markdown="1"` / `"span"` (`<my-callout markdown="1" type="warn">`) + `htmlWhitelist` for self-closing/inline |
| **Additional Bundle Cost**² | **~`129–300+ KB` gzipped** (completely outside TinyMarkdown's scope) | **~`1.5–2.1 KB` gzipped** (opt-in module; `+0 bytes` to Core `912 bytes`) | **`+0 bytes`** (already built in `v1.1`: `markdownInHtml` `2.35 KB` + `htmlWhitelist` `1.56 KB` = `3.91 KB` gzipped if both used) |
| **Core Engine Changes**³ | Requires full AST/ESM compiler replacement | **`+0 bytes` to `src/engine.ts`** (standard Phase-2 block + Phase-3 inline hooks) | **`+0 bytes`** (already implemented) |
| **XSS / Untrusted Input Safety**⁴ | **Unsafe by default** (arbitrary JS execution; `CVE-2026-0969` class risks) | **Safe by default** (explicit component allowlist, zero `eval`, JSON-safe literals only, entity-decoded URL checks, host controls emitted HTML) | **Safe by default** (hard-blocked dangerous tags/attrs, URL checks, `docs/SECURITY.md` hardened) |
| **Strict CSP Compliance**⁵ | **Fails** (requires `'unsafe-eval'` for runtime `new Function`) | **100% compliant** (no `eval`, no `new Function`, no inline event handlers) | **100% compliant** |
| **Output & Framework Portability**⁶ | React/Preact/Vue/Solid VDOM via JSX runtime | **Framework-agnostic HTML string** via allowlisted renderer callback *or* automatic Custom Element (`<my-callout>`) pass-through | **Web Components only** (`<my-callout>`) unless post-processed; no custom HTML transform callback |
| **LLM / Author Ergonomics**⁷ | High for engineers; dangerous for LLM output | **High** — matches natural `<Callout type="warn">` & `<Badge />` syntax LLMs already emit | **Medium–Low** — requires `markdown="1"` attribute, hyphenated tag names, and separate `htmlWhitelist` config for self-closing/inline tags |
| **Maintenance Burden**⁸ | Extreme (tracks JS/JSX/ESM specs) | Moderate (~250–350 LOC + adversarial XSS/ReDoS test suite) | Zero (already maintained) |

¹ **Supported Syntax:** Markdown + component syntax accepted by each option.
² **Additional Bundle Cost:** Estimated minified + gzipped payload added to a user's bundle when opted in.
³ **Core Engine Changes:** Whether `src/engine.ts` (`912 bytes` gzipped) must be modified.
⁴ **XSS / Untrusted Input Safety:** Resistance to script injection when rendering untrusted user or LLM-generated Markdown.
⁵ **Strict CSP Compliance:** Works under `Content-Security-Policy: script-src 'self'` without `'unsafe-eval'` or `'unsafe-inline'`.
⁶ **Output & Framework Portability:** How rendered components integrate with vanilla JS, Web Components, SSR, or frontend frameworks.
⁷ **LLM / Author Ergonomics:** How naturally human authors and LLMs write the syntax without special prompting or boilerplate.
⁸ **Maintenance Burden:** Ongoing engineering and security-audit cost for the TinyMarkdown maintainers.

---

## 4. How Far Does Existing `v1.1` (Option C) Already Get You?

Before adding *any* new module, TinyMarkdown's philosophy (`AGENTS.md`: *"Cut fat ruthlessly"*) requires auditing what `v1.1` already solves.

### What Works Today in `v1.1` (Zero New Code)
In `src/modules/markdownInHtml.ts`, `OPEN_TAG_START_REGEX` is `/^ {0,3}<([a-zA-Z][a-zA-Z0-9-]*)(?=[ \t\f\r])/`, which **already accepts hyphenated Web Component tag names**:

```javascript
import { tinyMarkdown, markdownInHtml, htmlWhitelist, bold, lists } from 'tinymarkdown';

const md = tinyMarkdown(
  markdownInHtml({
    allowedTags: ['my-callout', 'my-card'],
    allowedAttributes: ['type', 'title', 'open', 'data-*'],
  }),
  htmlWhitelist({
    tags: ['my-badge'],
    tagAttributes: { 'my-badge': ['label', 'tone'] },
  }),
  bold,
  lists
);

md(`
<my-callout markdown="1" type="warn">
**Heads up:**

- Item 1
- Item 2
</my-callout>

Inline status: <my-badge label="New" />
`).html();
```

For apps already built on Web Components (Lit, Shoelace, vanilla Custom Elements) where authors control the markup, **Option C works today with zero new library code**, full XSS hardening, nested containers, blockquote support, and code-fence shielding.

### The 6 Exact Gaps Remaining Between Option C and Option B
1. **Mandatory `markdown="1"` / `markdown="span"` boilerplate:** LLMs and MDX authors write `<Callout type="warn">`, not `<my-callout markdown="1" type="warn">`. Without `markdown="1"`, `markdownInHtml` ignores the tag completely.
2. **No self-closing component tags in `markdownInHtml`:** `parseMarkdownOpenTag` explicitly rejects `<tag ... />` (line 288 of `src/modules/markdownInHtml.ts`). Supporting `<my-badge label="New" />` forces users to *also* import `htmlWhitelist` (`+1.56 KB` gzipped) and maintain a second allowlist — and standalone self-closing tags still get wrapped in `<p>...</p>`.
3. **No JSX typed literal props (`count={3}`, `open={true}`, `items={["a","b"]}`):** `markdownInHtml` and `htmlWhitelist` only parse HTML attributes (`key="val"`, `key='val'`, `key=val`, boolean `key`). Braced props containing spaces, quotes, or JSON arrays fail or truncate.
4. **No component-renderer callback (HTML expansion):** `markdownInHtml` can only emit the literal tag `<my-callout ...>...</my-callout>`. If a host wants `<Callout type="warn">**Hi**</Callout>` to render as semantic Tailwind/BEM HTML (`<aside class="callout callout-warn" role="note"><p><strong>Hi</strong></p></aside>`) without registering browser Custom Elements, `markdownInHtml` cannot do it.
5. **No inline paired component tags mid-paragraph:** `markdownInHtml` is line-anchored (`^ {0,3}<...`). Mid-sentence paired components like `Read <Tooltip text="Details">**this**</Tooltip> carefully` are not parsed as Markdown-bearing containers.
6. **No multi-line opening tags:** Component tags with many props wrapped across lines (`<Chart\n  type="bar"\n  title="Q4"\n/>`) are rejected by `markdownInHtml`'s single-line scanner.

---

## 5. Security & CSP Analysis (Mapped to `docs/SECURITY.md`)

Any Option B (`customComponents`) implementation must uphold all 5 Core Security Invariants in `docs/SECURITY.md` and guard against historical `SEC-01`–`SEC-22` mutation classes:

1. **Strict Component Allowlist (Zero Arbitrary Tags):**
   - Only component names explicitly registered in the `components` map are recognized (case-sensitive for PascalCase like `Callout`, or exact match). Unregistered `<UnknownTag>` / `<Script>` tags are left untouched so Phase 4 `escapeHtml()` escapes them as literal text.
   - Hard-block prototype keys (`__proto__`, `constructor`, `prototype`, `toString`) via `Object.prototype.hasOwnProperty.call` or a `Map` (prevents `SEC-01` lookup-key attacks).
2. **Zero `eval` / Zero JS Execution (Strict CSP Safe):**
   - Braced prop values `{...}` are parsed **only** via a strict literal parser:
     - `true` / `false` / `null` → boolean / null
     - Finite JSON numbers (`-?\d+(?:\.\d+)?`) → number
     - JSON strings/arrays/objects → `JSON.parse()` (wrapped in `try/catch`; invalid JS expressions like `{alert(1)}` or `{window.location}` are **rejected**, either dropping the prop or treating the entire tag as literal escaped text).
   - Never call `eval`, `new Function`, or expression evaluators. Works under `Content-Security-Policy: script-src 'self'`.
3. **URL & Dangerous Prop Hardening (`SEC-03`, `SEC-15`):**
   - Strip event-handler props (`on*` like `onClick`, `onerror`), `style`, `srcdoc`, and `dangerouslySetInnerHTML` before passing `props` to the renderer callback (unless explicitly opted in, never by default).
   - Provide `escapeAttr` / `escapeHtml` / `isSafeUrl` helpers (or a `helpers` arg on the callback) and document clearly that **the host renderer callback is responsible for escaping any `props` it interpolates into returned HTML** — OR, for the default Web Component mode, auto-escape all serialized attributes via `escapeAttr` + `<`/`>` escaping (`SEC-09`) and entity-decoded `isSafeUrl()` on URL-bearing attributes.
4. **Sentinel Stash Isolation & Children Safety (`SEC-02`, `SEC-08`, `SEC-10`, `SEC-16`):**
   - Reject `\u001A` inside tag names and attribute values.
   - Respect backslash escapes (`\<Callout>`) via `isEscaped()` (`SEC-11`).
   - Shield fenced (` ``` ` / `~~~`) and indented (4-space) code blocks so `<Callout>` inside code examples renders as literal code.
   - Route inner Markdown children through TinyMarkdown's normal Phase 2–5 pipeline (so Phase 4 `escapeHtml()` still sanitizes untrusted Markdown inside `<Callout>...</Callout>`), and never fall back to raw unescaped text in Phase 6 (`SEC-01`).
5. **Linear-Time Scanning & Iterative Nesting (`SEC-05`, `SEC-14`, `SEC-17`, `SEC-21`):**
   - Use an explicit iterative LIFO container stack (matching `markdownInHtml.ts` and `blockquotes.ts`) with a configurable max depth (e.g., 32) and linear $O(N)$ character scanning for balanced `{...}` braces so 10,000 unclosed `{` or `<Callout` tokens complete in `< 50 ms`.

---

## 6. Scoped Option B Design: API Sketch & Byte Estimate

If Simon decides to pursue **Option B** (either in v1.2+ or alongside `#65` Streaming Markdown), here is the minimal, idiomatic TinyMarkdown design:

### API Sketch (`customComponents`)
```typescript
import { tinyMarkdown, customComponents, bold, lists, escapeHtml, isSafeUrl } from 'tinymarkdown';

export type PropValue = string | number | boolean | null | PropValue[] | { [key: string]: PropValue };

export interface ComponentRenderHelpers {
  escapeHtml: (str: string) => string;
  escapeAttr: (str: string) => string;
  isSafeUrl: (url: string) => boolean;
}

export type ComponentRenderer = (
  props: Record<string, PropValue>,
  childrenHtml: string,
  helpers: ComponentRenderHelpers
) => string;

export interface CustomComponentsOptions {
  /**
   * Explicit allowlist of component names mapped to either:
   * - a renderer callback returning trusted HTML, OR
   * - a Custom Element tag string (e.g. `'my-callout'`) for automatic escaped Web Component emission.
   */
  components: Record<string, ComponentRenderer | string>;
  /** Allow inline components inside paragraphs (default: true). */
  inline?: boolean;
}

// Example 1: Static / Tailwind / SSR HTML callback (zero Web Components needed)
const md = tinyMarkdown(
  customComponents({
    components: {
      Callout: (props, children, { escapeAttr }) => {
        const tone = props.type === 'warn' ? 'warn' : 'info';
        return `<aside class="callout callout-${escapeAttr(tone)}" role="note">${children}</aside>`;
      },
      Badge: (props, _, { escapeHtml }) =>
        `<span class="badge">${escapeHtml(String(props.label ?? ''))}</span>`,
      // Example 2: Shorthand Web Component pass-through (auto-escaped attrs, JSON-serialized objects)
      Chart: 'my-chart',
    },
  }),
  bold,
  lists
);
```

### Pipeline Integration (`+0 bytes` to `src/engine.ts`)
- **Phase 2 (`block`, priority `18` & `27`):** Iterative stack scanner (reusing the same fence-shielding pattern as `markdownInHtml`) recognizes registered block components (paired `<Callout ...>...</Callout>` and standalone self-closing `<Chart ... />`).
  - For paired block components: emits a sentinel wrapper tuple (e.g., `['\u001Ac_open', undefined, { id }]` ... `['\u001Ac_close', undefined, { id }]`) storing `{ name, props }` in `context.data`, so all inner Markdown flows naturally through Phase 2–5!
  - For standalone self-closing block components: emits a raw leaf tuple `['\u001Ac_self', '', { id }, true]` (avoiding unwanted `<p>` wrapping).
- **Phase 3 (`inline`, priority `15`):** Matches registered inline self-closing (`<Badge label="New" />`) and single-span paired (`<Tooltip text="Hi">**bold**</Tooltip>`) components, stashing rendered output (or opening/closing sentinels) so Phase 4 doesn't escape the trusted component output while still escaping untrusted inner text.
- **Phase 6b (`render`, priority `50`):** Replaces sentinel component boundaries with the output of `renderer(props, innerHtml, helpers)` (or auto-escaped `<custom-el ...>innerHtml</custom-el>`).

### Realistic Bundle Size Estimate
| Component | Raw Minified | Gzipped Estimate | Notes |
| :--- | :--- | :--- | :--- |
| Balanced-brace prop parser + `JSON.parse` literal guard | ~`1,200 bytes` | ~`550 bytes` | Strings, booleans, numbers, JSON arrays/objects; rejects JS expressions |
| Block container stack + code-fence shielding | ~`1,900 bytes` | ~`750 bytes` | Shares pattern with `markdownInHtml` (no `markdown="1"` attr logic needed) |
| Inline self-closing & paired matcher + Phase-6b render hook | ~`1,100 bytes` | ~`450 bytes` | Respects `isEscaped`, rejects `\u001A` |
| **Total `customComponents` opt-in module** | **~`4.2 KB`** | **~`1.5–2.1 KB`** | **`+0 bytes` to Core (`912 bytes`)**; ~65x smaller than `@mdx-js/mdx` (`~129 KB`) |

---

## 7. Final Recommendation Summary

1. **Reject Full MDX (Option A):** Build-time `@mdx-js/mdx` already owns the "docs as code" space, and running full MDX on the client is a bundle-size, CSP, and XSS anti-pattern that runs counter to everything TinyMarkdown stands for.
2. **Leverage Option C Immediately (`+0 bytes`):** `markdownInHtml` (`#78`) + `htmlWhitelist` already unlock safe Web Component containers in `v1.1`. Document a short Web Components recipe so users discover it today.
3. **Gate Option B (`customComponents`) on Real Demand / AI Streaming Strategy:** Don't build Option B speculatively in `v1.1`. If TinyMarkdown commits to becoming the go-to ultra-lightweight Markdown engine for **AI/LLM streaming chat UIs** (alongside `#65` Streaming Markdown), then a `~1.5–2.1 KB` gzipped `customComponents` module (Layer 1 only, zero `eval`, strict allowlist, HTML callback + Web Component shorthand) is a clean, defensible, security-first differentiator for `v1.2+`.
