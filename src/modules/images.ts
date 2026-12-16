import type { Plugin } from '../types';
import { extractPlainAlt, replaceInlineLinks } from '../internal/inlineLinkParser';

/**
 * Images plugin module.
 * Converts `![alt](url)` and `![alt](url "title")` into `<img src="url" alt="alt" />`.
 * Supports `<angle-bracket>` destinations, balanced nested parentheses in URLs,
 * escaped punctuation, empty destinations (`![]()`), single-level nested brackets
 * in alt text (`![alt [foo]](/img.png)`), and CommonMark §6.4 plain-text `alt`
 * extraction (stripping inner emphasis, inline code, links, images, and HTML tags).
 * Enforces protocol allowlist: if url scheme is dangerous (including escaped schemes),
 * renders alt text as plain text.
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
    transform: (text, context) =>
      replaceInlineLinks(text, context, true, (alt, safeUrl, titleAttr, safe) => {
        if (!safe) return alt;
        const safeAlt = extractPlainAlt(alt, context);
        return `<img src="${safeUrl}" alt="${safeAlt}"${titleAttr} />`;
      }),
  },
];
