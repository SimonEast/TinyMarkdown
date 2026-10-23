# Validate Flat IR Tuple Structure for Nested Blocks

Type: prototype
Status: resolved

## Question

How should nested containers (nested unordered/ordered lists, blockquotes containing lists, code blocks inside lists) be represented in the flat Intermediate Representation (IR) tuple format (`['tag', 'content', attrs]`)?

Can opening and closing sentinel markers (e.g., `['ul']`, `['li', 'Item']`, `['/ul']`) reliably handle indentation depth and arbitrary nesting without ambiguity, or does it become unwieldy compared to a lightweight tree?

## Answer

The flat IR tuple format with opening and closing sentinels is **fully viable, highly efficient, and validated**:
1. **Container Representation**: Opening containers (`['ul']`, `['ol']`, `['blockquote']`) and closing sentinels (`['/ul']`, `['/ol']`, `['/blockquote']`) naturally handle arbitrary nesting depth without an AST tree.
2. **HTML5 List Nesting**: List items remain clean single tuples `['li', content]`. A minimal 15-line stack-aware serializer ensures nested lists are enclosed within their parent `<li>...</li>` tags, producing valid HTML5 (`<li>Parent<ul><li>Child</li></ul></li>`).
3. **Interactive Prototype**: Built and verified in [.scratch/tinymarkdown/prototypes/flat-ir-nesting-demo.html](file:///Users/simon/Library/CloudStorage/Dropbox/Dev/TinyMarkdown/.scratch/tinymarkdown/prototypes/flat-ir-nesting-demo.html) across 3-level lists, mixed ordered/unordered lists, and blockquote containers.
