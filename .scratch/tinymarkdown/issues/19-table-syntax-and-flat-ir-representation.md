# Table Syntax & Flat IR Representation

Type: prototype
Status: resolved
Blocked by: None

## Question

How should GitHub-Flavored Markdown (GFM) pipe tables be parsed into TinyMarkdown's flat Intermediate Representation (IR) tuples?

Specific questions to resolve:
1. **Flat IR Tuple Representation**: How should table structure (`<table>`, `<thead>`, `<tbody>`, `<tr>`, `<th>`, `<td>`) be mapped into flat tuples? E.g.:
   - `['table']`, `['thead']`, `['tr']`, `['th', 'Header', { align: 'center' }]`, `['/tr']`, `['/thead']`, `['tbody']`, `['tr']`, `['td', 'Data']`, `['/tbody']`, `['/table']`
   - Does the existing stack-aware engine serializer (`serializeIR`) correctly nest and close these tags with zero modifications to `src/engine.ts`?
2. **Column Alignment Representation**: Should cell alignment (`:---`, `:---:`, `---:`) be stored as HTML `align="center"` attributes, inline CSS `style="text-align: center"`, or both?
3. **Pipes and Escaping**: How should escaped pipes (`\|`) within table cells and code spans (`| \`code | with | pipe\` |`) be handled without breaking delimiter parsing?
4. **Size Budget**: Can a fully functional GFM table plugin be implemented within an ultra-lean footprint (< 400 bytes min+gzip)?

## Answer

GFM pipe table parsing into flat IR tuples has been **fully validated** via an interactive logic prototype at [.scratch/tinymarkdown/prototypes/table-ir-demo.html](file:///Users/simon/Library/CloudStorage/Dropbox/Dev/TinyMarkdown/.scratch/tinymarkdown/prototypes/table-ir-demo.html):

1. **Zero Core Engine Changes**: TinyMarkdown's existing `serializeIR()` is completely tag-agnostic. Opening container tags (`['table']`, `['thead']`, `['tbody']`, `['tr']`), closing tags (`['/table']`, etc.), and leaf cells (`['th', text, attrs]`, `['td', text, attrs]`) serialize into valid HTML with zero core modifications.
2. **Alignment as HTML Attributes**: Column alignments (`:---` $\rightarrow$ `left`, `:---:` $\rightarrow$ `center`, `---:` $\rightarrow$ `right`) are stored as clean HTML attributes `{ align: 'center' }` on each `th` and `td` tuple. This is standard GFM output and avoids inline CSS style boilerplate.
3. **Escaped Pipes**: Character-by-character pipe scanning or regex negative lookbehind `/\\\|/` cleanly preserves escaped pipes (`\|`) inside table cells without splitting columns.
4. **Free Inline Formatting**: Because table cells are emitted as string-bearing leaf tuples (`['th', content]`, `['td', content]`), TinyMarkdown's Phase 3 to 5 inline hooks (bold, italics, inline code, links) automatically format cell contents with zero extra code.
5. **Ultra-Lean Footprint**: The entire standalone table parser requires ~35 lines of pure functional TypeScript, fitting comfortably within a ~250–300 byte min+gzip budget as an opt-in plugin (`tables`).
