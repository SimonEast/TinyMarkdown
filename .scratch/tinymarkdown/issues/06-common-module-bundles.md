# Standard Module Bundles and Preset Grouping

Type: grilling
Status: open
Blocked by: 03, 04

## Question

What preset module bundles should TinyMarkdown provide out of the box so users do not have to import 10+ modules individually, while maintaining tree-shakability for individual imports?

For example:
- `tinyMarkdownBasic`: headings, bold, italics, paragraphs, links, inline code.
- `tinyMarkdownStandard`: basic + lists (bullets/numbers), code blocks, blockquotes, images, horizontal rules.
- How should bundle presets be exported and composed?
