import type { Plugin } from '../types';
import { escapeHtml } from '../utils';

/**
 * Matches inline code spans surrounded by exact-length opening and closing backtick runs.
 * Boundary lookarounds prevent opening runs from backtracking into shorter lengths and
 * prevent shorter closing delimiters from matching partway through a longer backtick run
 * (CommonMark §6.1).
 *
 * Subpattern breakdown:
 * - (?<!`): Negative lookbehind ensuring the opening run starts at the beginning of a backtick sequence.
 * - (`+): Captures the full opening delimiter of one or more backticks.
 * - (?!`): Negative lookahead ensuring the opening run is not truncated by backtracking.
 * - ([\s\S]+?): Non-greedy match of non-empty inner code content.
 * - (?<!`)\1(?!`): Matches a closing backtick run of the exact same length, bounded on both sides.
 */
const INLINE_CODE_REGEX = /(?<!`)(`+)(?!`)([\s\S]+?)(?<!`)\1(?!`)/g;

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
        const escaped = escapeHtml(content);
        return context.stash(`<code>${escaped}</code>`);
      });
    },
  },
];
