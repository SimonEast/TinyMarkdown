/**
 * Shared CommonMark 0.31.2 character classes, escaping, entity decoding,
 * HTML tag regexes, URL normalization, and Unicode case folding helpers.
 *
 * Reuses `escapeHtml`, `escapeAttr`, `isSafeUrl` from `src/utils.ts`.
 * Entity decoding is optionally injected at runtime via `ENTITY_DECODER_KEY`
 * so `commonmarkSpec` does not statically bundle `htmlEntities`.
 */

import { escapeAttr, escapeHtml, isSafeUrl } from '../../utils';

export { escapeAttr, escapeHtml, isSafeUrl };

export const ESCAPABLE = '[!"#$%&\'()*+,./:;<=>?@[\\\\\\]^_`{|}~-]';
export const ENTITY_SRC = '&(?:#x[a-f0-9]{1,6}|#[0-9]{1,7}|[a-z][a-z0-9]{1,31});';
export const BACKSLASH_OR_AMP = /[\\&]/;
export const UNESCAPE_REGEX = new RegExp(`\\\\(${ESCAPABLE})|(${ENTITY_SRC})`, 'gi');

// CommonMark §6.6 HTML tag grammar (reused by both block Type 7 and inline raw HTML)
const TAGNAME = '[A-Za-z][A-Za-z0-9-]*';
const ATTRIBUTENAME = '[a-zA-Z_:][a-zA-Z0-9:._-]*';
const UNQUOTEDVALUE = '[^"\'=<>`\\x00-\\x20]+';
const SINGLEQUOTEDVALUE = "'[^']*'";
const DOUBLEQUOTEDVALUE = '"[^"]*"';
const ATTRIBUTEVALUE = `(?:${UNQUOTEDVALUE}|${SINGLEQUOTEDVALUE}|${DOUBLEQUOTEDVALUE})`;
const ATTRIBUTEVALUESPEC = `(?:\\s*=\\s*${ATTRIBUTEVALUE})`;
const ATTRIBUTE = `(?:\\s+${ATTRIBUTENAME}${ATTRIBUTEVALUESPEC}?)`;
const OPENTAG = `<${TAGNAME}${ATTRIBUTE}*\\s*\\/?>`;
const CLOSETAG = `<\\/${TAGNAME}\\s*>`;
const HTMLCOMMENT = '<!-->|<!--->|<!--[\\s\\S]*?-->';
const PROCESSINGINSTRUCTION = '<\\?[\\s\\S]*?\\?>';
const DECLARATION = '<![A-Z]+\\s+[^>]*>';
const CDATASECTION = '<!\\[CDATA\\[[\\s\\S]*?\\]\\]>';

export const HTML_TAG_REGEX = new RegExp(
  `^(?:${OPENTAG}|${CLOSETAG}|${HTMLCOMMENT}|${PROCESSINGINSTRUCTION}|${DECLARATION}|${CDATASECTION})`
);

export const OPEN_TAG_LINE_REGEX = new RegExp(`^${OPENTAG}\\s*$`);
export const CLOSE_TAG_LINE_REGEX = new RegExp(`^${CLOSETAG}\\s*$`);

// HTML block Type 1–7 rules (CommonMark §4.6)
export const HTML_BLOCK_OPEN: (RegExp | null)[] = [
  null, // index 0 unused (types are 1-indexed)
  /^<(?:pre|script|style|textarea)(?:\s|>|$)/i,
  /^<!--/,
  /^<\?/,
  /^<![a-zA-Z]/,
  /^<!\[CDATA\[/,
  /^<\/?(?:address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul)(?:\s|\/?>|$)/i,
  null, // Type 7 checked dynamically with OPEN_TAG_LINE_REGEX / CLOSE_TAG_LINE_REGEX (excluding rawtext tags)
];

export const HTML_BLOCK_CLOSE: (RegExp | null)[] = [
  null,
  /<\/(?:pre|script|style|textarea)>/i,
  /-->/,
  /\?>/,
  />/,
  /\]\]>/,
];

/**
 * Checks whether a line (already stripped of up to 3 leading spaces) starts a
 * CommonMark §4.6 HTML block of Type 1–7.
 */
export function matchHtmlBlockOpen(line: string, canInterruptParagraph: boolean): number {
  if (!line.startsWith('<')) return 0;
  for (let t = 1; t <= 6; t++) {
    if (HTML_BLOCK_OPEN[t]!.test(line)) return t;
  }
  if (!canInterruptParagraph) {
    if (
      (OPEN_TAG_LINE_REGEX.test(line) && !HTML_BLOCK_OPEN[1]!.test(line)) ||
      CLOSE_TAG_LINE_REGEX.test(line)
    ) {
      return 7;
    }
  }
  return 0;
}

