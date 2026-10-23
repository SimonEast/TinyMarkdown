# Blockquotes & Nested Containers

Type: task
Status: ready-for-agent
Blocked by: 07

## What to build

Implement the `blockquotes` block module. Converts lines prefixed with `>` into opening `['blockquote']` and closing `['/blockquote']` container tuples, stripping quote prefixes and recursively parsing enclosed blocks.

## Acceptance criteria

- [ ] Recognizes `>` and `> ` prefixes on consecutive lines and groups them into a blockquote container.
- [ ] Recursively passes inner content through the block parser so paragraphs, headings, and lists can nest inside quotes.
- [ ] Supports multi-level nested blockquotes (`>> nested quote`).
- [ ] Serializer outputs clean `<blockquote>...</blockquote>` HTML.
- [ ] Tests verify single and multi-level blockquotes containing varied block elements.
