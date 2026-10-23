# Wayfinder Map: TinyMarkdown Core & Standard Modules

## Destination

A comprehensive technical specification ([spec.md](spec.md)) defining TinyMarkdown's core pipeline, Intermediate Representation (IR), module plugin contract, and API design, followed by an actionable implementation roadmap to achieve a working v1 with commonly required modules. (Completed)

## Notes

- Domain: Markdown parsing, lightweight universal JavaScript (Node/SSR + Browser), modular tree-shakable architecture.
- Core philosophy: Ultra-minimal core (< 500 bytes budget), modular opt-in extensions, zero runtime dependencies. Keep it light: cut fat ruthlessly, prefer clean functional primitives (filter/map/flat), and avoid speculative abstractions or procedural overengineering.
- Relevant skills: `prototype`, `grilling`, `domain-modeling`, `research`.
- Standing preferences: Flat IR tuples `['tag', 'content', attrs]`, multi-phase pipeline (Block -> Sentinel Stash -> Inline -> Render), sentinel stashing for protected code.

## Decisions so far

- [Validate Flat IR Tuple Structure for Nested Blocks](issues/01-flat-ir-tuple-structure.md): Validated flat IR tuples with opening/closing sentinels (`['ul']`, `['/ul']`); list items stay single tuples `['li', text]`; 15-line stack-aware serializer produces strict HTML5 nested markup. Prototype at `prototypes/flat-ir-nesting-demo.html`.
- [Universal HTML Entity Decoding Strategy](issues/02-html-entity-decoding-strategy.md): Adopt pure JS regex decoding for 6 core entities + full numeric hex/dec references (~180B gzipped); avoid browser DOM APIs (mXSS & SSR mismatch); support full named entities via pluggable module.
- [Module Plugin Contract and Lifecycle Registration](issues/03-plugin-contract-and-phase-api.md): Modules export an array of hook objects `[{ phase, priority, transform }]`. Inline transforms are pure `(text: string) => string`; block transforms are `(blocks: IRTuple[]) => IRTuple[]`. Full TypeScript and plain JS support.
- [Consumer Factory Call Signature and Configuration](issues/04-consumer-call-signature.md): Curried/rest factory `tinyMarkdown(...plugins)(text).html()` returning result object with `.html()`, `.ir`, `.toString()`, and `md.render(text)` alias.
- [Sentinel Stashing and Inline Escaping Mechanism](issues/05-core-code-stashing-and-escaping.md): Pre-inline sentinel stashing using ASCII 26 `\u001A` markers; HTML escaping applied at stash time; `pre` block tuples skipped by inline phase; sentinels restored at render. Prototype at `prototypes/sentinel-stashing-demo.html`.
- [Standard Module Bundles and Preset Grouping](issues/06-common-module-bundles.md): Two-tier presets (`basic` and `standard`) exporting both raw plugin arrays (`basicPreset`, `standardPreset`) and pre-configured instances (`tinyMarkdownBasic`, `tinyMarkdownStandard`), accessible via `tinymarkdown/presets` subpath.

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
