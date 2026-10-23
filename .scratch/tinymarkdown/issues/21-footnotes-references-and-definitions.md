# Footnotes References and Definitions Architecture

Type: prototype
Status: open
Blocked by: None

## Question

How should Markdown footnotes (`[^1]` inline reference markers and `[^1]: Note content` block definitions) be architected across TinyMarkdown's multi-phase pipeline?

Specific questions to resolve:
1. **Multi-Phase State Coordination**:
   - Phase 2 (Block): Extract and strip footnote definition blocks (`[^id]: ...`) from the document flow so they don't render as paragraphs.
   - Phase 5 (Inline): Replace inline footnote references `[^id]` with superscript links (e.g. `<sup><a href="#fn-1" id="fnref-1">1</a></sup>`).
   - Phase 6 (Render) or Phase 2 append: Append the collected definitions into a `<section class="footnotes"><ol><li id="fn-1">...</li></ol></section>` container with back-references (`↩`).
2. **Module Isolation**: How can the footnotes plugin pass collected definition state between its Phase 2 block hook, Phase 5 inline hook, and Phase 6 render hook without polluting the global scope or modifying `src/engine.ts`? (Can closure state inside a factory or plugin function instance manage this per parse call?)
3. **Footnote Numbering & Missing References**: How should numbered references be assigned (order of appearance in text vs definition identifier), and what happens when an inline marker has no corresponding definition?
