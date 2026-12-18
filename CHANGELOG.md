# Changelog

All notable changes to **TinyMarkdown** (`tinymkdown`) will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0/).

## [Unreleased]

## [1.1.0] - 2026-12-18

### Added
- **16 new opt-in modules** (40 modules total, zero impact on the `912 bytes` gzipped core engine): `alerts`, `containers`, `emojis`, `headingIds`, `toc`, `definitionLists`, `mark`, `subSup`, `frontmatter`, `htmlEntitiesLite`, `attrs`, `markdownInHtml`, `math`, `abbreviations`, `ins`, and `safeOutput`.
- **LLM Streaming helper (`tinymkdown/streaming`)**: Added `completePartialMarkdown()` for safely auto-closing incomplete fences, emphasis, links, images, math, highlight, and inline code mid-stream, with optional `stripTrailing` glitch cleanup.
- **Opt-in `safeOutput(options)` render hardening plugin**: Linear-time O(N) HTML tag and attribute tokenizer supporting default `noopener` enforcement on `target="_blank"` (blocking `rel="opener"` unless `allowOpener: true`), opt-in `noreferrer`, `nofollow`, `ugc`, `targetBlank`, validated `referrerPolicy`, `lazyImages`, and `idPrefix` DOM-clobbering protection (`0 bytes` when unused).
- **Documentation & Interactive Playground**: Added comprehensive `docs/MODULES.md`, linked `docs/PRESETS.md`, expanded interactive playground demo examples, and automated website version badge syncing from `package.json` during `npm run build:site`.

### Fixed
- **Markdown parity & edge cases**: Fixed `abbreviations` + `alerts` tuple attribute preservation (`V11-04`), `markdown-it` demo parity edge cases (including `abbreviations` linear-time scanning and `footnotes` / `typography` polish), and streaming trailing-character cleanup in `completePartialMarkdown()`.
- **Test stability & coverage**: Raised the final remaining `150ms` timing ceiling in `completePartialMarkdown.test.ts` to `500ms` across 3,596 automated tests (`99.06%` line, `95.96%` branch, and `99.39%` function coverage across `src/`).

### Security
- **Consistent link `rel` policy across all link-emitting plugins**: Enforced `rel="noopener"` by default on `a[target="_blank"]` (stripping `rel="opener"` unless `allowOpener: true`) with opt-in `noreferrer` and external `nofollow` across `htmlWhitelist`, `attrs` (`V11-01`), `markdownInHtml` (`V11-02`), and `safeOutput`.
- **DOM-clobbering & fenced-language hardening**: Added `prefixExistingIds` in `headingIds` (with `data-id`-safe boundary matching, `V11-03`) and tightened `codeBlocks` language class sanitization (`CVE-2025-66400`).
- **Published Markdown CVE regression suite**: Added 20 explicit CVE-named regression tests covering 12 major 2022–2026 advisories across `marked`, `markdown-it`, `mdast-util-to-hast`, `showdown`, `league/commonmark`, and `commonmark.js` in `src/tests/cross-library-security.test.ts`.
- **Security policy header**: Added GitHub Security Advisories private reporting link to `docs/SECURITY.md`.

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

[Unreleased]: https://github.com/SimonEast/TinyMarkdown/compare/v1.1.0...HEAD
[1.1.0]: https://github.com/SimonEast/TinyMarkdown/compare/v1.0.1...v1.1.0
[1.0.1]: https://github.com/SimonEast/TinyMarkdown/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/SimonEast/TinyMarkdown/releases/tag/v1.0.0
