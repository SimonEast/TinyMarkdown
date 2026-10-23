import type { Plugin } from '../types';

/**
 * Matches italic text surrounded by single asterisks (*text*) or single underscores (_text_).
 * Uses word-boundary checks (\b) on underscore delimiters to prevent intraword underscore
 * formatting (e.g. keeping `foo_bar_baz` un-italicized in code identifiers).
 * Strict negated character classes prevent catastrophic backtracking.
 *
 * Subpattern breakdown:
 * - ITALIC_ASTERISK_REGEX:
 *   - \*: Matches opening delimiter.
 *   - ([^*]+?): Matches inner text without raw asterisks.
 *   - \*: Matches closing delimiter.
 * - ITALIC_UNDERSCORE_REGEX:
 *   - \b_: Matches opening underscore preceded by a word boundary.
 *   - ([^_]+?): Matches inner text without raw underscores.
 *   - _\b: Matches closing underscore followed by a word boundary.
 */
const ITALIC_ASTERISK_REGEX = /\*([^*]+?)\*/g;
const ITALIC_UNDERSCORE_REGEX = /\b_([^_]+?)_\b/g;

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
