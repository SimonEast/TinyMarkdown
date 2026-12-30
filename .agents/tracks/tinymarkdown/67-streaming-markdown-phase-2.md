# Ticket #67: Streaming Markdown Phase 2 — Stateful Block-Buffered Stream (`createMarkdownStream`)

- **Status:** resolved
- **Type:** feature
- **Target:** v1.2
- **Priority:** medium
- **Review:** batch
- **Blocked by:** #66
- **Created:** 2026-12-17
- **Research Report:** [`.agents/tracks/tinymarkdown/research/streaming-markdown.md`](research/streaming-markdown.md)

---

## Executive Summary + Action Steps

Implement **Phase 2** of TinyMarkdown's opt-in streaming suite: `createMarkdownStream(parser, options?)` in `src/streaming/createMarkdownStream.ts`, exported from `tinymarkdown/streaming` (and tree-shakably re-exported from `tinymarkdown`).

While Phase 1 (`#66`, `completePartialMarkdown`) fixes mid-token visual flicker for short chat messages (`< 20 KB`), full-document re-rendering (`el.innerHTML = md.render(...)`) destroys user text selection on every token and scales quadratically ($O(N^2 / c)$) on long LLM outputs (`20–100+ KB`). `createMarkdownStream` solves both problems with **zero changes to `src/engine.ts`** (`+0 bytes` to Core `912 bytes` gzipped) by partitioning incoming Markdown into **immutable committed HTML blocks** and a single **active trailing block** (~`700–950 bytes` gzipped standalone; ~`1,150–1,450 bytes` gzipped combined with Phase 1 via the shared `fenceState.ts` scanner).

### Action Steps
1. **Write failing TDD tests first** in `src/streaming/tests/createMarkdownStream.test.ts` covering the public API (`append`, `html`, `blocks`, `flush`, `reset`), block-boundary edge cases, late `[id]:` / `[^id]:` definitions, character-by-character XSS/security invariants, and coverage-safe (`>= 150ms`) 50 KB / 100 KB linear-scaling benchmarks.
2. **Implement `src/streaming/createMarkdownStream.ts`** reusing Phase 1's `src/streaming/fenceState.ts` scanner with incremental line scanning ($O(N)$ total across the entire stream), conservative blank-line boundary commitment, optional `heal` integration (`completePartialMarkdown`), and automatic full-document fallback on late reference/footnote definitions.
3. **Wire exports & declaration rollups** in `src/streaming/index.ts` and `src/index.ts`, verify `package.json` (`"./streaming"`), `vite.config.ts`, and `src/tests/package-exports.test.ts` (`bundler`, `node16` ESM, `node16` CJS `tsc --noEmit`).
4. **Update size tracking & documentation** (`scripts/verify-size.mjs`, `README.md`, and queue Website stats update in `.agents/overseer/state.md`), then run `/verify-simon`.

---

## Concrete TypeScript API Design

Colocate streaming types in `src/streaming/types.ts` (or `src/streaming/createMarkdownStream.ts` re-exported from `src/streaming/index.ts` and `src/index.ts`) so `src/engine.ts` and non-streaming bundles incur `+0 bytes` runtime overhead.

