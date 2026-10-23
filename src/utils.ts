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
