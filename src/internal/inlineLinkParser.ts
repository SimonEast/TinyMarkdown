import type { ParseContext } from '../types';
import { escapeAndStashAttr, isSafeUrl } from '../utils';

/**
 * Maximum balanced parenthesis nesting depth inside a bare link/image destination
 * per CommonMark §6.3 (also guarantees O(N) linear-time parsing on pathological input).
 */
const MAX_PAREN_DEPTH = 32;

/** Checks whether a single character is ASCII whitespace. */
const isSpace = (ch: string): boolean => ' \t\n\r'.includes(ch);

/**
 * Linear-time inline formatting strippers used by `extractPlainAlt()` to convert
 * Markdown emphasis inside image `alt` text to plain text (CommonMark §6.4).
 */
const ALT_BOLD = /\*\*([^*\n]+)\*\*|__([^_\n]+)__/g;
const ALT_ITALIC = /\*([^*\n]+)\*|(?<!\w)_([^_\n]+)_(?!\w)/g;
/** Strips HTML tags in strict O(N) time (`[^<>]*` cannot backtrack across `<`). */
const HTML_TAG_STRIP = /<[^<>]*>/g;

/**
 * Percent-encodes a validated link/image destination per CommonMark §6.3 / RFC 3986
 * while preserving existing valid `%XX` escapes and URI reserved/unreserved characters.
 *
 * Security: callers MUST run `isSafeUrl()` BEFORE calling this helper so dangerous
 * schemes (`javascript:`, `vbscript:`, `data:`, `file:`, etc.) can never be masked by
 * percent-encoding.
 */
export function encodeLinkDestination(url: string): string {
  try {
    return encodeURI(url).replace(/%25([0-9a-fA-F]{2})/g, '%$1');
  } catch {
    // Lone surrogates cause encodeURI to throw URIError; return unmodified for escaping.
    return url;
  }
}

/**
 * Resolves Phase-3 stash sentinels (`inlineCode`, `htmlWhitelist`, backslash escapes)
 * inside an HTML attribute value, then escapes raw `"`, `<`, and `>` (SEC-10) and
 * re-stashes if needed (SEC-12).
 */
export function sanitizeLinkAttr(raw: string, context: ParseContext): string {
  return escapeAndStashAttr(context.unstash ? context.unstash(raw) : raw, context);
}

/**
 * Extracts plain-text `alt` content for `<img>` elements per CommonMark §6.4:
 * strips nested inline images/links, emphasis delimiters, and restored HTML tags
 * (`<code>`, `<b>`, etc.) while preserving backslash-escaped punctuation and
 * HTML-escaped literal text (`&lt;script&gt;`).
 */
export function extractPlainAlt(rawAlt: string, context: ParseContext): string {
  // Step 1: Strip nested inline images `![inner](url)` and links `[inner](url)` -> `inner`
  let text = replaceInlineLinks(rawAlt, context, true, (label) => label);
  text = replaceInlineLinks(text, context, false, (label) => label);

  // Step 2: Strip Markdown emphasis while Phase-3 backslash escapes remain stashed
  text = text.replace(ALT_BOLD, '$1$2').replace(ALT_ITALIC, '$1$2');

  // Step 3: Unstash Phase-3 sentinels and strip real HTML tags iteratively (user `<` is already `&lt;`)
  // Looping prevents nested-tag reassembly such as `<scr<b>ipt>` -> `<script>` while remaining O(N)
  // because `[^<>]*` never backtracks across `<`.
  let cleaned = context.unstash ? context.unstash(text) : text;
  for (let pass = 0; pass < 16; pass++) {
    const next = cleaned.replace(HTML_TAG_STRIP, '');
    if (next === cleaned) break;
    cleaned = next;
  }
  return escapeAndStashAttr(cleaned, context);
}

/**
 * Linear-time inline link and image parser shared by `links` and `images`.
 */
