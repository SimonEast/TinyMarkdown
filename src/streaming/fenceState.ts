/**
 * Internal fenced code block state scanner shared across streaming utilities.
 * Runs in strictly linear O(N) time with zero regex backtracking.
 */

export interface OpenFence {
  /** Fence delimiter character (`'`'` or `'~'`). */
  char: '`' | '~';
  /** Opening fence run length (`>= 3`). */
  len: number;
}

/**
 * Skips optional CommonMark blockquote prefixes (`>`) and up to 3 leading spaces
 * starting at `pos` on a single line `[pos, end)`.
 */
export function skipBlockquoteAndIndent(markdown: string, pos: number, end: number): number {
  let i = pos;
  while (i < end) {
    let spaces = 0;
    while (i < end && markdown[i] === ' ' && spaces < 3) {
      i++;
      spaces++;
    }
    if (i < end && markdown[i] === '>') {
      i++;
      if (i < end && markdown[i] === ' ') i++;
    } else {
      break;
    }
  }
  return i;
}

export interface FenceState {
  /** Active fence delimiter character, or `''` when outside a fence. */
  char: '`' | '~' | '';
  /** Opening fence run length (`>= 3`), or `0` when outside a fence. */
  len: number;
}

/**
 * Advances a mutable {@link FenceState} across a single line `[pos, end)`
 * (excluding any trailing `\r` or `\n`).
 */
export function stepFenceState(
  markdown: string,
  pos: number,
  end: number,
  state: FenceState
): void {
  // Step 1: Skip optional blockquote prefixes (`>`) and up to 3 leading spaces
  const i = skipBlockquoteAndIndent(markdown, pos, end);
  if (i >= end) return;

  // Step 2: Match a fence opener or a valid closing fence of at least `state.len`
  const ch = markdown[i];
  if (!state.char) {
    if (ch !== '`' && ch !== '~') return;
    let run = 0;
    while (i + run < end && markdown[i + run] === ch) run++;
    if (run < 3) return;
    // CommonMark §4.5: backtick fence info strings cannot contain backticks
    if (ch === '`') {
      for (let j = i + run; j < end; j++) {
        if (markdown[j] === '`') return;
      }
    }
    state.char = ch;
    state.len = run;
  } else if (ch === state.char) {
    let run = 0;
    while (i + run < end && markdown[i + run] === ch) run++;
    if (run < state.len) return;
    for (let j = i + run; j < end; j++) {
      if (markdown[j] !== ' ' && markdown[j] !== '\t') return;
    }
    state.char = '';
    state.len = 0;
  }
}

/**
 * Returns the active {@link OpenFence} descriptor if `markdown` ends inside an
 * unclosed CommonMark fenced code block (```` ``` ```` or `~~~`, including fences
 * nested inside blockquotes), or `null` when no code fence is open.
 *
 * @param markdown - Raw Markdown source to inspect
 * @returns Active open fence info, or `null` when outside fenced code blocks
 */
export function getOpenFence(markdown: string): OpenFence | null {
  const state: FenceState = { char: '', len: 0 };
  let pos = 0;
  const len = markdown.length;

  while (pos < len) {
    let lineEnd = markdown.indexOf('\n', pos);
    if (lineEnd === -1) lineEnd = len;
    const end = lineEnd > pos && markdown[lineEnd - 1] === '\r' ? lineEnd - 1 : lineEnd;
    stepFenceState(markdown, pos, end, state);
    pos = lineEnd + 1;
  }

  return state.char ? { char: state.char, len: state.len } : null;
}

/**
 * Returns `true` if `markdown` ends inside an unclosed CommonMark fenced code
 * block (```` ``` ```` or `~~~`, including fences nested inside blockquotes).
 *
 * @param markdown - Raw Markdown source to inspect
 * @returns `true` when an opening code fence has not yet been closed
 */
export function isFenceOpen(markdown: string): boolean {
  return getOpenFence(markdown) !== null;
}
