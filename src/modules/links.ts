import type { Plugin } from '../types';
import { replaceInlineLinks } from '../internal/inlineLinkParser';

/**
 * Links plugin module.
 * Converts inline link syntax into `<a href="url">text</a>`, enforcing URL protocol
 * allowlist validation (dangerous schemes such as `javascript:` or `data:` are
 * neutralized to plain label text after resolving escaped sentinels).
 *
 * **Supported syntax:**
 * - Inline links with optional title: `[Google](https://google.com)`, `[Google](https://google.com "Search")`, `[Google](https://google.com 'Search')`
 * - Angle-bracket destinations (`[link](<https://example.com/a b>)`), balanced nested parentheses in bare URLs (up to 32 levels), and empty destinations (`[]()`, `[link]()`)
 * - Single-level nested brackets in link text (`[link [foo]](/uri)`) and escaped punctuation in URLs/titles
 *
 * **Not supported:**
 * - Reference-style links (`[text][id]`, `[id][]`, `[id]`) → use `referenceLinks`
 * - Bare URL or email autolinks (`https://example.com`, `<https://example.com>`, `user@example.com`) → use `autolink`
 * - Inline images (`![alt](url)`) → use `images`
 * - Parenthesized titles (`[text](url (title))`) or deeply nested brackets (`> 1` level) inside link text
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
