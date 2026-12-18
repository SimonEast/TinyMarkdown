import type { Plugin } from '../types';
import { escapeAttr, isEscaped, isSafeUrl } from '../utils';
import { enforceAnchorRel, isExternalHref, type LinkRelPolicyOptions } from '../internal/linkPolicy';

/**
 * Options configuration for the htmlWhitelist plugin.
 */
export interface HtmlWhitelistOptions extends LinkRelPolicyOptions {
  /**
   * List of permitted HTML tag names (e.g. `['kbd', 'b', 'details']`).
   * Defaults to 43 safe semantic formatting, layout, heading, list, table, and media tags
   * (excluding `<script>`, `<iframe>`, `<svg>`, `<style>`, `<object>`, `<embed>`, `<link>`, `<meta>`).
   */
  tags?: string[];
  /**
   * Globally permitted attributes allowed on any allowed tag
   * (default: `['title', 'dir', 'lang']`).
   * `id` and `class` are intentionally omitted by default to prevent DOM clobbering
   * and host-CSS UI redressing; pass `globalAttributes: ['id', 'class', ...]` to opt in.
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

/** Default safe semantic HTML tags allowed when no custom tags are specified (excludes script, iframe, svg, style, object, embed, link, meta) */
const DEFAULT_TAGS =
  'b i strong em kbd br details summary mark sub sup del ins p div span blockquote hr pre code h1 h2 h3 h4 h5 h6 ul ol li table thead tbody tfoot tr th td caption colgroup col a img video source'.split(
    ' '
  );

/**
 * Default globally safe HTML attributes allowed on all whitelisted tags.
 * `id` and `class` are intentionally excluded by default (RT-08) to prevent
 * DOM clobbering and host-CSS utility class UI redressing; opt in via `globalAttributes`.
 */
const DEFAULT_GLOBAL_ATTRIBUTES = ['title', 'dir', 'lang'];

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
 * Single-URL attributes whose values must pass entity-decoded `isSafeUrl()` validation
 * even when enabled via custom `tagAttributes` or `globalAttributes` (RT-03).
 */
const URL_ATTRIBUTES = new Set(
  'href src poster action formaction data cite background longdesc lowsrc dynsrc codebase classid profile manifest icon itemid itemtype usemap archive xlink:href'.split(
    ' '
  )
);

/** HTML5 ASCII whitespace separator (RT-12). */
const WS = /[ \t\n\f\r]+/;

/**
 * Matches an opening, closing, or self-closing HTML tag using strict HTML5 ASCII whitespace
 * (`[ \t\n\f\r]`, rejecting non-HTML5 `\v` and `\u00A0` per RT-12), while rejecting `\u001A`
 * stash sentinels inside attribute values (SEC-08).
 */
const HTML_TAG_REGEX =
  /<(\/)?([a-zA-Z0-9-]+)((?:[ \t\n\f\r]+[a-zA-Z0-9_:-]+(?:[ \t\n\f\r]*=[ \t\n\f\r]*(?:"[^"\u001A]*"|'[^'\u001A]*'|[^ \t\n\f\r"'=<>`\u001A]+))?)*)[ \t\n\f\r]*(\/)?>/g;

/**
 * Matches individual key="value" or boolean attributes within an HTML tag using strict HTML5
 * ASCII whitespace `[ \t\n\f\r]` (RT-12).
 */
const ATTR_REGEX =
  /([a-zA-Z0-9_:-]+)(?:[ \t\n\f\r]*=[ \t\n\f\r]*(?:"([^"]*)"|'([^']*)'|([^ \t\n\f\r"'=<>`]+)))?/g;

/**
 * Decodes numeric (decimal/hex, with optional semicolon) and URL-relevant named
 * HTML entities (`&colon;`, `&tab;`, `&newline;`) before URL scheme validation,
 * preventing entity-obfuscated protocol bypasses (e.g. `&#106;avascript:`, `javascript&colon;`).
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
 * Validates every candidate URL in a `srcset`/`imagesrcset` (comma-separated, `byComma = true`)
 * or `ping` (whitespace-separated, `byComma = false`) attribute after entity decoding (RT-03).
 */
function isSafeUrlList(rawValue: string, byComma?: boolean): boolean {
  const items = decodeUrlEntities(rawValue)
    .trim()
    .split(byComma ? ',' : WS)
    .map((entry) => (byComma ? entry.trim().split(WS, 1)[0] : entry))
    .filter(Boolean);
  return items.length > 0 && items.every((u) => isSafeUrl(u));
}

/** Escapes `"`, `<`, and `>` in Phase-3 serialized attribute values (SEC-09). */
const escapeWhitelistAttrVal = (val: string): string =>
  escapeAttr(val).replace(/</g, '&lt;').replace(/>/g, '&gt;');

const toLowerSet = (arr: string[]): Set<string> => new Set(arr.map((s) => s.toLowerCase()));

/**
 * HTML Whitelist plugin module.
 * Stashes permitted HTML tags and validated safe attributes via sentinels during Phase 3,
 * allowing Phase 4 (Base Escaping) to automatically neutralize all disallowed tags (`<script>`, `<iframe>`)
 * into escaped text.
 *
 * Differentiates between globally allowed attributes (`title`, `dir`, `lang` — with `id` and `class`
 * opt-in via `globalAttributes` to prevent DOM clobbering and host-CSS UI redressing) and tag-specific
 * attributes (e.g. `href` on `<a>`, `src` on `<img>`), while enforcing strict safe URL protocol
 * validation (`https:`, `http:`, `mailto:`, `tel:`) on all URL-bearing attributes, `srcset`/`imagesrcset`,
 * and `ping`, stripping `srcdoc`/`style`/`on*`, deduplicating repeated attributes, and enforcing
 * `rel="noopener"` on `target="_blank"` anchors (with opt-in `noreferrer`, `nofollow`, and `allowOpener`).
 *
 * **Supported syntax:**
 * - Opening, closing, and self-closing whitelisted tags: `<kbd>Ctrl</kbd>`, `<details open><summary>More</summary></details>`, `<br />`
 * - Double-quoted, single-quoted, unquoted, and boolean attributes permitted via `globalAttributes` / `tagAttributes`
 * - Safe URL validation (with entity decoding) on all URL-bearing attributes (`href`, `src`, `poster`, `action`, `formaction`, `data`, `cite`, `background`, `longdesc`, `xlink:href`, etc.), `srcset`/`imagesrcset`, and `ping`
 * - Tabnabbing protection on `<a>`: restricts `target` to `_blank`, strips `rel="opener"` (unless `allowOpener: true`), enforces `rel="noopener"` by default, and supports opt-in `noreferrer` / `nofollow`
 * - Custom allowlists via `htmlWhitelist({ tags, globalAttributes, tagAttributes })` (including opt-in `id` / `class`)
 *
 * **Not supported:**
 * - Unsafe tags by default (`<script>`, `<iframe>`, `<svg>`, `<style>`, `<object>`, `<embed>`, `<link>`, `<meta>`) — escaped as literal text
 * - Event-handler attributes (`on*` such as `onclick`, `onerror`), `style`, and `srcdoc` attributes — always stripped
 * - Default `id` and `class` attributes — excluded by default for DOM clobbering / UI-redressing safety (opt in via `globalAttributes`)
 * - Malformed closing tags with attributes (`</b title="...">`) or non-HTML5 whitespace separators (`\v`, `\u00A0`) — escaped as literal text
 * - HTML comments (`<!-- ... -->`) and raw unsanitized HTML pass-through → use `htmlUnrestricted` (trusted input only)
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, htmlWhitelist } from 'tinymkdown';
 * const md = tinyMarkdown(htmlWhitelist());
 * md('<kbd title="Control">Ctrl</kbd> <script>alert(1)</script>').html();
 * // '<p><kbd title="Control">Ctrl</kbd> &lt;script&gt;alert(1)&lt;/script&gt;</p>'
 * ```
 *
 * @param options - Optional tag and attribute allowlist overrides
 * @returns Configured TinyMarkdown plugin
 */
export function htmlWhitelist(options: HtmlWhitelistOptions = {}): Plugin {
  const allowedTags = toLowerSet(options.tags ?? DEFAULT_TAGS);
  const allowedGlobalAttrs = toLowerSet(
    options.globalAttributes ?? options.attributes ?? DEFAULT_GLOBAL_ATTRIBUTES
  );
  const relPolicy: LinkRelPolicyOptions = {
    allowOpener: options.allowOpener,
    noreferrer: options.noreferrer,
    nofollow: options.nofollow,
  };

  const tagAttrsMap = new Map<string, Set<string>>();
  for (const [tag, attrs] of Object.entries(options.tagAttributes ?? DEFAULT_TAG_ATTRIBUTES)) {
    tagAttrsMap.set(tag.toLowerCase(), toLowerSet(attrs));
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
              // Escape malformed closing tags carrying attributes or self-closing slashes (RT-12)
              return rawAttrs || isSelfClosing ? fullMatch : context.stash(`</${tagName}>`);
            }

            // Parse and sanitize attributes (HTML5 first-attribute-wins deduplication per RT-11)
            const safeAttrs: string[] = [];
            const seenAttrs = new Set<string>();
            const allowedForTag = tagAttrsMap.get(tagName);
            let hasTargetBlank = false;
            let anchorRelRaw: string | null = null;
            let anchorHref: string | null = null;
            let attrMatch: RegExpExecArray | null;
            ATTR_REGEX.lastIndex = 0;

            while ((attrMatch = ATTR_REGEX.exec(rawAttrs)) !== null) {
              const attrName = attrMatch[1].toLowerCase();
              if (seenAttrs.has(attrName)) continue;
              seenAttrs.add(attrName);

              // Strictly reject dangerous event handlers (on*), inline styles, and iframe srcdoc (RT-03)
              if (attrName.startsWith('on') || attrName === 'style' || attrName === 'srcdoc') {
                continue;
              }

              if (!allowedGlobalAttrs.has(attrName) && !allowedForTag?.has(attrName)) {
                continue;
              }

              const attrValue = attrMatch[2] ?? attrMatch[3] ?? attrMatch[4];

              // Tabnabbing & frame-targeting hardening on `<a>` (RT-07)
              if (tagName === 'a' && attrName === 'target') {
                if (attrValue?.toLowerCase() !== '_blank') continue;
                hasTargetBlank = true;
                safeAttrs.push('target="_blank"');
                continue;
              }

              if (tagName === 'a' && attrName === 'rel') {
                if (attrValue === undefined) continue;
                anchorRelRaw = attrValue;
                continue;
              }

              if (attrValue !== undefined) {
                // Validate single-URL attributes, srcset/imagesrcset, and ping after entity decoding (RT-03)
                if (
                  (URL_ATTRIBUTES.has(attrName) && !isSafeUrl(decodeUrlEntities(attrValue))) ||
                  ((attrName === 'srcset' || attrName === 'imagesrcset' || attrName === 'ping') &&
                    !isSafeUrlList(attrValue, attrName !== 'ping'))
                ) {
                  continue;
                }
                if (tagName === 'a' && attrName === 'href') {
                  anchorHref = decodeUrlEntities(attrValue).trim();
                }
                safeAttrs.push(`${attrName}="${escapeWhitelistAttrVal(attrValue)}"`);
              } else {
                safeAttrs.push(attrName);
              }
            }

            // Emit sanitized `rel` on `<a>` per link rel policy (RT-07 / SEC-23):
            // enforces `noopener` on `target="_blank"` and strips `opener` unless `allowOpener: true`,
            // with opt-in `noreferrer` and external `nofollow`.
            if (tagName === 'a') {
              const tokens = enforceAnchorRel(
                anchorRelRaw,
                hasTargetBlank,
                isExternalHref(anchorHref),
                relPolicy
              );
              if (tokens.length > 0) {
                safeAttrs.push(`rel="${escapeWhitelistAttrVal(tokens.join(' '))}"`);
              }
            }

            const attrStr = safeAttrs.length > 0 ? ' ' + safeAttrs.join(' ') : '';
            return context.stash(`<${tagName}${attrStr}${isSelfClosing ? ' />' : '>'}`);
          }
        ),
    },
  ];
}
