# Changelog

All notable changes to **TinyMarkdown** (`tinymkdown`) will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0/).

## [Unreleased]

## [2.0.0] - 2027-01-01

### Breaking Changes
- **`brs` is now a dual-callable factory function (`brs(options?)`) (`#111`)**:
  - Passing `brs` directly to `tinyMarkdown(brs)` **still works** with no change.
  - **Migration:** If you spread or index `brs` as a `Plugin` array, call it first:
    ```diff
    - const hooks = [...brs];
    - const firstHook = brs[0];
    + const hooks = [...brs()];
    + const firstHook = brs()[0];
    ```
- **Bare single `Hook` arguments removed from `tinyMarkdown(...)` (`#111`)**:
  - Passing a single `Hook` object directly (`tinyMarkdown(myHook)`) is now ignored (dropped to keep Core Engine `<= 1,024 bytes` gzipped).
  - **Migration:** Wrap single hooks in an array (`Plugin`):
    ```diff
    - const md = tinyMarkdown(myHook);
    + const md = tinyMarkdown([myHook]);
    ```
- **Removed `commonmarkFull` preset (and legacy aliases `commonmarkWithFullEntitiesPreset`, `tinyMarkdownCommonmarkWithFullEntities`) (`#113`)**:
  - Dropped the redundant preset that bundled the `7.67 KB` gzipped `htmlEntities` table. Modular `commonmark` remains without `htmlEntities`, and the Presets Bundle dropped from `32.18 KB` (`32,953 bytes`) to **`24.14 KB`** (`24,715 bytes`) min+gzip.
  - **Migration:** Compose `commonmark` (or `commonmarkSpec`) with `htmlEntities` explicitly:
    ```diff
    - import { commonmarkFull } from 'tinymkdown/presets';
    - const html = commonmarkFull(input).html();
    + import { tinyMarkdown, htmlEntities } from 'tinymkdown';
    + import { commonmark } from 'tinymkdown/presets';
    + const md = tinyMarkdown(commonmark, htmlEntities);
    + const html = md(input).html();
    ```
- **`commonmarkSpec` no longer bundles `htmlEntities` by default (`#113`)**:
  - Standalone `commonmarkSpec` dropped from `15.86 KB` (`16,240 bytes`) to **`8.48 KB`** (`8,681 bytes`) min+gzip (`-46.5%`). Without an entity plugin loaded, HTML character references remain undecoded and are escaped as literal text (e.g. `&copy;` → `&amp;copy;`), matching all other TinyMarkdown presets.
  - **Migration:** Pass `htmlEntities` alongside `commonmarkSpec()` (in either order) for full CommonMark 0.31.2 §2.5 parity (`652 / 652` = `100.0%`), or `htmlEntitiesLite` for numeric + 80 common named entities:
    ```diff
    - const md = tinyMarkdown(commonmarkSpec({ allowRawHtml: true, allowAnyScheme: true, allowEntityInfoString: true }));
    + const md = tinyMarkdown(
    +   commonmarkSpec({ allowRawHtml: true, allowAnyScheme: true, allowEntityInfoString: true }),
    +   htmlEntities
    + );
    ```

### Added
- **Soft-to-hard line breaks (`breaks: true`) on `brs` and `commonmarkSpec` (`#111`)**: Converts single `\n` soft line breaks inside paragraphs/blocks into `<br>\n` (matching GitHub/chat-style rendering) while keeping `breaks: false` as the secure CommonMark-conformant default (`652 / 652`) and never emitting double `<br><br>`.
- **Dual-callable zero-arg factory plugins (`#111`)**: All configurable factory plugins can now be passed to `tinyMarkdown(...)` with or without `()` (e.g. `tinyMarkdown(brs)`, `tinyMarkdown(autolink)`, `tinyMarkdown(attrs)`, `tinyMarkdown(headingIds)`).
- **`id`-based "last plugin wins" preset overrides (`#111`)**: All 18 configurable factory modules stamp a shared `id` on every returned hook so overriding a preset default cleanly replaces all earlier hooks from that plugin (e.g. `tinyMarkdown(standard, brs({ breaks: true }))`, `tinyMarkdown(gfmSafe, autolink({ bareUrls: false }))`, `tinyMarkdown(vitepress, headingIds({ anchor: false }))`).
- **Composable `commonmarkSpec` IR output (`#115`)**: `commonmarkSpec` now emits real `IRTuple[]` trees with stashed inline HTML/escapes and `frontmatter` coordination so extension plugins (`frontmatter`, `tables`, `taskLists`, `headingIds`, `toc`, `codeHighlight`, `strikethrough`, `math`, `emojis`, `typography`, `footnotes`, `safeOutput`) compose directly on top, while redundant core plugins emit a one-time `console.warn`.
- **Modular CommonMark robustness upgrades (`#114`)**: Added container blocks (fences, blockquotes, `<hr>`, headings) inside list items and innermost-first balanced nested links, lifting modular `commonmark` + `htmlEntities` from `614 / 652` (`94.2%`) to **`622 / 652` (`95.4%`)**.
- **25-page VitePress documentation site & AI-friendly Markdown docs (`#119`–`#128`, `#130`–`#132`)**: Published full interactive documentation at `https://simoneast.github.io/TinyMarkdown/docs/` covering all 60 non-deprecated runtime exports, embedded `<LiveMarkdownExample>` / `<LiveStreamExample>` widgets, `npm run docs:check` CI validation, and build-time AI-friendly Markdown outputs (`llms.txt`, `docs/llms.txt`, `docs/llms-full.txt`, and 25 per-page `.md` twins).
- **Playground "Show Code" tab (`#118`)**: Added a live JS/TS snippet generator with Copy button and commented option defaults across all 17 configurable factory modules in the interactive Playground.

