import type { IRTuple, Plugin } from '../types';
import { escapeHtml } from '../utils';

/**
 * Matches a line indented by at least 4 spaces or 1 tab character.
 *
 * Subpattern breakdown:
 * - ^(?: {4}|\t): Matches 4 leading spaces or 1 leading tab character.
 * - (.*)$: Captures the remainder of the line, preserving internal indentation.
 */
const INDENT_LINE_REGEX = /^(?: {4}|\t)(.*)$/;

/**
 * Transforms paragraph block tuples indented by 4 spaces or 1 tab into `pre` code block tuples.
 */
function parseIndentedCodeBlocks(blocks: IRTuple[]): IRTuple[] {
  const result: IRTuple[] = [];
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
    if (codeLines.length > 0) {
      // Trim trailing blank lines per CommonMark specification
      while (codeLines.length > 0 && codeLines[codeLines.length - 1] === '') {
        codeLines.pop();
      }
      result.push([
        'pre',
        `<code>${escapeHtml(codeLines.join('\n'))}</code>`,
        undefined,
        true,
      ]);
      inCode = false;
      codeLines = [];
    }
  };

  for (const [tag, content, attrs] of blocks) {
    if (tag !== 'p' || typeof content !== 'string') {
      if (inCode) flushCode();
      flushP();
      result.push([tag, content, attrs]);
      continue;
    }

    const lines = content.split('\n');
    const hasIndent = lines.some((l) => INDENT_LINE_REGEX.test(l));

    if (!hasIndent && !inCode) {
      flushP();
      result.push([tag, content, attrs]);
      continue;
    }

    if (inCode && hasIndent) {
      // Preserve blank line separating consecutive indented blocks
      codeLines.push('');
    }

    for (const line of lines) {
      const match = line.match(INDENT_LINE_REGEX);
      if (match) {
        flushP();
        inCode = true;
        codeLines.push(match[1]);
      } else if (inCode && line.trim() === '') {
        // Blank line within an active indented code block
        codeLines.push('');
      } else {
        if (inCode) flushCode();
        currentP.push(line);
      }
    }

    flushP();
  }

  if (inCode) flushCode();

  return result;
}

/**
 * Indented code blocks plugin module.
 * Converts lines indented by 4 spaces or 1 tab into `<pre><code>...</code></pre>`.
 * Runs at priority 55 (after lists at priority 50) to prevent conflict with indented list continuation lines.
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, indentedCodeBlocks } from 'tinymarkdown';
 * const md = tinyMarkdown(indentedCodeBlocks);
 * md('    const a = 1;').html();
 * // '<pre><code>const a = 1;</code></pre>'
 * ```
 */
export const indentedCodeBlocks: Plugin = [
  {
    phase: 'block',
    priority: 55,
    transform: parseIndentedCodeBlocks,
  },
];
