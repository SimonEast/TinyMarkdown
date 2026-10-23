# Inline Code & Sentinel Stashing

Type: task
Status: ready-for-agent
Blocked by: 07

## What to build

Implement the `inlineCode` module that shields inline backticked code (`` `code` ``) from subsequent inline formatting rules using non-colliding ASCII 26 `\u001A` sentinel tokens. Code contents are HTML-escaped at stash time and restored during the render phase.

## Acceptance criteria

- [ ] Matches inline backtick spans (`` `code` `` and multi-backtick spans `` ``code`` ``) using linear non-backtracking patterns.
- [ ] Escapes HTML characters (`&`, `<`, `>`) inside code content immediately at stash time.
- [ ] Stashes code in a request-scoped array and replaces inline text with `\u001A${index}\u001A` sentinels before Phase 4 escaping and Phase 5 inline formatting run.
- [ ] Restores sentinels in Phase 6 as `<code>...</code>` without double-escaping.
- [ ] Tests verify that markdown symbols (`*`, `_`, `[`) and HTML tags (`<script>`) inside inline code spans are preserved literally and not executed or formatted.
