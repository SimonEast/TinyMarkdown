/**
 * Escapes raw HTML syntax characters in untrusted text.
 * Converts `&`, `<`, and `>` into safe HTML entities.
 *
 * @param str - Untrusted text string to escape
 * @returns HTML-escaped string safe for element text content
 */
export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Escapes double quotes in attribute values to prevent attribute breakout.
 * Note: `&`, `<`, and `>` are already escaped in Phase 4 (Pre-Inline Escaping).
 *
 * Example:
 * ```javascript
 * escapeAttr('hello "world"') // 'hello &quot;world&quot;'
 * ```
 *
 * @param str - Attribute value string to escape
 * @returns Attribute value with `"` replaced by `&quot;`
 */
export function escapeAttr(str: string): string {
  return str.replace(/"/g, '&quot;');
}

/**
 * Returns true if the character at `index` is preceded by an odd number of
 * contiguous backslashes (i.e. backslash-escaped). Runs in O(k) time with
 * zero regex backtracking.
 *
 * Examples:
 * ```javascript
 * isEscaped('\\`code`', 1)     // true
 * isEscaped('\\\\`code`', 2)   // false
 * isEscaped('\\\\\\`code`', 3) // true
 * ```
 *
 * @param text - Input string to inspect
 * @param index - Zero-based character index to test
 * @returns `true` if preceded by an odd number of backslashes
 */
export function isEscaped(text: string, index: number): boolean {
  let count = 0;
  for (let i = index - 1; i >= 0 && text[i] === '\\'; i--) {
    count++;
  }
  return (count & 1) === 1;
}

/**
 * Protocol scheme allowlist for safe navigation and media loading.
 *
 * Subpattern breakdown:
 * - ^: Asserts start of protocol string.
 * - (https?:|mailto:|tel:): Matches allowed schemes (http, https, mailto, tel) followed by colon.
 * - i: Case-insensitive flag.
 */
const SAFE_PROTOCOLS = /^(https?:|mailto:|tel:)/i;

/**
 * Validates whether a URL uses a safe protocol or relative destination.
 * Rejects dangerous schemes (`javascript:`, `vbscript:`, `data:`, `file:`, etc.) as well as
 * protocol-relative (`//`, `///`) and backslash-authority (`\\`, `/\`, `\/`) destinations.
 *
 * Examples:
 * ```javascript
 * isSafeUrl('https://example.com') // true
 * isSafeUrl('/path/to/page') // true
 * isSafeUrl('#section') // true
 * isSafeUrl('javascript:alert(1)') // false
 * isSafeUrl('//evil.example/phish') // false
 * ```
 *
 * @param url - Candidate URL or relative destination string
 * @returns `true` if the URL uses an allowed scheme or is a safe relative destination
 */
export function isSafeUrl(url: string): boolean {
  // Strip control characters and whitespace that attackers might use to bypass scheme checks
  const sanitized = url.trim().replace(/[\s\u0000-\u001f]+/g, '');
  // Reject protocol-relative (`//`, `///`) and backslash-authority (`\\`, `/\`, `\/`) URLs (RT-13)
  if (/^[/\\]{2}/.test(sanitized)) return false;
  const colonIdx = sanitized.indexOf(':');
  if (colonIdx !== -1) {
    const firstSlash = sanitized.search(/[/?#]/);
    if (firstSlash === -1 || colonIdx < firstSlash) {
      return SAFE_PROTOCOLS.test(sanitized);
    }
  }
  return true;
}

/**
 * Formats an optional HTML title attribute with escaped quotes and resolved escapes.
 * Returns an empty string if no title is present.
 *
 * Examples:
 * ```javascript
 * formatTitleAttr('My Title') // ' title="My Title"'
 * formatTitleAttr(undefined) // ''
 * ```
 *
 * @param rawTitle - Optional unescaped title string
 * @returns Formatted HTML title attribute string with leading space, or empty string
 */
export function formatTitleAttr(rawTitle: string | undefined): string {
  return rawTitle
    ? ` title="${escapeAttr(rawTitle.replace(/\\(["'])/g, '$1'))}"`
    : '';
}
