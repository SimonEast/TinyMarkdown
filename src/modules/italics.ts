import type { Plugin } from '../types';

/**
 * Matches italic text surrounded by single asterisks (*text*) or single underscores (_text_).
 * Uses strict negated character classes to prevent catastrophic backtracking.
 *
 * Subpattern breakdown:
 * - \*: Matches opening delimiter.
 * - ([^*]+?): Matches inner text without raw asterisks.
 * - \*: Matches closing delimiter.
 */
const ITALIC_ASTERISK_REGEX = /\*([^*]+?)\*/g;
const ITALIC_UNDERSCORE_REGEX = /_([^_]+?)_/g;

/**
 * Italics text plugin module.
 * Converts `*text*` and `_text_` into `<em>text</em>`.
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, italics } from 'tinymarkdown';
 * const md = tinyMarkdown(italics);
 * md('This is *italic*').html(); // '<p>This is <em>italic</em></p>'
 * ```
 */
export const italics: Plugin = [
  {
    phase: 'inline',
    priority: 75,
    transform: (text) =>
      text
        .replace(ITALIC_ASTERISK_REGEX, '<em>$1</em>')
        .replace(ITALIC_UNDERSCORE_REGEX, '<em>$1</em>'),
  },
];
