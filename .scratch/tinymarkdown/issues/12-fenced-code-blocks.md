# Fenced Code Blocks

Type: task
Status: ready-for-agent
Blocked by: 08

## What to build

Implement the `codeBlocks` block module for fenced code blocks (```` ``` ```` or `~~~`). It extracts multi-line code blocks during Phase 2 (Block Phase), applies language CSS classes, HTML-escapes content, and formats into `['pre', '<code class="language-lang">...</code>']` tuples that are explicitly shielded from all subsequent inline formatting phases.

## Acceptance criteria

- [ ] Recognizes fenced code blocks with backticks (```` ``` ````) or tildes (`~~~`) with optional language identifier.
- [ ] Language identifiers are sanitized into safe class names: `<code class="language-${lang}">`.
- [ ] Code content is HTML-escaped (`&`, `<`, `>`) at extraction time.
- [ ] Emits `pre` block tuples; core engine guarantees that inline phase hooks never run on `pre` tuples.
- [ ] Supports code blocks with empty bodies or indented code lines.
- [ ] Tests verify that markdown syntax, HTML tags, and backticks inside code blocks are preserved verbatim without interference from other plugins.
