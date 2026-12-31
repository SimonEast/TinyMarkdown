import type { Plugin } from '../types';
import { extractPlainAlt, replaceInlineLinks } from '../internal/inlineLinkParser';

/**
 * Images plugin module.
 * Converts inline image syntax into `<img src="url" alt="alt" />`, enforcing URL
 * protocol allowlist validation (dangerous schemes render alt text as plain text)
 * and CommonMark §6.4 plain-text `alt` extraction.
 *
 * **Supported syntax:**
 * - Inline images with optional title: `![Cat](cat.png)`, `![Cat](cat.png "Cute Cat")`, `![Cat](cat.png 'Cute Cat')`
 * - Angle-bracket destinations (`![alt](<my image.png>)`), balanced nested parentheses in URLs (up to 32 levels), and empty destinations (`![]()`)
 * - Single-level nested brackets in alt text (`![alt [foo]](/img.png)`) and plain-text `alt` extraction (strips inner emphasis, code, links, and HTML tags)
 *
 * **Not supported:**
 * - Reference-style images (`![alt][id]`, `![id][]`, `![id]`) → use `referenceLinks`
 * - Parenthesized titles (`![alt](url (title))`), deeply nested brackets (`> 1` level) in alt text, or size/attribute extensions (`=100x200`, `{width=100}`)
 * - Inline links (`[text](url)`) → use `links`; raw HTML `<img>` tags → use `htmlWhitelist` or `htmlUnrestricted`
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, images } from 'tinymkdown';
 * const md = tinyMarkdown(images);
 * md('![Cat](cat.png "Cute Cat")').html();
 * // '<p><img src="cat.png" alt="Cat" title="Cute Cat" /></p>'
 * ```
 */
export const images: Plugin = [
  {
    id: 'images',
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