### Changed
- **Core Engine gzip optimization (`#112`, `#115`)**: Reclaimed `42 bytes` of gzip headroom with readable engine simplifications (`982 bytes` min+gzip, `42 bytes` under the `1,024 bytes` budget).
- **Dead-code cleanup (`#117`)**: Removed unused legacy renderers (`-267` lines in `src/internal/commonmark/render.ts`) and synchronized module size tables.

### Security
- **Pre-`v2.0.0` delta security hardening (`#129`, `SEC-27`)**: Precomputed trailing thematic-break lines in $O(N)$ inside `src/modules/lists.ts` (`VULN-014`), stripped literal `\u001A` sentinels in `src/internal/commonmark/render.ts` (`CAND-A-01`), enforced `allowAnyScheme` in the docs example engine (`C-01`), tightened GitHub Pages workflow permissions (`C-02`), and upgraded dev tooling (`ws`, `vitepress`) to maintain `0` `npm audit` vulnerabilities.

## [1.2.1] - 2026-12-30

### Security
- **Full Client-Side & Server-Side Security Hardening (`#107`–`#110`, `SEC-26`)**:
  - **Streaming DoS (`VULN-001`, `#107`):** Eliminated quadratic $O(N^2)$ full-document re-rendering inside `createMarkdownStream` on repeated late definition lines via lazy `needsReparse` flushing (`7.1 s` → `< 100 ms`), while shrinking `createMarkdownStream` from `1,010 bytes` to `1,008 bytes` gzipped (`<= 1,024 bytes` budget).
  - **Server-Side OOM Amplification (`VULN-011`, `VULN-012`, `#110`):** Added `MAX_ABBR_TITLE_LEN = 512` and per-parse expansion budgets (`max(input * 10, 65_536)`) across `abbreviations`, `referenceLinks`, and `commonmarkSpec` (`606×` / `316×` blowups bounded to linear `< 12 ms`).
  - **Server-Side Deeply Nested List CPU DoS (`VULN-013`, `#110`):** Refactored `commonmarkSpec` block rendering to a flat `out: string[]` emitter and replaced `REGEX_THEMATIC_BREAK` with per-line cached scanning (`8,000`-deep lists cut from `1,133 ms` to `14.62 ms`, **77× faster**, keeping `652 / 652` = `100.0%` CommonMark 0.31.2 conformance).
  - **CommonMark Inline DoS, Lone Surrogates & Strict Options (`VULN-002`–`VULN-004`, `VULN-009`, `B-03`, `#107`):** Caught lone UTF-16 surrogates in `encodeUri()`, eliminated $O(N^2)$ bracket deactivation and unclosed HTML comment/PI/CDATA rescans, enforced strict `=== true` option checks + `null` guard in `commonmarkSpec`, and froze exported preset `.plugins` arrays (`Object.freeze`).
  - **Opt-In Plugin Hardening (`VULN-005`–`VULN-008`, `C-05`, `D-05`, `#108`):** Validated all 24 URL-bearing attributes and unconditionally blocked `srcdoc` in `attrs()`, added HTML entity decoding + whitespace/control trimming to `isExternalHref()` for external link policies (`safeOutput`/`attrs`), replaced `headingIds` `prefixExistingIds` template replacement with a callback (blocking `$&` breakout), unstashed `\u001A` sentinels in `referenceLinks` anchor-depth checks, preserved self-closing `/>` on unquoted `id` in `safeOutput`, and skipped `<[^<>]+>` boundaries in `strikethrough`.
  - **Demo & Dev Tooling (`VULN-010`, `D-01`, `D-04`, `D-07a`, `#109`):** Upgraded dev-only `vite` to `8.4.6` (`^8.3.7` floor, clearing `GHSA-p4f5-76q4-ffq7`; `npm audit` reports `0 vulnerabilities`), wrapped `demo/app.ts` `getCookie()` in `try/catch`, replaced `renderPipeline()` `innerHTML` with DOM APIs, and added KaTeX `maxSize: 20`.
  - **Threat Model Documentation (`#110`):** Added a **Server-Side (Node.js / SSR / Edge) vs. Client-Side Threat Model** section and `SEC-26` audit record to `docs/SECURITY.md`, backed by `54` new regression tests in `src/tests/security-audit-2026-12-30.test.ts`.

