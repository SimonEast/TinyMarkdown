import type { Plugin } from '../types';
import { escapeAttr, isEscaped, isSafeUrl } from '../utils';

/**
 * Options configuration for the htmlWhitelist plugin.
 */
export interface HtmlWhitelistOptions {
  /**
   * List of permitted HTML tag names (e.g. `['kbd', 'b', 'details']`).
   * Defaults to 43 safe semantic formatting, layout, heading, list, table, and media tags
   * (excluding `<script>`, `<iframe>`, `<svg>`, `<style>`, `<object>`, `<embed>`, `<link>`, `<meta>`).
   */
  tags?: string[];
  /**
   * Globally permitted attributes allowed on any allowed tag
   * (default: `['class', 'title', 'id', 'dir', 'lang']`).
   */
  globalAttributes?: string[];
  /**
   * Backwards-compatible alias for `globalAttributes`.
   * @deprecated Use `globalAttributes` instead.
   */
  attributes?: string[];
  /**
   * Tag-specific permitted attributes map (e.g. `{ a: ['href', 'target'], img: ['src', 'alt'] }`).
   * Defaults to safe attribute allowlists for `a`, `img`, `details`, `ol`, `li`, `th`, `td`, `video`, `source`, `col`, and `colgroup`.
   */
  tagAttributes?: Record<string, string[]>;
}

/** Default safe semantic HTML tags allowed when no custom tags are specified */
const DEFAULT_TAGS = [
  // Formatting & Typography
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
  // Structure & Layout
  'p',
  'div',
  'span',
  'blockquote',
  'hr',
  'pre',
  'code',
  // Headings
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  // Lists
  'ul',
  'ol',
  'li',
  // Tables
  'table',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'th',
  'td',
  'caption',
  'colgroup',
  'col',
  // Links & Media
  'a',
  'img',
  'video',
  'source',

  // KEEP THESE OFF - NOT SAFE BY DEFAULT:
  // User can explicitly allow these if needed
  // iframe, svg, object, embed, script, style, link, meta
];

/** Default globally safe HTML attributes allowed on all whitelisted tags */
const DEFAULT_GLOBAL_ATTRIBUTES = ['class', 'title', 'id', 'dir', 'lang'];

/** Default tag-specific attributes permitted only on specific elements */
const DEFAULT_TAG_ATTRIBUTES: Record<string, string[]> = {
  a: ['href', 'target', 'title', 'rel'],
  img: ['src', 'alt', 'title', 'width', 'height'],
  details: ['open'],
  ol: ['start', 'reversed', 'type'],
  li: ['value'],
  th: ['align', 'colspan', 'rowspan', 'scope'],
  td: ['align', 'colspan', 'rowspan'],
  video: ['src', 'controls', 'poster', 'width', 'height', 'loop', 'muted'],
  source: ['src', 'type'],
  col: ['span', 'width'],
  colgroup: ['span', 'width'],
};

/**
 * Matches an opening, closing, or self-closing HTML tag.
 * Correctly accounts for quoted attribute values that may contain angle brackets (`>`),
 * while rejecting `\u001A` stash sentinels (from earlier Phase-3 plugins such as
 * `inlineCode`) so tags wrapping backtick spans cannot nest sentinels and leak `\u001A`.
 *
 * Subpattern breakdown:
 * - <(\/)?: Matches opening `<` and captures optional `/` for closing tags.
 * - ([a-zA-Z0-9-]+): Captures HTML tag name.
 * - ((?:\s+[a-zA-Z0-9_-]+(?:\s*=\s*(?:"[^"\u001A]*"|'[^'\u001A]*'|[^\s"'=<>`\u001A]+))?)*):
 *   Captures zero or more attributes (double-quoted, single-quoted, or unquoted),
 *   excluding `\u001A` sentinels to prevent nested-stash leaks (SEC-08).
 * - \s*(\/)?>: Captures optional self-closing `/` and closing `>`.
 */
