# Sentinel Stashing and Inline Escaping Mechanism

Type: prototype
Status: open
Blocked by: 01, 03

## Question

How should raw inline code (`` `code` ``) and fenced/indented code blocks be stashed, escaped, and restored so subsequent inline rules never corrupt code contents or HTML entities?

Key criteria to test:
- What sentinel delimiter character avoids collision with valid Markdown or HTML (e.g. `\u001A` or `\u0000`)?
- Should HTML entity escaping (`<` to `&lt;`, `&` to `&amp;`) occur before stashing or during the restore/render phase?
