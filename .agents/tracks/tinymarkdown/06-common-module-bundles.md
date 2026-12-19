# Standard Module Bundles and Preset Grouping

Type: grilling
Status: resolved
Blocked by: 03, 04

## Question

What preset module bundles should TinyMarkdown provide out of the box so users do not have to import 10+ modules individually, while maintaining tree-shakability for individual imports?

For example:
- `tinyMarkdownBasic`: headings, bold, italics, paragraphs, links, inline code.
- `tinyMarkdownStandard`: basic + lists (bullets/numbers), code blocks, blockquotes, images, horizontal rules.
- How should bundle presets be exported and composed?

## Answer

1. **Two-Tier Presets**:
   - **`basic`** (chat / comments / quick markup): `headings`, `bold`, `italics`, `links`, `inlineCode`.
   - **`standard`** (full documents / articles / readmes): `basic` + `lists` (bullets & numbered), `codeBlocks`, `blockquotes`, `images`, `hr`.
2. **Export API**:
   - Provides both raw plugin arrays and pre-configured runnable instances:
     ```javascript
     // Plugin arrays:
     export const basicPreset = [headings, bold, italics, links, inlineCode];
     export const standardPreset = [...basicPreset, lists, codeBlocks, blockquotes, images, hr];

     // Pre-configured instances:
     export const tinyMarkdownBasic = tinyMarkdown(basicPreset);
     export const tinyMarkdownStandard = tinyMarkdown(standardPreset);
     ```
3. **Packaging & Subpaths**:
   - `package.json` configures subpath exports:
     - `tinymarkdown`: core engine + individual modules (zero unneeded baggage).
     - `tinymarkdown/presets`: bundles and pre-configured instances for one-line convenience (`import { tinyMarkdownStandard } from 'tinymarkdown/presets'`).
