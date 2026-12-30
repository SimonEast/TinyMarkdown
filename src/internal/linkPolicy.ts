/**
 * Shared link `rel` policy options applied consistently across `htmlWhitelist`,
 * `attrs`, `markdownInHtml`, and `safeOutput`.
 */
export interface LinkRelPolicyOptions {
  /**
   * Allow `rel="opener"` on `<a>` tags and skip automatic `noopener` enforcement
   * on `target="_blank"` links (default: `false`).
   */
  allowOpener?: boolean;
  /**
   * Add `noreferrer` to `<a>` links (default: `false`).
   */
  noreferrer?: boolean;
  /**
   * Add `nofollow` to external `http(s):` `<a>` links (default: `false`).
   */
  nofollow?: boolean;
}

import { isSafeUrl } from '../utils';

/** HTML5 ASCII whitespace separator (RT-12). */
export const WS_HTML5 = /[ \t\n\f\r]+/;

/**
 * Single-URL attributes whose values must pass entity-decoded `isSafeUrl()` validation
 * even when enabled via custom `tagAttributes`, `globalAttributes`, or `attrs({ allowed })` (RT-03, VULN-005).
 */
export const URL_ATTRIBUTES = new Set(
  'href src poster action formaction data cite background longdesc lowsrc dynsrc codebase classid profile manifest icon itemid itemtype usemap archive xlink:href'.split(
    ' '
  )
);

/**
 * Decodes numeric (decimal/hex, with optional semicolon) and URL-relevant named
 * HTML entities (`&colon;`, `&tab;`, `&newline;`) before URL scheme validation,
 * preventing entity-obfuscated protocol bypasses (e.g. `&#106;avascript:`, `javascript&colon;`).
 */
export const decodeUrlEntities = (str: string): string =>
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
 * or `ping` (whitespace-separated, `byComma = false`) attribute after entity decoding (RT-03, VULN-005).
 */
export function isSafeUrlList(rawValue: string, byComma?: boolean): boolean {
  const items = decodeUrlEntities(rawValue)
    .trim()
    .split(byComma ? ',' : WS_HTML5)
    .map((entry) => (byComma ? entry.trim().split(WS_HTML5, 1)[0] : entry))
    .filter(Boolean);
  return items.length > 0 && items.every((u) => isSafeUrl(u));
}

/**
 * Matches external `http://` or `https://` URLs (case-insensitive).
 *
 * Subpattern breakdown:
 * - ^https?:\/\/: Leading `http://` or `https://` scheme.
 */
const EXTERNAL_HREF_REGEX = /^https?:\/\//i;

/**
 * Returns true if `href` is an external `http://` or `https://` URL after decoding
 * HTML entities and stripping leading ASCII whitespace/control characters (`\x00-\x20`) (VULN-006).
 */
export const isExternalHref = (href?: string | null): boolean =>
  typeof href === 'string' &&
  EXTERNAL_HREF_REGEX.test(decodeUrlEntities(href).replace(/^[\x00-\x20]+/, ''));

/**
 * Normalizes and enforces the link `rel` policy on an `<a>` element's token list:
 * 1. Appends `noopener` when `hasTargetBlank` and `enforceNoopener` are `true` (unless `allowOpener: true`).
 * 2. Appends opt-in `noreferrer`, external `nofollow`, and any extra external token (e.g. `ugc`).
 * 3. Strips `opener` (unless `allowOpener: true`) and deduplicates tokens case-insensitively.
 */
export function enforceAnchorRel(
  rawRel: string | null | undefined,
  hasTargetBlank: boolean,
  isExternal: boolean,
  policy?: LinkRelPolicyOptions,
  enforceNoopener = !policy?.allowOpener,
  extraExternalToken?: string
): string[] {
  const allow = policy?.allowOpener;
  const list = rawRel ? rawRel.split(/[ \t\n\f\r]+/) : [];
  if (hasTargetBlank && enforceNoopener && !allow) list.push('noopener');
  if (policy?.noreferrer) list.push('noreferrer');
  if (isExternal && policy?.nofollow) list.push('nofollow');
  if (isExternal && extraExternalToken) list.push(extraExternalToken);
  const seen = new Set<string>();
  return list.filter((tok) => {
    const low = tok.toLowerCase();
    return Boolean(low && (allow || low !== 'opener') && !seen.has(low) && seen.add(low));
  });
}
