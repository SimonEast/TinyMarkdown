# Ticket #74: Subscript & Superscript (`subSup` module: `H~2~O`, `x^2^`)

- **Status:** resolved
- **Type:** feature
- **Target:** v1.1
- **Review:** batch
- **Created:** 2026-12-17

## Executive Summary + Action Steps

Add an opt-in, tree-shakable `subSup` inline plugin module (`src/modules/subSup.ts`) supporting standard Pandoc / MultiMarkdown / `markdown-it-sub` + `markdown-it-sup` single-delimiter subscript (`H~2~O` → `H<sub>2</sub>O`) and superscript (`x^2^` → `x<sup>2</sup>`) syntax with zero changes to `src/engine.ts` (keeping Core Engine at `912 bytes` gzipped).

**Action Steps:**
1. Write failing TDD unit, coexistence (`strikethrough`, `footnotes`, `inlineCode`, `codeBlocks`, `links`, `images`, `htmlWhitelist`, backslash escapes), XSS security, and ReDoS (`< 150ms`) tests in `src/modules/tests/subSup.test.ts`.
2. Implement `src/modules/subSup.ts` as a Phase-5 inline plugin (priority `86`, after `strikethrough` at `69` and `footnotes` at `85`) using strictly disjoint linear-time $O(N)$ regexes, skipping `<[^<>]+>` HTML tags, rejecting double delimiters (`~~`, `^^`) and unescaped whitespace, and supporting escaped `\ ` spaces inside spans.
3. Export `subSup` from `src/index.ts` (strictly opt-in; not added to `basicPreset`/`standardPreset`), register in `demo/modules-registry.ts` (`FRIENDLY_NAMES`, `MODULE_DESCRIPTIONS`), and refresh `demo/build-stats.json` via `npm run size`.
4. Run `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage -- --no-color`, `npm run build`, and `npm run size:check`.
5. Commit cleanly on `agent/v1.1-t74-subsup` and hand off to Overseer for `/verify-simon`.

## Acceptance Criteria

- `src/engine.ts` is untouched (Core Engine remains `912 bytes` gzipped).
- Subscript `H~2~O` renders `H<sub>2</sub>O`; single `~...~` only — never interferes with `~~strikethrough~~` whether `strikethrough` is loaded or not.
- Superscript `x^2^` renders `x<sup>2</sup>`; single `^...^` only — never interferes with `[^footnote]` references when `footnotes` is loaded.
- Unescaped whitespace inside spans (`~a b~`, `^a b^`, tabs, newlines) remains literal; escaped `\ ` inside spans (`~a\ b~`, `^foo\ bar^`) renders with a space; empty `~~` and `^^` remain literal.
- Respects inline code spans (`` `H~2~O` ``), fenced code blocks, HTML tags/attributes (`<a href="https://example.com/~user~">`), and backslash escapes (`H\~2\~O`, `x\^2\^`).
- Security: Phase-4 `escapeHtml` escapes raw HTML inside `~<script>~` / `^<img\ onerror>^`; zero XSS or `\u001A` sentinel injection; strictly linear-time $O(N)$ scanning with zero ReDoS (`< 150ms` worst-case).
- Exported as a plain `Plugin` from `src/index.ts` (opt-in only, not in `basicPreset`/`standardPreset`), registered in `demo/modules-registry.ts`, and measured in `demo/build-stats.json`.
- Top-level JSDoc in `src/modules/subSup.ts` includes mandatory `Supported syntax` and `Not supported` sections.
- `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage -- --no-color`, `npm run build`, and `npm run size:check` all pass.

## Changes made 2026-12-17

