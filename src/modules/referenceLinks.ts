import type { IRTuple, ParseContext, Plugin } from '../types';
import { escapeAttr, escapeHtml, isSafeUrl } from '../utils';
import { ATTR_STASH_TRIGGER, extractPlainAlt } from '../internal/inlineLinkParser';

/**
 * Maximum link reference label length per CommonMark §4.7.
 */
const MAX_LABEL_LEN = 999;

/**
 * Maximum balanced parenthesis/bracket nesting depth (guarantees O(N) linear-time scanning).
 */
const MAX_NESTING_DEPTH = 32;

/**
 * Matches CommonMark §2.4 backslash-escaped ASCII punctuation inside Phase-2 definition
 * labels, destinations, and titles (which run before `BACKSLASH_ESCAPE_HOOK`).
 *
 * Subpattern breakdown:
 * - \\: Literal backslash escape prefix.
 * - ([!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~]): Captures any of the 32 ASCII punctuation characters.
 */
const DEF_BACKSLASH_ESCAPE = /\\([!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~])/g;

/**
 * Matches an ATX heading line (`# Heading`) so definitions immediately following an ATX
 * heading inside the same blank-line chunk are still recognized before `headings` splits them.
 *
 * Subpattern breakdown:
 * - ^[ ]{0,3}: Optional 0–3 leading spaces.
 * - #{1,6}: 1 to 6 `#` markers.
 * - (?:[ \t]|$): Followed by space, tab, or end of line.
 */
const ATX_HEADING_LINE = /^[ ]{0,3}#{1,6}(?:[ \t]|$)/;

/**
 * Stored reference link definition (per-parse isolated inside `context.data`).
 */
interface RefLinkDef {
  /** Unescaped destination string (validated via `isSafeUrl` before rendering) */
  url: string;
  /** Optional unescaped title string */
  title?: string;
}

const REF_DEFS_KEY = Symbol.for('tinymarkdown.referenceLinks.defs');

/**
 * Retrieves or initializes the per-parse reference definition map on `context.data`.
 * Never uses module-level mutable state, guaranteeing strict cross-call isolation.
 */
function getRefDefs(context: ParseContext): Map<string, RefLinkDef> {
  let defs = context.data.get(REF_DEFS_KEY) as Map<string, RefLinkDef> | undefined;
  if (!defs) {
    defs = new Map<string, RefLinkDef>();
    context.data.set(REF_DEFS_KEY, defs);
  }
  return defs;
}

/**
 * Resolves CommonMark §2.4 backslash-escaped ASCII punctuation in raw Phase-2 strings.
 */
const unescapeBackslashes = (str: string): string =>
  str.replace(DEF_BACKSLASH_ESCAPE, '$1');

/**
 * Normalizes a Phase-2 definition label per CommonMark §4.7:
 * unescapes backslash punctuation, trims, collapses internal whitespace, and lowercases.
 */
const normalizeDefLabel = (raw: string): string =>
  unescapeBackslashes(raw).trim().replace(/\s+/g, ' ').toLowerCase();

/**
 * Normalizes a Phase-5 inline label so it matches Phase-2 normalized definition keys:
 * unstashes Phase-3 sentinels, reverses Phase-4 HTML escaping, trims, collapses whitespace,
 * and lowercases.
 */
