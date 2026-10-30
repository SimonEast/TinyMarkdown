import type { IRTuple, Plugin } from '../types';
import { escapeHtml } from '../utils';

/**
 * Matches the opening fence of a code block (3 or more backticks or tildes).
 *
 * Subpattern breakdown:
 * - ^[ \t]{0,3}: Allows 0 to 3 leading indentation spaces.
 * - (`{3,}|~{3,}): Captures 3 or more backticks or tildes.
 * - [ \t]*: Optional spaces between fence characters and language string.
 * - ([^\s`~]*): Captures optional language identifier.
 */
const OPEN_FENCE_REGEX = /^[ \t]{0,3}(`{3,}|~{3,})[ \t]*([^\s`~]*)/;

/**
 * Checks if a line matches a closing fence for the active open code block.
 *
 * Subpattern breakdown:
 * - ^[ \t]{0,3}: Allows 0 to 3 leading spaces.
 * - (`+|~+): Sequence of fence characters.
 * - [ \t]*$: Optional trailing whitespace until end of line.
 */
function isClosingFence(line: string, fenceChar: string, fenceLength: number): boolean {
  const match = line.match(/^[ \t]{0,3}(`+|~+)[ \t]*$/);
  if (!match) return false;
  const chars = match[1];
  return chars[0] === fenceChar && chars.length >= fenceLength;
}

/**
 * Fenced code blocks plugin module.
 * Converts fenced code blocks (` ``` ` or `~~~`) into `<pre><code>...</code></pre>`.
 * Extracts code blocks at priority 20, escaping HTML syntax and shielding code contents
 * from all subsequent block and inline phase hooks.
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, codeBlocks } from 'tinymarkdown';
 * const md = tinyMarkdown(codeBlocks);
 * md('```js\nconst x = 1;\n```').html();
 * // '<pre><code class="language-js">const x = 1;</code></pre>'
 * ```
 */
export const codeBlocks: Plugin = [
  {
    phase: 'block',
    priority: 20,
    transform: (blocks) => {
      const result: IRTuple[] = [];
      let inCodeBlock = false;
      let fenceChar = '';
      let fenceLength = 0;
      let codeLang = '';
      let codeLines: string[] = [];
      let currentP: string[] = [];

      const flushP = () => {
        if (currentP.length > 0) {
          result.push(['p', currentP.join('\n'), undefined]);
          currentP = [];
        }
      };

      const flushCode = () => {
        const safeLang = codeLang.replace(/[^a-zA-Z0-9_+#.-]/g, '');
        const classAttr = safeLang ? ` class="language-${safeLang}"` : '';
        const escaped = escapeHtml(codeLines.join('\n'));
        result.push(['pre', `<code${classAttr}>${escaped}</code>`, undefined, true]);
        inCodeBlock = false;
        codeLines = [];
        codeLang = '';
      };

      for (const [tag, content, attrs] of blocks) {
        if (tag !== 'p' || typeof content !== 'string') {
          if (inCodeBlock) flushCode();
          flushP();
          result.push([tag, content, attrs]);
          continue;
        }

        if (inCodeBlock) {
          // Preserve blank line separating blocks inside an open code block
          codeLines.push('');
        }

        const lines = content.split('\n');
        for (const line of lines) {
          if (inCodeBlock) {
            if (isClosingFence(line, fenceChar, fenceLength)) {
              flushCode();
            } else {
              codeLines.push(line);
            }
          } else {
            const match = line.match(OPEN_FENCE_REGEX);
            if (match) {
              flushP();
              inCodeBlock = true;
              fenceChar = match[1][0];
              fenceLength = match[1].length;
              codeLang = match[2];
              codeLines = [];
            } else {
              currentP.push(line);
            }
          }
        }
        flushP();
      }

      if (inCodeBlock) {
        flushCode();
      }

      return result;
    },
  },
];
