import type { Plugin } from '../types';
import { escapeAttr } from '../utils';
import {
  enforceAnchorRel,
  isExternalHref,
  type LinkRelPolicyOptions,
} from '../internal/linkPolicy';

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

/** Returns true if `ch` is HTML5 ASCII whitespace (` `, `\t`, `\n`, `\f`, `\r`). */
const isAsciiWs = (ch: string): boolean =>
  ch === ' ' || ch === '\t' || ch === '\n' || ch === '\f' || ch === '\r';

/** Returns true if `ch` is an ASCII letter (`a`–`z`, `A`–`Z`). */
const isAsciiAlpha = (ch: string): boolean =>
  (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z');

/** Returns true if `ch` is valid inside an HTML tag name (`[a-zA-Z0-9-]`). */
const isTagNameChar = (ch: string): boolean =>
  isAsciiAlpha(ch) || (ch >= '0' && ch <= '9') || ch === '-';

/** Escapes `"`, `<`, and `>` for safe double-quoted HTML attribute serialization (SEC-09). */
const escapeSafeAttrVal = (val: string): string =>
  escapeAttr(val.replace(/</g, '&lt;').replace(/>/g, '&gt;'));

interface AttrToken {
  raw: string;
  name: string;
  value: string | null;
}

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
 * - Global DOM-clobbering protection by prefixing every rendered `id` attribute (double-quoted, single-quoted, or unquoted) via `idPrefix` without touching `data-id`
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
  const enforceNoopener = noopener && !allowOpener;
  const ugcToken = ugc ? 'ugc' : undefined;
  const policyRaw = (referrerPolicy ?? '').trim().toLowerCase();
  const safePolicy = REFERRER_POLICY_RE.test(policyRaw) ? policyRaw : '';
  const safePrefix = (idPrefix ?? '').replace(/[^a-zA-Z0-9_-]/g, '');

  return [
    {
      id: 'safeOutput',
      phase: 'render',
      // Runs after `headingIds` (30), `lists` (50), `footnotes` (60), `toc` (70), and `htmlUnrestricted` (90)
      priority: 95,
      transform: (html) => {
        const lastGt = html.lastIndexOf('>');
        if (lastGt === -1 || !html.includes('<')) return html;

        const out: string[] = [];
        let cursor = 0;
        let i = 0;

        while (i < lastGt) {
          const lt = html.indexOf('<', i);
          if (lt === -1 || lt >= lastGt) break;

          // Step 1: Parse ASCII opening tag name (`<tagName ...>`); skip closing tags (`</...`) and non-tags
          const nameStart = lt + 1;
          if (nameStart >= lastGt || !isAsciiAlpha(html[nameStart])) {
            i = nameStart;
            continue;
          }

          let j = nameStart + 1;
          while (j < lastGt && isTagNameChar(html[j])) j++;

          const afterName = html[j];
          if (afterName !== '>' && afterName !== '/' && !isAsciiWs(afterName)) {
            i = j;
            continue;
          }

          const rawTag = html.slice(nameStart, j);
          const tag = rawTag.toLowerCase();
          const isA = tag === 'a';
          const isImg = tag === 'img';
          const inspect = isA || isImg || Boolean(safePrefix);

          // Step 2: Tokenize attributes sequentially up to the closing `>`, respecting quoted `"..."` / `'...'` values
          // and aborting immediately on unquoted `<` so unclosed `<a <a ...` runs stay strictly O(N).
          const tokens: AttrToken[] = [];
          let selfClose = '';
          let tagEnd = -1;
          let abortedAt = -1;

          while (j <= lastGt) {
            const wsStart = j;
            while (j <= lastGt && isAsciiWs(html[j])) j++;
            if (j > lastGt) break;

            const ch = html[j];
            if (ch === '>') {
              tagEnd = j;
              break;
            }
            if (ch === '/' && html[j + 1] === '>') {
              selfClose = html.slice(wsStart, j + 1);
              tagEnd = j + 1;
              break;
            }
            if (ch === '<') {
              abortedAt = j;
              break;
            }

            // Parse attribute name up to whitespace or delimiter
            const attrNameStart = j;
            while (
              j <= lastGt &&
              !isAsciiWs(html[j]) &&
              html[j] !== '=' &&
              html[j] !== '>' &&
              html[j] !== '<' &&
              html[j] !== '/' &&
              html[j] !== '"' &&
              html[j] !== "'" &&
              html[j] !== '`'
            ) {
              j++;
            }
            if (j === attrNameStart) {
              // Skip stray delimiter character inside malformed tag
              j++;
              continue;
            }

            const attrName = html.slice(attrNameStart, j).toLowerCase();
            let k = j;
            while (k <= lastGt && isAsciiWs(html[k])) k++;

            let attrValue: string | null = null;
            if (html[k] === '=') {
              k++;
              while (k <= lastGt && isAsciiWs(html[k])) k++;
              const q = html[k];
              if (q === '"' || q === "'") {
                const qEnd = html.indexOf(q, k + 1);
                if (qEnd === -1 || qEnd > lastGt) {
                  // Unclosed quote before lastGt: cannot close a valid tag
                  break;
                }
                attrValue = html.slice(k + 1, qEnd);
                j = qEnd + 1;
              } else {
                const valStart = k;
                while (
                  k <= lastGt &&
                  !isAsciiWs(html[k]) &&
                  html[k] !== '>' &&
                  html[k] !== '<' &&
                  !(html[k] === '/' && html[k + 1] === '>')
                ) {
                  k++;
                }
                // Stop on `/` immediately before `>` so self-closing `<div id=foo/>` keeps its `/` (C-05)
                attrValue = html.slice(valStart, k);
                j = k;
              }
            } else {
              j = k;
            }

            if (inspect) {
              tokens.push({ raw: html.slice(wsStart, j), name: attrName, value: attrValue });
            }
          }

          if (tagEnd === -1) {
            i = abortedAt !== -1 ? abortedAt : lt + 1;
            continue;
          }

          // Step 3: If this tag cannot be affected, advance past it without rewriting
          if (!inspect) {
            i = tagEnd + 1;
            continue;
          }

          // Step 4: Inspect real attribute tokens (HTML5 first-attribute-wins) and build updated attribute list
          let firstHref: string | undefined;
          let firstTarget: string | undefined;
          let firstRel: string | undefined;
          let hasLoading = false;
          let changed = false;
          const kept: string[] = [];

          for (const tok of tokens) {
            if (safePrefix && tok.name === 'id' && tok.value !== null && tok.value.length > 0) {
              if (!tok.value.startsWith(safePrefix)) {
                kept.push(` id="${escapeSafeAttrVal(safePrefix + tok.value)}"`);
                changed = true;
                continue;
              }
            }

            if (isA) {
              if (tok.name === 'href' && firstHref === undefined && tok.value !== null) {
                firstHref = tok.value;
              } else if (tok.name === 'target') {
                if (firstTarget === undefined && tok.value !== null) firstTarget = tok.value;
                changed = true;
                continue;
              } else if (tok.name === 'rel') {
                if (firstRel === undefined && tok.value !== null) firstRel = tok.value;
                changed = true;
                continue;
              }
            } else if (isImg && tok.name === 'loading') {
              hasLoading = true;
            }

            if ((isA || isImg) && safePolicy && tok.name === 'referrerpolicy') {
              changed = true;
              continue;
            }

            kept.push(tok.raw);
          }

          // Step 5: Emit normalized managed attributes for `<a>` and `<img>`
          if (isA) {
            const ext = isExternalHref(firstHref);
            const hasBlank =
              firstTarget?.toLowerCase() === '_blank' || Boolean(targetBlank && ext);
            if (hasBlank) {
              kept.push(' target="_blank"');
              changed = true;
            }
            const nextRel = enforceAnchorRel(
              firstRel,
              hasBlank,
              ext,
              options,
              enforceNoopener,
              ugcToken
            ).join(' ');
            if (nextRel) {
              kept.push(` rel="${escapeSafeAttrVal(nextRel)}"`);
              changed = true;
            }
          } else if (isImg && lazyImages && !hasLoading) {
            kept.push(' loading="lazy"');
            changed = true;
          }

          if ((isA || isImg) && safePolicy) {
            kept.push(` referrerpolicy="${safePolicy}"`);
            changed = true;
          }

          if (changed) {
            out.push(html.slice(cursor, lt));
            out.push(`<${rawTag}${kept.join('')}${selfClose}>`);
            cursor = tagEnd + 1;
          }

          i = tagEnd + 1;
        }

        if (out.length === 0) return html;
        out.push(html.slice(cursor));
        return out.join('');
      },
    },
  ];
}
