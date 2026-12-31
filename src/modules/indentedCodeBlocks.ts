import type { IRTuple, ParseContext, Plugin } from '../types';
import { escapeHtml, recoverRawGap } from '../utils';

/**
 * Matches a line indented by at least 4 columns (4 spaces, or 0–3 spaces followed by a tab).
 */
const INDENT_LINE_REGEX = /^(?: {4}| {0,3}\t)(.*)$/;
const INDENT_START_REGEX = /^(?: {4}| {0,3}\t)/;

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
      result.push(['p', currentP.join('\n')]);
      currentP = [];
    }
  };

  const flushCode = () => {
    let s = 0;
    let e = codeLines.length;
    while (s < e && !codeLines[s].trim()) s++;
    while (e > s && !codeLines[e - 1].trim()) e--;
    if (e > s) {
      result.push([
        'pre',
        `<code>${escapeHtml(codeLines.slice(s, e).join('\n') + '\n')}</code>`,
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

    const startsIndented = INDENT_START_REGEX.test(content);
    if (!inCode && !startsIndented) {
      // Fast path: block starts as a paragraph; strip leading spaces/tabs on indented continuation lines (#113)
      const cleaned = content.includes('\n')
        ? content.replace(/\n(?: {4}| {0,3}\t)[ \t]*/g, '\n')
        : content;
      result.push(cleaned === content ? block : ['p', cleaned]);
      continue;
    }

    // Step 1: Recover exact blank/whitespace-only gap lines outside blockquotes (RT-06)
    let gapLines: string[];
    [gapLines, rawPos] = recoverRawGap(bqDepth === 0 ? raw : undefined, content, rawPos, inCode);

    if (inCode && startsIndented) {
      codeLines.push(...gapLines.map((l) => l.match(INDENT_LINE_REGEX)?.[1] ?? ''));
    }

    // Step 2: Scan lines within the block
    for (const line of content.split('\n')) {
      const match = line.match(INDENT_LINE_REGEX);
      if (match && currentP.length === 0) {
        inCode = true;
        codeLines.push(match[1]);
      } else if (inCode && !line.trim()) {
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
 * import { tinyMarkdown, indentedCodeBlocks } from 'tinymkdown';
 * const md = tinyMarkdown(indentedCodeBlocks);
 * md('    const a = 1;').html();
 * // '<pre><code>const a = 1;\n</code></pre>'
 * ```
 */
export const indentedCodeBlocks: Plugin = [
  {
    id: 'indentedCodeBlocks',
    phase: 'block',
    priority: 55,
    transform: parseIndentedCodeBlocks,
  },
];
