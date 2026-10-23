# Build Setup & Minimal Core Engine Tracer Bullet

Type: task
Status: ready-for-agent
Blocked by: None

## What to build

Scaffold the development, build, and test tooling (TypeScript + Vite + Vitest), and build the minimal viable core engine (`tinyMarkdown`). The engine normalizes line endings (`\r\n` -> `\n`), partitions text into paragraph blocks (`\n\s*\n`), applies pre-inline base HTML escaping (`<` and `>` -> `&lt;` and `&gt;`), runs plugins by phase and priority, and serializes the Intermediate Representation (IR) to HTML using a stack-aware container serializer.

## Acceptance criteria

- [ ] TypeScript and Vite build config compiles ESM and CJS bundles with generated `.d.ts` type declarations.
- [ ] Vitest is configured and running tests via `npm test`.
- [ ] `tinyMarkdown(...plugins)(text)` callable parser instance returns `{ html(), ir, toString() }` and provides `md.render(text)`.
- [ ] Input normalizes Windows `\r\n` to `\n` and partitions paragraphs into `['p', text]` IR tuples.
- [ ] Phase 4 Base Escaping neutralizes raw `<` and `>` in text-bearing tuples to `&lt;` and `&gt;` (preventing `<script>` injection).
- [ ] Serializer renders valid HTML strings and automatically closes containers.
- [ ] Unit test suite verifies paragraph rendering and security escaping.
