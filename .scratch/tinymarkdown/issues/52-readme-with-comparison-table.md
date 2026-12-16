# Ticket #52: README.md with Quickstarts, Comparison Table, Bundle Sizes & CommonMark Parity

- **Status:** ready-for-review
- **Type:** docs
- **Priority:** high
- **Review:** batch
- **Created:** 2026-12-16

## Executive Summary & Action Steps
Created the root `README.md` for TinyMarkdown covering:
1. Main purpose & security-first, zero-dependency, tree-shakable design.
2. Example-first quickstarts (presets, custom minimal bundle, CommonMark emphasis/HTML opt-ins, and safe vs. unrestricted HTML handling).
3. Feature & modular plugin directory with verified per-module gzipped sizes from `demo/build-stats.json`.
4. Honest comparison table against `markdown-it` and `marked` (bundle size, modularity, security defaults, dependencies, CommonMark parity).
5. Verified bundle size table (`npm run size`) and CommonMark 0.31.2 conformance stats (`tests/conformance/baseline.json`).
6. GitHub Issues and private GitHub Security Advisories reporting links (`SimonEast/TinyMarkdown`).

## Acceptance Criteria
- [x] Lists main purpose of the library clearly.
- [x] Lists modular features and presets with verified gzipped sizes.
- [x] Example-first quickstarts (minimal prose, runnable TypeScript/JS examples matching `src/index.ts` and `src/presets/index.ts`).
- [x] Honest comparison table (`TinyMarkdown` vs `markdown-it` vs `marked`).
- [x] Verified filesize stats (`Core Engine 847 B` gzip, `Presets 6.06 KB` gzip, `Full Library 11.80 KB` gzip) and CommonMark 0.31.2 parity stats (`60.9%` standard, `67.9%` fullSafe, `83.6%` fullCommonMark).
- [x] Clear instructions for submitting issues and security vulnerabilities via GitHub.

## Completion checklist (do not skip)
- [x] All acceptance criteria verified
- [x] Verified against `package.json`, `src/index.ts`, `src/presets/index.ts`, `demo/build-stats.json`, and `tests/conformance/baseline.json`
