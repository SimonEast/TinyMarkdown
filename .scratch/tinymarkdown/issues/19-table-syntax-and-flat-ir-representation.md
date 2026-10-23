# Table Syntax & Flat IR Representation

Type: prototype
Status: open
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
