# Footnotes References and Definitions Architecture

Type: prototype
Status: resolved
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

## Answer

Footnotes architecture across TinyMarkdown's multi-phase pipeline has been **fully validated** via an interactive logic prototype at [.scratch/tinymarkdown/prototypes/footnotes-demo.html](file:///Users/simon/Library/CloudStorage/Dropbox/Dev/TinyMarkdown/.scratch/tinymarkdown/prototypes/footnotes-demo.html):

1. **Multi-Phase Pipeline Coordination**:
   - **Phase 2 (Block Hook, priority 35)**: Scans blocks for footnote definition patterns (`^\[\^([^\]]+)\]:[ \t]*(.*)$`), supporting multiple definitions per block and indented continuation lines. Resets per-parse state (`definitions` map, `referencedOrder` array) at start of Phase 2. Emits definitions as `['footnote-def', text, { 'data-fn-id': id }]` tuples.
   - **Phase 3–5 (Engine Inline Hooks)**: The engine automatically applies inline hooks (bold, italics, inline code, links, and base escaping) to all `footnote-def` tuples. Simultaneously, the footnotes inline hook replaces referenced `\[\^([^\]]+)\]` occurrences with `<sup id="fnref-N"><a href="#fn-N" class="footnote-ref">N</a></sup>` and records IDs in `referencedOrder`. Unmatched markers remain plain text `[^missing]`.
   - **Phase 6 (Render Hook, priority 60)**: Regex strips `<footnote-def data-fn-id="...">...</footnote-def>` from the document body, collects their rendered HTML, and if `referencedOrder.length > 0`, appends the `<section class="footnotes"><hr><ol>...</ol></section>` section with backlink arrows (`↩`).
2. **Zero Core Engine Bloat**:
   - Requires **0 changes** to `src/engine.ts`.
   - Definitions receive full inline formatting automatically via the existing engine pipeline.
3. **Appearance-Based Numbering & Filtering**:
   - Footnotes are numbered strictly by their order of appearance in the text (e.g. a reference to `[^b]` before `[^a]` numbers `b` as 1 and `a` as 2).
   - Unreferenced definitions are omitted from the final footnotes list.
4. **Size Footprint**:
   - The entire plugin requires ~50 lines of code, well under 400 bytes min+gzip.