const HTML_TAG_REGEX =
  /<(\/)?([a-zA-Z0-9-]+)((?:\s+[a-zA-Z0-9_-]+(?:\s*=\s*(?:"[^"\u001A]*"|'[^'\u001A]*'|[^\s"'=<>`\u001A]+))?)*)\s*(\/)?>/g;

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
 * Decodes numeric (decimal/hex, with optional semicolon) and URL-relevant named
 * HTML entities (`&colon;`, `&tab;`, `&newline;`) before URL scheme validation,
 * preventing entity-obfuscated protocol bypasses (e.g. `&#106;avascript:`, `javascript&colon;`).
 *
 * Subpattern breakdown:
 * - &: Leading ampersand.
 * - (?:#(x[0-9a-f]+|\d+)|(colon|tab|newline)): Hex (`x...`) or decimal codepoint, or named entity.
 * - ;?: Optional trailing semicolon (HTML5 permits omitted semicolons on numeric character refs).
 */
const decodeUrlEntities = (str: string): string =>
  str.replace(
    /&(?:#(x[0-9a-f]+|\d+)|(colon|tab|newline));?/gi,
    (_, num, named) =>
      named
        ? named.toLowerCase() === 'colon'
          ? ':'
          : ''
        : +('0' + num) < 65536
          ? String.fromCharCode(+('0' + num))
          : ''
  );

/**
 * HTML Whitelist plugin module.
 * Stashes permitted HTML tags and validated safe attributes via sentinels during Phase 3,
 * allowing Phase 4 (Base Escaping) to automatically neutralize all disallowed tags (`<script>`, `<iframe>`)
 * into escaped text.
 *
 * Differentiates between globally allowed attributes (`class`, `title`, `id`, `dir`, `lang`) and tag-specific
 * attributes (e.g. `href` on `<a>`, `src` on `<img>`), while enforcing strict safe URL protocol
 * validation (`https:`, `http:`, `mailto:`, `tel:`) on link and media destinations.
 *
 * **Supported syntax:**
 * - Opening, closing, and self-closing whitelisted tags: `<kbd>Ctrl</kbd>`, `<details open><summary>More</summary></details>`, `<br />`
 * - Double-quoted, single-quoted, unquoted, and boolean attributes permitted via `globalAttributes` / `tagAttributes`
 * - Safe URL validation (with entity decoding) on `href`, `src`, and `poster` attributes
 * - Custom allowlists via `htmlWhitelist({ tags, globalAttributes, tagAttributes })`
 *
 * **Not supported:**
 * - Unsafe tags by default (`<script>`, `<iframe>`, `<svg>`, `<style>`, `<object>`, `<embed>`, `<link>`, `<meta>`) — escaped as literal text
 * - Event-handler attributes (`on*` such as `onclick`, `onerror`) and `style` attributes — always stripped
 * - HTML comments (`<!-- ... -->`) and raw unsanitized HTML pass-through → use `htmlUnrestricted` (trusted input only)
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, htmlWhitelist } from 'tinymarkdown';
 * const md = tinyMarkdown(htmlWhitelist());
 * md('<kbd class="btn">Ctrl</kbd> <script>alert(1)</script>').html();
 * // '<p><kbd class="btn">Ctrl</kbd> &lt;script&gt;alert(1)&lt;/script&gt;</p>'
 * ```
 *
 * @param options - Optional tag and attribute allowlist overrides
 * @returns Configured TinyMarkdown plugin
 */
export function htmlWhitelist(options: HtmlWhitelistOptions = {}): Plugin {
  const allowedTags = new Set(
    (options.tags ?? DEFAULT_TAGS).map((t) => t.toLowerCase())
  );
  const allowedGlobalAttrs = new Set(
    (options.globalAttributes ?? options.attributes ?? DEFAULT_GLOBAL_ATTRIBUTES).map(
      (a) => a.toLowerCase()
    )
  );

  const tagAttrsMap = new Map<string, Set<string>>();
  const tagAttrsSource = options.tagAttributes ?? DEFAULT_TAG_ATTRIBUTES;
  for (const [tag, attrs] of Object.entries(tagAttrsSource)) {
    tagAttrsMap.set(
      tag.toLowerCase(),
      new Set(attrs.map((a) => a.toLowerCase()))
    );
  }

  return [
    {
      phase: 'inline',
      priority: 15,
      transform: (text, context) =>
        text.replace(
          HTML_TAG_REGEX,
          (fullMatch, isClosing, rawTagName, rawAttrs, isSelfClosing, offset: number) => {
            // Respect backslash-escaped opening `<` (SEC-11): leave for priority-20 + Phase-4 escaping
            if (isEscaped(text, offset)) {
              return fullMatch;
            }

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

              const allowedForTag = tagAttrsMap.get(tagName);
              const isAllowed =
                allowedGlobalAttrs.has(attrName) ||
                (allowedForTag ? allowedForTag.has(attrName) : false);

              if (!isAllowed) {
                continue;
              }

              const attrValue = attrMatch[2] ?? attrMatch[3] ?? attrMatch[4];
              if (attrValue !== undefined) {
                // If URL attribute (href, src, or poster), decode entities and enforce safe protocol allowlist
                if (
                  (attrName === 'href' || attrName === 'src' || attrName === 'poster') &&
                  !isSafeUrl(decodeUrlEntities(attrValue))
                ) {
                  continue;
                }
                // Escape quotes plus angle brackets since Phase 3 runs before Phase 4 escapeHtml (SEC-09)
                const safeVal = escapeAttr(attrValue)
                  .replace(/</g, '&lt;')
                  .replace(/>/g, '&gt;');
                safeAttrs.push(`${attrName}="${safeVal}"`);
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
