# Ticket #72: MultiMarkdown Definition Lists (`definitionLists` module)

- **Status:** resolved
- **Type:** feature
- **Target:** v1.1
- **Review:** batch
- **Created:** 2026-12-17

## Executive Summary + Action Steps

Add an opt-in MultiMarkdown / PHP Markdown Extra `definitionLists` block plugin (`src/modules/definitionLists.ts`) that parses term/definition pairs into semantic `<dl><dt>...</dt><dd>...</dd></dl>` HTML while keeping the TinyMarkdown Core Engine untouched (`912 bytes` gzipped).

**Action Steps:**
1. Write failing TDD tests in `src/modules/tests/definitionLists.test.ts` covering single/multi-term, single/multi-definition, lazy and indented continuations, blank-line `<dl>` merging, inline formatting, code-block / emoji / normal-paragraph non-interference, XSS escaping, and ReDoS timing (`< 150ms`).
2. Implement `src/modules/definitionLists.ts` (block phase, priority `53`, strictly $O(N)$) with mandatory `Supported syntax` and `Not supported` JSDoc.
3. Export `definitionLists` from `src/index.ts` (strictly opt-in; not added to `basicPreset`/`standardPreset`) and register it in `demo/modules-registry.ts` (`FRIENDLY_NAMES`, `MODULE_DESCRIPTIONS`).
4. Run `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage`, `npm run build`, and `npm run size:check`.
5. Update this ticket's living audit log and commit on `agent/v1.1-t72-deflists` (handing `/verify-simon` back to Overseer).

## Acceptance Criteria

- [x] `src/engine.ts` is untouched and Core Engine gzip size remains `912 bytes` (`<= 1,024 bytes`).
- [x] `src/modules/definitionLists.ts` implements MultiMarkdown / PHP Markdown Extra definition lists outputting semantic `<dl><dt>...</dt><dd>...</dd></dl>` HTML.
- [x] Supports single and multiple `<dt>` terms sharing `<dd>` definitions, and multiple `: ` definitions under a single term.
- [x] Supports lazy (unindented) and indented continuation lines inside `<dd>` definitions.
- [x] Merges adjacent `<dl>` blocks separated by a single blank line (and handles loose `Term\n\n: Definition` and blank-line-separated `: ` definitions).
- [x] Inline formatting (`bold`, `italics`, `links`, `inlineCode`, etc.) works inside both `<dt>` and `<dd>`.
- [x] Never interferes with fenced code blocks, 4-space indented code blocks, `:shortcode:` emojis (`:rocket:`), or normal paragraphs without a `: ` definition line.
- [x] All `<dt>` and `<dd>` content flows through Phase-4 HTML escaping & Phase-5 inline pipeline (zero raw HTML injection, linear $O(N)$ parsing, zero ReDoS).
- [x] Top-level JSDoc includes mandatory `Supported syntax` and `Not supported` sections.
- [x] Exported from `src/index.ts` (strictly opt-in, not in `basicPreset`/`standardPreset`) and registered in `demo/modules-registry.ts`.
- [x] Comprehensive tests pass in `src/modules/tests/definitionLists.test.ts` with `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage`, `npm run build`, and `npm run size:check` all green.

## Changes made [2026-12-17]

- **`src/modules/definitionLists.ts` (925 bytes min / 513 bytes gzip standalone)**:
  - Implemented opt-in `definitionLists` block plugin at priority `53` (after `lists` at `50` and `taskLists` at `52`, before `indentedCodeBlocks` at `55`).
  - Parses MultiMarkdown / PHP Markdown Extra definition syntax (`^ {0,3}:[ \t]+(.*)$`) in a single linear $O(N)$ pass, emitting standard `['dl']`, `['dt', term]`, `['dd', def]`, `['/dl']` IR tuples so all term and definition text flows through Phase-3/4 HTML escaping and Phase-5 inline formatting (`bold`, `italics`, `inlineCode`, `links`, `brs`, `footnotes`, `htmlWhitelist`, etc.).
  - Supports single/multiple `<dt>` terms, single/multiple `: ` definitions, lazy and indented continuation lines (preserving trailing spaces for `brs`), blank-line merging of adjacent `<dl>` blocks, loose `Term\n\n: Definition` spacing, and blank-line-separated `: ` definitions.
  - Protects fenced code blocks, 4-space / tab-indented code blocks, `:shortcode:` emojis (`:rocket:`), `::` syntax, escaped `\:` markers, and orphan `: ` lines without a preceding term.
  - Includes mandatory `Supported syntax` and `Not supported` JSDoc plus regex subpattern breakdowns.
