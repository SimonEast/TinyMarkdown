import type { Plugin } from '../types';
import { escapeAttr, escapeHtml } from '../utils';
import {
  allocateUniqueId,
  defaultSlugify,
  escapeSafeAttr,
  extractHeadingText,
  HEADING_IDS_KEY,
  sanitizePrefix,
  sanitizeSlug,
  transformHeadings,
  type HeadingEntry,
} from '../internal/headingSlug';

/**
 * Configuration for optional permalink anchor links injected into headings.
 */
export interface HeadingAnchorOptions {
  /** Visible symbol rendered inside the anchor link (default: `'#'`) */
  symbol?: string;
  /** CSS class name applied to the anchor link (default: `'header-anchor'`) */
  className?: string;
  /** Where to place the anchor link relative to heading content (default: `'after'`) */
  position?: 'before' | 'after';
}

/**
 * Options configuration for the `headingIds` plugin.
 */
export interface HeadingIdsOptions {
  /** Optional prefix prepended to every generated slug ID (sanitized to `[a-z0-9-]`, default: `''`) */
  prefix?: string;
  /**
   * When `true` and `prefix` is non-empty, also prepend `prefix` to existing explicit `id="..."`
   * attributes (such as `{#__proto__}` or `{#location}` from `attrs()` or raw HTML headings)
   * unless already prefixed, preventing DOM-clobbering bypasses (default: `false`).
   */
  prefixExistingIds?: boolean;
  /** Custom slug generator receiving plain heading text (output is sanitized to `[a-z0-9-]`) */
  slugify?: (text: string) => string;
  /** Inject permalink anchor links (`<a class="header-anchor" href="#slug" aria-hidden="true">#</a>`) into headings (default: `false`) */
  anchor?: boolean | HeadingAnchorOptions;
}

/**
 * Heading IDs plugin module (strictly opt-in).
 * Automatically assigns clean, unique, GitHub-style URL-safe `id="..."` slug attributes
 * to rendered `<h1>`–`<h6>` headings, with optional permalink anchor links and seamless
 * coordination with the `toc()` module.
 *
 * **Supported syntax:**
 * - All ATX (`#`–`######`) and Setext (`===` / `---`) headings produced by `headings`
 * - Automatic unique deduplication with `-1`, `-2`, ... suffixes for repeated heading text
 * - Strips inline HTML/Markdown formatting (bold, italics, inline code, links) before slugifying
 * - Optional sanitized `prefix`, custom `slugify` callback, and permalink `anchor` links (`before` / `after`)
 * - Preserves existing `id="..."` attributes by default, or prefixes them when `prefixExistingIds: true` is paired with `prefix`
 *
 * **Not supported:**
 * - Manual custom heading ID syntax (`# Title {#custom-id}`)
 * - Table of contents generation (`[[toc]]` / `[TOC]`) → use `toc()`
 * - Heading parsing itself → must be paired with `headings`
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, headings, headingIds } from 'tinymkdown';
 * const md = tinyMarkdown(headings, headingIds({ anchor: true }));
 * md('## Getting Started').html();
 * // '<h2 id="getting-started">Getting Started <a class="header-anchor" href="#getting-started" aria-hidden="true">#</a></h2>'
 * ```
 *
 * @param options - Optional heading ID and permalink anchor configuration
 * @returns Configured TinyMarkdown plugin
 */
export function headingIds(options: HeadingIdsOptions = {}): Plugin {
  const safePrefix = sanitizePrefix(options.prefix);
  const prefixExistingIds = Boolean(options.prefixExistingIds);
  const customSlugify = options.slugify;
  const anchorOpt = options.anchor;
  const anchorEnabled = Boolean(anchorOpt);
  const anchorConfig: HeadingAnchorOptions =
    typeof anchorOpt === 'object' && anchorOpt !== null ? anchorOpt : {};
  const anchorSymbol = escapeHtml(anchorConfig.symbol ?? '#');
  const rawClass = anchorConfig.className ?? 'header-anchor';
  const anchorClassAttr = rawClass ? ` class="${escapeSafeAttr(rawClass)}"` : '';
  const anchorPosition = anchorConfig.position === 'before' ? 'before' : 'after';

  return [
    {
      id: 'headingIds',
      phase: 'render',
      priority: 30, // Runs before `lists` (50), `footnotes` (60), `toc` (70), and `htmlUnrestricted` (90)
      transform: (html, context) => {
        const usedIds = new Set<string>();
        const baseCounts = new Map<string, number>();
        const entries: HeadingEntry[] = [];

        const result = transformHeadings(html, ({ level, attrs, inner, existingId }) => {
          const plainText = extractHeadingText(inner);
          let id: string;
          let nextAttrs = attrs;

          if (existingId !== undefined) {
            if (prefixExistingIds && safePrefix && !existingId.startsWith(safePrefix)) {
              id = `${safePrefix}${existingId}`;
              nextAttrs = attrs.replace(/(^|\s)id="[^"]*"/i, (_, ws: string) => `${ws}id="${escapeAttr(id)}"`);
            } else {
              id = existingId;
            }
            usedIds.add(id);
          } else {
            const rawSlug = customSlugify ? sanitizeSlug(customSlugify(plainText)) : defaultSlugify(plainText);
            id = allocateUniqueId(rawSlug, safePrefix, usedIds, baseCounts);
            nextAttrs = ` id="${escapeAttr(id)}"${attrs}`;
          }

          entries.push({ level, id, text: plainText });

          let nextInner = inner;
          if (anchorEnabled) {
            const safeHrefId = escapeAttr(id.replace(/</g, '&lt;').replace(/>/g, '&gt;'));
            const anchorHtml = `<a${anchorClassAttr} href="#${safeHrefId}" aria-hidden="true">${anchorSymbol}</a>`;
            if (!inner) {
              nextInner = anchorHtml;
            } else {
              nextInner = anchorPosition === 'before' ? `${anchorHtml} ${inner}` : `${inner} ${anchorHtml}`;
            }
          }

          return { attrs: nextAttrs, inner: nextInner };
        });

        context.data.set(HEADING_IDS_KEY, entries);
        return result;
      },
    },
  ];
}
