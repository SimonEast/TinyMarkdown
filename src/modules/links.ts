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
 * - Balanced nested brackets in link text (`[array[0]](/docs)`) and innermost-first resolution for nested links (`[foo [bar](/a)](/b)` → `[foo <a href="/a">bar</a>](/b)`)
 * - Escaped punctuation in URLs/titles
 *
 * **Not supported:**
 * - Reference-style links (`[text][id]`, `[id][]`, `[id]`) → use `referenceLinks`
 * - Bare URL or email autolinks (`https://example.com`, `<https://example.com>`, `user@example.com`) → use `autolink`
 * - Inline images (`![alt](url)`) → use `images`
 * - Nested `<a>` inside `<a>` (per CommonMark §6.3, the innermost link wins)
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, links } from 'tinymkdown';
 * const md = tinyMarkdown(links);
 * md('[Google](https://google.com)').html();
 * // '<p><a href="https://google.com">Google</a></p>'
 * ```
 */
export const links: Plugin = [
  {
    id: 'links',
    phase: 'inline',
    priority: 68,
    transform: (text, context) =>
      replaceInlineLinks(text, context, false, (label, safeUrl, titleAttr, safe) => {
        if (!safe) return label;
        return `<a href="${safeUrl}"${titleAttr}>${label}</a>`;
      }),
  },
];