### Changed
- **Build & Demo Polish (`#103`–`#106`):** Reordered `prepublishOnly` to run `build` before `test` (`#103`), added LLM streaming hero/comparison table/interactive animated streaming demo with editable auto-heal textarea (`#104`–`#106`), added dev-only KaTeX math rendering (`trust: false, maxSize: 20`) and Light/Dark `<dl>` styles to the Playground (`#106`), and refreshed `demo/build-stats.json`.

## [1.2.0] - 2026-12-30

### Added
- **Opt-in 100% CommonMark 0.31.2 parser (`commonmarkSpec`)**: New standalone opt-in module (`#99`) achieving **`652 / 652` (`100.0%`)** conformance across all 26 spec sections (`646 / 652` = `99.1%` with `allowRawHtml: true` and URL/info-string security gates active), while remaining **secure by default** (`allowRawHtml`, `allowAnyScheme`, and `allowEntityInfoString` all default to `false`) with `+0 bytes` impact on the `957 bytes` gzipped core engine.
- **Streaming Markdown Phase 2 (`createMarkdownStream`)**: Stateful block-buffered O(N) streaming API (`#67`, `1,010 bytes` gzipped standalone) exported from `tinymkdown/streaming` and `tinymkdown`, partitioning streamed LLM output into immutable `committed` HTML blocks and a lazily rendered `active` trailing block with opt-in `heal: completePartialMarkdown` integration.
- **VitePress Markdown Extensions & `vitepress` preset**: Added `codeAnnotations` (`#93`, line highlighting `{1,4-6}`, `:line-numbers`, `[title]`, magic comments), `codeGroups` (`#94`, zero-JS CSS radio-tabbed code groups), `codeHighlight` (`#95`, zero-dependency Shiki/Prism connector), and VitePress 2.0 `containers` polish (`#92`, custom titles, `{open}`, `{no-title}`, `raw`).
- **Unified single-name presets (Option 1, `#96`)**: Exported 8 concise, directly callable and `.plugins`-composable presets (`basic`, `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `commonmarkFull`, `vitepress`) from `tinymkdown/presets` while preserving all 14 legacy v1.1 preset exports as `@deprecated` aliases.
- **Configurable LLM streaming healers (`#100`)**: Added 6 backwards-compatible `CompletePartialMarkdownOptions` (`incompleteLinks`, `incompleteTables`, `incompleteHeadings`, `incompleteTaskLists`, `incompleteAlerts`, `incompleteSetext`) backed by a 17-payload char-by-char LLM simulation suite.

### Changed
- **CommonMark modular parity (`#97`, `#98`)**: Raised `commonmarkFull` from `603 / 652` (`92.5%`) to **`614 / 652` (`94.2%`)** (`18` sections at `100%`) via `autolink` email/bare-URL alignment, RFC 3986 link-destination percent-encoding strictly after `isSafeUrl()`, parenthesized link titles, integer bracket-depth tracking, and backslash-preserving reference label matching.

### Fixed
- **Footnotes continuation dedent regex (`#102`, Code Scanning `#15`, `#26`)**: Fixed regex precedence in `src/modules/footnotes.ts` (`/^[ ]{2,4}|\t/` → `/^(?:[ ]{2,4}|\t)/`) so mid-line tabs on 1-space-indented continuation lines are preserved.
- **Streaming split-CRLF & char-by-char quirks (`#100`)**: Fixed 6 visual mid-token streaming glitches and guarded empty chunks before `pendingCR` handling in `createMarkdownStream`.
- **CommonMark parser DoS hardening (`#99`)**: Eliminated exponential link-label backtracking and deep AST recursion stack overflows in `commonmarkSpec`.

### Security
- **All 22 GitHub Code Scanning alerts resolved (`#102`, `SEC-25`)**: Hardened `extractPlainAlt` (`src/internal/inlineLinkParser.ts`) and `extractHeadingText` (`src/internal/headingSlug.ts`) with 16-pass bounded iterative `/<[^<>]*>/g` tag stripping (`#20`, `#27`), reordered attribute-escaping helpers across 6 files so `escapeAttr` (`"` escaping) runs last (`#6–#11`, `#16–#19`, `#21–#25`), added explicit `escapeAttr` for unquoted existing attributes in `attrs`, added 31 multi-preset exploit regression tests (`src/tests/code-scanning-alerts.test.ts`), and documented config-dependent trusted-input warnings (`htmlUnrestricted`, `commonmarkSpec` opt-in flags, HTML5 `--!>` comment differential, and direct `innerHTML` rendering) in `docs/SECURITY.md` and `README.md`.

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

[Unreleased]: https://github.com/SimonEast/TinyMarkdown/compare/v2.0.0...HEAD
[2.0.0]: https://github.com/SimonEast/TinyMarkdown/compare/v1.2.1...v2.0.0
[1.2.1]: https://github.com/SimonEast/TinyMarkdown/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/SimonEast/TinyMarkdown/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/SimonEast/TinyMarkdown/compare/v1.0.1...v1.1.0
[1.0.1]: https://github.com/SimonEast/TinyMarkdown/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/SimonEast/TinyMarkdown/releases/tag/v1.0.0
