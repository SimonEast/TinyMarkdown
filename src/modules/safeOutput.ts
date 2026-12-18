import type { Plugin } from '../types';
import { enforceAnchorRel, type LinkRelPolicyOptions } from '../internal/linkPolicy';

/**
 * Configuration options for the `safeOutput` Phase-6b render hardening plugin.
 */
export interface SafeOutputOptions extends LinkRelPolicyOptions {
  /**
   * Enforce `rel="noopener"` on `a[target="_blank"]` links (default: `true`).
   * Ignored when `allowOpener: true`.
   */
  noopener?: boolean;
  /**
   * Add `ugc` to `rel` on external `http(s):` `<a>` links (default: `false`).
   */
  ugc?: boolean;
  /**
   * Add `target="_blank"` to external `http(s):` `<a>` links (automatically pairing
   * `rel="noopener"` unless `noopener: false` or `allowOpener: true`; default: `false`).
   */
  targetBlank?: boolean;
  /**
   * Optional HTML `referrerpolicy` token applied to `<a>` and `<img>` tags
   * (e.g. `'no-referrer'`, `'strict-origin-when-cross-origin'`).
   * Strictly validated against the standard HTML referrer-policy token list; invalid values are ignored.
   */
  referrerPolicy?: string;
  /**
   * Add `loading="lazy"` to `<img>` tags that do not already specify a `loading` attribute (default: `false`).
   */
  lazyImages?: boolean;
  /**
   * Optional safe prefix (sanitized to `[a-zA-Z0-9_-]`) prepended to every `id="..."` attribute
   * across rendered HTML elements to prevent DOM clobbering (`#location`, `#document`, `#__proto__`).
   */
  idPrefix?: string;
}

/**
 * Validates WHATWG HTML `referrerpolicy` tokens (exact lowercase match).
 *
 * Subpattern breakdown:
 * - no-referrer(?:-when-downgrade)?: `no-referrer` or `no-referrer-when-downgrade`.
 * - (?:strict-)?origin(?:-when-cross-origin)?: `origin`, `origin-when-cross-origin`, `strict-origin`, `strict-origin-when-cross-origin`.
 * - same-origin|unsafe-url: Remaining standard tokens.
 */
const REFERRER_POLICY_RE =
  /^(?:no-referrer(?:-when-downgrade)?|(?:strict-)?origin(?:-when-cross-origin)?|same-origin|unsafe-url)$/;

/**
 * Matches opening/self-closing HTML tags in rendered Phase-6b HTML in strict linear O(N) time.
 *
 * Subpattern breakdown:
 * - <([a-z][a-z0-9-]*): Group 1 — HTML tag name (excludes closing `</tag>`).
 * - (\s[^<>]*?)?: Group 2 — Optional attribute substring bounded by `<` and `>` (zero backtracking).
 * - (\s*\/)?: Group 3 — Optional trailing self-closing slash.
 * - >: Closing angle bracket.
 */
const OPEN_TAG_RE = /<([a-z][a-z0-9-]*)(\s[^<>]*?)?(\s*\/)?>/gi;

/**
 * Matches `target`, `rel`, or `referrerpolicy` attributes on `<a>`/`<img>` in a single linear pass
 * so first-attribute-wins values are captured and duplicates stripped cleanly.
 *
 * Subpattern breakdown:
 * - \s+(target|rel|referrerpolicy)\s*=\s*: Preceding whitespace, attribute name (Group 1), and `=`.
 * - (?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)): Value in double quotes (2), single quotes (3), or unquoted (4).
 */
const MANAGED_ATTR_RE =
  /\s+(target|rel|referrerpolicy)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi;

