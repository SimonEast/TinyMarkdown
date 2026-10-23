# Lists (Ordered & Unordered) with Arbitrary Nesting

Type: task
Status: ready-for-agent
Blocked by: 09, 11

## What to build

Implement the `lists` block module for unordered lists (`-`, `*`, `+`) and ordered lists (`1.`). Parses indented lines into `['ul']`/`['ol']`, `['li', text]`, and `['/ul']`/`['/ol']` IR tuples. Integrates with the stack-aware serializer to emit strict HTML5 nested markup where child lists reside inside parent `<li>...</li>` tags.

## Acceptance criteria

- [ ] Parses unordered lists using `-`, `*`, or `+` bullet markers.
- [ ] Parses ordered lists using numeric digits followed by a period (`1.`, `2.`).
- [ ] Tracks indentation levels to support arbitrary list nesting depth.
- [ ] Handles switching list types at different indentation levels (e.g. ordered list containing unordered sublists).
- [ ] Serializer renders strict HTML5 list structures (`<li>Parent<ul><li>Child</li></ul></li>`).
- [ ] Supports list items containing inline formatting (bold, italic, code, links).
- [ ] Unit tests verify single-level, multi-level (3+ depth), and mixed lists.