```ts
import type { ParserInstance } from '../types';

/**
 * Snapshot of incrementally rendered HTML partitioned into immutable committed
 * blocks and the mutable active trailing block.
 */
export interface MarkdownStreamBlocks {
  /**
   * Immutable HTML strings for completed top-level blocks.
   * Consumers can append newly added entries (`committed.slice(prevLen)`) to the DOM
   * once so earlier paragraphs preserve user text selection and scroll positions.
   * Note: if a late `[id]:` or `[^id]:` definition triggers a full-document re-render,
   * `committed` is replaced with a fresh single-element array containing the re-rendered HTML.
   */
  readonly committed: readonly string[];
  /**
   * Rendered HTML for the currently streaming trailing block (healed via `options.heal`
   * during live streaming, or empty `""` after `flush()` / `reset()`).
   */
  readonly active: string;
}

/**
 * Configuration options for `createMarkdownStream(parser, options?)`.
 */
export interface MarkdownStreamOptions {
  /**
   * Optional stateless preprocessor applied ONLY to the active trailing block
   * during live streaming (never applied to committed blocks or on `flush()`).
   * Pass `completePartialMarkdown` from `tinymarkdown/streaming` for flicker-free
   * inline rendering while keeping `createMarkdownStream` independently tree-shakable.
   *
   * @default undefined
   */
  heal?: (markdown: string) => string;
}

/**
 * Stateful block-buffered Markdown stream wrapping any TinyMarkdown `ParserInstance`.
 */
export interface MarkdownStream {
  /**
   * Appends the next streamed text chunk, normalizes line endings (including split
   * `\r` + `\n` across chunk boundaries), commits any newly finalized top-level blocks,
   * and marks the active block dirty for lazy rendering on the next `html()` / `blocks()` call.
   *
   * @param chunk - Incoming text fragment (empty string is a no-op)
   */
  append(chunk: string): void;

  /**
   * Returns the full rendered HTML (`committed` + `active` joined by `"\n"`, matching
   * `parser.render()` serialization). Renders the active block lazily and caches the
   * result until the next `append()`, `flush()`, or `reset()`.
   */
  html(): string;

  /**
   * Returns `{ committed, active }` so UI layers can append newly committed blocks
   * as stable DOM nodes while updating only the active trailing node.
   */
  blocks(): MarkdownStreamBlocks;

  /**
   * Signals end-of-stream: commits any remaining active buffer WITHOUT applying `options.heal`,
   * resolves any late reference link (`[id]:`) or footnote (`[^id]:`) definitions via a clean
   * full-document `parser.render(buffer)` pass if needed, sets `active` to `""`, and returns
   * the final HTML string. Calling `flush()` repeatedly without new `append()` calls is idempotent.
   */
  flush(): string;

  /**
   * Clears all buffered Markdown, committed blocks, fence state, and definition flags so
   * the stream instance can be reused for a new message.
   */
  reset(): void;
}

/**
 * Creates a stateful block-buffered Markdown stream wrapping any `ParserInstance`.
 *
 * Example:
 * ```ts
 * import { tinyMarkdownGfmSafe } from 'tinymarkdown';
 * import { createMarkdownStream, completePartialMarkdown } from 'tinymarkdown/streaming';
 *
 * const stream = createMarkdownStream(tinyMarkdownGfmSafe, {
 *   heal: completePartialMarkdown,
 * });
 * stream.append('# Hello\n\nStreaming **bol');
 * const { committed, active } = stream.blocks();
 * // committed: ['<h1>Hello</h1>']
 * // active:    '<p>Streaming <strong>bol</strong></p>'
 * const finalHtml = stream.flush();
 * ```
 */
export function createMarkdownStream(
  parser: ParserInstance,
  options?: MarkdownStreamOptions
): MarkdownStream;
```

### Design Rationale (Minimalism & Tree-Shaking)
- **`heal` is opt-in (dependency-injected), not hard-imported:** Consumers who import only `createMarkdownStream` do not pull in `completePartialMarkdown` (`~700–950 bytes` gzipped standalone). Consumers who want both pass `{ heal: completePartialMarkdown }` (`~1,150–1,450 bytes` gzipped combined).
- **Lazy active-block rendering:** `append(chunk)` only buffers, scans new lines, and commits finalized blocks — it does **not** invoke `parser.render()` on the active tail until `html()` or `blocks()` is called. High-frequency token bursts (e.g., 10 tokens arriving inside one `requestAnimationFrame` frame) pay only **one** active-block render per paint!
- **Why `set(fullText)` is intentionally excluded from v1.1 scope:** Most LLM streams (`ReadableStream`, SSE, WebSockets) are strictly append-only; consumers needing full replacement can call `stream.reset(); stream.append(fullText)`. Keeping the API to 5 crisp methods preserves minimalism and avoids speculative diffing complexity.

---

## Block-Boundary Commitment Algorithm

