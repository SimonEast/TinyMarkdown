# Character-by-Character LLM Streaming Quirk Audit

- **Ticket**: `#100`
- **Date**: 2026-12-23
- **Scope**: `completePartialMarkdown` + `createMarkdownStream` (`src/streaming/`)

## Executive Summary + Action Steps

Simulating 17 realistic LLM Markdown payloads **1 character at a time** (`chunkSize = 1`) through `createMarkdownStream(parser, { heal: completePartialMarkdown })` confirmed that inline healing (`**bold**`, `*italic*`, `` `code` ``, `~~del~~`, links, images, autolinks, and HTML tags) already avoided broken URLs, premature image fetches, XSS, and `\u001A` sentinel leakage — but surfaced **6 concrete block-level and link-mode visual quirks** that still flashed raw syntax mid-stream even under `stripTrailing: true`.

### Action Steps Completed
1. Added 6 individually configurable options to `CompletePartialMarkdownOptions` (`incompleteLinks`, `incompleteTables`, `incompleteHeadings`, `incompleteTaskLists`, `incompleteAlerts`, `incompleteSetext`) with `stripTrailing: true` defaulting all block-level strippers to `'strip'` while preserving 100% backwards compatibility when omitted.
2. Applied the Ticket #67 `pendingCR` polish in `src/streaming/createMarkdownStream.ts` (moved `if (!clean) return;` above `if (pendingCR)` so a `\u001A`-only chunk after `\r` never clears `pendingCR`).
3. Added `src/streaming/tests/charByCharSimulation.test.ts` covering all 17 payloads character-by-character, individual option toggles, exact `flush()` parity, zero XSS, and zero `\u001A` leakage.

---

## Before vs. After: Jarring Intermediate Frames Caught

| Construct | Input Prefix | Before (`stripTrailing: true`) | After (`stripTrailing: true`) | Option |
| :--- | :--- | :--- | :--- | :--- |
| **ATX Headings** | `#`, `## ` | `<h1></h1>`, `<h2></h2>` (empty heading flash) | `""` (held back until text arrives) | `incompleteHeadings: 'strip'` |
| **GFM Tables** | `\| A \| B \|`, `\| A \| B \|\n\| --- \|` | `<p>\| A \| B \|</p>`, `<p>\| A \| B \|\n\| --- \|</p>` | `""` (held until complete separator row matches header columns) | `incompleteTables: 'strip'` |
| **GFM Task Lists** | `- [`, `- [x`, `  - [x` | `<ul><li>[</li></ul>`, `<ul><li>[x</li></ul>` | `""` (previous completed items stay rendered) | `incompleteTaskLists: 'strip'` |
| **GitHub Alerts** | `> [!`, `> [!NO`, `> [!NOTE` | `<blockquote><p>[!NO</p></blockquote>` | `""` (held until `]` closes) | `incompleteAlerts: 'strip'` |
| **VitePress Containers** | `:::`, `::: ti`, `::: tip Title\nBody\n::` | `<p>::: ti</p>`, `<p>Body\n::</p>` | `""` on opener; partial closing `:`/`::` stripped | `incompleteAlerts: 'strip'` |
| **Setext / HR** | `Paragraph\n-`, `Paragraph\n--` | `<h2>Paragraph</h2>` (paragraph flips to heading mid-line!) | `<p>Paragraph</p>` until `---` completes | `incompleteSetext: 'strip'` |
| **Inline Links** | `Read [Docs](https://ex` | `Read Docs` (plain text unwrap; default `'text'`) | `Read ` when `incompleteLinks: 'strip'` | `incompleteLinks: 'text' \| 'strip' \| 'keep'` |

Already clean in our baseline trace (no change needed):
- **Autolinks & raw HTML tags** (`<https://example.com/docs`, `<span class="hi"`, `</div`) were already stripped by `stripIncompleteHtmlTag` until `>` arrived.
- **HTML entities** (`&mdash`, `&#169`) and **footnote refs** (`[^1`) were already stripped under `stripTrailing: true`.
- **Standalone inline code, emphasis, strikethrough, fenced code blocks, blockquotes, nested lists, and opt-in math** showed zero raw delimiter leakage and exact byte-for-byte parity on `flush()`.

---

## New Configurable Options Reference

All options live on `CompletePartialMarkdownOptions` in `src/streaming/completePartialMarkdown.ts`:

| Option | Values | Default | Behavior |
| :--- | :--- | :--- | :--- |
| `incompleteLinks` | `'text' \| 'strip' \| 'keep'` | falls back to `links` (`true` → `'text'`, `false` → `'keep'`) | Controls half-complete `[label](url` (and `[label][ref` under `stripTrailing: true`). `'strip'` holds back the entire link until closed. Images remain stripped unless `'keep'`. |
| `incompleteTables` | `'strip' \| 'keep'` | `'strip'` if `stripTrailing: true`, else `'keep'` | Holds back pipe-table header + partial separator row until a complete separator row matches the header column count. |
| `incompleteHeadings` | `'strip' \| 'keep'` | `'strip'` if `stripTrailing: true`, else `'keep'` | Strips bare trailing `#`, `##`, `###`, ... lines with no heading text yet. |
| `incompleteTaskLists` | `'strip' \| 'keep'` | `'strip'` if `stripTrailing: true`, else `'keep'` | Strips incomplete trailing `- [`, `- [ `, `- [x`, `- [X` prefixes until `]` closes. |
| `incompleteAlerts` | `'strip' \| 'keep'` | `'strip'` if `stripTrailing: true`, else `'keep'` | Strips partial `> [!` alert markers and partial `:::` container openers / `\n:`–`\n::` closing lines. |
| `incompleteSetext` | `'strip' \| 'keep'` | `'strip'` if `stripTrailing: true`, else `'keep'` | Strips trailing `-`, `--`, `=`, `==` lines directly under a paragraph so it never flips into `<h2>`/`<h1>` mid-line. |

## Residual Non-Blocking Notes
- Standalone `---` (not under a paragraph) still flashes `<ul><li></li></ul>` on `-` and `<p>--</p>` on `--` because `incompleteSetext` intentionally only strips lines directly under a paragraph so real bullet lists aren't hidden while streaming.
- Empty ATX heading lines already followed by a blank line (`# \n\n## Heading`) are committed by `createMarkdownStream` as `<h1></h1>`; only the active trailing block is healed.
