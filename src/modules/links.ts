import type { Plugin } from '../types';
import { replaceInlineLinks } from '../internal/inlineLinkParser';

/**
 * Links plugin module.
 * Converts `[text](url)` and `[text](url "title")` into `<a href="url">text</a>`.
 * Supports `<angle-bracket>` destinations, balanced nested parentheses in URLs,
 * escaped punctuation, empty destinations (`[]()`), and single-level nested brackets
 * in link text (`[link [foo]](/uri)`).
 * Enforces protocol allowlist: dangerous schemes (`javascript:`, `data:`, etc.) are
 * stripped after resolving escaped sentinels, rendering only inner text as plain text.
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
    transform: (text, context) =>
      replaceInlineLinks(text, context, false, (label, safeUrl, titleAttr, safe) => {
        if (!safe) return label;
        return `<a href="${safeUrl}"${titleAttr}>${label}</a>`;
      }),
  },
];