export function replaceInlineLinks(
  text: string,
  context: ParseContext,
  isImage: boolean,
  render: (
    label: string,
    safeUrl: string,
    titleAttr: string,
    safe: boolean
  ) => string
): string {
  // Fast exit when no closing parenthesis exists anywhere in the block
  const lastParen = text.lastIndexOf(')');
  if (lastParen === -1) return text;

  const len = text.length;
  let out = '';
  let i = 0;

  while (i < len) {
    // Step 1: Locate the next opening `[` before the last possible closing `)`
    const openBracket = text.indexOf('[', i);
    if (openBracket === -1 || openBracket >= lastParen) {
      out += text.slice(i);
      break;
    }

    const hasBang = openBracket > 0 && text[openBracket - 1] === '!';
    if (isImage === hasBang) {
      // Step 2: Match `[label]` with balanced nested brackets (capped at MAX_PAREN_DEPTH)
      let closeBracket = -1;
      let depth = 0;
      for (let j = openBracket + 1; j < lastParen; j++) {
        const ch = text[j];
        if (ch === '[') {
          depth++;
          if (depth > MAX_PAREN_DEPTH) break;
        } else if (ch === ']') {
          if (depth === 0) {
            closeBracket = j;
            break;
          }
          depth--;
        }
      }

      if (closeBracket !== -1 && text[closeBracket + 1] === '(') {
        // Step 3: Parse destination (`<...>` or bare URL with balanced parens, or empty)
        let p = closeBracket + 2;
        while (p < len && isSpace(text[p])) p++;

        let rawUrl = '';
        let title: string | undefined;
        let endParen = -1;
        let validDest = true;

        if (p < len && text[p] === ')') {
          endParen = p;
        } else if (text.startsWith('&lt;', p)) {
          let q = p + 4;
          let foundClose = false;
          while (q < len) {
            if (text[q] === '\n' || text.startsWith('&lt;', q)) break;
            if (text.startsWith('&gt;', q)) {
              rawUrl = text.slice(p + 4, q).replace(/ /g, '%20');
              p = q + 4;
              foundClose = true;
              break;
            }
            q++;
          }
          if (!foundClose) validDest = false;
        } else {
          let q = p;
          let parenDepth = 0;
          while (q < len && !isSpace(text[q])) {
            const ch = text[q];
            if (ch === '(') {
              parenDepth++;
              if (parenDepth > MAX_PAREN_DEPTH) {
                validDest = false;
                break;
              }
            } else if (ch === ')') {
              if (parenDepth === 0) break;
              parenDepth--;
            }
            q++;
          }
          if (parenDepth !== 0) validDest = false;
          rawUrl = text.slice(p, q);
          p = q;
        }

        // Step 4: Parse optional title `"..."`, `'...'`, or `(...)` and closing `)`
        if (validDest && endParen === -1) {
          const wsStart = p;
          while (p < len && isSpace(text[p])) p++;
          const hasWs = p > wsStart;

          if (p < len && text[p] === ')') {
            endParen = p;
          } else if (hasWs && p < len && (text[p] === '"' || text[p] === "'" || text[p] === '(')) {
            const openQuote = text[p++];
            const closeQuote = openQuote === '(' ? ')' : openQuote;
            let quoteEnd = -1;
            if (openQuote === '(') {
              for (let q = p; q < len; q++) {
                if (text[q] === '(') break; // Reject unescaped nested `(` per CommonMark §6.3
                if (text[q] === ')') {
                  quoteEnd = q;
                  break;
                }
              }
            } else {
              quoteEnd = text.indexOf(closeQuote, p);
            }
            if (quoteEnd !== -1) {
              title = text.slice(p, quoteEnd);
              p = quoteEnd + 1;
              while (p < len && isSpace(text[p])) p++;
              if (p < len && text[p] === ')') {
                endParen = p;
              }
            }
          }
        }

        if (endParen !== -1) {
          // Step 5: Emit prefix and validated link/image HTML
          out += text.slice(i, isImage ? openBracket - 1 : openBracket);
          const label = text.slice(openBracket + 1, closeBracket);
          // Resolve Phase-3 stash sentinels once before protocol allowlist validation & escaping
          const resolvedUrl = context.unstash ? context.unstash(rawUrl) : rawUrl;
          const safe = isSafeUrl(resolvedUrl);
          const safeUrl = safe
            ? escapeAndStashAttr(encodeLinkDestination(resolvedUrl), context)
            : '';
          const titleAttr =
            safe && title ? ` title="${sanitizeLinkAttr(title, context)}"` : '';

          out += render(label, safeUrl, titleAttr, safe);
          i = endParen + 1;
          continue;
        }
      }
    }

    out += text.slice(i, openBracket + 1);
    i = openBracket + 1;
  }

  return out;
}
