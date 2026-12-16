# TinyMarkdown — North Star Goals

## Core Purpose
TinyMarkdown is a lightweight, zero-dependency, tree-shakable TypeScript library for parsing and rendering Markdown into HTML. It primarily targets client-side web UIs (though not exclusively), where minimal bundle size and strict control over permitted formatting are essential.

## Strategic Goals

1. **Ultra-Minimal Core + Modular Extensions**
   - Keep the core engine tiny and free of bloat so developers can pick and choose only the Markdown features they want to allow, paying zero bundle bytes for unused modules.
   - Use **MultiMarkdown (MultiMD)** as the primary reference standard for syntax extensions beyond CommonMark/GFM.
   - Keep complexity opt-in: whenever stricter spec parity or advanced syntax adds meaningful code size, make it an opt-in module or option rather than inflating the core.

2. **Security-First (XSS Prevention)**
   - Preventing XSS injections from untrusted Markdown into HTML is the top priority.
   - Every code review, audit, and new module must explicitly check URL protocol sanitization, attribute/HTML escaping, sentinel stash safety, and edge-case injection vectors.

3. **v1.0 Launch Readiness**
   - **README.md**: Clear, informative documentation including an honest comparison table against `markdown-it`, `marked`, and other major alternatives (bundle size, modularity, security defaults, spec parity).
   - **GitHub Pages one-pager website**: Polished showcase site (similar to README with more flair) that also hosts the interactive demo.
   - **npm package prep**: Clean `package.json` metadata, exports, TypeScript declarations, `sideEffects: false` verification, and bundle size guarantees.
   - **Robust Release Workflow**: Documented, repeatable process for v1 and future releases (version bumping, changelogs, git tagging, GitHub Releases, publishing to npm).

4. **Pragmatic Spec Parity & Gap Visibility**
   - v1 should be robust and free of common bugs/quirks, but does **not** need full CommonMark or GFM parity yet.
   - Research and wire up external unit/conformance test suites (CommonMark, GFM, `markdown-it`, `marked`) to run against TinyMarkdown, surface exact failure gaps, and triage which gaps to fix for v1 vs. defer (or gate behind opt-in modules).
   - **Pre-1.0 Priority**: Fixing bugs and closing real-world edge-case gaps takes priority over strict Presets/Full bundle size caps. Aim for minimal code, keep Presets/Full budgets loose/informational during active bug-closing, and run dedicated optimization & module-splitting passes later before v1.0.

## Explicit Non-Goals (for v1)
- 100% CommonMark/GFM spec compliance out of the box if it bloats the core bundle.
- Monolithic "batteries-included" defaults that force users to ship unused parsers.
- Heavy runtime dependencies.

## Key Constraints
- **Extreme minimalism** (see `AGENTS.md`): avoid speculative abstractions, prefer clean functional primitives, cut fat ruthlessly.
- **Bundle budgets**: Track and verify minified + gzipped sizes via `npm run size` / `npm run size:check` (Core Engine guardrail `<= 1,024 B` gzip; Presets and Full Library tracked as flexible/informational during pre-1.0).
- **Verification**: All code changes must pass `npm run typecheck`, `npm test`, `npm run size:check`, and (for UI changes) `npm run test:ui` via a fresh `/verify-simon` pass.
