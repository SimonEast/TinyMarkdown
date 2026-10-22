# Wayfinder Map: TinyMarkdown Core & Standard Modules

## Destination

A comprehensive technical specification (`spec.md`) defining TinyMarkdown's core pipeline, Intermediate Representation (IR), module plugin contract, and API design, followed by an actionable implementation roadmap to achieve a working v1 with commonly required modules.

## Notes

- Domain: Markdown parsing, lightweight universal JavaScript (Node/SSR + Browser), modular tree-shakable architecture.
- Core philosophy: Ultra-minimal core (< 500 bytes budget), modular opt-in extensions, zero runtime dependencies.
- Relevant skills: `prototype`, `grilling`, `domain-modeling`, `research`.
- Standing preferences: Flat IR tuples `['tag', 'content', attrs]`, multi-phase pipeline (Block -> Sentinel Stash -> Inline -> Render), sentinel stashing for protected code.

## Decisions so far

<!-- the index: one line per closed ticket, enough to judge relevance, then zoom the link for the detail the ticket holds -->

## Not yet specified

- **List parsing edge cases and CommonMark differences**: Handling loose vs tight lists, multi-line items without blank lines, mixing ordered and unordered lists, and documenting deliberate deviations from full CommonMark.
- **Table syntax and alignment**: Parsing pipe tables, column alignments (`:---:`, `---:`), and headerless table variations into flat IR tuples.
- **Mix of HTML and Markdown (`markdown=1`)**: Rules for interleaving raw HTML block elements with markdown blocks, and parsing inner markdown when `markdown=1` is specified without pulling in an HTML parser.
- **Footnotes reference and definition tracking**: Mechanism for collecting inline footnote references `[^1]` while accumulating footnote definitions to render in a definition list block at document end.
- **Size budget & bundle verification tooling**: Automated bundle size measurement and linting (e.g. `size-limit`) to enforce strict size thresholds in CI.

## Out of scope

- Full CommonMark spec compliance test suite (aiming for practical essentials, not 600+ esoteric CommonMark edge cases).
- Built-in syntax highlighting engine (syntax styling will be an adapter module wrapping external libraries, never bundled into core).
- Full WYSIWYG / rich-text editor engine.
- Heavyweight HTML sanitization bundle (e.g. DOMPurify embedded in core; only lightweight tag/attribute whitelisting or escaping modules will be considered).
