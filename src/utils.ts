/**
 * Escapes raw HTML syntax characters in untrusted text.
 * Converts &, <, and > into safe HTML entities.
 */
export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Escapes double quotes in attribute values to prevent attribute breakout.
 * Note: &, <, and > are already escaped in Phase 4 (Pre-Inline Escaping).
 *
 * Example:
 * ```javascript
 * escapeAttr('hello "world"') // 'hello &quot;world&quot;'
 * ```
 */
export function escapeAttr(str: string): string {
  return str.replace(/"/g, '&quot;');
}

/**
 * Protocol scheme allowlist for safe navigation and media loading.
 * Only HTTP, HTTPS, Mailto, and Tel schemes are allowed.
 */
const SAFE_PROTOCOLS = /^(https?:|mailto:|tel:)/i;

/**
 * Validates whether a URL uses a safe protocol or relative destination.
 * Rejects dangerous schemes such as javascript:, vbscript:, data:, file:, etc.
 *
 * Examples:
 * ```javascript
 * isSafeUrl('https://example.com') // true
 * isSafeUrl('/path/to/page') // true
 * isSafeUrl('#section') // true
 * isSafeUrl('javascript:alert(1)') // false
 * ```
 */
export function isSafeUrl(url: string): boolean {
  // Strip control characters and whitespace that attackers might use to bypass scheme checks
  const sanitized = url.trim().replace(/[\s\u0000-\u001f]+/g, '');
  const colonIdx = sanitized.indexOf(':');
  if (colonIdx !== -1) {
    const firstSlash = sanitized.search(/[/?#]/);
    if (firstSlash === -1 || colonIdx < firstSlash) {
      return SAFE_PROTOCOLS.test(sanitized);
    }
  }
  return true;
}

