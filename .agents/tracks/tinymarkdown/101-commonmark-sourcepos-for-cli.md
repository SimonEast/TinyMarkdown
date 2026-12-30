# Ticket #101: Expose Optional Source Offsets (`sourcepos`) on `commonmarkSpec` for Markdown Search/Replace CLI

- **Type**: feature
- **Status**: open
- **Priority**: low
- **Review**: auto
- **Target**: v1.3+ (backlog)
- **Blocked by**: none

## Goal
Expose optional source byte/character offsets (`startOffset`, `endOffset`, `startLine`, `endLine`) on `commonmarkSpec` AST nodes (or a lightweight `extractMarkdownRegions(md)` helper) so a future standalone side-repo CLI (`mdgrep` / Markdown prose-vs-code search & replace tool) can reuse TinyMarkdown's 100% CommonMark 0.31.2 block & inline parser without duplicating any parsing logic.

## Context (2026-12-29 CEO Discussion)
- Future standalone side repo will combine `rg -l` fast candidate pre-filtering (with pure-JS fallback) + TinyMarkdown's CommonMark parser to search and safely replace keywords strictly in `--prose` (ignoring fenced, indented, nested, and optionally inline code) or strictly in `--code` (with optional `--lang` filter).
- Replacement safeguards planned in that side repo: dry-run unified diff by default (`-w`/`--write` required to write), automatic timestamped backups + one-command `--undo`, dirty Git tree warning, and atomic temp-file-then-rename writes.
- Keeping the CLI in a separate repo preserves TinyMarkdown's ultra-minimal browser/Node library focus (`goals.md`).

## Acceptance Criteria
- [ ] Optional `sourcepos` / offset tracking adds `0 bytes` to `src/engine.ts` (`Core Engine <= 1,024 bytes`).
- [ ] Accurately classifies fenced code blocks (including nested/variable-length fences in lists and blockquotes), indented code blocks (including 4-column tab stops and list-indented code), and inline code spans.
- [ ] Unit tests verify exact character offsets across nested containers.