const identity = (s: string): string => s;

/**
 * Unescapes CommonMark backslash escapes and, when a decoder is provided
 * (e.g. via `htmlEntities`), HTML character references.
 */
export function unescapeString(
  s: string,
  decodeEntities: (text: string) => string = identity
): string {
  if (!BACKSLASH_OR_AMP.test(s)) return s;
  return s.replace(UNESCAPE_REGEX, (match, escapedChar?: string, entity?: string) => {
    if (escapedChar !== undefined) return escapedChar;
    if (entity !== undefined) return decodeEntities(entity);
    return match;
  });
}

/**
 * Unescapes only backslash-escaped ASCII punctuation (used for fenced code info strings
 * when `allowEntityInfoString` is `false` per CVE-2025-66400).
 */
export function unescapeBackslashOnly(s: string): string {
  if (!s.includes('\\')) return s;
  return s.replace(new RegExp(`\\\\(${ESCAPABLE})`, 'g'), '$1');
}

/**
 * Checks if a single character code is ASCII punctuation (CommonMark §2.1).
 */
export function isAsciiPunctuation(code: number): boolean {
  return (
    (code >= 0x21 && code <= 0x2f) ||
    (code >= 0x3a && code <= 0x40) ||
    (code >= 0x5b && code <= 0x60) ||
    (code >= 0x7b && code <= 0x7e)
  );
}

/**
 * Checks if a character string is Unicode punctuation (CommonMark 0.31.2 §2.1:
 * general categories P* or S*, i.e. punctuation or symbols).
 */
const UNICODE_PUNCT_REGEX = /[\p{P}\p{S}]/u;
export function isUnicodePunctuation(ch: string): boolean {
  if (ch.length === 1) {
    const code = ch.charCodeAt(0);
    if (code < 128) return isAsciiPunctuation(code);
  }
  return UNICODE_PUNCT_REGEX.test(ch);
}

/**
 * Checks if a character string is Unicode whitespace (CommonMark 0.31.2 §2.1:
 * space, tab, newline, form feed, carriage return, or Unicode Zs category).
 */
const UNICODE_WS_REGEX = /[\t\n\f\r \p{Zs}]/u;
export function isUnicodeWhitespace(ch: string): boolean {
  if (ch.length === 1) {
    const c = ch.charCodeAt(0);
    if (c === 0x20 || c === 0x09 || c === 0x0a || c === 0x0c || c === 0x0d) return true;
    if (c < 128) return false;
  }
  return UNICODE_WS_REGEX.test(ch);
}

/**
 * CommonMark §4.7 link reference label normalization:
 * trim, collapse internal whitespace to single space, and Unicode case fold.
 * Explicitly folds German `ẞ` (`\u1E9E`) and `ß` (`\u00DF`) to `ss` (CommonMark #540).
 */
export function normalizeReference(raw: string): string {
  return raw
    .trim()
    .replace(/[ \t\r\n]+/g, ' ')
    .replace(/[\u00DF\u1E9E]/g, 'ss')
    .toLowerCase();
}

/**
 * Percent-encodes a URI per CommonMark HTML rendering rules (preserving already-valid
 * percent escapes `%XX` and RFC 3986 safe characters, encoding spaces, non-ASCII, etc.).
 */
const UNENCODED_URI_CHARS = /[A-Za-z0-9\-_.~!*'();:@&=+$,/?#]/;
export function encodeUri(uri: string): string {
  let out = '';
  for (let i = 0; i < uri.length; i++) {
    const ch = uri[i];
    if (ch === '%' && i + 2 < uri.length && /^[0-9a-fA-F]{2}$/.test(uri.slice(i + 1, i + 3))) {
      out += uri.slice(i, i + 3);
      i += 2;
      continue;
    }
    if (UNENCODED_URI_CHARS.test(ch)) {
      out += ch;
      continue;
    }
    const cp = uri.codePointAt(i)!;
    try {
      if (cp > 0xffff) {
        out += encodeURIComponent(uri.slice(i, i + 2));
        i++;
      } else {
        out += encodeURIComponent(ch);
      }
    } catch {
      out += '%EF%BF%BD';
    }
  }
  return out;
}

/**
 * Escapes text for HTML element content or double-quoted attribute values
 * matching CommonMark 0.31.2 output (`&`, `<`, `>`, `"` -> `&amp;`, `&lt;`, `&gt;`, `&quot;`).
 */
export function escapeXml(s: string): string {
  if (!/[&<>"]/.test(s)) return s;
  return escapeAttr(escapeHtml(s));
}
