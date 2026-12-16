# Ticket #57: New Tree-Shakable Presets (`qa`, `gfmSafe`, `gfm`, `commonmark`, `commonmarkWithFullEntities`)

- **Status:** ready
- **Type:** feat
- **Priority:** high
- **Review:** batch
- **Created:** 2026-12-16

## Executive Summary & Action Steps
Expand `src/presets/index.ts` (and `tinymarkdown/presets`) beyond `basicPreset` and `standardPreset` with five tree-shakable, real-world presets so developers can pick an exact safety/spec profile in one import without bundling unused modules:
- **`qaPreset` / `tinyMarkdownQa`** (Stack Overflow / Q&A / forum style): `standardPreset` + `tables`, `strikethrough`, `indentedCodeBlocks`, `autolink()`, `typography`, `htmlWhitelist()`.
- **`gfmSafePreset` / `tinyMarkdownGfmSafe`** (**GitHub Issues & Pull Requests** / untrusted user docs — specially call out GitHub Issues/PRs in JSDoc, `docs/PRESETS.md`, `README.md`, and `index.html` since developers immediately recognize that trust model: tables, checklists, strikethrough, autolinks, code blocks, and safe HTML allowlist, never arbitrary raw HTML): `standardPreset` (swapping `bold`+`italics` → `emphasis`) + `tables`, `strikethrough`, `taskLists`, `autolink()`, `indentedCodeBlocks`, `htmlWhitelist()`.
- **`gfmPreset` / `tinyMarkdownGfm`** (Trusted GitHub READMEs & static sites): same as `gfmSafePreset` but with `htmlUnrestricted` (explicit security warning in JSDoc).
- **`commonmarkPreset` / `tinyMarkdownCommonmark`** (Spec-aligned CommonMark without 11 KB entity table): `standardPreset` (swapping `bold`+`italics` → `emphasis`) + `indentedCodeBlocks`, `autolink()`, `htmlUnrestricted`.
- **`commonmarkWithFullEntitiesPreset` / `tinyMarkdownCommonmarkWithFullEntities`** (Full CommonMark parity including §2.5 HTML5 entities for easy spec comparison): `[...commonmarkPreset, htmlEntities]`.

## Scope & Acceptance Criteria
1. **`src/presets/index.ts` & `src/index.ts`**:
   - Export all five new preset arrays and pre-configured `tinyMarkdown*` instances from `src/presets/index.ts` (and re-export from `src/index.ts` if existing presets are re-exported there).
   - Ensure `basicPreset` and `standardPreset` remain completely unchanged (`+0 B` Core Engine).
   - Explicitly highlight **GitHub Issues & Pull Requests** in `gfmSafePreset` / `tinyMarkdownGfmSafe` JSDoc and docs.
   - Add clear JSDoc security warnings on `gfmPreset`, `commonmarkPreset`, and `commonmarkWithFullEntitiesPreset` noting they include `htmlUnrestricted` (trusted input only) and pointing untrusted-input users to `gfmSafePreset` / `qaPreset`.
   - Ensure `htmlEntities` is ONLY included in `commonmarkWithFullEntitiesPreset` (never in `basic`, `standard`, `qa`, `gfmSafe`, `gfm`, or `commonmark`).
2. **Documentation Split (CEO Requirement — Keep `README.md` Concise)**:
   - Create a dedicated **`docs/PRESETS.md`** containing the full preset reference (exact module lists, security/HTML policy, gzipped sizes, and code examples for all 7 presets).
   - Keep **`README.md`** concise with only a brief summary list of presets (calling out `gfmSafePreset` for GitHub Issues & PRs) and a direct link out to `docs/PRESETS.md` (and update `index.html` Quickstart / Presets section per `AGENTS.md`).
3. **Conformance, Demo & Tests**:
   - Update `tests/conformance/profiles.mjs` so `fullCommonMark` (and/or `commonmarkPreset` vs `commonmarkWithFullEntitiesPreset`) compares cleanly against the new presets.
   - Add preset buttons/support in `demo/app.ts` and update `scripts/dump-docs-stats.mjs` preset membership parsing if needed.
   - Add unit & security tests in `src/presets/tests/presets.test.ts` verifying XSS safety of `qaPreset` and `gfmSafePreset` (blocking `<script>`, `javascript:` links, etc.) and expected feature coverage of all 7 presets.
4. **Verification Gates**:
   - `npm run typecheck`, `npx vitest run --no-color`, `npm run build`, `npm run build:site`, `npm run size:check` (Core Engine `<= 1,024 B` gzip) all pass.

## Completion checklist (do not skip)
- [ ] All acceptance criteria verified
- [ ] Typecheck passes (`npm run typecheck`)
- [ ] Full test suite passes (`npx vitest run --no-color`)
- [ ] Bundle size check passes (`npm run size:check`, Core Engine `<= 1,024 B` gzip)
- [ ] Full preset details placed in `docs/PRESETS.md` with brief summary + link in `README.md` (explicitly noting `gfmSafePreset` for GitHub Issues & PRs)
- [ ] Fresh `/verify-simon` subagent returned `PASS`
