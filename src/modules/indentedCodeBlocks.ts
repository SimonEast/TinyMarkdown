import type { IRTuple, ParseContext, Plugin } from '../types';
import { escapeHtml } from '../utils';

/**
 * Matches a line indented by at least 4 columns (4 spaces, or 0–3 spaces followed by a tab).
 *
 * Subpattern breakdown:
 * - ^(?: {4}| {0,3}\t): Matches 4 leading spaces or 0–3 spaces followed by 1 tab (tab stop 4).
 * - (.*)$: Captures the remainder of the line, preserving internal indentation.
 */
const INDENT_LINE_REGEX = /^(?: {4}| {0,3}\t)(.*)$/;

/**
 * Matches a blank-line separator between blocks produced by Phase 1b partitioning (`/\n\s*\n/`).
 *
 * Subpattern breakdown:
 * - ^\n: Leading newline terminating the previous block.
 * - \s*: Zero or more whitespace characters (additional blank lines or whitespace-only lines).
 * - \n$: Trailing newline preceding the next block.
 */
const BLANK_GAP_REGEX = /^\n\s*\n$/;

/**
 * Strips up to 4 columns of indentation from a blank/whitespace gap line inside an indented code block.
 * Preserves extra spaces beyond 4 columns per CommonMark §4.4 (e.g. 6 spaces → 2 spaces).
 */
function stripCodeIndent(line: string): string {
  const match = line.match(INDENT_LINE_REGEX);
  return match ? match[1] : '';
}

/**
 * Transforms paragraph block tuples indented by 4 spaces or 1 tab into `pre` code block tuples.
 * Preserves trailing `\n`, recovers exact blank-line gaps from `context.raw`, strips leading and
 * trailing blank lines, and never interrupts an active paragraph (CommonMark §4.4).
 */
function parseIndentedCodeBlocks(blocks: IRTuple[], context?: ParseContext): IRTuple[] {
  const result: IRTuple[] = [];
  const raw = context?.raw;
  let rawPos = 0;
  let bqDepth = 0;
  let inCode = false;
  let codeLines: string[] = [];
  let currentP: string[] = [];

  const flushP = () => {
    if (currentP.length > 0) {
      result.push(['p', currentP.join('\n'), undefined]);
      currentP = [];
    }
  };

  const flushCode = () => {
    // Step 1: Trim leading and trailing blank lines per CommonMark §4.4
    while (codeLines.length > 0 && codeLines[0].trim() === '') {
      codeLines.shift();
    }
    while (codeLines.length > 0 && codeLines[codeLines.length - 1].trim() === '') {
      codeLines.pop();
    }
    // Step 2: Emit `<pre><code>...\n</code></pre>` with HTML escaping and trailing newline
    if (codeLines.length > 0) {
      result.push([
        'pre',
        `<code>${escapeHtml(codeLines.join('\n') + '\n')}</code>`,
        undefined,
        true,
      ]);
    }
    inCode = false;
    codeLines = [];
  };

  for (const block of blocks) {
    const [tag, content] = block;
    if (tag === 'blockquote' && content === undefined) bqDepth++;
    else if (tag === '/blockquote' && bqDepth > 0) bqDepth--;

    if (tag !== 'p' || typeof content !== 'string') {
      if (inCode) flushCode();
      flushP();
      result.push(block);
      continue;
    }

    const lines = content.split('\n');
    const startsIndented = INDENT_LINE_REGEX.test(lines[0]);

    if (!inCode && !startsIndented) {
      // Fast path: block starts as a paragraph; indented lines cannot interrupt an active paragraph
      if (lines.length > 1 && lines.some((l, i) => i > 0 && INDENT_LINE_REGEX.test(l))) {
        // CommonMark §4.4 (#113): strip leading spaces/tabs on indented paragraph continuation lines
        result.push([
          'p',
          lines.map((l, i) => (i > 0 && INDENT_LINE_REGEX.test(l) ? l.replace(/^[ \t]+/, '') : l)).join('\n'),
          undefined,
        ]);
      } else {
        result.push(block);
      }
      continue;
    }

    // Step 1: Recover exact blank/whitespace-only gap lines between consecutive blocks from normalized input.
    // Only executed when `inCode || startsIndented` and outside blockquotes so stripped `>` blocks
    // cannot trigger an O(N^2) `raw.indexOf` miss storm (RT-06).
    let gapLines: string[] = [''];
    if (raw !== undefined && bqDepth === 0) {
      const idx = raw.indexOf(content, rawPos);
      if (idx !== -1) {
        if (inCode && idx > rawPos) {
          const gap = raw.slice(rawPos, idx);
          if (BLANK_GAP_REGEX.test(gap)) {
            gapLines = gap.slice(1, -1).split('\n');
          }
        }
        rawPos = idx + content.length;
      }
    }

    if (inCode && startsIndented) {
      // Preserve blank/whitespace lines (with 4-column dedent) separating consecutive indented chunks
      codeLines.push(...gapLines.map(stripCodeIndent));
    }

    // Step 2: Scan lines within the block
    for (const line of lines) {
      const match = line.match(INDENT_LINE_REGEX);
      if (match && currentP.length === 0) {
        inCode = true;
        codeLines.push(match[1]);
      } else if (inCode && line.trim() === '') {
        // Blank line within an active indented code block
        codeLines.push('');
      } else {
        if (inCode) flushCode();
        currentP.push(match ? line.replace(/^[ \t]+/, '') : line);
      }
    }

    flushP();
  }

  if (inCode) flushCode();

  return result;
}

/**
 * Indented code blocks plugin module.
 * Converts lines indented by 4 spaces (or 0–3 spaces + 1 tab) into `<pre><code>...\n</code></pre>`.
 * Runs at priority 55 (after `lists` at priority 50) to prevent conflict with indented list continuation lines.
 *
 * **Supported syntax:**
 * - 4-space or tab-indented code blocks (CommonMark §4.4): `    const a = 1;`, `\tconst a = 1;`
 * - Preserves internal indentation beyond 4 columns, trailing spaces on code lines, and trailing `\n`
 * - Merges consecutive indented chunks separated by one or more blank/whitespace-only lines
 * - Strips leading and trailing blank lines around indented code blocks
 * - Escapes raw HTML (`<script>`, `&`, `<`, `>`) and shields Markdown formatting inside code blocks
 * - Never interrupts an active paragraph (`Foo\n    bar` remains a single paragraph)
 *
 * **Not supported:**
 * - Fenced code blocks (` ``` ` / `~~~`) with language classes → use `codeBlocks`
 * - Inline backtick code spans (`` `code` ``) → use `inlineCode`
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, indentedCodeBlocks } from 'tinymarkdown';
 * const md = tinyMarkdown(indentedCodeBlocks);
 * md('    const a = 1;').html();
 * // '<pre><code>const a = 1;\n</code></pre>'
 * ```
 */
export const indentedCodeBlocks: Plugin = [
  {
    phase: 'block',
    priority: 55,
    transform: parseIndentedCodeBlocks,
  },
];
