# Presets, Packaging, Tree-Shaking & Size Verification

Type: task
Status: ready-for-agent
Blocked by: 10, 12, 13, 14, 15

## What to build

Assemble standard presets (`basicPreset`, `standardPreset`, `tinyMarkdownBasic`, `tinyMarkdownStandard`), configure `package.json` subpath exports (`tinymarkdown`, `tinymarkdown/presets`), verify `"sideEffects": false` tree-shakability, set up automated size budget checking (asserting core runtime < 500 bytes gzipped), and run a comprehensive end-to-end integration and security test suite.

## Acceptance criteria

- [ ] `basicPreset` bundles `headings`, `bold`, `italics`, `links`, and `inlineCode`.
- [ ] `standardPreset` bundles `basicPreset` + `lists`, `codeBlocks`, `blockquotes`, `images`, and `hr`.
- [ ] Pre-configured instances `tinyMarkdownBasic` and `tinyMarkdownStandard` exported for instant use.
- [ ] `package.json` subpath exports configured: root import (`tinymarkdown`) and presets import (`tinymarkdown/presets`).
- [ ] Automated size verification script confirms core engine runtime is `< 500 bytes` (minified + gzipped).
- [ ] Full end-to-end test suite passes: commonmark essentials, mixed nesting, security penetration tests (XSS, mXSS, ReDoS), and tree-shaking verification.