- **`src/modules/subSup.ts`**: Added opt-in Phase-5 inline plugin (`priority: 86`, `298 B` minified / **`219 bytes` gzipped**) implementing `~sub~` → `<sub>sub</sub>` and `^sup^` → `<sup>sup</sup>` with strictly disjoint $O(N)$ regexes (`SUB_REGEX`, `SUP_REGEX`), `<[^<>]+>` HTML tag skipping, double-delimiter rejection (`~~`, `^^`), escaped-space (`\ `) unescaping, and mandatory `Supported syntax` + `Not supported` JSDoc. Zero changes to `src/engine.ts` (`912 bytes` gzipped).
- **`src/index.ts`**: Exported `subSup` as a plain opt-in `Plugin` (not added to `basicPreset` or `standardPreset`).
- **`demo/modules-registry.ts` & `demo/build-stats.json`**: Registered `subSup` in `FRIENDLY_NAMES` (`Subscript & Superscript`) and `MODULE_DESCRIPTIONS`, and updated `demo/build-stats.json` via `npm run size`.
- **`src/modules/tests/subSup.test.ts`**: Added 72 tests covering valid syntax, escaped spaces/delimiters, rejected whitespace/double-delimiter cases, coexistence with `strikethrough`, `footnotes`, `inlineCode`, `codeBlocks`, `links`, `images`, `htmlWhitelist`, `bold`, `italics`, and `typography` (including reverse registration order), opt-in preset checks, XSS/sentinel isolation, and 8 ReDoS `< 150ms` stress tests (100% statements/branches/functions/lines coverage on `src/modules/subSup.ts`).

## Steps to verify

1. Open the interactive demo (`npm run dev`) and toggle **Subscript & Superscript** on in the inline modules list (confirming it is off by default under `Basic` and `Standard` presets).
2. Enter `H~2~O`, `x^2^`, `foo~a\ b~`, `~~deleted~~`, and `Note[^1]\n\n[^1]: Footnote with r^2^` with `Strikethrough` and `Footnotes` also enabled:
   - Verify `H<sub>2</sub>O`, `x<sup>2</sup>`, `foo<sub>a b</sub>`, `<del>deleted</del>`, and the footnote reference/backlink render without interference.
3. Verify edge cases stay literal: `~a b~`, `^a b^`, `~~`, `^^`, `H\~2\~O`, `x\^2\^`, `` `H~2~O` ``, and `<a href="https://example.com/~user~">user</a>` (with `HTML Whitelist`).
4. Verify XSS safety: enter `~<script>alert(1)</script>~` and `^<img\ src=x\ onerror=alert(1)>^` and confirm all `<` / `>` are HTML-escaped inside `<sub>` / `<sup>` with zero script execution.
5. Run `npm run typecheck && npx vitest run --no-color && npm run size:check` and confirm all 2,337 tests pass and Core Engine remains `912 B` gzipped.

## Verification brake

*(Pending independent `/verify-simon` pass orchestrated by Overseer.)*

## Code improvement opportunities

- After the `v1.1` module batch merges, refresh `README.md` and `index.html` module tables/counts via `npm run docs:stats` so `subSup` (`219 bytes` gzipped) appears alongside other opt-in modules without creating parallel-branch merge conflicts now.
- Consider adding `^` to `ATTR_STASH_TRIGGER` in `src/utils.ts` if any future Phase-5 plugin emits unquoted/unskipped `^` inside attributes (not needed today since `subSup` skips `<[^<>]+>` tags).

## Completion checklist (do not skip)

- [x] `src/modules/subSup.ts` implemented with mandatory `Supported syntax` + `Not supported` JSDoc and zero changes to `src/engine.ts`
- [x] Exported from `src/index.ts` (opt-in only) and registered in `demo/modules-registry.ts` + `demo/build-stats.json` updated via `npm run size`
- [x] Unit, coexistence, XSS security, and ReDoS `< 150ms` tests in `src/modules/tests/subSup.test.ts` pass under `npm run test:coverage`
- [x] `npm run typecheck`, `npx vitest run --no-color`, `npm run build`, and `npm run size:check` pass (Core Engine `912 bytes`)
- [ ] Fresh `/verify-simon` subagent returned `PASS`

## Overseer Closeout [2026-12-18]
- Verified PASS by fresh /verify-simon subagent c_1c5dd4f6f2b1917a; merged to v1.1 & main.
