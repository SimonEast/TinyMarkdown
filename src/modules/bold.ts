import type { Plugin } from '../types';

/**
 * Matches triple or double asterisks/underscores for bold and bold-italic.
 * Uses word-boundary checks (\b) on underscore delimiters to avoid false bolding
 * in code identifiers (e.g. `foo__bar__baz`).
 * Strict negated character classes prevent catastrophic backtracking (ReDoS safe).
 *
 * Subpattern breakdown:
 * - TRIPLE_ASTERISK_REGEX:
 *   - \*\*\*: Matches 3 opening asterisks.
 *   - ([^*]+?): Non-greedy capture of inner content without asterisks.
 *   - \*\*\*: Matches 3 closing asterisks.
 * - TRIPLE_UNDERSCORE_REGEX:
 *   - \b___: Matches 3 opening underscores preceded by word boundary.
 *   - ([^_]+?): Non-greedy capture of inner content without underscores.
 *   - ___\b: Matches 3 closing underscores followed by word boundary.
 * - DOUBLE_ASTERISK_REGEX:
 *   - \*\*: Matches 2 opening asterisks.
 *   - ([^*]+?): Non-greedy capture of inner content without asterisks.
 *   - \*\*: Matches 2 closing asterisks.
 * - DOUBLE_UNDERSCORE_REGEX:
 *   - \b__: Matches 2 opening underscores preceded by word boundary.
 *   - ([^_]+?): Non-greedy capture of inner content without underscores.
 *   - __\b: Matches 2 closing underscores followed by word boundary.
 */
const TRIPLE_ASTERISK_REGEX = /\*\*\*([^*]+?)\*\*\*/g;
const TRIPLE_UNDERSCORE_REGEX = /\b___([^_]+?)___\b/g;
const DOUBLE_ASTERISK_REGEX = /\*\*((?:[^*]|\*(?!\*))+?)\*\*/g;
const DOUBLE_UNDERSCORE_REGEX = /\b__((?:[^_]|_(?!_))+?)__\b/g;

/**
 * Bold text plugin module.
 * Converts `**text**` and `__text__` into `<strong>text</strong>`, and
 * handles `***text***` / `___text___` as `<strong><em>text</em></strong>`.
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, bold } from 'tinymarkdown';
 * const md = tinyMarkdown(bold);
 * md('This is **bold**').html(); // '<p>This is <strong>bold</strong></p>'
 * ```
 */
export const bold: Plugin = [
  {
    phase: 'inline',
    priority: 70,
    transform: (text) =>
      text
        .replace(TRIPLE_ASTERISK_REGEX, '<strong><em>$1</em></strong>')
        .replace(TRIPLE_UNDERSCORE_REGEX, '<strong><em>$1</em></strong>')
        .replace(DOUBLE_ASTERISK_REGEX, '<strong>$1</strong>')
        .replace(DOUBLE_UNDERSCORE_REGEX, '<strong>$1</strong>'),
  },
];