function normalizeInlineLabel(raw: string, context: ParseContext): string {
  const unstashed = context.unstash ? context.unstash(raw) : raw;
  const decoded = unstashed
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&');
  return decoded.trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * Escapes a Phase-2 definition attribute value (`url` or `title`) for safe double-quoted
 * HTML serialization (`&`, `<`, `>`, `"`), and stashes it if it contains delimiters that
 * subsequent Phase-5 inline hooks could mutate.
 */
function sanitizeDefAttr(raw: string, context: ParseContext): string {
  const escaped = escapeAttr(escapeHtml(raw));
  return escaped && ATTR_STASH_TRIGGER.test(escaped) ? context.stash(escaped) : escaped;
}

/**
 * Advances `pos` past horizontal spaces and tabs (`' '` and `'\t'`).
 */
function skipHorizontalSpace(text: string, pos: number): number {
  const len = text.length;
  while (pos < len && (text[pos] === ' ' || text[pos] === '\t')) pos++;
  return pos;
}

/**
 * Attempts to parse a single CommonMark §4.7 link reference definition starting at `start`.
 * Runs in O(N) linear time with no regex backtracking.
 *
 * Returns the parsed `{ label, url, title, nextPos }` or `null` if `start` does not begin
 * a valid link reference definition.
 */
function parseRefDefAt(
  text: string,
  start: number
): { label: string; url: string; title?: string; nextPos: number } | null {
  const len = text.length;
  let p = start;

  // Step 1: Optional 0–3 leading spaces (4+ spaces is an indented code block, not a definition)
  let spaces = 0;
  while (p < len && text[p] === ' ' && spaces < 4) {
    p++;
    spaces++;
  }
  if (spaces > 3 || p >= len || text[p] !== '[') return null;
  // Do not collide with footnote definitions `[^id]: ...`
  if (text[p + 1] === '^') return null;

  // Step 2: Scan `[label]:` (max 999 chars, no unescaped `[` or `]`)
  const labelStart = p + 1;
  const labelLimit = Math.min(len, labelStart + MAX_LABEL_LEN);
  let labelEnd = -1;
  for (let q = labelStart; q < labelLimit; q++) {
    const ch = text[q];
    if (ch === '\\' && q + 1 < len) {
      q++;
      continue;
    }
    if (ch === '[') return null;
    if (ch === ']') {
      labelEnd = q;
      break;
    }
  }
  if (labelEnd === -1 || text[labelEnd + 1] !== ':') return null;

  const normLabel = normalizeDefLabel(text.slice(labelStart, labelEnd));
  if (!normLabel) return null;

  // Step 3: Skip optional spaces/tabs and at most one newline before destination
  p = skipHorizontalSpace(text, labelEnd + 2);
  if (p < len && text[p] === '\n') {
    p = skipHorizontalSpace(text, p + 1);
  }
  if (p >= len || text[p] === '\n') return null;

  // Step 4: Parse destination (`<...>` or bare destination with balanced parens)
  let rawDest = '';
  if (text[p] === '<') {
    let q = p + 1;
    let foundClose = false;
    while (q < len) {
      const ch = text[q];
      if (ch === '\\' && q + 1 < len && text[q + 1] !== '\n') {
        q += 2;
        continue;
      }
      if (ch === '\n' || ch === '<') return null;
      if (ch === '>') {
        rawDest = text.slice(p + 1, q).replace(/ /g, '%20');
        p = q + 1;
        foundClose = true;
        break;
      }
      q++;
    }
    if (!foundClose) return null;
  } else {
    let q = p;
    let parenDepth = 0;
    while (q < len) {
      const code = text.charCodeAt(q);
      if (code <= 0x20 || code === 0x7f) break;
      const ch = text[q];
      if (ch === '\\' && q + 1 < len && text.charCodeAt(q + 1) > 0x20) {
        q += 2;
        continue;
      }
      if (ch === '(') {
        parenDepth++;
        if (parenDepth > MAX_NESTING_DEPTH) return null;
      } else if (ch === ')') {
        if (parenDepth === 0) return null;
        parenDepth--;
      }
      q++;
    }
    if (q === p || parenDepth !== 0) return null;
    rawDest = text.slice(p, q);
    p = q;
  }

  const url = unescapeBackslashes(rawDest);

  // Step 5: Parse optional title (`"..."`, `'...'`, or `(...)`) and verify end-of-line
  const afterDest = p;
  p = skipHorizontalSpace(text, p);

  if (p >= len) {
    return { label: normLabel, url, nextPos: len };
  }

  let newlineBeforeTitle = false;
  let destLineEnd = -1;
  if (text[p] === '\n') {
    destLineEnd = p + 1;
    newlineBeforeTitle = true;
    p = skipHorizontalSpace(text, destLineEnd);
  }

  const hasSeparator = p > afterDest;
  const openQuote = p < len ? text[p] : '';
  const closeQuote = openQuote === '"' ? '"' : openQuote === "'" ? "'" : openQuote === '(' ? ')' : '';

  if (hasSeparator && closeQuote) {
    let q = p + 1;
    let titleEnd = -1;
    while (q < len) {
      const ch = text[q];
      if (ch === '\\' && q + 1 < len) {
        q += 2;
        continue;
      }
      if (openQuote === '(' && ch === '(') break;
      if (ch === closeQuote) {
        titleEnd = q;
        break;
      }
      q++;
    }

    if (titleEnd !== -1) {
      const afterTitle = skipHorizontalSpace(text, titleEnd + 1);
      if (afterTitle >= len || text[afterTitle] === '\n') {
        const title = unescapeBackslashes(text.slice(p + 1, titleEnd));
        const nextPos = afterTitle < len ? afterTitle + 1 : len;
        return { label: normLabel, url, title, nextPos };
      }
    }

    // Invalid or trailing-text title: succeed without title only if title started on next line
    return newlineBeforeTitle
      ? { label: normLabel, url, nextPos: destLineEnd }
      : null;
  }

  // No title: valid only if we reached a newline after destination
  return newlineBeforeTitle
    ? { label: normLabel, url, nextPos: destLineEnd }
    : null;
}

/**
 * Scans a Phase-5 inline text string and resolves full (`[text][id]`), collapsed (`[id][]`),
 * and shortcut (`[id]`) reference links or images against `defs`.
 * Skips existing HTML tags (`<...>`) and never nests `<a>` inside `<a>`.
 */
function replaceRefLinks(
  text: string,
  context: ParseContext,
  defs: Map<string, RefLinkDef>,
  isImage: boolean
): string {
  if (defs.size === 0 || !text.includes('[')) return text;

  const len = text.length;
  let out = '';
  let i = 0;
  let anchorDepth = 0;

  while (i < len) {
    const ch = text[i];

    // Step 1: Skip existing Phase-5 HTML tags verbatim and track <a> nesting depth
    if (ch === '<') {
      const tagEnd = text.indexOf('>', i + 1);
      if (tagEnd !== -1) {
        const tag = text.slice(i, tagEnd + 1);
        if (!isImage) {
          if (/^<a[\s>]/i.test(tag) && !tag.endsWith('/>')) anchorDepth++;
          else if (/^<\/a[\s>]/i.test(tag) && anchorDepth > 0) anchorDepth--;
        }
        out += tag;
        i = tagEnd + 1;
        continue;
      }
    }

    // Never create a nested link inside an existing <a>...</a>
    if (!isImage && anchorDepth > 0) {
      out += ch;
      i++;
      continue;
    }

    // Step 2: Locate candidate opening `[` (or `![` for images)
    const isMatchStart = isImage
      ? ch === '!' && text[i + 1] === '['
      : ch === '[';

    if (!isMatchStart) {
      out += ch;
      i++;
      continue;
    }

    const openBracket = isImage ? i + 1 : i;
    // Do not collide with footnote references `[^id]`
    if (text[openBracket + 1] === '^') {
      out += text.slice(i, openBracket + 1);
      i = openBracket + 1;
      continue;
    }

    // Step 3: Find matching `]` for `[label]`, skipping `<...>` tags and tracking nested brackets
    let closeBracket = -1;
    let depth = 0;
    let containsAnchor = false;
    for (let j = openBracket + 1; j < len; j++) {
      const c = text[j];
      if (c === '<') {
        const tagEnd = text.indexOf('>', j + 1);
        if (tagEnd !== -1) {
          if (!isImage && /^<a[\s>]/i.test(text.slice(j, tagEnd + 1))) {
            containsAnchor = true;
          }
          j = tagEnd;
          continue;
        }
      }
      if (c === '[') {
        depth++;
        if (depth > MAX_NESTING_DEPTH) break;
      } else if (c === ']') {
        if (depth === 0) {
          closeBracket = j;
          break;
        }
        depth--;
      }
    }

    if (closeBracket === -1 || (!isImage && containsAnchor)) {
      out += text.slice(i, openBracket + 1);
      i = openBracket + 1;
      continue;
    }

    const labelText = text.slice(openBracket + 1, closeBracket);

    // Step 4: Determine reference form — full `[text][id]`, collapsed `[id][]`, or shortcut `[id]`
    let lookupKey: string | null = null;
    let endIdx = -1;

    if (text[closeBracket + 1] === '[') {
      // Scan second bracket `[id]` or `[]` (no unescaped `[` allowed in reference label)
      let secondClose = -1;
      const limit = Math.min(len, closeBracket + 2 + MAX_LABEL_LEN);
      for (let k = closeBracket + 2; k < limit; k++) {
        if (text[k] === '[') break;
        if (text[k] === ']') {
          secondClose = k;
          break;
        }
      }

      if (secondClose === closeBracket + 2) {
        // Collapsed reference `[id][]`
        lookupKey = normalizeInlineLabel(labelText, context);
        endIdx = secondClose + 1;
      } else if (secondClose > closeBracket + 2) {
        // Full reference `[text][id]`
        lookupKey = normalizeInlineLabel(text.slice(closeBracket + 2, secondClose), context);
        endIdx = secondClose + 1;
      } else {
        // Unclosed second `[` -> allow shortcut fallback on `[text]`
        lookupKey = normalizeInlineLabel(labelText, context);
        endIdx = closeBracket + 1;
      }
    } else {
      // Shortcut reference `[id]`
      lookupKey = normalizeInlineLabel(labelText, context);
      endIdx = closeBracket + 1;
    }

    const def = lookupKey ? defs.get(lookupKey) : undefined;
    if (!def) {
      out += text.slice(i, openBracket + 1);
      i = openBracket + 1;
      continue;
    }

    // Step 5: Enforce URL safety allowlist (`docs/SECURITY.md`) and emit HTML
    if (!isSafeUrl(def.url)) {
      out += labelText;
    } else {
      const safeUrl = sanitizeDefAttr(def.url, context);
      const titleAttr = def.title ? ` title="${sanitizeDefAttr(def.title, context)}"` : '';
      if (isImage) {
        const safeAlt = extractPlainAlt(labelText, context);
        out += `<img src="${safeUrl}" alt="${safeAlt}"${titleAttr} />`;
      } else {
        out += `<a href="${safeUrl}"${titleAttr}>${labelText}</a>`;
      }
    }

    i = endIdx;
  }

  return out;
}

/**
 * Reference-Style Links & Images plugin module (CommonMark §4.7, §6.5).
 * Collects `[label]: destination "title"` definitions in Phase 2 (block priority 29,
 * per-parse isolated on `context.data`) and resolves full (`[text][id]`, `![alt][id]`),
 * collapsed (`[id][]`, `![id][]`), and shortcut (`[id]`, `![id]`) references in Phase 5.
 * Enforces `isSafeUrl()` protocol validation and full HTML/attribute escaping (`docs/SECURITY.md`).
 *
 * **Supported syntax:**
 * - Definitions: `[id]: https://example.com`, `[id]: <https://example.com/a b> "Title"`,
 *   single-quoted `'Title'`, parenthesized `(Title)`, next-line destination/title, multi-line
 *   titles, case-insensitive whitespace-collapsed labels, and first-definition-wins
 * - Reference links: `[text][id]` (full), `[id][]` (collapsed), `[id]` (shortcut)
 * - Reference images: `![alt][id]` (full), `![id][]` (collapsed), `![id]` (shortcut) with plain-text `alt`
 *
 * **Not supported:**
 * - Inline links (`[text](url)`) → use `links`; inline images (`![alt](url)`) → use `images`;
 *   bare/angle-bracket autolinks (`https://...`, `<https://...>`) → use `autolink`
 * - Footnote syntax (`[^id]` / `[^id]: ...`) → use `footnotes`
 * - Definitions interrupting a paragraph (`Foo\n[id]: /url`) or indented 4+ spaces
 * - Percent-encoding of literal backslashes or non-ASCII characters in URLs, or labels
 *   containing inline code spans (`` [`code`] ``)
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, referenceLinks } from 'tinymarkdown';
 * const md = tinyMarkdown(referenceLinks);
 * md('[Tiny][t]\n\n[t]: https://example.com "Home"').html();
 * // '<p><a href="https://example.com" title="Home">Tiny</a></p>'
 * ```
 */
export const referenceLinks: Plugin = [
  {
    phase: 'block',
    priority: 29, // After codeBlocks (20/28) & blockquotes (25); before headings (30) & footnotes (35)
    transform: (blocks, context) => {
      const defs = getRefDefs(context);
      const result: IRTuple[] = [];

      for (const block of blocks) {
        const [tag, content, attrs, isRaw] = block;
        if (tag !== 'p' || isRaw || typeof content !== 'string') {
          result.push(block);
          continue;
        }

        // Fast skip if no `]:` appears anywhere in this paragraph block
        if (!content.includes(']:')) {
          result.push(block);
          continue;
        }

        const remainingLines: string[] = [];
        let pos = 0;
        let canStartDef = true;
        const len = content.length;

        while (pos < len) {
          if (canStartDef) {
            const parsed = parseRefDefAt(content, pos);
            if (parsed) {
              // First definition wins per CommonMark §4.7
              if (!defs.has(parsed.label)) {
                defs.set(parsed.label, { url: parsed.url, title: parsed.title });
              }
              pos = parsed.nextPos;
              canStartDef = true;
              continue;
            }
          }

          const nl = content.indexOf('\n', pos);
          const lineEnd = nl === -1 ? len : nl;
          const line = content.slice(pos, lineEnd);
          remainingLines.push(line);
          // Definitions cannot interrupt a paragraph, except right after an ATX heading line
          canStartDef = ATX_HEADING_LINE.test(line);
          pos = nl === -1 ? len : nl + 1;
        }

        if (remainingLines.length > 0) {
          result.push(['p', remainingLines.join('\n'), attrs]);
        }
      }

      return result;
    },
  },
  {
    phase: 'inline',
    priority: 66, // Immediately after inline `images` (65) and before `links` (68)
    transform: (text, context) => replaceRefLinks(text, context, getRefDefs(context), true),
  },
  {
    phase: 'inline',
    priority: 68.5, // Immediately after inline `links` (68) and before `strikethrough` (69) / `bold` (70)
    transform: (text, context) => replaceRefLinks(text, context, getRefDefs(context), false),
  },
];
