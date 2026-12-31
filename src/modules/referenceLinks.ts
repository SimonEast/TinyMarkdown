import type { IRTuple, ParseContext, Plugin } from '../types';
import {
  escapeAndStashAttr,
  ESCAPED_PUNCT_REGEX,
  escapeHtml,
  isSafeUrl,
  updateAnchorDepth,
} from '../utils';
import { encodeLinkDestination, extractPlainAlt } from '../internal/inlineLinkParser';

/**
 * Maximum link reference label length per CommonMark §4.7.
 */
const MAX_LABEL_LEN = 999;

/**
 * Maximum balanced parenthesis/bracket nesting depth (guarantees O(N) linear-time scanning).
 */
const MAX_NESTING_DEPTH = 32;

/**
 * Matches an ATX heading line (`# Heading`) so definitions immediately following an ATX
 * heading inside the same blank-line chunk are still recognized before `headings` splits them.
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
const REF_EXPANDED_KEY = Symbol.for('tinymarkdown.referenceLinks.expanded');

/**
 * Retrieves or initializes the per-parse reference definition map on `context.data`.
 * Kept as a bare `Map` under `REF_DEFS_KEY` for compatibility with `htmlEntities` and `htmlEntitiesLite`.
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
  str.replace(ESCAPED_PUNCT_REGEX, '$1');

/**
 * Matches a single ASCII punctuation character (used to distinguish `BACKSLASH_ESCAPE_HOOK`
 * sentinels from HTML/code sentinels in Phase 5).
 */
const SINGLE_ASCII_PUNCT = /^[!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~]$/;

/**
 * Normalizes a Phase-2 definition label per CommonMark §4.7:
 * trims, collapses internal whitespace, and lowercases (intentionally does NOT unescape
 * backslash-escaped punctuation, so `[foo\!]` and `[foo!]` remain distinct keys).
 */
const normalizeDefLabel = (raw: string): string =>
  raw.trim().replace(/\s+/g, ' ').toLowerCase();

/**
 * Normalizes a Phase-5 inline label so it matches Phase-2 normalized definition keys:
 * restores `\` before single-punctuation sentinels from `BACKSLASH_ESCAPE_HOOK` (priority 20),
 * unstashes other Phase-3 sentinels, reverses Phase-4 HTML escaping, trims, collapses whitespace,
 * and lowercases.
 */