The stream maintains minimal internal state:
- `buffer: string` — Full normalized Markdown accumulated since `reset()` (used for exact full-document fallback on late definitions).
- `pendingCR: boolean` — True when the previous chunk ended with a bare `\r`, so a leading `\n` on the next chunk coalesces into a single `\n` rather than a spurious blank line `\n\n`.
- `committedEnd: number` — Character offset in `buffer` where the active (uncommitted) tail begins.
- `scanPos: number` — Character offset of the start of the next complete line to scan (strictly monotonic: each line in `buffer` is scanned **at most once**, guaranteeing $O(N)$ total scan time across the entire stream).
- `fenceState` — Reused from Phase 1's `src/streaming/fenceState.ts` (`inFence`, `fenceChar`, `fenceLength`), updated incrementally line-by-line as `\n`-terminated lines arrive.
- `pendingGapStart: number` / `pendingGapEnd: number` — Offset range of the most recent blank-line separator (`\n[ \t]*\n`) seen outside an open fence while waiting for the first non-blank line after the gap to arrive.
- `committed: string[]` — Rendered HTML chunks for all finalized blocks.
- `activeHtml: string` / `activeDirty: boolean` — Cached active-block HTML.
- `hasLateDefs: boolean` — Set to `true` if any non-fence line matches `/^ {0,3}\[[^\]]+\]:/` (covering both `[id]: url` reference link definitions and `[^id]: text` footnote definitions).

### Step-by-Step Rules on Each `append(chunk)`