/**
 * Opt-in Phase-6b HTML output hardening plugin (`safeOutput`).
 * Enforces uniform link, image, and ID safety policies across all rendered HTML elements
 * regardless of which Markdown plugins (`links`, `referenceLinks`, `autolink`, `images`,
 * `htmlWhitelist`, `markdownInHtml`, `attrs`, `headingIds`) produced them — at zero byte cost
 * when not imported.
 *
 * **Supported syntax:**
 * - Uniform `<a>` link `rel` policy: enforces `noopener` on `target="_blank"` and strips `rel="opener"` by default (opt out via `allowOpener: true` or `noopener: false`), plus opt-in `noreferrer`, external `nofollow`, and external `ugc`
 * - External `http(s):` link `target="_blank"` injection via `targetBlank: true` (automatically paired with `noopener`), while restricting existing `a[target]` values to `_blank`
 * - Validated `referrerpolicy` injection on `<a>` and `<img>` elements via `referrerPolicy`
 * - Lazy image loading (`loading="lazy"`) on `<img>` elements via `lazyImages: true`
 * - Global DOM-clobbering protection by prefixing every rendered `id="..."` attribute via `idPrefix`
 *
 * **Not supported:**
 * - Raw HTML tag/attribute allowlisting or XSS sanitization of untrusted raw HTML → use `htmlWhitelist`
 * - Synchronizing heading `id` prefixes with TOC/permalink `href="#..."` links → use `headingIds({ prefix, prefixExistingIds: true })`
 * - Modifying text inside escaped `<pre><code>` blocks (already HTML-escaped before Phase 6b)
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, links, images, safeOutput } from 'tinymkdown';
 * const md = tinyMarkdown(
 *   links,
 *   images,
 *   safeOutput({ targetBlank: true, nofollow: true, ugc: true, lazyImages: true, referrerPolicy: 'no-referrer' })
 * );
 * md('[Site](https://example.com) ![Pic](https://example.com/a.png)').html();
 * // '<p><a href="https://example.com" target="_blank" rel="noopener nofollow ugc" referrerpolicy="no-referrer">Site</a> <img src="https://example.com/a.png" alt="Pic" loading="lazy" referrerpolicy="no-referrer" /></p>'
 * ```
 *
 * @param options - Optional output hardening configuration
 * @returns Configured TinyMarkdown Phase-6b render plugin
 */
export function safeOutput(options: SafeOutputOptions = {}): Plugin {
  const { noopener = true, allowOpener, ugc, targetBlank, referrerPolicy, lazyImages, idPrefix } =
    options;
  const policyRaw = (referrerPolicy ?? '').trim().toLowerCase();
  const safePolicy = REFERRER_POLICY_RE.test(policyRaw) ? policyRaw : '';
  const safePrefix = (idPrefix ?? '').replace(/[^a-zA-Z0-9_-]/g, '');

  return [
    {
      phase: 'render',
      // Runs after `headingIds` (30), `lists` (50), `footnotes` (60), and `toc` (70), before `htmlUnrestricted` (90)
      priority: 80,
      transform: (html) =>
        html.replace(OPEN_TAG_RE, (match, rawTag: string, attrs = '', selfClose = '') => {
          const tag = rawTag.toLowerCase();
          const isA = tag === 'a';
          const isImg = tag === 'img';
          if (!isA && !isImg && !safePrefix) return match;

          // Step 1: Prefix `id="..."` attributes globally when `idPrefix` is configured
          if (safePrefix) {
            attrs = attrs.replace(/\bid="([^"]+)"/i, (m: string, v: string) =>
              v.startsWith(safePrefix) ? m : `id="${safePrefix}${v}"`
            );
          }

          // Step 2: Single-pass capture & strip of managed attributes on `<a>` and `<img>`
          if (isA || isImg) {
            let target: string | undefined;
            let rel: string | undefined;
            attrs = attrs.replace(MANAGED_ATTR_RE, (m: string, name: string, a?: string, b?: string, c?: string) => {
              const k = name.toLowerCase();
              if (k === 'referrerpolicy') return safePolicy ? '' : m;
              if (!isA) return m;
              if (k === 'target') target ??= a ?? b ?? c;
              else rel ??= a ?? b ?? c;
              return '';
            });

            if (isA) {
              const ext = /\shref=["']?https?:\/\//i.test(attrs);
              const blank = target?.toLowerCase() === '_blank' || Boolean(targetBlank && ext);
              if (blank) attrs += ' target="_blank"';
              const nextRel = enforceAnchorRel(
                rel,
                blank,
                ext,
                options,
                noopener && !allowOpener,
                ugc ? 'ugc' : undefined
              ).join(' ');
              if (nextRel) attrs += ` rel="${nextRel}"`;
            } else if (lazyImages && !/\bloading=/i.test(attrs)) {
              attrs += ' loading="lazy"';
            }

            if (safePolicy) attrs += ` referrerpolicy="${safePolicy}"`;
          }

          return `<${rawTag}${attrs}${selfClose}>`;
        }),
    },
  ];
}
