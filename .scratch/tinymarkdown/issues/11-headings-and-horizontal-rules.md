# Headings & Horizontal Rules

Type: task
Status: ready-for-agent
Blocked by: 07

## What to build

Implement the `headings` and `hr` block modules. `headings` parses ATX-style headings (`#` through `######`) into `['h1', text]` through `['h6', text]` block tuples. `hr` parses thematic break lines (`---`, `***`, `___`) into `['hr']` tuples.

## Acceptance criteria

- [ ] Parses `#` to `######` with trailing space into corresponding `h1`-`h6` IR tuples.
- [ ] Supports optional closing hashes (e.g. `## Heading ##`).
- [ ] `hr` module recognizes lines with 3 or more hyphens, asterisks, or underscores (with optional internal whitespace) and outputs `['hr']`.
- [ ] Heading text is subject to subsequent inline formatting (bold, italic, links).
- [ ] Tests verify document structure with interleaved headings, paragraphs, and divider rules.
