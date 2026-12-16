import type { ParseContext } from './types';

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
 * Matches CommonMark §2.4 backslash-escaped ASCII punctuation characters.
 * Excludes `\n` so trailing backslashes remain intact for `brs` hard line breaks.
 *
 * Subpattern breakdown:
 * - \\: Literal backslash escape prefix.
 * - ([!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~]): Captures any of the 32 ASCII punctuation characters.
 */
export const ESCAPED_PUNCT_REGEX = /\\([!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~])/g;

/**
 * Matches characters inside an emitted HTML attribute value (`href`, `src`, `alt`, `title`)
 * that later Phase-5 inline hooks could otherwise mutate (SEC-12).
 */
const ATTR_STASH_TRIGGER = /[*_`~[\]\n]/;

/**
 * Escapes `"`, `<`, and `>` in an attribute value and stashes it if it contains
 * Markdown delimiters or newlines that downstream Phase-5 hooks could mutate (SEC-10, SEC-12).
 */
export function escapeAndStashAttr(str: string, context: ParseContext): string {
  const escaped = escapeAttr(str).replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return escaped && ATTR_STASH_TRIGGER.test(escaped) ? context.stash(escaped) : escaped;
}

/**
 * Updates `<a>` nesting depth across HTML tags and optional Phase-3 sentinels (RT-14).
 */
export function updateAnchorDepth(tag: string, depth: number, context?: ParseContext): number {
  const resolved = context && tag.startsWith('\u001A') ? (context.unstash?.(tag) ?? tag) : tag;
  if (/^<a[\s>]/i.test(resolved) && !resolved.endsWith('/>') && !/<\/a[\s>]/i.test(resolved)) {
    return depth + 1;
  }
  if (/^<\/a[\s>]/i.test(resolved) && depth > 0) {
    return depth - 1;
  }
  return depth;
}

const BLANK_GAP_REGEX = /^\n\s*\n$/;

/**
 * Recovers exact blank/whitespace-only gap lines between consecutive blocks from `raw`
 * when `capture` is true, returning `[gapLines, nextRawPos]`.
 */
export function recoverRawGap(
  raw: string | undefined,
  content: string,
  rawPos: number,
  capture: boolean
): [string[], number] {
  if (raw !== undefined) {
    const idx = raw.indexOf(content, rawPos);
    if (idx !== -1) {
      const gap = capture && idx > rawPos ? raw.slice(rawPos, idx) : '';
      return [
        BLANK_GAP_REGEX.test(gap) ? gap.slice(1, -1).split('\n') : [''],
        idx + content.length,
      ];
    }
  }
  return [[''], rawPos];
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
  const s = url.replace(/[\s\u0000-\u001f]+/g, '');
  // Reject protocol-relative (`//`, `///`) and backslash-authority (`\\`, `/\`, `\/`) URLs (RT-13)
  return !/^[/\\]{2}/.test(s) && (!/^[^/?#]*:/.test(s) || SAFE_PROTOCOLS.test(s));
}
