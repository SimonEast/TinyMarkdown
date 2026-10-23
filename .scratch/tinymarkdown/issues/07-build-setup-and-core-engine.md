# Build Setup & Minimal Core Engine Tracer Bullet

Type: task
Status: ready-for-review
Blocked by: None

## What to build

Scaffold the development, build, and test tooling (TypeScript + Vite + Vitest), and build the minimal viable core engine (`tinyMarkdown`). The engine normalizes line endings (`\r\n` -> `\n`), partitions text into paragraph blocks (`\n\s*\n`), applies pre-inline base HTML escaping (`<` and `>` -> `&lt;` and `&gt;`), runs plugins by phase and priority, and serializes the Intermediate Representation (IR) to HTML using a stack-aware container serializer.

## Acceptance criteria

- [x] TypeScript and Vite build config compiles ESM and CJS bundles with generated `.d.ts` type declarations.
- [x] Vitest is configured and running tests via `npm test`.
- [x] `tinyMarkdown(...plugins)(text)` callable parser instance returns `{ html(), ir, toString() }` and provides `md.render(text)`.
- [x] Input normalizes Windows `\r\n` to `\n` and partitions paragraphs into `['p', text]` IR tuples.
- [x] Phase 4 Base Escaping neutralizes raw `<` and `>` in text-bearing tuples to `&lt;` and `&gt;` (preventing `<script>` injection).
- [x] Serializer renders valid HTML strings and automatically closes containers.
- [x] Unit test suite verifies paragraph rendering and security escaping.

## Implementation Plan

- [x] 1. Install dependencies (`typescript`, `vite`, `vite-plugin-dts`, `vitest`).
- [x] 2. Configure `tsconfig.json`, `vite.config.ts`, and test script in `package.json`.
- [x] 3. Define core TypeScript types in `src/types.ts` (`IRTuple`, `HookPhase`, `Hook`, `Plugin`, `ParserResult`).
- [x] 4. Write failing unit tests for the core engine in `src/tests/engine.test.ts` (TDD).
- [x] 5. Implement `src/engine.ts` (normalization, block splitting, hook pipeline, base escaping, stack-aware serialization, callable factory).
- [x] 6. Make tests pass (Green).
- [x] 7. Configure build command (`npm run build`) and verify ESM/CJS/.d.ts emission.
- [x] 8. Verify typecheck (`npx tsc --noEmit`) and full test run (`npm test`).

## Changes made

- Initialized development dependencies: `typescript`, `vite`, `vite-plugin-dts`, `vitest`.
- Configured `tsconfig.json`, `vite.config.ts`, and `.gitignore`.
- Defined complete pipeline TypeScript typings in `src/types.ts`.
- Implemented core engine in `src/engine.ts` with input CRLF normalization, block splitting, hook execution in priority order, Phase 4 Base Escaping for XSS prevention, and a stack-aware HTML5 container serializer.
- Created unit tests in `src/tests/engine.test.ts` covering paragraphs, line endings, security escaping, plugin execution, and container resilience (18/18 passing).
- Verified build producing dual ESM (`dist/index.js`) and CJS (`dist/index.cjs`) bundles with bundled `.d.ts` declarations.

## Steps to verify

1. Run the test suite:
   ```bash
   npm test
   ```
   Confirm all 18 tests in `src/tests/engine.test.ts` pass without errors.
2. Run typechecking:
   ```bash
   npm run typecheck
   ```
   Confirm zero TypeScript errors.
3. Run build:
   ```bash
   npm run build
   ```
   Confirm `dist/` is generated with `index.js`, `index.cjs`, and `.d.ts` files.
4. Test in Node (manual CLI verification):
   ```bash
   node -e "import('./dist/index.js').then(({ tinyMarkdown }) => console.log(tinyMarkdown()('Hello <script>alert(1)</script>').html()))"
   ```
   Confirm output safely escapes to `<p>Hello &lt;script&gt;alert(1)&lt;/script&gt;</p>`.

## Code improvement opportunities

- Consider adding a benchmark suite (`vitest bench` or `tinybench`) to measure throughput across 1KB, 10KB, and 100KB markdown documents.
- In `serializeIR`, the attribute serialization handles string/number/boolean. When custom attributes or classes are implemented (future tickets), ensure attribute name validation prevents malformed characters.

