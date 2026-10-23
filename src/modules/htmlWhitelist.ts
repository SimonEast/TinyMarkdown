import type { Plugin } from '../types';
import { escapeAttr, isSafeUrl } from '../utils';

/**
 * Options configuration for the htmlWhitelist plugin.
 */
export interface HtmlWhitelistOptions {
  /** List of permitted HTML tag names (e.g. ['kbd', 'b', 'details']) */
  tags?: string[];
  /** List of permitted HTML attribute names (e.g. ['class', 'title', 'open']) */
  attributes?: string[];
}

/** Default safe semantic HTML tags allowed when no custom tags are specified */
const DEFAULT_TAGS = [
  'b',
  'i',
  'strong',
  'em',
  'kbd',
  'br',
  'details',
  'summary',
  'mark',
  'sub',
  'sup',
  'del',
  'ins',
  'table',
  'tbody',
  'tr',
  'th',
  'td',
  'thead',
  'tfoot',
  'caption',
  'colgroup',
  'col',
  'hr',
  'img',
  'a',
  'video',
  'source',
  'p',
  'div',
  'span',
  'ul',
  'ol',
  'li',
  'blockquote',
  'pre',
  'code',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  
  // KEEP THESE OFF - NOT SAFE BY DEFAULT:
  // User can explicitly allow these if needed
  // iframe, svg, object, embed, script, style, link, meta
];

/** Default safe HTML attributes allowed when no custom attributes are specified */
const DEFAULT_ATTRIBUTES = ['class', 'title', 'open', 'id', 'target'];

/**
 * Matches an opening, closing, or self-closing HTML tag.
 *
 * Subpattern breakdown:
 * - <(\/)?: Matches opening `<` and captures optional `/` for closing tags.
 * - ([a-zA-Z0-9-]+): Captures HTML tag name.
 * - ((?:\s+[^>]*)?): Captures raw attribute string before closing delimiter.
 * - \s*(\/)?>: Captures optional self-closing `/` and closing `>`.
 */
const HTML_TAG_REGEX = /<(\/)?([a-zA-Z0-9-]+)((?:\s+[^>]*)?)\s*(\/)?>/g;

/**
 * Matches individual key="value" or boolean attributes within an HTML tag.
 *
 * Subpattern breakdown:
 * - ([a-zA-Z0-9_-]+): Captures attribute name.
 * - (?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?: Optional attribute value
 *   enclosed in double quotes, single quotes, or unquoted.
 */
const ATTR_REGEX =
  /([a-zA-Z0-9_-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

/**
 * HTML Whitelist plugin module.
 * Stashes permitted HTML tags and validated safe attributes via sentinels during Phase 3,
 * allowing Phase 4 (Base Escaping) to automatically neutralize all disallowed tags (`<script>`, `<iframe>`)
 * into escaped text.
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, htmlWhitelist } from 'tinymarkdown';
 * const md = tinyMarkdown(htmlWhitelist({ tags: ['kbd'], attributes: ['class'] }));
 * md('<kbd class="btn">Ctrl</kbd> <script>alert(1)</script>').html();
 * // '<p><kbd class="btn">Ctrl</kbd> &lt;script&gt;alert(1)&lt;/script&gt;</p>'
 * ```
 */
export function htmlWhitelist(options: HtmlWhitelistOptions = {}): Plugin {
  const allowedTags = new Set(
    (options.tags ?? DEFAULT_TAGS).map((t) => t.toLowerCase())
  );
  const allowedAttrs = new Set(
    (options.attributes ?? DEFAULT_ATTRIBUTES).map((a) => a.toLowerCase())
  );

  return [
    {
      phase: 'inline',
      priority: 15,
      transform: (text, context) =>
        text.replace(
          HTML_TAG_REGEX,
          (fullMatch, isClosing, rawTagName, rawAttrs, isSelfClosing) => {
            const tagName = rawTagName.toLowerCase();
            if (!allowedTags.has(tagName)) {
              return fullMatch; // Disallowed tag: leave for Phase 4 base escaping
            }

            if (isClosing) {
              return context.stash(`</${tagName}>`);
            }

            // Parse and sanitize attributes
            const safeAttrs: string[] = [];
            let attrMatch: RegExpExecArray | null;
            ATTR_REGEX.lastIndex = 0;

            while ((attrMatch = ATTR_REGEX.exec(rawAttrs)) !== null) {
              const attrName = attrMatch[1].toLowerCase();
              // Strictly reject dangerous event handlers (on*) and inline styles
              if (attrName.startsWith('on') || attrName === 'style') {
                continue;
              }
              if (!allowedAttrs.has(attrName)) {
                continue;
              }

              const attrValue = attrMatch[2] ?? attrMatch[3] ?? attrMatch[4];
              if (attrValue !== undefined) {
                // If URL attribute (href or src), enforce safe protocol allowlist
                if (
                  (attrName === 'href' || attrName === 'src') &&
                  !isSafeUrl(attrValue)
                ) {
                  continue;
                }
                safeAttrs.push(`${attrName}="${escapeAttr(attrValue)}"`);
              } else {
                safeAttrs.push(attrName);
              }
            }

            const attrStr = safeAttrs.length > 0 ? ' ' + safeAttrs.join(' ') : '';
            const closeSuffix = isSelfClosing ? ' />' : '>';
            return context.stash(`<${tagName}${attrStr}${closeSuffix}`);
          }
        ),
    },
  ];
}
