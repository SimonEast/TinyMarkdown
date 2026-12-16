import type { ParseContext } from '../types';
import { escapeAttr, isSafeUrl } from '../utils';

/**
 * Maximum balanced parenthesis nesting depth inside a bare link/image destination
 * per CommonMark §6.3 (also guarantees O(N) linear-time parsing on pathological input).
 */
const MAX_PAREN_DEPTH = 32;

/**
 * Checks whether a single character is ASCII/Unicode whitespace.
 */
const isSpace = (ch: string): boolean => ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r';

/**
 * Matches characters inside an emitted HTML attribute value (`href`, `src`, `alt`, `title`)
 * that later Phase-5 inline hooks (`strikethrough`, `bold`, `italics`, `referenceLinks`,
 * `footnotes`, `brs`, `typography`) could otherwise mutate.
 * Stashing values matching this pattern prevents cross-plugin attribute corruption and
 * SEC-12 `brs` + `typography` attribute-breakout XSS.
 *
 * Subpattern breakdown:
 * - [*_`~[\]\n]: Emphasis/code/strikethrough/bracket delimiters and newlines (`brs`,
 *   which would otherwise inject `<br>\n` and break HTML-tag boundaries for `typography`).
 */
export const ATTR_STASH_TRIGGER = /[*_`~[\]\n]/;

/**
 * Linear-time inline formatting strippers used by `extractPlainAlt()` to convert
 * Markdown emphasis inside image `alt` text to plain text (CommonMark §6.4).
 * Each character class excludes its own delimiter so matching is strictly O(N) with zero ReDoS.
 *
 * Subpattern breakdown:
 * - ALT_BOLD_STAR: `\*\*([^*\n]+)\*\*` — double-asterisk bold spans on a single line.
 * - ALT_BOLD_UNDER: `__([^_\n]+)__` — double-underscore bold spans on a single line.
 * - ALT_ITALIC_STAR: `\*([^*\n]+)\*` — single-asterisk emphasis spans.
 * - ALT_ITALIC_UNDER: `(?<!\w)_([^_\n]+)_(?!\w)` — word-boundary underscore emphasis (preserves `snake_case`).
 * - HTML_TAG_STRIP: `<[^>]*>` — real HTML tags restored from Phase-3 sentinels (`<code>`, `<b>`, etc.).
 */
const ALT_BOLD_STAR = /\*\*([^*\n]+)\*\*/g;
const ALT_BOLD_UNDER = /__([^_\n]+)__/g;
const ALT_ITALIC_STAR = /\*([^*\n]+)\*/g;
const ALT_ITALIC_UNDER = /(?<!\w)_([^_\n]+)_(?!\w)/g;
const HTML_TAG_STRIP = /<[^>]*>/g;

/**
 * Resolves Phase-3 stash sentinels (`inlineCode`, `htmlWhitelist`, backslash escapes)
 * inside an HTML attribute value, then escapes raw `"`, `<`, and `>` to prevent
 * attribute-breakout XSS (SEC-10) without double-escaping existing HTML entities.
 * Re-stashes the sanitized attribute value if it matches `ATTR_STASH_TRIGGER` so
 * subsequent Phase-5 hooks (`bold`, `italics`, `strikethrough`, `brs`, `typography`)
 * cannot corrupt URLs or titles (SEC-12).
 *
 * @param raw - Raw Phase-5 attribute string (may contain `\u001A` sentinels)
 * @param context - Per-render parse context
 * @returns Attribute-safe string ready for double-quoted HTML serialization
 */
export function sanitizeLinkAttr(raw: string, context: ParseContext): string {
  const resolved = context.unstash ? context.unstash(raw) : raw;
  const escaped = escapeAttr(resolved).replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return escaped && ATTR_STASH_TRIGGER.test(escaped) ? context.stash(escaped) : escaped;
}

/**
 * Extracts plain-text `alt` content for `<img>` elements per CommonMark §6.4:
 * strips nested inline images/links, emphasis delimiters, and restored HTML tags
 * (`<code>`, `<b>`, etc.) while preserving backslash-escaped punctuation and
 * HTML-escaped literal text (`&lt;script&gt;`).
 * Enforces SEC-10 and SEC-12 attribute safety by escaping `"`, `<`, and `>` after
 * unstashing and re-stashing values matching `ATTR_STASH_TRIGGER`.
 *
 * Example:
 * ```javascript
 * extractPlainAlt('foo **bar** `baz`', context) // 'foo bar baz'
 * ```
 *
 * @param rawAlt - Raw Phase-5 image alt text (may contain `\u001A` sentinels)
 * @param context - Per-render parse context
 * @returns Attribute-safe plain-text `alt` string
 */
export function extractPlainAlt(rawAlt: string, context: ParseContext): string {
  // Step 1: Strip nested inline images `![inner](url)` and links `[inner](url)` -> `inner`
  let text = replaceInlineLinks(rawAlt, context, true, (label) => label);
  text = replaceInlineLinks(text, context, false, (label) => label);

  // Step 2: Strip Markdown emphasis while Phase-3 backslash escapes remain stashed
  text = text
    .replace(ALT_BOLD_STAR, '$1')
    .replace(ALT_BOLD_UNDER, '$1')
    .replace(ALT_ITALIC_STAR, '$1')
    .replace(ALT_ITALIC_UNDER, '$1');

  // Step 3: Unstash Phase-3 sentinels and strip real HTML tags (user `<` is already `&lt;`)
  const resolved = context.unstash ? context.unstash(text) : text;
  const stripped = resolved.replace(HTML_TAG_STRIP, '');

  // Step 4: Escape attribute-breaking characters (SEC-10) and shield from later Phase-5 hooks (SEC-12)
  const escaped = escapeAttr(stripped).replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return escaped && ATTR_STASH_TRIGGER.test(escaped) ? context.stash(escaped) : escaped;
}

/**
 * Linear-time inline link and image parser shared by `links` and `images`.
 *
 * Supports:
 * - Single-level nested brackets in link/alt text (`[link [foo]](/uri)`)
 * - `<angle-bracket>` destinations (Phase-4 escaped as `&lt;...&gt;`), including spaces and parens
 * - Balanced nested parentheses in bare destinations (e.g. Wikipedia URLs, up to 32 levels)
 * - Escaped parens and punctuation (already stashed in Phase 3)
 * - Empty destinations (`[]()`, `[link]()`, `![]()`)
 * - Optional `"..."` or `'...'` titles
 * - Strict `isSafeUrl()` validation after resolving Phase-3 stash sentinels (`context.unstash`)
 * - Sentinel resolution and attribute escaping (`sanitizeLinkAttr`) to prevent SEC-10 XSS
 *
 * @param text - Phase-5 inline text (after Phase-3 stashing and Phase-4 HTML escaping)
 * @param context - Per-render parse context (provides `unstash` and `stash`)
 * @param isImage - True when matching `![alt](...)`, false when matching `[text](...)`
 * @param render - Callback producing final HTML (or neutralized fallback text when unsafe)
 * @returns Transformed inline string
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
    if (isImage !== hasBang) {
      out += text.slice(i, openBracket + 1);
      i = openBracket + 1;
      continue;
    }

    // Step 2: Match `[label]` with up to one level of nested brackets
    let closeBracket = -1;
    let nested = false;
    for (let j = openBracket + 1; j < lastParen; j++) {
      const ch = text[j];
      if (ch === '[') {
        if (nested) break; // Reject > 1 level of nesting
        nested = true;
      } else if (ch === ']') {
        if (nested) {
          nested = false;
        } else {
          closeBracket = j;
          break;
        }
      }
    }

    if (closeBracket === -1 || text[closeBracket + 1] !== '(') {
      out += text.slice(i, openBracket + 1);
      i = openBracket + 1;
      continue;
    }

    // Step 3: Parse destination (`<...>` or bare URL with balanced parens, or empty)
    let p = closeBracket + 2;
    while (p < len && isSpace(text[p])) p++;

    let rawUrl = '';
    let title: string | undefined;
    let endParen = -1;
    let validDest = true;

    if (p < len && text[p] === ')') {
      // Case A: Empty destination `[]()` or `[link]()`
      endParen = p;
    } else if (text.startsWith('&lt;', p)) {
      // Case B: Angle-bracket destination (Phase-4 escaped as `&lt;...&gt;`)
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
      // Case C: Bare destination with balanced parentheses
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

    // Step 4: Parse optional title `"..."` or `'...'` and closing `)`
    if (validDest && endParen === -1) {
      const wsStart = p;
      while (p < len && isSpace(text[p])) p++;
      const hasWs = p > wsStart;

      if (p < len && text[p] === ')') {
        endParen = p;
      } else if (hasWs && p < len && (text[p] === '"' || text[p] === "'")) {
        const quote = text[p++];
        const quoteEnd = text.indexOf(quote, p);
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

    if (endParen === -1) {
      out += text.slice(i, openBracket + 1);
      i = openBracket + 1;
      continue;
    }

    // Step 5: Emit prefix and validated link/image HTML
    const matchStart = isImage ? openBracket - 1 : openBracket;
    out += text.slice(i, matchStart);

    const label = text.slice(openBracket + 1, closeBracket);
    // Resolve Phase-3 stash sentinels (e.g. `\:` -> `:`) before protocol allowlist validation
    const resolvedUrl = context.unstash ? context.unstash(rawUrl) : rawUrl;
    const safe = isSafeUrl(resolvedUrl);
    const safeUrl = safe ? sanitizeLinkAttr(rawUrl, context) : '';
    const titleAttr =
      safe && title ? ` title="${sanitizeLinkAttr(title, context)}"` : '';

    out += render(label, safeUrl, titleAttr, safe);
    i = endParen + 1;
  }

  return out;
}
