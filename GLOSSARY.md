# Glossary

Domain vocabulary for TinyMarkdown.

### Block
A structural chunk of markdown, typically delineated by blank lines (paragraphs, headings, lists, blockquotes, code blocks).

### Block Phase
The lifecycle stage where raw text is split into blocks and block modules transform or restructure the block array.

### Hook
An individual lifecycle entry exported by a module, specifying a `phase` (`block`, `inline`, or `render`), an execution `priority`, and a `transform` function.

### HookPhase
The designated execution stage for a hook: `block` (transforms `IRTuple[]`), `inline` (transforms `string => string`), or `render` (transforms during serialization).

### Inline Phase
The lifecycle stage where inline formatting rules (bold, italic, links) transform the text content within individual blocks.

### Intermediate Representation (IR)
The internal data structure representing parsed markdown during pipeline execution, structured as a flat array of block tuples `['tag', 'content', {attrs}]` along with structural container tags (e.g. `['ul']`, `['/ul']`).

### Module (Plugin)
An exportable, tree-shakable unit registering one or more priority-ordered transforms into a specific lifecycle phase.

### Render Phase
The final serialization step converting the Intermediate Representation tuples and restored stashed tokens into an HTML string.

### Sentinel Stash
A mechanism replacing protected content (such as code spans and code blocks) with unique marker tokens (e.g. `\u001A0\u001A`) to shield them from subsequent inline transformations, restored during the render phase.
