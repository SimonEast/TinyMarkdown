import type { Plugin } from '../types';

/**
 * Escapes raw HTML syntax characters in code content.
 *
 * @param str - Untrusted code text
 * @returns Escaped string
 */
function escapeCode(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Matches inline code spans surrounded by one or more backticks.
 *
 * Subpattern breakdown:
 * - (`+): Captures opening delimiter of one or more backticks.
 * - ([\s\S]*?): Non-greedy match of inner code content.
 * - \1: Matches the exact same number of closing backticks (delimiter matching).
 * - (?!`): Negative lookahead ensuring delimiter is not followed by more backticks.
 */
const INLINE_CODE_REGEX = /(`+)([\s\S]*?)\1(?!`)/g;

/**
 * Inline code plugin module.
 *
 * Shields backticked code spans from subsequent inline transformations
 * (bold, italics, links) by escaping HTML characters and stashing the
 * resulting `<code>...</code>` element via request-scoped sentinels.
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, inlineCode } from 'tinymarkdown';
 * const md = tinyMarkdown(inlineCode);
 * md('Use `const x = 1;`').html(); // '<p>Use <code>const x = 1;</code></p>'
 * ```
 */
export const inlineCode: Plugin = [
  {
    phase: 'inline',
    priority: 10, // Runs early (Phase 3) before Phase 4 base escaping
    transform: (text, context) => {
      return text.replace(INLINE_CODE_REGEX, (_match, _ticks, code) => {
        // Step 1: Normalize internal line breaks to spaces per CommonMark §6.1
        let content = code.replace(/\r?\n/g, ' ');

        // Step 2: Strip one leading and trailing space if padded and not whitespace-only
        if (
          content.length > 2 &&
          content.startsWith(' ') &&
          content.endsWith(' ') &&
          content.trim() !== ''
        ) {
          content = content.slice(1, -1);
        }

        // Step 3: Escape HTML characters and stash as a sentinel
        const escaped = escapeCode(content);
        return context.stash(`<code>${escaped}</code>`);
      });
    },
  },
];
