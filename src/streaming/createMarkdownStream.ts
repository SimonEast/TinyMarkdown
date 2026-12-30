import type { ParserInstance } from '../types';
import { stepFenceState, type FenceState } from './fenceState';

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

// Anchored, linear-time line patterns (zero nested quantifiers)
const DEF_LINE_RE = /^ {0,3}\[[^\]]+\]:/m;
const INDENT_LINE_RE = /^(?: {4}| {0,3}\t)/;
const LIST_MARKER_RE = /^[ \t]*(?:[-*+]|\d{1,9}[.)])(?:[ \t]|$)/m;
const CONT_INDENT_RE = /^(?: {2,}|\t)/;
const FOOTNOTE_DEF_RE = /^\[\^[^\]]+\]:/m;
const NON_BLANK_RE = /[^ \t]/;

function shouldDeferCommit(candidate: string, nextLine: string): boolean {
  // 1. Indented code block continuation (CommonMark §4.4)
  if (INDENT_LINE_RE.test(nextLine)) {
    const lastNl = candidate.lastIndexOf('\n', candidate.length - 2);
    if (
      INDENT_LINE_RE.test(candidate) ||
      INDENT_LINE_RE.test(lastNl === -1 ? candidate : candidate.slice(lastNl + 1))
    ) {
      return true;
    }
  }
  // 2. Loose list / multi-paragraph list item continuation
  if (
    LIST_MARKER_RE.test(candidate) &&
    (LIST_MARKER_RE.test(nextLine) || CONT_INDENT_RE.test(nextLine))
  ) {
    return true;
  }
  // 3. Footnote multi-paragraph continuation
  return FOOTNOTE_DEF_RE.test(candidate) && CONT_INDENT_RE.test(nextLine);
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
): MarkdownStream {
  const heal = options?.heal;

  let buffer = '';
  let pendingCR = false;
  let committedEnd = 0;
  let scanPos = 0;
  let fenceState: FenceState = { char: '', len: 0 };
  let pendingGapStart = -1;
  let pendingGapEnd = 0;
  let hasContent = false;
  let committed: string[] = [];
  let activeHtml = '';
  let activeDirty = false;
  let hasLateDefs = false;
  let needsReparse = false;
  let flushed = false;

  const setCommitted = (src: string): void => {
    const rendered = parser.render(src);
    committed = rendered ? [rendered] : [];
    needsReparse = false;
  };

  const commitCandidate = (line: string): void => {
    const candidate = buffer.slice(committedEnd, pendingGapStart);
    if (!shouldDeferCommit(candidate, line)) {
      if (hasLateDefs && DEF_LINE_RE.test(candidate)) {
        needsReparse = true;
      } else if (!needsReparse) {
        const rendered = parser.render(candidate);
        if (rendered) committed.push(rendered);
      }
      committedEnd = pendingGapEnd;
    }
    pendingGapStart = -1;
  };

  const ensureActive = (): void => {
    if (needsReparse) setCommitted(buffer.slice(0, committedEnd));
    if (!activeDirty) return;
    const tail = buffer.slice(committedEnd);
    activeHtml = tail.trim() ? parser.render(heal ? heal(tail) : tail) : '';
    activeDirty = false;
  };

  return {
    append(chunk: string): void {
      if (!chunk) return;
      // Step 1: Strip \u001A sentinels (SEC-02) and normalize split CRLF
      let clean = chunk.replace(/\u001A/g, '');
      if (!clean) return;
      if (pendingCR) {
        pendingCR = false;
        if (clean[0] === '\n') clean = clean.slice(1);
      }
      if (!clean) return;
      if (clean[clean.length - 1] === '\r') pendingCR = true;
      buffer += clean.replace(/\r\n?/g, '\n');
      activeDirty = true;
      flushed = false;

      // Step 2: Incrementally scan only complete '\n'-terminated lines (strictly O(N))
      while (scanPos < buffer.length) {
        const nlIdx = buffer.indexOf('\n', scanPos);
        if (nlIdx === -1) break;
        const lineStart = scanPos;
        const line = buffer.slice(lineStart, nlIdx);
        scanPos = nlIdx + 1;

        const wasInFence = fenceState.char !== '';
        stepFenceState(buffer, lineStart, nlIdx, fenceState);
        if (fenceState.char !== '') {
          // If a fence just opened after a blank-line gap, commit the preceding block first
          if (!wasInFence && pendingGapStart !== -1) commitCandidate(line);
          pendingGapStart = -1;
          hasContent = true;
          continue;
        }

        if (DEF_LINE_RE.test(line)) hasLateDefs = true;

        if (!NON_BLANK_RE.test(line)) {
          if (pendingGapStart === -1 && hasContent) pendingGapStart = lineStart;
          pendingGapEnd = nlIdx + 1;
          continue;
        }

        if (pendingGapStart !== -1) commitCandidate(line);
        hasContent = true;
      }
    },

    html(): string {
      ensureActive();
      if (!activeHtml) return committed.join('\n');
      return committed.length ? `${committed.join('\n')}\n${activeHtml}` : activeHtml;
    },

    blocks(): MarkdownStreamBlocks {
      ensureActive();
      return { committed: committed.slice(), active: activeHtml };
    },

    flush(): string {
      if (flushed) return committed.join('\n');
      if (!hasLateDefs && scanPos < buffer.length && DEF_LINE_RE.test(buffer.slice(scanPos))) {
        hasLateDefs = true;
      }
      if (hasLateDefs) {
        setCommitted(buffer);
      } else {
        const tail = buffer.slice(committedEnd);
        if (tail.trim()) {
          const rendered = parser.render(tail);
          if (rendered) committed.push(rendered);
        }
      }
      committedEnd = buffer.length;
      activeHtml = '';
      activeDirty = false;
      needsReparse = false;
      pendingGapStart = -1;
      hasContent = false;
      flushed = true;
      return committed.join('\n');
    },

    reset(): void {
      buffer = '';
      pendingCR = false;
      committedEnd = 0;
      scanPos = 0;
      fenceState = { char: '', len: 0 };
      pendingGapStart = -1;
      pendingGapEnd = 0;
      hasContent = false;
      committed = [];
      activeHtml = '';
      activeDirty = false;
      hasLateDefs = false;
      needsReparse = false;
      flushed = false;
    },
  };
}
