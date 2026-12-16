import type { Plugin } from '../types';
import { escapeAttr, formatTitleAttr, isSafeUrl } from '../utils';

/**
 * Matches markdown link syntax `[text](url "title")` or `[text](url 'title')`.
 *
 * Subpattern breakdown:
 * - (?<!\!): Negative lookbehind ensuring bracket is not preceded by `!` (not an image).
 * - \[((?:\\.|[^\]\\])*)\]: Matches `[` followed by link text (escaped chars or non-`]`/non-`\`, mutually exclusive to prevent ReDoS) up to `]`.
 * - \(\s*: Matches opening parenthesis and optional leading whitespace.
 * - ((?:\([^\s)]*\)|[^\s)'"])+): Matches URL destination, supporting balanced single-level parens.
 * - (?:\s+(?:"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)'))?: Optional title wrapped in "..." or '...'.
 * - \s*\): Matches optional trailing whitespace and closing parenthesis.
 */
const LINK_REGEX =
  /(?<!\!)\[((?:\\.|[^\]\\])*)\]\(\s*((?:\([^\s)]*\)|[^\s)'"])+)(?:\s+(?:"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)'))?\s*\)/g;

/**
 * Links plugin module.
 * Converts `[text](url)` and `[text](url "title")` into `<a href="url">text</a>`.
 * Enforces protocol allowlist: dangerous schemes (javascript:, data:, etc.) are stripped,
 * rendering only inner text as plain text.
 * Supports escaped brackets (`\[`, `\]`) within link text.
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, links } from 'tinymarkdown';
 * const md = tinyMarkdown(links);
 * md('[Google](https://google.com)').html();
 * // '<p><a href="https://google.com">Google</a></p>'
 * ```
 */
export const links: Plugin = [
  {
    phase: 'inline',
    priority: 68,
    transform: (text) =>
      text.replace(LINK_REGEX, (_, linkText, url, titleDouble, titleSingle) => {
        const displayText = linkText.replace(/\\([\[\]])/g, '$1');
        if (!isSafeUrl(url)) return displayText;
        const titleAttr = formatTitleAttr(titleDouble ?? titleSingle);
        return `<a href="${escapeAttr(url)}"${titleAttr}>${displayText}</a>`;
      }),
  },
];
