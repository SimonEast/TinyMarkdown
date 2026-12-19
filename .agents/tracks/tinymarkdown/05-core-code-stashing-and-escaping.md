# Sentinel Stashing and Inline Escaping Mechanism

Type: prototype
Status: resolved
Blocked by: 01, 03

## Question

How should raw inline code (`` `code` ``) and fenced/indented code blocks be stashed, escaped, and restored so subsequent inline rules never corrupt code contents or HTML entities?

Key criteria to test:
- What sentinel delimiter character avoids collision with valid Markdown or HTML (e.g. `\u001A` or `\u0000`)?
- Should HTML entity escaping (`<` to `&lt;`, `&` to `&amp;`) occur before stashing or during the restore/render phase?

## Answer

1. **Sentinel Delimiter**: The ASCII 26 Substitute character `\u001A` (`\u001A${index}\u001A`) provides a clean, non-printable sentinel marker that never collides with user markdown or HTML markup.
2. **Block vs Inline Code Separation**:
   - **Fenced Code Blocks**: Parsed during the **Block Phase** into `['pre', '<code class="...">...</code>']` tuples. The inline phase automatically skips `pre` blocks.
   - **Inline Code Spans**: Stashed immediately prior to the **Inline Phase**. Code spans are matched via ``/(`+)([\s\S]*?[^`])\1(?!`)/g``, HTML-escaped (`&`, `<`, `>`), wrapped in `<code>...</code>`, and stored in a request-scoped `stash` array.
3. **Escaping Timing**: HTML entity escaping is performed **at stash time**. This ensures that subsequent inline regexes (bold, italic, links) never alter code contents, and the render phase can directly inject the stashed HTML without double-escaping.
4. **Interactive Prototype**: Built and tested in [.scratch/tinymarkdown/prototypes/sentinel-stashing-demo.html](file:///Users/simon/Library/CloudStorage/Dropbox/Dev/TinyMarkdown/.scratch/tinymarkdown/prototypes/sentinel-stashing-demo.html).
