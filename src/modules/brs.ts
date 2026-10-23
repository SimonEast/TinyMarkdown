import type { Plugin } from '../types';

/**
 * Matches two or more trailing spaces or a trailing backslash before a newline.
 *
 * Subpattern breakdown:
 * - (?: {2,}|\\): Matches two or more spaces or a single backslash at line end.
 * - \n: Matches the line break.
 */
const BR_REGEX = /(?: {2,}|\\)\n/g;

/**
 * Line breaks plugin module.
 * Converts two trailing spaces or a trailing backslash before a newline into `<br>\n`.
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, brs } from 'tinymarkdown';
 * const md = tinyMarkdown(brs);
 * md('First line  \nSecond line').html(); // '<p>First line<br>\nSecond line</p>'
 * ```
 */
export const brs: Plugin = [
  {
    phase: 'inline',
    priority: 90,
    transform: (text) => text.replace(BR_REGEX, '<br>\n'),
  },
];