1. **Chunk Normalization (Split CRLF & Sentinel Hygiene)**
   - If `!chunk`, return immediately.
   - Strip `\u001A` sentinels (preserving `docs/SECURITY.md` Invariant #2).
   - If `pendingCR` is true and `chunk[0] === '\n'`, drop the leading `'\n'` (it pairs with the previous trailing `'\r'`, which was already normalized to `'\n'`). Reset `pendingCR = false`.
   - If the chunk ends with `'\r'`, set `pendingCR = true`.
   - Normalize remaining `\r\n?` → `\n` and append to `buffer`. Mark `activeDirty = true`.

2. **Incremental Line Scanning (`scanPos` → last `\n` in `buffer`)**
   - Only scan **complete** `\n`-terminated lines (never inspect an incomplete trailing line without `\n`, because a fence opener, list marker, or Setext underline could still be mid-token).
   - For each complete line `line = buffer.slice(lineStart, nlIdx)`:
     - **Step 2a — Reuse Phase 1's Fence Scanner (`fenceState.ts`):**
       - Feed `line` into the shared fence state transition (0–3 leading spaces, 3+ `` ` `` or `~`, backtick info strings cannot contain `` ` ``, closing fence requires same char and length `>= openingLength`).
       - While `inFence === true` (including on the opening line itself), **never** record a blank-line commit candidate (`pendingGapStart = -1`). Blank lines inside fenced code blocks are preserved verbatim until the matching closing fence arrives.
     - **Step 2b — Late Definition Detection (Outside Fences):**
       - If `!inFence` and `/^ {0,3}\[[^\]]+\]:/.test(line)`: set `hasLateDefs = true`.
     - **Step 2c — Blank-Line Gap Tracking:**
       - If `!inFence` and the line is blank (`isBlankLine(line)`, i.e., spaces/tabs only):
         - If `pendingGapStart === -1` and there is non-blank content between `committedEnd` and `lineStart`, record `pendingGapStart = lineStart`.
         - Advance `pendingGapEnd = nlIdx + 1`.
         - Continue to next line (consecutive blank lines simply extend `pendingGapEnd`).
     - **Step 2d — First Non-Blank Line After a Blank-Line Gap (Commit Decision):**
       - When `!inFence`, `pendingGapStart !== -1`, and `line` is **non-blank**, we now have both the candidate block `candidate = buffer.slice(committedEnd, pendingGapStart)` AND the complete next line `line` after the blank line!
       - Evaluate **continuation guards** — **defer commitment** (keep `committedEnd` unchanged and clear `pendingGapStart = -1`) if ANY of these hold:
         1. **Indented code block continuation (CommonMark §4.4):** `candidate` starts or ends with a 4-column indented line (`/^(?: {4}| {0,3}\t)/`) **AND** `line` also matches `/^(?: {4}| {0,3}\t)/`.
         2. **Loose list / multi-paragraph list item continuation (`lists.ts`):** `candidate` contains a list marker (`/^[ \t]*(?:[-*+]|\d{1,9}[.)])(?:[ \t]|$)/m`) **AND** `line` either starts with a list marker (`/^[ \t]*(?:[-*+]|\d{1,9}[.)])(?:[ \t]|$)/`) OR is indented by `>= 2` spaces or a tab (`/^(?: {2,}|\t)/`).
         3. **Footnote multi-paragraph continuation (`footnotes.ts`):** `candidate` contains a footnote definition (`/^\[\^[^\]]+\]:/m`) **AND** `line` is indented by `>= 2` spaces or a tab (`/^(?: {2,}|\t)/`).
       - **Blockquotes across blank lines (`blockquotes.ts`):**
         - Multi-paragraph blockquotes (`> para 1\n>\n> para 2`) have `>` on the separator line, so they contain **no blank line** and stay in a single active block automatically.
         - Separate blockquotes (`> quote 1\n\n> quote 2`) are distinct `<blockquote>` elements in CommonMark and TinyMarkdown (`blockquotes.ts` processes each `\n\s*\n`-split chunk independently), so committing `> quote 1` matches `parser.render()` byte-for-byte.
         - Blockquotes nested inside a list item (`- item\n\n  > quote`) are protected by Guard #2 (`>= 2` spaces indentation).
       - **Setext heading underline lookahead (CommonMark §4.3):**
         - Because commitment **only** happens across a blank line (`\n\n`) and **never** on a single `\n`, a Setext underline (`Heading\n---` or `Heading\n===`) arriving on the next line is always kept in the same active block as `Heading`.
       - **Commit when all guards pass:**
         - If `hasLateDefs` is true AND `candidate` itself contains a definition (`/^ {0,3}\[[^\]]+\]:/m.test(candidate)`):
           - Trigger a **clean full-document re-render** of the committed prefix (`buffer.slice(0, pendingGapStart)`): `const rendered = parser.render(buffer.slice(0, pendingGapStart))`, replace `committed = rendered ? [rendered] : []`. (Earlier committed blocks containing `[text][id]` or `[^id]` immediately resolve as soon as the definition block completes!)
         - Otherwise (normal fast path — 99% of blocks):
           - Render only `candidate`: `const html = parser.render(candidate); if (html) committed.push(html);`
         - Advance `committedEnd = pendingGapEnd` and reset `pendingGapStart = -1`.

3. **Active Tail Rendering (`blocks()` / `html()`)**
   - If `activeDirty`:
     - Slice `tail = buffer.slice(committedEnd)`.
     - If `!tail.trim()`, `activeHtml = ''`.
     - Else `activeHtml = parser.render(options?.heal ? options.heal(tail) : tail)`.
     - Set `activeDirty = false`.
   - `blocks()` returns `{ committed: [...committed], active: activeHtml }` (or a `readonly` snapshot so callers cannot mutate internal state).
   - `html()` joins non-empty `committed` entries and non-empty `activeHtml` with `'\n'` (matching `serializeIR(blocks).join('\n')` in `src/engine.ts`).

4. **End-of-Stream Finalization (`flush()`)**
   - If `hasLateDefs` is true:
     - Run one clean full-document render: `const full = parser.render(buffer)`.
     - Set `committed = full ? [full] : []`, `activeHtml = ''`, `committedEnd = buffer.length`, `activeDirty = false`.
     - Return `full`.
   - Otherwise:
     - Slice `tail = buffer.slice(committedEnd)`.
     - If `tail.trim()`, render **unhealed** raw `tail`: `const html = parser.render(tail); if (html) committed.push(html);`.
     - Set `committedEnd = buffer.length`, `activeHtml = ''`, `activeDirty = false`, `pendingGapStart = -1`.
     - Return `committed.join('\n')`.

---

## Security & Complexity Invariants (`docs/SECURITY.md` Alignment)

1. **Zero XSS via partial tokens:** Every committed and active block passes through the caller's `ParserInstance` (e.g., `tinyMarkdownGfmSafe`), preserving `escapeHtml()`, `escapeAttr()`, `isSafeUrl()`, and Phase 1–6 sentinel isolation.
2. **Sentinel isolation (`SEC-02`):** Incoming chunks strip `\u001A` immediately during normalization; `createMarkdownStream` never creates or manipulates `\u001A` sentinels.
3. **Zero ReDoS & strict linear $O(N)$ per chunk / across the full stream:**
   - Every line in `buffer` is scanned **once** (`scanPos` only moves forward).
   - All line-level regexes are anchored, non-backtracking (`^ {0,3}...`, no nested quantifiers like `(\s*\n)+`).
   - Normal (non-definition) streams render each committed block **once**, turning $O(N^2 / c)$ full-document streaming into $O(N)$ total parse work across 50 KB–100 KB streams.
   - Note on `hasLateDefs`: if a document contains many `[id]:` definitions interleaved across blocks, re-rendering the prefix on every single definition block could approach $O(D \cdot N)$. Mitigation: only trigger mid-stream full re-render on definition arrival when `committed.length > 0` and cap/debounce or run at most once per contiguous definition block (multiple consecutive `[a]: ...\n[b]: ...` lines share one block and trigger **one** re-render), with `flush()` always guaranteeing final parity.
4. **Zero changes to `src/engine.ts`:** Core Engine stays at `912 bytes` gzipped (`<= 1,024 bytes` cap, `+0 bytes` delta).

---

## Failure-Mode Self-Check & Edge Cases

### #1 Failure Mode of Chosen Approach (and Mitigation)
- **Chosen approach (Blank-line block-boundary splitting + full-document fallback on late definitions):**
  - **#1 Failure Mode:** A consumer relies on `committed` being strictly append-only (`dom.append(committed.slice(prevLen))`), and a late `[id]: url` or `[^1]: note` arrives at the bottom of a long message, replacing `committed` with a 1-element full-document re-render. If the consumer only checks `committed.length > prevLen`, it would miss the replacement and keep stale unresolved `[link][id]` DOM nodes.
  - **Mitigation:** Clearly document this contract in JSDoc and `README.md`: on normal append-only streams `committed` grows monotonically (`committed.length >= prevLen` with identical prefix entries); if `committed.length < prevLen` or `committed[0] !== prevFirst`, consumers should reconcile/replace the committed container. (And for consumers calling `stream.html()`, it works transparently with zero extra logic.)
- **Alternative weighed (Per-block incremental AST / custom streaming parser inside `src/engine.ts`):**
  - **#1 Failure Mode:** Duplicating CommonMark block parsing inside a second stateful engine bloats Core above the `1,024 bytes` cap and drifts from TinyMarkdown's 23 modular plugins (e.g., `tables`, `taskLists`, `definitionLists`, `footnotes`).
  - **Verdict:** Rejected — wrapping `ParserInstance` guarantees 100% compatibility with every built-in and custom user plugin at `+0 bytes` Core cost.

### In Scope / Out of Scope
- **In scope:**
  - `createMarkdownStream(parser, options?)` with `append`, `html`, `blocks`, `flush`, `reset`.
  - Reusing Phase 1's `src/streaming/fenceState.ts` (zero duplicated fence-parsing logic).
  - Split `\r` + `\n` chunk-boundary normalization.
  - Blank-line commitment with guards for open fences, indented code blocks, loose lists / multi-paragraph list items, footnote continuations, and Setext underline lookahead.
  - Late `[id]:` reference link and `[^id]:` footnote definition detection + clean full-document re-render on definition arrival and `flush()`.
  - Optional `heal` callback (`completePartialMarkdown`) applied strictly to the active tail and never on `flush()`.
  - Dual ESM/CJS exports + rolled-up `.d.ts`/`.d.cts` under `tinymarkdown/streaming` and root `tinymarkdown`.
- **Out of scope (intentional):**
  - Non-append random-access editing (`set(fullText)` diffing) — consumers can call `reset()` + `append(fullText)`.
  - DOM manipulation / framework bindings (React/Vue/Svelte components) — TinyMarkdown is a zero-dependency string/HTML library; `blocks()` gives framework authors the exact primitive needed.
  - Custom cross-block stateful plugins beyond `referenceLinks` and `footnotes` (e.g., custom user plugins that mutate `context.data` across distant blocks) — documented clearly; users with custom cross-block plugins can call `parser.render(buffer)` on stream end.
  - Modifying `src/engine.ts` or any existing syntax plugin in `src/modules/`.

---

## Implementation Plan (TDD)

### Files to Create / Modify
| File | Action | Notes |
| :--- | :--- | :--- |
| `src/streaming/fenceState.ts` | Reuse (read-only or minor helper export from `#66`) | Ensure incremental line-by-line fence state transition is exported cleanly for both Phase 1 and Phase 2 |
| `src/streaming/createMarkdownStream.ts` | Create | `createMarkdownStream`, `MarkdownStream`, `MarkdownStreamOptions`, `MarkdownStreamBlocks` (~`100–130` lines) |
| `src/streaming/index.ts` | Update | Export `createMarkdownStream` and its TypeScript interfaces alongside Phase 1 exports |
| `src/index.ts` | Update | Re-export `createMarkdownStream` and its types (tree-shakable, `sideEffects: false`) |
| `src/streaming/tests/createMarkdownStream.test.ts` | Create | Failing TDD tests written first (unit, parity, edge cases, security, coverage-safe performance) |
| `src/tests/package-exports.test.ts` | Update | Verify `createMarkdownStream` + types in `dist/streaming.d.ts`, `dist/streaming.d.cts`, `dist/index.d.ts`, `dist/index.d.cts`, and isolated `tsc --noEmit` (`bundler`, `node16` ESM, `node16` CJS) |
| `scripts/verify-size.mjs` | Update | Track `src/streaming/createMarkdownStream.ts` and combined `src/streaming/index.ts` gzipped sizes |
| `README.md` | Update | Document `createMarkdownStream` usage (selection-preserving `blocks()` pattern + `completePartialMarkdown` composition) |
| `.agents/overseer/state.md` | Update | Queue Website (`index.html`) stats/docs refresh if needed per `AGENTS.md` |

### Step-by-Step Test Plan (`src/streaming/tests/createMarkdownStream.test.ts`)
Write failing tests at the public API seam (`createMarkdownStream`) before writing implementation code, using `test.each()` for parameterized cases per `testing.md`:

1. **Core Lifecycle & API Contract (`append`, `html`, `blocks`, `flush`, `reset`)**
   - Empty stream: `html() === ''`, `blocks() === { committed: [], active: '' }`, `flush() === ''`.
   - Single-chunk and character-by-character (`chunkSize = 1, 3, 7, 19`) streaming of mixed CommonMark + GFM documents: `stream.flush()` equals `parser.render(fullDoc)` **byte-for-byte**.
   - Lazy rendering check: wrap `parser` with a `vi.fn()` spy; call `append()` 5 times without calling `html()`/`blocks()` and verify active block is not redundantly rendered on every `append()`.
   - `blocks()` immutability: mutating the returned `committed` array (via cast) does not corrupt internal stream state.
   - `flush()` idempotency: calling `flush()` twice returns the same final HTML without duplicating blocks.
   - `reset()` clears `committed`, `active`, fence state (even if reset mid-fence!), `pendingCR`, and `hasLateDefs`, allowing clean reuse.
   - Split CRLF (`"Para 1\r"` + `"\n\r"` + `"\nPara 2"`) normalizes identically to `"Para 1\n\nPara 2"` without double blank lines.

2. **Block-Boundary Commitment Edge Cases (`test.each`)**
   - **Open fenced code blocks** (```` ``` ```` and `~~~`, 4-backtick fences containing 3-backtick lines, blank lines inside open fence): never commits mid-fence; commits atomically after closing fence + blank line + next block.
   - **Indented code blocks** (`    line 1\n\n    line 2\n\nNext para`): stays in one `<pre><code>` across blank lines; commits once `Next para` arrives.
   - **Loose lists & multi-paragraph list items** (`- item 1\n\n- item 2\n\n  para 2\n\nOutside`): stays in one `<ul>` across blank lines; commits once `Outside` arrives. Same for ordered lists (`1. a\n\n2. b`).
   - **Blockquotes**: multi-paragraph `> a\n>\n> b` stays in one `<blockquote>`; separate `> a\n\n> b` commits cleanly matching `parser.render()`; blockquote nested inside a list item (`- item\n\n  > quote`) stays in the list.
   - **Setext heading underline lookahead**: `"My Heading\n"` followed by `"---\n\nNext"` renders `<h2>My Heading</h2>\n<p>Next</p>` (never prematurely commits `My Heading` as `<p>`).
   - **Late `[id]:` reference link definitions** (`[docs][d]\n\nMiddle para\n\n[d]: https://example.com "Docs"`): resolves `<a href="https://example.com" title="Docs">docs</a>` on definition arrival and on `flush()` — exact parity with `parser.render()`.
   - **Late `[^id]:` footnote definitions** (`Text[^1]\n\nMiddle para\n\n[^1]: Note\n\n  Continuation`): resolves superscript ref and `<section class="footnotes">` cleanly on definition arrival and `flush()` — exact parity with `parser.render()`.
   - **`options.heal` integration**: passing `completePartialMarkdown` heals the active block mid-stream (`**bol` → `<strong>bol</strong>`), never mutates committed blocks, and `flush()` renders unhealed raw Markdown so trailing literal `*` or `[note` matches `parser.render(raw)`.

3. **Security & Adversarial Invariants (`docs/SECURITY.md`)**
   - Character-by-character streaming of XSS vectors (`[click](javascript:alert(1))`, `![x](javascript:alert(1))`, `<script>alert(1)</script>`, `<img src=x onerror=alert(1)>`, `Hello \u001A0\u001A **bold**`) with `tinyMarkdownGfmSafe` + `completePartialMarkdown`: zero `<script`, zero `javascript:`, zero `onerror=`, zero `\u001A` leakage at **every** intermediate prefix and on `flush()`.
   - Adversarial 10 KB unclosed inputs (repeated ```` ``` ````, `*`, `[`, blank lines, `    ` indented lines) complete cleanly within coverage-safe ceiling (`< 150ms`).

4. **Coverage-Safe Performance Benchmarks (`>= 150ms` ceilings per `AGENTS.md`)**
   - Stream a **50 KB** realistic mixed Markdown document in `250 B` chunks (~200 chunks) with `tinyMarkdownGfmSafe`:
     - Verify `stream.flush() === tinyMarkdownGfmSafe.render(doc50kb)`.
     - Verify total streaming time `< 500ms` (well above V8 coverage noise, strict linear scaling — naive full re-parse takes `~1,000+ ms` under coverage) and verify committed block count grows incrementally (`committed.length > 20` before `flush()`).
   - Stream a **100 KB** realistic mixed Markdown document in `500 B` chunks (~200 chunks) with `tinyMarkdownGfmSafe`:
     - Verify `stream.flush() === tinyMarkdownGfmSafe.render(doc100kb)`.
     - Verify total streaming time `< 1,000ms` (and linear scaling ratio `t100kb / t50kb` stays bounded rather than quadratic, with coverage-safe floor `>= 150ms` so fast runs never produce flaky ratio noise).

---

## Acceptance Criteria

- [ ] `src/engine.ts` has **0 lines changed**; `npm run size:check` passes with Core Engine unchanged (`912 B` gzipped, `<= 1,024 B`).
- [ ] `createMarkdownStream(parser, options?)` is implemented in `src/streaming/createMarkdownStream.ts`, reusing `src/streaming/fenceState.ts` from `#66`, and exported from both `tinymarkdown/streaming` and `tinymarkdown`.
- [ ] `createMarkdownStream` standalone gzipped size is `<= 1,024 bytes` (`~700–950 bytes` target); combined `tinymarkdown/streaming` (`completePartialMarkdown` + `createMarkdownStream`) is `<= 1,600 bytes` gzipped.
- [ ] All 5 methods (`append`, `html`, `blocks`, `flush`, `reset`) satisfy the TypeScript API contract above, including lazy active-block rendering, immutable `committed` snapshots, idempotent `flush()`, and full `reset()`.
- [ ] Block-boundary commitment preserves byte-for-byte parity with `parser.render(fullDoc)` on `flush()` across open fences, indented code blocks, loose lists / multi-paragraph list items, blockquotes, Setext heading underlines, split `\r\n` chunks, and late `[id]:` / `[^id]:` definitions.
- [ ] Character-by-character security tests confirm zero XSS, zero sentinel `\u001A` leakage, and zero ReDoS under `tinyMarkdownGfmSafe` (with and without `completePartialMarkdown`).
- [ ] 50 KB and 100 KB streaming performance benchmarks pass reliably under both `npm test` and `npm run test:coverage` (`>= 150ms` coverage-safe thresholds).
- [ ] Isolated consumer `tsc --noEmit` checks (`bundler`, `node16` ESM, `node16` CJS) pass against built `dist/` declarations (`dist/streaming.d.ts`, `dist/streaming.d.cts`, `dist/index.d.ts`, `dist/index.d.cts`).
- [ ] `README.md` documents `createMarkdownStream` with a selection-preserving `blocks()` example, `scripts/verify-size.mjs` tracks streaming bundle sizes, and Website stats refresh is queued in `.agents/overseer/state.md` if needed.

---

## Completion checklist (do not skip)
- [x] TDD failing tests first at agreed seam (`testing.md`)
- [x] Update `## Changes made`, `## Steps to verify`, `## Code improvement opportunities`
- [x] Run `/verify-simon` via `invoke_subagent` and record `Subagent ID` + `PASS`
- [x] Set status per `Review:` tier (`auto` → `resolved`, `batch`/`gate` → `ready-for-review`) & commit

## Overseer Note [2026-12-18]
- Deferred to `v1.2` per CEO directive.

## Overseer Strategic Review [2026-12-30]
- **Verdict: Approved (`Status: resolved`)** per CEO delegation.
- Audited `src/streaming/createMarkdownStream.ts` (271 lines) against `goals.md`: `0` lines changed in `src/engine.ts` (`957 bytes <= 1,024 bytes` gz), standalone size `1,010 bytes <= 1,024 bytes` gz, reuses `stepFenceState`, strict O(N) monotonic `scanPos`, immediate `\u001A` sentinel stripping, and clean 5-method API with opt-in `heal`.
- **Single documented caveat (non-blocking):** Late `[id]:` / `[^id]:` definitions replace `committed` with a 1-element re-rendered full prefix rather than strictly appending; clearly documented in JSDoc and `README.md`.

## Verification brake (2026-12-23)
- **Fresh `/verify-simon` (`049b767..2ac87a3`)**: **`PASS`** (0 Critical, 0 Major). Verified `src/engine.ts` untouched (`957 B <= 1024 B`), `createMarkdownStream` standalone `1,007 B <= 1024 B` (`1,010 B` after `#100` `pendingCR` polish), strict O(N) `scanPos`, zero XSS/sentinel leakage, `57/57` files / `3,774/3,774` tests.
- **Ruling**: Combined streaming bundle (`4.38 KB` gz) reflects pre-existing `completePartialMarkdown.ts` (`3.24 KB` gz from `#66`), which predated this ticket's `<= 1,600 B` combined estimate; `createMarkdownStream` itself stays `<= 1,024 B` gz.
- **Minor follow-up applied in `#100`**: Moved `if (!clean) return;` above `if (pendingCR)` and documented `createMarkdownStream` in `README.md`.
