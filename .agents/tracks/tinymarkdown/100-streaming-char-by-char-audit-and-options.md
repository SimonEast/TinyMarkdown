# Ticket #100: LLM Character-by-Character Streaming Quirk Audit & Trailing-Tag Stripping Options

- **Type**: enhancement
- **Status**: resolved
- **Priority**: high
- **Review**: auto
- **Target**: v1.2
- **Blocked by**: #67

## Executive Summary + Action Steps
Audit `completePartialMarkdown` + `createMarkdownStream` by simulating realistic LLM chat Markdown strings streaming **character by character (byte by byte)** and inspecting every intermediate rendered HTML frame for jarring visual quirks. Enhance streaming options so users can cleanly configure whether half-complete trailing syntax (tags, links, images, emphasis, headings, tables, fences, containers, Setext underlines, etc.) is **auto-completed**, **stripped/held back until closed**, or **kept raw**.

### Action Steps
1. Build a thorough character-by-character streaming simulator test suite (`src/streaming/tests/charByCharSimulation.test.ts`) covering 15+ realistic LLM outputs (headings, bold/italic/nested emphasis, inline links/images, autolinks, GFM tables, task lists, nested lists, fenced code blocks with language info strings, inline code, blockquotes, GitHub alerts / containers, raw HTML tags, math, footnotes, horizontal rules / Setext heading underlines).
2. Review every jarring intermediate frame (flashing raw `#`, `**`, `[label](https://...`, incomplete `| a | b |\n| -` tables, Setext `---` flipping paragraphs to `<h2>` mid-line, half-complete `<tag` / `</tag` / `<a href="...`, bare `- ` / `> ` markers, partial closing fences, etc.).
3. Add clean, well-documented options to `CompletePartialMarkdownOptions` (and forward/integrate seamlessly with `createMarkdownStream`) allowing developers to tweak half-complete trailing token behavior (e.g., `incompleteMode` / per-construct `'complete' | 'strip' | 'keep'` or dedicated trailing-hold options) while keeping strong, flicker-free defaults.
4. Save a concise Markdown audit report at `.agents/tracks/tinymarkdown/research/streaming-char-by-char-quirk-audit.md` (with Executive Summary + Action Steps, before/after quirk frames, and option guide).
5. Verify `npm run build`, `npx vitest run --no-color`, `node scripts/verify-size.mjs --check`, and `src/tests/package-exports.test.ts` all pass with `0 bytes` added to `src/engine.ts`.

## Acceptance Criteria
- [x] `src/engine.ts` has **0 lines changed** (`Core Engine` stays `957 bytes <= 1,024 bytes` gzipped).
- [x] Character-by-character simulation suite tests 15+ realistic LLM Markdown scenarios and asserts zero jarring intermediate frames (zero raw tag leakage, zero broken partial URLs, zero mid-stream XSS/sentinel leakage, exact byte-for-byte parity with `parser.render(fullDoc)` on `flush()`).
- [x] Developers have clean, typed options to control whether half-complete trailing syntax is stripped/held until closed vs. auto-completed vs. left raw.
- [x] Durable Markdown report written to `.agents/tracks/tinymarkdown/research/streaming-char-by-char-quirk-audit.md`.
- [x] `README.md` streaming section updated with the new options.
- [x] `npm run build`, `npx vitest run --no-color`, `node scripts/verify-size.mjs --check`, and `src/tests/package-exports.test.ts` all pass.

## Changes made 2026-12-23
- **Why**: Character-by-character LLM streaming simulation surfaced 6 block-level and link-mode visual quirks (`<h1></h1>`, raw pipe table headers, `<li>[x</li>`, partial `> [!NO` alerts / `:::` containers, Setext `<h2>` flips mid-line, and link-text pop) even under `stripTrailing: true`.
- **Special things to note**:
  - Zero lines changed in `src/engine.ts`, `src/modules/*`, or `tests/conformance/*`.
  - All 6 new options (`incompleteLinks`, `incompleteTables`, `incompleteHeadings`, `incompleteTaskLists`, `incompleteAlerts`, `incompleteSetext`) are 100% backwards-compatible; block-level options default to `'strip'` when `stripTrailing: true` and `'keep'` otherwise.
  - Applied Ticket #67 verifier polish in `src/streaming/createMarkdownStream.ts` (moved `if (!clean) return;` above `if (pendingCR)`).
- **Change outline**:
  - `src/streaming/completePartialMarkdown.ts` — added `incomplete*` options to `CompletePartialMarkdownOptions`, linear-time block strippers, and `linkMode: 'text' | 'strip' | 'keep'` handling.
  - `src/streaming/createMarkdownStream.ts` — `pendingCR` empty-clean guard polish.
  - `src/streaming/tests/charByCharSimulation.test.ts` — 17-payload character-by-character simulation suite + individual option tests + `#67` regression test.
  - `.agents/tracks/tinymarkdown/research/streaming-char-by-char-quirk-audit.md` — durable before/after audit report & options reference.
  - `README.md` — updated streaming section with `createMarkdownStream` and new `incomplete*` options.

## Steps to verify
1. Run `npm run build && npx vitest run --no-color && node scripts/verify-size.mjs --check`.
2. Verify `Core Engine` stays `957 B (0.93 KB) <= 1024 B` and `Streaming (createMarkdownStream)` stays `<= 1024 B`.
3. Verify `git diff --stat` shows zero modifications to `src/engine.ts`, `src/modules/*`, or `tests/conformance/*`.

## Code improvement opportunities
- Standalone `---` (not under a paragraph) still flashes `<ul><li></li></ul>` on `-` and `<p>--</p>` on `--` because `incompleteSetext` intentionally avoids hiding genuine bullet lists.
- A follow-up could update `docs/MODULES.md#completepartialmarkdown` with the full options table from the research report.

## Verification brake
- **Fresh `/verify-simon` (`55028d8..62313af`)**: **`PASS`** (0 Critical, 0 Major). Verified 10 KB ReDoS probes all `<= 18.0 ms`, zero XSS/sentinel leakage across all 17 char-by-char payloads, 100% backwards compatibility, `Core Engine: 957 B <= 1024 B`, `createMarkdownStream: 1,010 B <= 1024 B`, `58/58` files / `3,799/3,799` tests.

## Completion checklist (do not skip)
- [x] Code changes reviewed against `AGENTS.md` and `docs/SECURITY.md`
- [x] Fresh `/verify-simon` subagent returned `PASS`
- [x] Ticket status updated and committed on branch
- [x] Merged `--no-ff` to `main` and pushed
