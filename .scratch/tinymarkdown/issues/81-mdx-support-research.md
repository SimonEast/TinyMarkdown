# 81 — Research: MDX Support (Client-Side Feasibility & Scoped Module Options)

- **Type:** research
- **Status:** resolved
- **Target:** v1.1+ (exploratory)
- **Review:** gate
- **Research Report:** [`.scratch/tinymarkdown/research/mdx-support.md`](../research/mdx-support.md)

## Executive Summary + Action Steps

**Goal:** Investigate whether MDX support is worth an opt-in TinyMarkdown module, specifically evaluating whether client-side MDX is a realistic real-world use case and what (if any) safe, lightweight subset fits TinyMarkdown's zero-dependency, security-first philosophy.

**Findings & Verdict (see [research report](../research/mdx-support.md)):**
- **Option A — Full MDX:** **Hard NO-GO.** Full MDX is overwhelmingly build-time/server-side (`@mdx-js/mdx`, Next.js, Astro, Docusaurus, Fumadocs); client-side compilation costs ~`129 KB` gzipped (25 deps, `acorn` ~45%), breaks strict CSP via `new Function()` (`'unsafe-eval'`), and exposes untrusted-input XSS/RCE (`CVE-2026-0969` forced `next-mdx-remote` v6 to disable JS expressions by default).
- **Option C — Existing `markdownInHtml` (`#78`) + `htmlWhitelist` + Web Components:** **Viable today (`+0 bytes`).** Document as a Web Components recipe (`<my-callout markdown="1">`) for HTML-native apps.
- **Option B — Safe Declarative `customComponents` ("MDX-lite", Layer 1 only):** **CONDITIONAL GO (defer to v1.2+ / demand-gated).** Estimated ~`1.5–2.1 KB` gzipped (`+0 bytes` to Core `912 bytes`), zero `eval`, strict CSP, explicit allowlist, JSON-safe literal props, and HTML callback / Web Component shorthand. Only worth building if targeting AI/LLM generative UIs alongside `#65` Streaming Markdown (and should be named `customComponents`, never `mdx`, given TinyMarkdown's HTML-string output boundary).

**Action Steps:**
1. Analyze real-world client-side MDX use cases (e.g., AI/LLM generative UI with rich custom components, live CMS/docs previews, interactive widgets in chat/apps, custom web components vs React/Vue/Preact component registries).
2. Break down the 3 distinct layers of MDX syntax — (a) JSX component tags & attributes (`<Callout type="warn">...`), (b) JavaScript expressions (`{count + 1}`, `{items.map(...)}`), and (c) ESM `import`/`export` statements — and evaluate each layer's client-side feasibility, runtime/bundler cost, and XSS/code-execution risk.
3. Compare full MDX vs a safe declarative "MDX-lite / Custom Components" module (building on or complementing `#78` `markdownInHtml` and `htmlWhitelist`, or rendering to Web Components / a callback hook / structured component descriptors).
4. Produce a clear go/no-go recommendation (or concrete scoped module proposal with byte estimates, security model, and API sketch) in `.scratch/tinymarkdown/research/mdx-support.md`.

## Key Questions to Answer
- **Is client-side MDX actually used in practice?** Who uses it (AI chat UIs rendering `<Chart />` / `<Card />`, live editors, docs tools, headless CMS previews) vs why most MDX runs at build time (`@mdx-js/mdx` + Rollup/Vite/Next.js)?
- **What breaks on the client?** Full MDX requires a JS parser/compiler (`acorn`/`esbuild`/Babel) and runtime `eval`/`new Function` — how big is that (`~50–300+ KB`) and what are the CSP / XSS consequences?
- **What is the 80/20 safe client-side subset?** Could an opt-in module support declarative JSX-like component tags (`<Component prop="val" flag num={42}>markdown</Component>`) with an explicit allowlisted component renderer callback (or Web Components), while rejecting arbitrary JS expressions and `import`/`export`?
- **Overlap with existing TinyMarkdown modules:** How much of this is already solved by `markdownInHtml` (`#78`) + `htmlWhitelist` + Web Components (custom elements like `<my-callout>`), and what concrete gap would a dedicated `mdx` / `components` module fill (e.g., PascalCase component tags, JSX prop syntax, self-closing tags, component-registry render callback)?
- **Security boundary:** How do we guarantee zero XSS / zero arbitrary code execution when rendering untrusted or LLM-generated MDX-like input?

## Acceptance Criteria
- [x] Written research report at `.scratch/tinymarkdown/research/mdx-support.md` with Executive Summary + Action Steps.
- [x] Honest assessment of client-side MDX demand and build-time vs client-side reality.
- [x] Breakdown of Full MDX vs Declarative Component-Tag Subset vs Existing `markdownInHtml` + Web Components (feasibility, bundle size, security/CSP risk, framework portability).
- [x] Clear go/no-go recommendation (and API/byte sketch if a scoped module is worthwhile).

## Completion checklist (do not skip)
- [x] Research doc created and linked from this ticket
- [x] CEO review & go/no-go decision recorded

## CEO Decision [2026-12-18]
- **Approved:** Hard No-Go on full client-side MDX; defer safe Layer-1 `customComponents` to `v1.2+` (demand-gated). Documented the existing `markdownInHtml` + `htmlWhitelist` Web Components recipe in [`docs/RECIPES.md`](../../../docs/RECIPES.md) and linked it from `README.md`.