function normalizeInlineLabel(raw: string, context: ParseContext): string {
  const unstash = context.unstash;
  const resolved = unstash
    ? raw.replace(/\u001A(\d+)\u001A/g, (token) => {
        const val = unstash(token);
        const decodedVal =
          val === '&lt;'
            ? '<'
            : val === '&gt;'
              ? '>'
              : val === '&quot;'
                ? '"'
                : val === '&amp;'
                  ? '&'
                  : val;
        return decodedVal.length === 1 && SINGLE_ASCII_PUNCT.test(decodedVal)
          ? '\\' + decodedVal
          : val;
      })
    : raw;
  const decoded = resolved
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
const sanitizeDefAttr = (raw: string, context: ParseContext): string =>
  escapeAndStashAttr(escapeHtml(raw), context);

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
  }

  // No valid title: valid only if we reached a newline after destination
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
  const maxExpandedBytes = Math.max((context.raw?.length ?? len) * 10, 65_536);
  let expandedBytes = (context.data.get(REF_EXPANDED_KEY) as number | undefined) ?? 0;
  if (expandedBytes >= maxExpandedBytes) return text;
  let out = '';
  let anchorDepth = 0;

  /** Emits a validated reference link/image or returns `null` when the expansion budget is exceeded. */
  const renderDef = (labelText: string, def: RefLinkDef): string | null => {
    if (!isSafeUrl(def.url)) return labelText;
    const rawCost = def.url.length + (def.title?.length ?? 0);
    if (expandedBytes + rawCost > maxExpandedBytes) return null;
    const safeUrl = sanitizeDefAttr(encodeLinkDestination(def.url), context);
    const titleAttr = def.title ? ` title="${sanitizeDefAttr(def.title, context)}"` : '';
    const expansionCost = Math.max(rawCost, safeUrl.length + titleAttr.length);
    if (expandedBytes + expansionCost > maxExpandedBytes) return null;
    expandedBytes += expansionCost;
    context.data.set(REF_EXPANDED_KEY, expandedBytes);
    if (isImage) {
      return `<img src="${safeUrl}" alt="${extractPlainAlt(labelText, context)}"${titleAttr} />`;
    }
    return `<a href="${safeUrl}"${titleAttr}>${labelText}</a>`;
  };

  if (!isImage) {
    // Innermost-first stack scan for reference links (CommonMark §6.5, #533)
    const stack: Array<{ pos: number; hasBang: boolean; hasAnchor: boolean }> = [];
    let emittedUntil = 0;
    let i = 0;

    while (i < len) {
      const ch = text[i];

      // Step 1: Skip existing Phase-3 sentinels and Phase-5 HTML tags verbatim, tracking <a> depth (VULN-008)
      if (ch === '\u001A') {
        const sentEnd = text.indexOf('\u001A', i + 1);
        if (sentEnd !== -1) {
          const sentinel = text.slice(i, sentEnd + 1);
          if (/^\u001A\d+\u001A$/.test(sentinel)) {
            if (stack.length > 0 && /<a[\s>]/i.test(context.unstash?.(sentinel) ?? '')) {
              stack[stack.length - 1].hasAnchor = true;
            }
            anchorDepth = updateAnchorDepth(sentinel, anchorDepth, context);
            i = sentEnd + 1;
            continue;
          }
        }
      }
      if (ch === '<') {
        const tagEnd = text.indexOf('>', i + 1);
        if (tagEnd !== -1) {
          const tag = text.slice(i, tagEnd + 1);
          if (stack.length > 0 && /^<a[\s>]/i.test(tag)) {
            stack[stack.length - 1].hasAnchor = true;
          }
          anchorDepth = updateAnchorDepth(tag, anchorDepth, context);
          i = tagEnd + 1;
          continue;
        }
      }

      if (anchorDepth > 0) {
        i++;
        continue;
      }

      if (ch === '[') {
        // Do not collide with footnote references `[^id]`
        if (text[i + 1] !== '^') {
          stack.push({ pos: i, hasBang: i > 0 && text[i - 1] === '!', hasAnchor: false });
        }
        i++;
        continue;
      }

      if (ch === ']' && stack.length > 0) {
        const opener = stack.pop()!;
        if (opener.hasAnchor && stack.length > 0) {
          // Propagate inner <a> detection outward so outer `[...]` cannot wrap it (VULN-008)
          stack[stack.length - 1].hasAnchor = true;
        }
        if (!opener.hasBang && !opener.hasAnchor) {
          const labelText = text.slice(opener.pos + 1, i);
          let keyRaw = labelText;
          let endIdx = i + 1;

          if (text[i + 1] === '[') {
            let secondClose = -1;
            const limit = Math.min(len, i + 2 + MAX_LABEL_LEN);
            for (let k = i + 2; k < limit; k++) {
              if (text[k] === '[') break;
              if (text[k] === ']') {
                secondClose = k;
                break;
              }
            }
            if (secondClose !== -1) {
              if (secondClose > i + 2) {
                keyRaw = text.slice(i + 2, secondClose);
              }
              endIdx = secondClose + 1;
            }
          }

          const lookupKey = normalizeInlineLabel(keyRaw, context);
          const def = lookupKey ? defs.get(lookupKey) : undefined;
          if (def) {
            const rendered = renderDef(labelText, def);
            if (rendered === null) {
              return out + text.slice(emittedUntil);
            }
            out += text.slice(emittedUntil, opener.pos) + rendered;
            emittedUntil = endIdx;
            i = endIdx;
            // Inner link resolved: discard outer unclosed `[` entries so links never nest
            stack.length = 0;
            continue;
          }
        }
      }

      i++;
    }

    return emittedUntil === 0 ? text : out + text.slice(emittedUntil);
  }

  // Outermost-first scan for reference images so `extractPlainAlt` receives nested syntax verbatim
  let i = 0;
  while (i < len) {
    const ch = text[i];
    if (ch === '\u001A') {
      const sentEnd = text.indexOf('\u001A', i + 1);
      if (sentEnd !== -1) {
        const sentinel = text.slice(i, sentEnd + 1);
        if (/^\u001A\d+\u001A$/.test(sentinel)) {
          out += sentinel;
          i = sentEnd + 1;
          continue;
        }
      }
    }
    if (ch === '<') {
      const tagEnd = text.indexOf('>', i + 1);
      if (tagEnd !== -1) {
        out += text.slice(i, tagEnd + 1);
        i = tagEnd + 1;
        continue;
      }
    }

    if (ch !== '!' || text[i + 1] !== '[') {
      out += ch;
      i++;
      continue;
    }

    const openBracket = i + 1;
    if (text[openBracket + 1] === '^') {
      out += text.slice(i, openBracket + 1);
      i = openBracket + 1;
      continue;
    }

    let closeBracket = -1;
    let depth = 0;
    for (let j = openBracket + 1; j < len; j++) {
      const c = text[j];
      if (c === '\u001A') {
        const sentEnd = text.indexOf('\u001A', j + 1);
        if (sentEnd !== -1 && /^\u001A\d+\u001A$/.test(text.slice(j, sentEnd + 1))) {
          j = sentEnd;
          continue;
        }
      }
      if (c === '<') {
        const tagEnd = text.indexOf('>', j + 1);
        if (tagEnd !== -1) {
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

    if (closeBracket === -1) {
      out += text.slice(i, openBracket + 1);
      i = openBracket + 1;
      continue;
    }

    const labelText = text.slice(openBracket + 1, closeBracket);
    let keyRaw = labelText;
    let endIdx = closeBracket + 1;

    if (text[closeBracket + 1] === '[') {
      let secondClose = -1;
      const limit = Math.min(len, closeBracket + 2 + MAX_LABEL_LEN);
      for (let k = closeBracket + 2; k < limit; k++) {
        if (text[k] === '[') break;
        if (text[k] === ']') {
          secondClose = k;
          break;
        }
      }
      if (secondClose !== -1) {
        if (secondClose > closeBracket + 2) {
          keyRaw = text.slice(closeBracket + 2, secondClose);
        }
        endIdx = secondClose + 1;
      }
    }

    const lookupKey = normalizeInlineLabel(keyRaw, context);
    const def = lookupKey ? defs.get(lookupKey) : undefined;
    if (!def) {
      out += text.slice(i, openBracket + 1);
      i = openBracket + 1;
      continue;
    }

    const rendered = renderDef(labelText, def);
    if (rendered === null) {
      return out + text.slice(i);
    }
    out += rendered;
    i = endIdx;
  }

  return out;
}

/**
 * Reference-Style Links & Images plugin module (CommonMark §4.7, §6.5).
 * Collects `[label]: destination "title"` definitions in Phase 2 (block priority 29,
 * per-parse isolated on `context.data`) and resolves full (`[text][id]`, `![alt][id]`),
 * collapsed (`[id][]`, `![id][]`), and shortcut (`[id]`, `![id]`) references in Phase 5.
 * Enforces `isSafeUrl()` protocol validation (strictly before RFC 3986 percent-encoding)
 * and full HTML/attribute escaping (`docs/SECURITY.md`).
 *
 * **Supported syntax:**
 * - Definitions: `[id]: https://example.com`, `[id]: <https://example.com/a b> "Title"`,
 *   single-quoted `'Title'`, parenthesized `(Title)`, next-line destination/title, multi-line
 *   titles, case-insensitive whitespace-collapsed labels (preserving backslash escapes during
 *   matching per CommonMark §4.7 / §6.5), and first-definition-wins
 * - RFC 3986 percent-encoding of link destinations (spaces, backslashes, quotes, non-ASCII,
 *   and NBSP) while preserving existing valid `%XX` escapes
 * - Reference links: `[text][id]` (full), `[id][]` (collapsed), `[id]` (shortcut)
 * - Reference images: `![alt][id]` (full), `![id][]` (collapsed), `![id]` (shortcut) with plain-text `alt`
 *
 * **Not supported:**
 * - Inline links (`[text](url)`) → use `links`; inline images (`![alt](url)`) → use `images`;
 *   bare/angle-bracket autolinks (`https://...`, `<https://...>`) → use `autolink`
 * - Footnote syntax (`[^id]` / `[^id]: ...`) → use `footnotes`
 * - Definitions interrupting a paragraph (`Foo\n[id]: /url`) or indented 4+ spaces
 * - Labels containing inline code spans (`` [`code`] ``)
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, referenceLinks } from 'tinymkdown';
 * const md = tinyMarkdown(referenceLinks);
 * md('[Tiny][t]\n\n[t]: https://example.com "Home"').html();
 * // '<p><a href="https://example.com" title="Home">Tiny</a></p>'
 * ```
 */
export const referenceLinks: Plugin = [
  {
    id: 'referenceLinks',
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