- **`src/index.ts`**: Exported `definitionLists` as a strictly opt-in plugin (not added to `basicPreset` or `standardPreset`).
- **`demo/modules-registry.ts`**: Registered `definitionLists` in `FRIENDLY_NAMES` (`'Definition Lists'`) and `MODULE_DESCRIPTIONS`.
- **`src/modules/tests/definitionLists.test.ts`**: Added 43 tests covering core MultiMarkdown syntax, multi-term/multi-def, lazy/indented continuations, blank-line `<dl>` merging, loose syntax, inline & block module integration, non-interference (code blocks, `:rocket:`, orphan `: `, `\:` escapes), XSS/sentinel/whitelist security, and ReDoS `< 150ms` stress tests. Achieved **100% statements, 100% branches, 100% functions, 100% lines** on `src/modules/definitionLists.ts`.

## Steps to verify

1. Run `npm run typecheck && npm run build && npm run size:check && npx vitest run --no-color && npm run test:coverage` and confirm:
   - `npm run typecheck` exits `0`.
   - `npm run size:check` reports Core Engine `912 bytes` gzip (`<= 1,024 bytes`, `src/engine.ts` untouched).
   - All 36 Vitest suites (`2,308` tests) pass, with `src/modules/definitionLists.ts` at `100%` statements/branches/functions/lines.
2. In the interactive demo (or via `tinyMarkdown(definitionLists, bold, italics, links, inlineCode)`):
   - Happy path: paste the MultiMarkdown Apple/Orange example and confirm semantic `<dl><dt>...</dt><dd>...</dd></dl>` output merged into a single `<dl>`.
   - Inline & continuations: test `**Term**` + `: *Def* with\nlazy and\n  indented continuation` and verify formatting renders inside both `<dt>` and `<dd>`.
   - Non-interference: verify `:rocket: Launch`, fenced ` ``` ` blocks, 4-space indented blocks, and orphan `: text` at document start are never converted to `<dl>`.
   - Security: verify `<script>alert(1)</script>` and `[click](javascript:alert(1))` inside `<dt>` and `<dd>` are escaped/sanitized.

## Verification brake

- Awaiting independent `/verify-simon` pass orchestrated by Overseer (stopped after Step 7 per `implement-simon` instructions).

## Code improvement opportunities

- **Demo showcase & `build-stats.json` refresh (v1.1 integration)**: Once `v1.1` feature branches merge, run `npm run size` to populate `definitionLists` in `demo/build-stats.json`, add a sample snippet in `demo/showcase.ts`, and update `lists.ts` JSDoc (`Not supported`) to cross-reference `→ use \`definitionLists\`` plus `README.md` via `npm run docs:stats`.
- **`emphasis.test.ts` stress ceiling under parallel VM load**: `src/modules/tests/emphasis.test.ts` (`completes in linear time: 25,000 unclosed *a runs`) occasionally spikes to `61–75ms` against its `50ms` ceiling when 36 Vitest workers run concurrently on a busy VM; consider raising its CI/parallel ceiling to `150ms` in a separate maintenance ticket.

## Completion checklist (do not skip)

- [x] Ticket `.scratch/tinymarkdown/issues/72-definition-lists-module.md` created and updated
- [x] `src/modules/definitionLists.ts` implemented with zero changes to `src/engine.ts`
- [x] Mandatory `Supported syntax` + `Not supported` JSDoc added to `definitionLists`
- [x] Exported from `src/index.ts` (opt-in only) and registered in `demo/modules-registry.ts`
- [x] Unit, integration, non-interference, XSS, and ReDoS tests written and passing in `src/modules/tests/definitionLists.test.ts`
- [x] `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage`, `npm run build`, `npm run size:check` all green
- [ ] Independent `/verify-simon` pass returned `PASS` (delegated to Overseer)

## Overseer Closeout [2026-12-18]
- Verified PASS by fresh /verify-simon subagent c_03b3c788bf139a5a; merged to v1.1 & main.
