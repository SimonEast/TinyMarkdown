# Known Limitations, Unsupported Syntax & Markdown Edge Cases Reference

Type: research
Status: ready-for-review
Blocked by: None

## Purpose

This document serves as an authoritative reference cataloging syntax edge cases, CommonMark deviations, and unsupported patterns in TinyMarkdown. Because TinyMarkdown prioritizes extreme minimalism (~680 B core, ~5 KB full bundle) and modular regex-based parsing over a heavy multi-kilobyte AST parser, certain complex edge cases are intentionally not handled or deferred.

This list may be incorporated into documentation (`README.md`) to guide consumers on what is and isn't supported.

---

## 1. Inline Parsing Limitations

### A. Arbitrary / Deep Nesting of the Same Delimiter
- **Pattern**: `*outer *nested *inner* nested* outer*` or `_outer _inner_ outer_`
- **Behavior**: Regex replacement passes cannot maintain an arbitrary-depth delimiter stack. Sibling or doubly-nested syntax (`**bold *italic* bold**`) is supported, but recursive identical delimiters can mispair.
- **Workaround**: Use distinct delimiters (e.g. mix asterisks and underscores, or use HTML `<em>` tags).

### B. CommonMark Complex Delimiter Run Balancing (§6.2)
- **Pattern**: `***foo** bar*` vs `**foo *bar***`
- **Behavior**: CommonMark requires counting delimiters and splitting a 3-character run dynamically based on surrounding whitespace and punctuation. TinyMarkdown handles standard `***bolditalic***` and `**bold *italic* bold**`, but asymmetric runs like `***foo** bar*` may not balance as CommonMark specifies.

### C. Universal Backslash Escaping Outside Designated Containers
- **Pattern**: `\# Heading` or `\> Blockquote` or `\- List`
- **Behavior**: Escaping is handled explicitly in inline elements (e.g. `\[` and `\]` in links/images, `\|` in tables), but TinyMarkdown does not run a global pre-pass to strip backslashes across all punctuation characters document-wide.

---

## 2. Block Parsing Limitations

### A. Eager Blank-Line Partitioning
- **Pattern**: Containers containing unindented blank lines.
- **Behavior**: `src/engine.ts` partitions the document on `/\n\s*\n/` into initial paragraph blocks. Block modules (`codeBlocks`, `lists`, `indentedCodeBlocks`) stitch continuation lines back together across blocks. However, an unindented blank line inside a deeply nested container (e.g. a list containing an indented blockquote separated by a blank line) may terminate the container early.

### B. Lazy Continuation in Blockquotes (CommonMark §5.1)
- **Pattern**:
  ```markdown
  > Quoted line 1
  Unquoted lazy continuation line
  ```
- **Behavior**: TinyMarkdown requires explicit `>` prefixes on quoted lines (`BLOCKQUOTE_LINE_REGEX = /^[ \t]{0,3}>[ \t]?(.*)$/`). Lines without `>` break out of the blockquote rather than lazily continuing the quote.

### C. Multi-level Indentation Beyond 4 Spaces Inside Lists
- **Pattern**: A list item containing an embedded table, code block, and blockquote with 8+ spaces indentation.
- **Behavior**: Nested lists and multi-paragraph loose lists are fully supported. However, embedding arbitrary complex block elements (e.g. a table inside a list item) is not supported; the table will be rendered as a separate sibling block.

### D. Setext Headings
- **Pattern**:
  ```markdown
  Heading Level 1
  ===============

  Heading Level 2
  ---------------
  ```
- **Behavior**: TinyMarkdown only supports ATX-style headings (`#`, `##`, `###`, etc.). Setext underlines are not converted to headings.

---

## 3. HTML Sanitization Limitations (`htmlWhitelist`)

### A. Obfuscated Multi-line HTML Tags with Mixed Entity Quotes
- **Pattern**: HTML tags broken across multiple lines with entity-escaped attributes.
- **Behavior**: `htmlWhitelist` tokenizes tags per line and standard attribute syntax (`class="..."`). Malformed or fragmented HTML tags may be neutralized by base HTML escaping.

---

## Acceptance Criteria

- [x] Documented all known edge cases, unsupported syntax, and CommonMark differences.
- [x] Clear explanation of why each limitation exists (architectural trade-off for <1 KB core minimalism).
- [x] Readily available as an engineering reference for future issues and documentation updates.
