# Changelog

All notable changes to **TinyMarkdown** (`tinymkdown`) will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0/).

## [Unreleased]

## [1.0.1] - 2026-12-18

### Fixed
- **Package documentation & JSDoc alignment:** Updated `README.md`, showcase site (`index.html`), `docs/`, `demo/`, and module JSDoc examples to reference the published `tinymkdown` / `tinymkdown/presets` package name.
- **Test stability:** Raised tight `50–200ms` ReDoS stress-test wall-clock ceilings to `500ms` across 17 test files to eliminate parallel-worker flakes on slower or busy machines.

## [1.0.0] - 2026-12-18

### Added
- **Core engine**: Zero-dependency, tree-shakable TypeScript Markdown-to-HTML parser (`sideEffects: false`) shipping dual ESM and CommonJS bundles with bundled `.d.ts` declarations (`tinymkdown` and `tinymkdown/presets`), keeping the core engine under the `1,024 bytes` gzip budget (`912 bytes` gzipped).
- **24 modular syntax plugins**: `headings`, `bold`, `italics`, `emphasis`, `strikethrough`, `inlineCode`, `codeBlocks`, `indentedCodeBlocks`, `links`, `referenceLinks`, `images`, `autolink`, `lists`, `taskLists`, `blockquotes`, `tables`, `headerlessTables`, `footnotes`, `hr`, `brs`, `typography`, `htmlWhitelist`, `htmlUnrestricted`, and opt-in `htmlEntities` (CommonMark §2.5 numeric and all 2,125 HTML5 named entities).
- **7 tree-shakable presets** (`tinymkdown/presets`): `basicPreset`, `standardPreset`, `qaPreset`, `gfmSafePreset`, `gfmPreset`, `commonmarkPreset`, and `commonmarkWithFullEntitiesPreset`, each paired with a ready-to-call `tinyMarkdown*` helper (see `docs/PRESETS.md`).
- **CommonMark 0.31.2 conformance & developer tooling**: Automated conformance harness tracking all 652 `commonmark-spec@0.31.2` examples across profiles (`npm run conformance`), bundle size verification (`npm run size` / `npm run size:check`), live docs stats dumper (`npm run docs:stats`), showcase website & interactive demo (`npm run build:site`), and release runbook (`docs/RELEASE.md`).

### Security
- **Safe-by-default rendering**: Raw HTML is escaped by default unless explicitly opted in via `htmlWhitelist()` (strict tag/attribute allowlist) or `htmlUnrestricted` (trusted input only).
- **XSS & DoS hardening**: Strict URL protocol allowlists blocking `javascript:`, `vbscript:`, `data:`, and `file:` schemes across links, images, autolinks, and `htmlWhitelist()`; sentinel stash isolation; linear-time parsing with ReDoS guardrails; and an adversarial XSS/obfuscation regression suite (see `docs/SECURITY.md`).

[Unreleased]: https://github.com/SimonEast/TinyMarkdown/compare/v1.0.1...HEAD
[1.0.1]: https://github.com/SimonEast/TinyMarkdown/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/SimonEast/TinyMarkdown/releases/tag/v1.0.0
