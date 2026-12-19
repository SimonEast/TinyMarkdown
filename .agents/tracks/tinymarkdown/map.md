# Wayfinder Map: TinyMarkdown Core & Extended Modules

## Destination

Design specifications and architectural decisions for TinyMarkdown's advanced extended modules (GFM Tables, Loose/Tight Lists, and Footnotes), preserving ultra-lean bundle size and 100% modular isolation.

## Notes

- Domain: Markdown parsing, lightweight universal JavaScript (Node/SSR + Browser), modular tree-shakable architecture.
- Core philosophy: Ultra-minimal core (< 500 bytes budget), modular opt-in extensions, zero runtime dependencies. Keep it light: cut fat ruthlessly, prefer clean functional primitives (filter/map/flat), and avoid speculative abstractions or procedural overengineering.
- Relevant skills: `prototype`, `grilling`, `domain-modeling`, `research`.
- Standing preferences: Flat IR tuples `['tag', 'content', attrs]`, multi-phase pipeline (Block -> Sentinel Stash -> Inline -> Render), sentinel stashing for protected code.
- Extension reference: MultiMarkdown (MultiMD) serves as the primary syntax reference standard for extensions outside CommonMark/GFM to ensure portability.

## Decisions so far

- [Validate Flat IR Tuple Structure for Nested Blocks](issues/01-flat-ir-tuple-structure.md): Validated flat IR tuples with opening/closing sentinels (`['ul']`, `['/ul']`); list items stay single tuples `['li', text]`; 15-line stack-aware serializer produces strict HTML5 nested markup. Prototype at `prototypes/flat-ir-nesting-demo.html`.
- [Universal HTML Entity Decoding Strategy](issues/02-html-entity-decoding-strategy.md): Adopt pure JS regex decoding for 6 core entities + full numeric hex/dec references (~180B gzipped); avoid browser DOM APIs (mXSS & SSR mismatch); support full named entities via pluggable module.
- [Module Plugin Contract and Lifecycle Registration](issues/03-plugin-contract-and-phase-api.md): Modules export an array of hook objects `[{ phase, priority, transform }]`. Inline transforms are pure `(text: string) => string`; block transforms are `(blocks: IRTuple[]) => IRTuple[]`. Full TypeScript and plain JS support.
- [Consumer Factory Call Signature and Configuration](issues/04-consumer-call-signature.md): Curried/rest factory `tinyMarkdown(...plugins)(text).html()` returning result object with `.html()`, `.ir`, `.toString()`, and `md.render(text)` alias.
- [Sentinel Stashing and Inline Escaping Mechanism](issues/05-core-code-stashing-and-escaping.md): Pre-inline sentinel stashing using ASCII 26 `\u001A` markers; HTML escaping applied at stash time; `pre` block tuples skipped by inline phase; sentinels restored at render. Prototype at `prototypes/sentinel-stashing-demo.html`.
- [Standard Module Bundles and Preset Grouping](issues/06-common-module-bundles.md): Two-tier presets (`basic` and `standard`) exporting both raw plugin arrays (`basicPreset`, `standardPreset`) and pre-configured instances (`tinyMarkdownBasic`, `tinyMarkdownStandard`), accessible via `tinymarkdown/presets` subpath.
- [Table Syntax & Flat IR Representation](issues/19-table-syntax-and-flat-ir-representation.md): Validated GFM pipe table parsing into flat IR tuples (`['table']`, `['thead']`, `['tr']`, `['th', 'Header', { align }]`, `['tbody']`, `['td', 'Data']`); existing stack serializer formats HTML directly with 0 engine changes; cells inherit inline formatting automatically. Prototype at `prototypes/table-ir-demo.html`.
- [Loose vs Tight List Semantics](issues/20-loose-vs-tight-lists.md): Unified single list container across blank lines, CommonMark loose list `<p>` wrapping, multi-paragraph continuation (indented 2+ spaces), and `<ol start="X">` custom numbering supported in ~18 lines of code.
- [Footnotes References and Definitions Architecture](issues/21-footnotes-references-and-definitions.md): Multi-phase coordination (Phase 2 definitions extraction, Phase 5 inline numbering by appearance, Phase 6 rendered section appending) with automatic inline formatting and zero engine bloat (~50 LOC). Prototype at `prototypes/footnotes-demo.html`.

## Not yet specified

- **Mix of HTML and Markdown (`markdown=1`)**: Rules for interleaving raw HTML block elements with markdown blocks, and parsing inner markdown when `markdown=1` is specified without pulling in an HTML parser.
- **Task lists (`- [x]`) and Definition lists (`<dl>`, `<dt>`, `<dd>`)**: Extended list formatting and metadata representations in flat IR.
- **Mathematical equations / LaTeX rendering ($...$ and $$...$$)**: Sentinel stashing for math delimiters and KaTeX/MathJax compatibility.

## Out of scope

- Full CommonMark spec compliance test suite (aiming for practical essentials, not 600+ esoteric CommonMark edge cases).
- Built-in syntax highlighting engine (syntax styling will be an adapter module wrapping external libraries, never bundled into core).
- Full WYSIWYG / rich-text editor engine.
- Heavyweight HTML sanitization bundle (e.g. DOMPurify embedded in core; only lightweight tag/attribute whitelisting or escaping modules will be considered).
