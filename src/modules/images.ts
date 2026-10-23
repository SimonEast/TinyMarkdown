import type { Plugin } from '../types';
import { escapeAttr, isSafeUrl } from '../utils';

/**
 * Matches markdown image syntax `![alt](url "title")` or `![alt](url 'title')`.
 *
 * Subpattern breakdown:
 * - !\[([^\]]*)\]: Matches `![` followed by optional alt text `([^\]]*)` up to `]`.
 * - \(\s*: Matches opening parenthesis and optional leading whitespace.
 * - ((?:\([^\s)]*\)|[^\s)'"])+): Matches URL destination, supporting balanced single-level parens.
 * - (?:\s+(?:"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)'))?: Optional title wrapped in "..." or '...'.
 * - \s*\): Matches optional trailing whitespace and closing parenthesis.
 */
const IMAGE_REGEX =
  /!\[([^\]]*)\]\(\s*((?:\([^\s)]*\)|[^\s)'"])+)(?:\s+(?:"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)'))?\s*\)/g;

/**
 * Images plugin module.
 * Converts `![alt](url)` and `![alt](url "title")` into `<img src="url" alt="alt" />`.
 * Enforces protocol allowlist: if url scheme is dangerous, renders alt text as plain text.
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, images } from 'tinymarkdown';
 * const md = tinyMarkdown(images);
 * md('![Cat](cat.png "Cute Cat")').html();
 * // '<p><img src="cat.png" alt="Cat" title="Cute Cat" /></p>'
 * ```
 */
export const images: Plugin = [
  {
    phase: 'inline',
    priority: 65,
    transform: (text) =>
      text.replace(IMAGE_REGEX, (_, alt, url, titleDouble, titleSingle) => {
        if (!isSafeUrl(url)) return alt;
        const rawTitle = titleDouble ?? titleSingle;
        const titleAttr = rawTitle
          ? ` title="${escapeAttr(rawTitle.replace(/\\(["'])/g, '$1'))}"`
          : '';
        return `<img src="${escapeAttr(url)}" alt="${escapeAttr(alt)}"${titleAttr} />`;
      }),
  },
];
