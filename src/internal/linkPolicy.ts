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

/**
 * Matches external `http://` or `https://` URLs (case-insensitive).
 *
 * Subpattern breakdown:
 * - ^https?:\/\/: Leading `http://` or `https://` scheme.
 */
const EXTERNAL_HREF_REGEX = /^https?:\/\//i;

/** Returns true if `href` is an external `http://` or `https://` URL. */
export const isExternalHref = (href?: string | null): boolean =>
  typeof href === 'string' && EXTERNAL_HREF_REGEX.test(href);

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
