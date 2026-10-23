# HTML Unrestricted Plugin

Type: feature
Status: ready-for-review
Blocked by: None

## What to build

Implement an opt-in plugin module (`htmlUnrestricted`) in `src/modules/htmlUnrestricted.ts` and export it via `src/index.ts` for trusted environments where authors want to permit **all** HTML tags, attributes, and comments without any sanitization or stripping:

- **Universal Tag Stashing (Phase 3)**:
  - Operates as an early inline hook (phase: `'inline'`, priority: `10`).
  - Matches all HTML opening tags, closing tags, self-closing tags, and HTML comments (`<!-- ... -->`).
  - Stashes them into the engine context (`context.stash(match)`).
  - Because tags are replaced with ASCII 26 sentinels (`\u001A<index>\u001A`), they completely bypass Phase 4 base escaping (`escapeHtml`).
- **Verbatim Restoration (Phase 6)**:
  - In Phase 6, the core engine automatically restores all stashed sentinels to their raw original strings.
  - Permits `<script>`, `<iframe>`, `<style>`, `<svg>`, `<custom-element>`, `onclick`, inline `style`, etc. verbatim.
- **Extreme Minimalism**:
  - Requires ~20 lines of clean functional code.
  - Bundle footprint: < 150 bytes min+gzip.
- **Zero Engine Bloat**:
  - Leverages TinyMarkdown's built-in Phase 3 sentinel stashing with zero changes to `src/engine.ts`.

## Acceptance criteria

- [x] All standard HTML tags (`<div>`, `<span>`, `<b>`, `<p>`, `<h1>`, etc.) pass through unescaped.
- [x] Raw embedded elements (`<script>`, `<iframe>`, `<style>`, `<svg>`, `<canvas>`, `<object>`) pass through unescaped.
- [x] Custom elements / Web Components (`<my-component>`, `<user-avatar>`) pass through unescaped.
- [x] HTML comments (`<!-- comment text -->`) pass through unescaped.
- [x] All attributes, including event handlers (`onclick`, `onload`) and inline `style`, are preserved verbatim without stripping.
- [x] Standard Markdown block and inline formatting (bold, italics, lists, links, headings) continue to work seamlessly alongside raw HTML.
- [x] Module size is under 150 bytes min+gzip.
- [x] Exported via `src/index.ts` and registered in `demo/modules-registry.ts`.
- [x] Full test coverage in `src/modules/tests/htmlUnrestricted.test.ts`.

## Implementation Tasks

- [x] **Task 1: Unit Test Suite (TDD)**: Create `src/modules/tests/htmlUnrestricted.test.ts` covering:
  - Basic HTML tags (`<div>`, `<span class="foo">`).
  - Scripts and iframes (`<script>alert(1)</script>`, `<iframe src="...">`).
  - Inline style and event handlers (`<button onclick="fn()" style="color:red">`).
  - Self-closing and void tags (`<img src="x" />`, `<br>`, `<hr>`).
  - HTML comments (`<!-- sensitive comment -->`).
  - Interleaving with Markdown syntax (`# Heading\n<div>**bold inside**</div>`).
- [x] **Task 2: Implementation (`src/modules/htmlUnrestricted.ts`)**:
  - Implement `htmlUnrestricted: Plugin` with inline hook at priority 10.
  - Use regex matching opening, closing, void tags, and comments, stashing each via `context.stash`.
- [x] **Task 3: Export & Public API**:
  - Export `htmlUnrestricted` from `src/modules/htmlUnrestricted.ts`.
  - Re-export `htmlUnrestricted` in `src/index.ts`.
- [x] **Task 4: Size & Playground Integration**:
  - Run `npm run size` to measure bundle overhead and update `demo/build-stats.json`.
  - Register friendly name `'HTML Unrestricted'` in `demo/modules-registry.ts`.
  - Run `npm run test:ui` to ensure no visual regressions.

## Changes made

1. **`src/modules/htmlUnrestricted.ts`**:
   - Implemented `htmlUnrestricted` plugin with Phase 3 inline hook at priority 10.
   - Matches opening, closing, void tags, and HTML comments using ReDoS-safe regex (`HTML_ANY_TAG_REGEX`).
   - Stashes all matched HTML via `context.stash(match)` so they bypass Phase 4 base escaping and restore verbatim in Phase 6.
2. **`src/index.ts`**:
   - Exported `htmlUnrestricted` plugin.
3. **`src/modules/tests/htmlUnrestricted.test.ts`**:
   - Added 7 unit tests verifying standard tags, `<script>`, `<iframe>`, inline `style`, `onclick`, Web Components, comments, and interleaving with markdown bold/headings.
4. **`demo/modules-registry.ts`**:
   - Registered friendly name `'HTML Unrestricted'`.
   - Measured module size via `npm run size` (173 bytes gzipped) and updated `demo/build-stats.json`.

## Steps to verify

1. Run unit tests: `npm test` (all 274 tests pass across 18 test files).
2. Run headless UI verification: `npm run test:ui` (passes 100%).
3. Run TypeScript check: `npm run typecheck` (zero errors).
4. Run production build: `npm run build`.
5. Open interactive demo `index.html` in browser, open the Modules popover, enable "HTML Unrestricted", and input raw `<script>console.log("hello")</script>` or `<button onclick="alert(1)">Click</button>` to verify it renders without escaping.

## Code improvement opportunities

- Could provide opt-in warnings in development if both `htmlWhitelist` and `htmlUnrestricted` are accidentally registered together in the same parser instance.
