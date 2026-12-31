import type { IRTuple, ParseContext, Plugin } from '../types';
import { escapeAttr, escapeHtml, isEscaped, isSafeUrl } from '../utils';
import {
  decodeUrlEntities,
  enforceAnchorRel,
  isExternalHref,
  isSafeUrlList,
  URL_ATTRIBUTES,
  type LinkRelPolicyOptions,
} from '../internal/linkPolicy';

/**
 * Configuration options for the `attrs` plugin module.
 */
export interface AttrsOptions extends LinkRelPolicyOptions {
  /**
   * Permitted attribute names (case-insensitive).
   * Defaults to `['id', 'class']`.
   *
   * Security-critical attributes (`on*` event handlers, `style`, `srcdoc`, `href`, `src`,
   * `action`, `formaction`, `xlink:href`, `xmlns`, and prototype keys) are unconditionally
   * blocked even if passed in `allowed`.
   */
  allowed?: string[];
  /**
   * Whether to permit custom `data-[a-z0-9-]+` attributes (default: `false`).
   */
  allowDataAttributes?: boolean;
}

/** Default permitted attribute names when `options.allowed` is omitted. */
const DEFAULT_ALLOWED = ['id', 'class'];

/**
 * Unconditionally blocked attribute names (always lowercased) that can never be
 * enabled via `options.allowed`, preventing XSS, protocol injection, style injection,
 * and prototype pollution (per `docs/SECURITY.md`).
 */
const HARD_BLOCKED_ATTRS = new Set([
  'style',
  'srcdoc',
  'href',
  'src',
  'action',
  'formaction',
  'xlink:href',
  'xmlns',
  '__proto__',
  'constructor',
  'prototype',
]);

/**
 * Strict validation pattern for `class` and `id` tokens.
 *
 * Subpattern breakdown:
 * - ^ and $: Match the entire token with no leading/trailing characters.
 * - [a-zA-Z0-9_-]+: One or more ASCII alphanumeric, underscore, or hyphen characters.
 */
const SAFE_TOKEN_REGEX = /^[a-zA-Z0-9_-]+$/;

/**
 * Strict validation pattern for opt-in `data-*` attribute names (checked after lowercasing).
 *
 * Subpattern breakdown:
 * - ^data-: Must start with the literal `data-` prefix.
 * - [a-z0-9-]+$: Followed by one or more lowercase ASCII letters, digits, or hyphens.
 */
const SAFE_DATA_ATTR_REGEX = /^data-[a-z0-9-]+$/;

/**
 * Matches ASCII horizontal whitespace runs for splitting class lists and attribute tokens.
 */
const ASCII_WS_REGEX = /[ \t]+/;

/**
 * Matches ATX/Setext heading tags (`h1`–`h6`).
 */
const HEADING_TAG_REGEX = /^h[1-6]$/;

/**
 * Matches a sentinel token (`\u001A<digits>\u001A`) at the current scan position.
 *
 * Subpattern breakdown:
 * - \u001A: Opening sentinel delimiter.
 * - \d+: Numeric stash index.
 * - \u001A: Closing sentinel delimiter.
 */
const SENTINEL_AT_START_REGEX = /^\u001A\d+\u001A/;

/**
 * Matches a single HTML opening, closing, or self-closing tag at the start of a slice.
 *
 * Subpattern breakdown:
 * - ^<: Opening angle bracket at current offset.
 * - (\/)?: Optional closing-tag slash.
 * - ([a-zA-Z][a-zA-Z0-9-]*): HTML tag name.
 * - ([^<>]*?): Attribute section (non-greedy, excludes nested angle brackets).
 * - (\s*\/)?>: Optional self-closing slash and closing angle bracket.
 */
const HTML_TAG_AT_START_REGEX = /^<(\/)?([a-zA-Z][a-zA-Z0-9-]*)([^<>]*?)(\s*\/)?>/;

/**
 * Matches existing HTML attributes inside an opening tag so `class` can be merged
 * and repeated attributes updated in place without emitting duplicates.
 *
 * Subpattern breakdown:
 * - ([a-zA-Z0-9_:-]+): Attribute name.
 * - (?:=...)? : Optional value in double quotes, single quotes, or unquoted token.
 */
const EXISTING_ATTR_REGEX =
  /([a-zA-Z0-9_:-]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

/** HTML void elements that close immediately without a matching `</tag>`. */
const VOID_TAGS = new Set(['img', 'br', 'hr', 'input', 'wbr', 'area', 'base', 'col', 'embed', 'link', 'meta', 'param', 'source', 'track']);

/** Returns true if an attribute name is unconditionally blocked for security. */
function isBlockedAttr(lowerName: string): boolean {
  return lowerName.startsWith('on') || HARD_BLOCKED_ATTRS.has(lowerName);
}

/** Returns true if a lowercased attribute name is permitted under the active policy. */
function isAllowedAttr(
  lowerName: string,
  allowedSet: Set<string>,
  allowDataAttributes: boolean
): boolean {
  if (isBlockedAttr(lowerName)) return false;
  if (allowedSet.has(lowerName)) return true;
  return allowDataAttributes && SAFE_DATA_ATTR_REGEX.test(lowerName);
}

/**
 * Finds the matching `}` for an opening `{` at `openIdx` in strict O(N) time.
 * Rejects newlines and unquoted nested `{` to prevent quadratic backtracking on
 * adversarial inputs such as `'{'.repeat(50000)` or `'{a="'.repeat(10000)`.
 */
function findClosingBrace(
  text: string,
  openIdx: number,
  lastBrace: number,
  lastDoubleQuote: number,
  lastSingleQuote: number
): number {
  if (openIdx >= lastBrace) return -1;
  let quote = '';
  for (let i = openIdx + 1; i <= lastBrace; i++) {
    const ch = text[i];
    if (quote) {
      if (ch === '\\' && i + 1 <= lastBrace) {
        i++; // Skip backslash-escaped quote in Phase-2 raw text
      } else if (ch === quote) {
        quote = '';
      } else if (ch === '\n') {
        return -1;
      }
    } else if (ch === '"' || ch === "'") {
      // Fast-fail if no closing quote exists before `lastBrace`
      const lastQ = ch === '"' ? lastDoubleQuote : lastSingleQuote;
      if (i >= lastQ) return -1;
      quote = ch;
    } else if (ch === '}') {
      return i;
    } else if (ch === '{' || ch === '\n') {
      return -1;
    }
  }
  return -1;
}

/**
 * Merges whitespace-separated class tokens into an existing class string without duplicates.
 */
function mergeClassTokens(existing: string, incoming: string[]): string {
  const tokens = existing ? existing.split(ASCII_WS_REGEX).filter(Boolean) : [];
  const seen = new Set(tokens);
  for (const tok of incoming) {
    if (!seen.has(tok)) {
      seen.add(tok);
      tokens.push(tok);
    }
  }
  return tokens.join(' ');
}

/**
 * Parses the interior of a `{...}` attribute block in linear O(N) time.
 *
 * Returns a `Map<string, string>` of validated, policy-permitted attributes (preserving
 * insertion order), or `null` if the interior is empty or contains non-attribute syntax
 * (leaving ordinary prose like `{name}` or `{a: 1}` untouched).
 */
function parseAttrBlock(
  rawInside: string,
  allowedSet: Set<string>,
  allowDataAttributes: boolean,
  unstash?: (str: string) => string
): Map<string, string> | null {
  const len = rawInside.length;
  let i = 0;
  const skipWs = () => {
    while (i < len && (rawInside[i] === ' ' || rawInside[i] === '\t')) i++;
  };

  skipWs();
  if (i >= len) return null; // Empty `{}` is literal text

  const parsed = new Map<string, string>();
  const addClasses = (tokens: string[]) => {
    const valid = tokens.filter((t) => SAFE_TOKEN_REGEX.test(t));
    if (valid.length === 0) return;
    const merged = mergeClassTokens(parsed.get('class') ?? '', valid);
    parsed.set('class', merged);
  };

  while (i < len) {
    const ch = rawInside[i];

    // Step 1: Shorthand class (`.foo`) or ID (`#bar`)
    if (ch === '.' || ch === '#') {
      const start = ++i;
      while (i < len && rawInside[i] !== ' ' && rawInside[i] !== '\t') i++;
      const token = rawInside.slice(start, i);
      if (!token) return null;
      if (ch === '.') {
        if (allowedSet.has('class')) addClasses([token]);
      } else if (allowedSet.has('id') && SAFE_TOKEN_REGEX.test(token)) {
        parsed.set('id', token);
      }
      skipWs();
      continue;
    }

    // Step 2: Explicit `key=value` / `key="quoted"` / `key='quoted'` pair
    const keyStart = i;
    while (
      i < len &&
      rawInside[i] !== '=' &&
      rawInside[i] !== ' ' &&
      rawInside[i] !== '\t' &&
      rawInside[i] !== '"' &&
      rawInside[i] !== "'"
    ) {
      i++;
    }
    if (i === keyStart || i >= len || rawInside[i] !== '=') {
      // Bare word without `.`, `#`, or `=` -> not a valid attribute block
      return null;
    }

    const rawKey = rawInside.slice(keyStart, i);
    i++; // Consume '='
    if (i >= len) return null;

    let rawVal = '';
    const q = rawInside[i];
    if (q === '"' || q === "'") {
      i++; // Consume opening quote
      let closed = false;
      while (i < len) {
        const c = rawInside[i];
        if (c === '\\' && i + 1 < len && (rawInside[i + 1] === q || rawInside[i + 1] === '\\')) {
          rawVal += rawInside[i + 1];
          i += 2;
          continue;
        }
        if (c === q) {
          i++;
          closed = true;
          break;
        }
        rawVal += c;
        i++;
      }
      if (!closed) return null;
    } else {
      const valStart = i;
      while (i < len && rawInside[i] !== ' ' && rawInside[i] !== '\t') i++;
      rawVal = rawInside.slice(valStart, i);
      if (!rawVal) return null;
    }

    // Resolve Phase-3 sentinels before escaping/validation (SEC-10)
    const resolvedVal = unstash && rawVal.includes('\u001A') ? unstash(rawVal) : rawVal;
    const lowerKey = rawKey.toLowerCase();

    if (isAllowedAttr(lowerKey, allowedSet, allowDataAttributes)) {
      if (lowerKey === 'class') {
        addClasses(resolvedVal.split(ASCII_WS_REGEX));
      } else if (lowerKey === 'id') {
        if (SAFE_TOKEN_REGEX.test(resolvedVal)) {
          parsed.set('id', resolvedVal);
        }
      } else {
        // Unescape Phase-4 `&amp;` before entity decoding so inline `{attr="&#106;avascript:..."}` is also dropped
        const checkVal = resolvedVal.replace(/&amp;/g, '&');
        if (
          (URL_ATTRIBUTES.has(lowerKey) && !isSafeUrl(decodeUrlEntities(checkVal))) ||
          ((lowerKey === 'srcset' || lowerKey === 'imagesrcset' || lowerKey === 'ping') &&
            !isSafeUrlList(checkVal, lowerKey !== 'ping'))
        ) {
          // Drop unsafe single-URL or list-URL attribute values (VULN-005)
        } else {
          parsed.set(lowerKey, resolvedVal);
        }
      }
    }

    skipWs();
  }

  return parsed;
}

/**
 * Escapes an inline attribute value for safe double-quoted HTML serialization.
 * Phase 4 already escaped `&`, `<`, and `>` in plain text, so this escapes `"`, `<`, and `>`
 * (covering unstashed Phase-3 sentinels per SEC-10 without double-escaping existing entities).
 */
const escapeInlineAttrVal = (val: string): string =>
  escapeAttr(val.replace(/</g, '&lt;').replace(/>/g, '&gt;'));

/**
 * Merges validated attributes into an existing HTML opening tag string (e.g. `<em class="a">`),
 * merging `class` tokens without duplicates and updating existing attributes in place.
 */
function applyAttrsToOpeningTag(
  openTag: string,
  parsed: Map<string, string>,
  relPolicy: LinkRelPolicyOptions
): string {
  if (parsed.size === 0) return openTag;
  const tagMatch = openTag.match(HTML_TAG_AT_START_REGEX);
  if (!tagMatch || tagMatch[1]) return openTag; // Not an opening tag

  const [, , tagName, rawAttrStr, selfClose] = tagMatch;
  const isAnchor = tagName.toLowerCase() === 'a';
  const merged = new Map<string, string | null>();

  // Step 1: Parse existing attributes on the opening tag
  EXISTING_ATTR_REGEX.lastIndex = 0;
  let attrMatch: RegExpExecArray | null;
  while ((attrMatch = EXISTING_ATTR_REGEX.exec(rawAttrStr)) !== null) {
    const key = attrMatch[1].toLowerCase();
    // Escape `"` when normalizing single-quoted or unquoted existing attributes to double quotes
    const val =
      attrMatch[2] ??
      (attrMatch[3] !== undefined
        ? escapeAttr(attrMatch[3])
        : attrMatch[4] !== undefined
          ? escapeAttr(attrMatch[4])
          : null);
    if (!merged.has(key)) merged.set(key, val);
  }

  const existingRel = isAnchor ? merged.get('rel') : undefined;
  let incomingRel: string | undefined;

  // Step 2: Merge incoming attributes (appending class tokens, enforcing `<a>` target/rel policy per V11-01)
  for (const [k, v] of parsed) {
    if (isAnchor && k === 'target') {
      // Restrict `a[target]` to `_blank` only (consistent with `htmlWhitelist` RT-07)
      if (v.toLowerCase() === '_blank') {
        merged.set('target', '_blank');
      }
      continue;
    }
    if (isAnchor && k === 'rel') {
      incomingRel = v;
      continue;
    }
    if (k === 'class' && merged.has('class')) {
      const existingClass = merged.get('class') ?? '';
      merged.set('class', mergeClassTokens(existingClass, v.split(ASCII_WS_REGEX)));
    } else {
      merged.set(k, escapeInlineAttrVal(v));
    }
  }

  // Step 2b: Enforce link `rel` policy on `<a>` tags (V11-01 / SEC-23):
  // - Enforces `noopener` on `target="_blank"` and strips `opener` unless `allowOpener: true`
  // - Never lets `{rel="..."}` strip an existing `noopener` (e.g. from `htmlWhitelist`) unless `allowOpener: true`
  // - Appends opt-in `noreferrer` and external `nofollow` when configured
  if (isAnchor) {
    const hasTargetBlank = merged.get('target')?.toLowerCase() === '_blank';
    const isExternal = isExternalHref(merged.get('href'));
    const existingHasNoopener =
      typeof existingRel === 'string' &&
      existingRel.split(ASCII_WS_REGEX).some((tok) => tok.toLowerCase() === 'noopener');
    const rawRel =
      incomingRel !== undefined
        ? relPolicy.allowOpener
          ? incomingRel
          : existingHasNoopener
            ? `noopener ${incomingRel}`
            : incomingRel
        : existingRel;
    const tokens = enforceAnchorRel(rawRel, hasTargetBlank, isExternal, relPolicy);
    if (tokens.length > 0) {
      merged.set('rel', escapeInlineAttrVal(tokens.join(' ')));
    } else {
      merged.delete('rel');
    }
  }

  // Step 3: Serialize updated opening tag
  const parts: string[] = [];
  for (const [k, v] of merged) {
    parts.push(v === null ? k : `${k}="${v}"`);
  }
  return parts.length > 0
    ? `<${tagName} ${parts.join(' ')}${selfClose ?? ''}>`
    : `<${tagName}${selfClose ?? ''}>`;
}

/**
 * Merges validated attributes into a block IR tuple without mutating the original tuple.
 * Escapes `<`, `>`, and `&` via `escapeHtml()` so `serializeIR`'s `escapeAttr()` produces
 * fully safe double-quoted HTML attributes without double-escaping.
 */
function applyAttrsToBlockTuple(tuple: IRTuple, parsed: Map<string, string>): IRTuple {
  if (parsed.size === 0) return tuple;
  const [tag, content, existingAttrs, isRaw] = tuple;
  const nextAttrs: Record<string, string | number | boolean> = existingAttrs
    ? { ...existingAttrs }
    : {};

  for (const [k, v] of parsed) {
    if (k === 'class' && typeof nextAttrs.class === 'string') {
      nextAttrs.class = mergeClassTokens(nextAttrs.class, v.split(ASCII_WS_REGEX));
    } else {
      nextAttrs[k] = escapeHtml(v);
    }
  }

  return isRaw !== undefined ? [tag, content, nextAttrs, isRaw] : [tag, content, nextAttrs];
}

/**
 * Finds the index of the preceding closed block tuple in `result` to receive a standalone
 * `{...}` attribute block. When preceded by a closing container tag (`['/blockquote']`,
 * `['/ul']`, `['/ol']`, `['/table']`), walks backward to its matching opening container tuple.
 */
function findTargetBlockIndex(result: IRTuple[]): number {
  if (result.length === 0) return -1;
  const last = result[result.length - 1];
  const lastTag = last[0];

  if (lastTag.startsWith('/')) {
    const openTag = lastTag.slice(1);
    let depth = 0;
    for (let i = result.length - 1; i >= 0; i--) {
      if (result[i][0] === lastTag) depth++;
      else if (result[i][0] === openTag) {
        depth--;
        if (depth === 0) return i;
      }
    }
    return -1;
  }

  // Opening container tag with no body yet cannot be targeted by a following standalone attr
  if (last[1] === undefined && lastTag !== 'hr') return -1;
  return result.length - 1;
}

/**
 * Parses a standalone `{...}` line (ignoring leading/trailing spaces/tabs) if the entire
 * trimmed line is a single unescaped attribute block.
 */
function parseStandaloneAttrLine(
  line: string,
  allowedSet: Set<string>,
  allowDataAttributes: boolean
): Map<string, string> | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith('{') || !trimmed.endsWith('}')) return null;
  const lastIdx = trimmed.length - 1;
  const closeIdx = findClosingBrace(
    trimmed,
    0,
    lastIdx,
    trimmed.lastIndexOf('"'),
    trimmed.lastIndexOf("'")
  );
  if (closeIdx !== lastIdx) return null;
  return parseAttrBlock(trimmed.slice(1, lastIdx), allowedSet, allowDataAttributes);
}

/**
 * Extracts a trailing `{...}` attribute block from a heading's text content (e.g. `Title {.hero}`),
 * requiring leading whitespace or an even number of backslashes before `{` so inline attributes
 * like `## *Title*{.em-only}` remain untouched for the inline hook.
 */
function extractHeadingAttrs(
  content: string,
  allowedSet: Set<string>,
  allowDataAttributes: boolean
): { text: string; parsed: Map<string, string> } | null {
  let end = content.length;
  while (end > 0 && (content[end - 1] === ' ' || content[end - 1] === '\t')) end--;
  if (end === 0 || content[end - 1] !== '}') return null;

  const openIdx = content.lastIndexOf('{', end - 2);
  if (openIdx <= 0) return null;

  // Respect backslash-escaped `\{` and require whitespace (or escaped backslash `\\`) before `{`
  if (isEscaped(content, openIdx)) return null;
  const prev = content[openIdx - 1];
  if (prev !== ' ' && prev !== '\t' && prev !== '\\') return null;

  const closeIdx = findClosingBrace(
    content,
    openIdx,
    end - 1,
    content.lastIndexOf('"', end - 1),
    content.lastIndexOf("'", end - 1)
  );
  if (closeIdx !== end - 1) return null;

  const parsed = parseAttrBlock(
    content.slice(openIdx + 1, closeIdx),
    allowedSet,
    allowDataAttributes
  );
  if (!parsed) return null;

  let textEnd = openIdx;
  while (textEnd > 0 && (content[textEnd - 1] === ' ' || content[textEnd - 1] === '\t')) {
    textEnd--;
  }
  return { text: content.slice(0, textEnd), parsed };
}

/**
 * Single-pass O(N) inline attribute processor.
 * Tracks open/closed HTML tags and Phase-3 stashed elements (`inlineCode`, `autolink`,
 * `htmlWhitelist`) so `{...}` immediately following an inline element merges attributes
 * into its opening tag and stashes the result before `typography` (priority 90) runs.
 */
function transformInlineAttrs(
  text: string,
  context: ParseContext,
  allowedSet: Set<string>,
  allowDataAttributes: boolean,
  relPolicy: LinkRelPolicyOptions
): string {
  // Fast path: skip blocks with no `{` or `}`
  const lastBrace = text.lastIndexOf('}');
  if (lastBrace === -1 || !text.includes('{')) return text;

  const lastDoubleQuote = text.lastIndexOf('"');
  const lastSingleQuote = text.lastIndexOf("'");
  const parts: string[] = [];
  const stack: Array<{ tag: string; partIdx: number; isSentinel: boolean }> = [];
  let lastElPartIdx = -1;
  let lastElIsSentinel = false;
  let i = 0;

  while (i < text.length) {
    const ch = text[i];

    // Step 1: Attribute block immediately following a closed inline element
    if (ch === '{' && lastElPartIdx !== -1) {
      const closeIdx = findClosingBrace(text, i, lastBrace, lastDoubleQuote, lastSingleQuote);
      if (closeIdx !== -1) {
        const parsed = parseAttrBlock(
          text.slice(i + 1, closeIdx),
          allowedSet,
          allowDataAttributes,
          context.unstash
        );
        if (parsed) {
          if (lastElIsSentinel) {
            const resolved = context.unstash?.(parts[lastElPartIdx]) ?? parts[lastElPartIdx];
            const firstClose = resolved.indexOf('>');
            if (firstClose !== -1 && resolved.startsWith('<')) {
              const updatedOpen = applyAttrsToOpeningTag(resolved.slice(0, firstClose + 1), parsed, relPolicy);
              parts[lastElPartIdx] = context.stash(updatedOpen + resolved.slice(firstClose + 1));
            }
          } else {
            // Unstash embedded attribute sentinels (from `links`/`images`/`referenceLinks` via
            // `escapeAndStashAttr`) before re-stashing so no nested `\u001A` sentinel leaks,
            // and stash the updated opening tag so `typography` (priority 90) cannot curl quotes.
            const resolvedOpen = context.unstash?.(parts[lastElPartIdx]) ?? parts[lastElPartIdx];
            parts[lastElPartIdx] = context.stash(applyAttrsToOpeningTag(resolvedOpen, parsed, relPolicy));
          }
          i = closeIdx + 1;
          lastElPartIdx = -1;
          lastElIsSentinel = false;
          continue;
        }
      }
      parts.push('{');
      i++;
      lastElPartIdx = -1;
      lastElIsSentinel = false;
      continue;
    }

    // Step 2: Phase-3 sentinel token (`inlineCode`, `autolink`, `htmlWhitelist`, escapes)
    if (ch === '\u001A') {
      const sentMatch = text.slice(i).match(SENTINEL_AT_START_REGEX);
      if (sentMatch) {
        const sentinel = sentMatch[0];
        const partIdx = parts.push(sentinel) - 1;
        const resolved = context.unstash?.(sentinel) ?? '';
        const tagMatch = resolved.match(HTML_TAG_AT_START_REGEX);

        if (tagMatch) {
          const isClosing = Boolean(tagMatch[1]);
          const tagName = tagMatch[2].toLowerCase();
          const isSelfClosing = Boolean(tagMatch[4]) || VOID_TAGS.has(tagName);
          const isCompleteEl = !isClosing && resolved.length > tagMatch[0].length;

          if (isCompleteEl || isSelfClosing) {
            lastElPartIdx = partIdx;
            lastElIsSentinel = true;
          } else if (!isClosing) {
            stack.push({ tag: tagName, partIdx, isSentinel: true });
            lastElPartIdx = -1;
          } else {
            lastElPartIdx = -1;
            for (let s = stack.length - 1; s >= 0; s--) {
              if (stack[s].tag === tagName) {
                const popped = stack[s];
                stack.length = s;
                lastElPartIdx = popped.partIdx;
                lastElIsSentinel = popped.isSentinel;
                break;
              }
            }
          }
        } else {
          lastElPartIdx = -1;
          lastElIsSentinel = false;
        }

        i += sentinel.length;
        continue;
      }
    }

    // Step 3: Unstashed Phase-5 HTML tag (`<em>`, `<strong>`, `<a ...>`, `<img ...>`, `</...>`)
    if (ch === '<') {
      const tagMatch = text.slice(i).match(HTML_TAG_AT_START_REGEX);
      if (tagMatch) {
        const fullTag = tagMatch[0];
        const isClosing = Boolean(tagMatch[1]);
        const tagName = tagMatch[2].toLowerCase();
        const isSelfClosing = Boolean(tagMatch[4]) || VOID_TAGS.has(tagName);
        const partIdx = parts.push(fullTag) - 1;

        if (isSelfClosing) {
          lastElPartIdx = partIdx;
          lastElIsSentinel = false;
        } else if (!isClosing) {
          stack.push({ tag: tagName, partIdx, isSentinel: false });
          lastElPartIdx = -1;
          lastElIsSentinel = false;
        } else {
          lastElPartIdx = -1;
          lastElIsSentinel = false;
          for (let s = stack.length - 1; s >= 0; s--) {
            if (stack[s].tag === tagName) {
              const popped = stack[s];
              stack.length = s;
              lastElPartIdx = popped.partIdx;
              lastElIsSentinel = popped.isSentinel;
              break;
            }
          }
        }

        i += fullTag.length;
        continue;
      }
    }

    // Step 4: Plain text run up to the next `{`, `<`, or `\u001A`
    let next = i + 1;
    while (
      next < text.length &&
      text[next] !== '{' &&
      text[next] !== '<' &&
      text[next] !== '\u001A'
    ) {
      next++;
    }
    parts.push(text.slice(i, next));
    i = next;
    lastElPartIdx = -1;
    lastElIsSentinel = false;
  }

  return parts.join('');
}

/**
 * Attributes & Classes plugin module (`markdown-it-attrs` / Pandoc / Kramdown syntax).
 *
 * Strictly opt-in plugin that applies `{.class #id key=value}` attribute blocks to both
 * inline and block Markdown elements, merging `class` tokens cleanly without emitting
 * duplicate attributes. Enforces an explicit attribute allowlist (`['id', 'class']` by
 * default) and unconditionally blocks dangerous attributes (`on*`, `style`, `srcdoc`,
 * `href`, `src`, `action`, `formaction`, `xlink:href`, `xmlns`, and prototype keys).
 *
 * Security posture: because `id` and `class` are enabled by default when opting into `attrs()`,
 * hosts rendering untrusted Markdown who want to prevent DOM clobbering (`{#location}`, `{#__proto__}`)
 * or host-CSS class collisions should pair `attrs()` with `headingIds({ prefix, prefixExistingIds: true })`
 * / `safeOutput({ idPrefix })`, or use the class-only `classes()` wrapper. When `target` or `rel` is
 * enabled via `allowed`, `<a>` restricts `target` to `_blank`, enforces `rel="noopener"`, and strips
 * `rel="opener"` unless `allowOpener: true` is explicitly passed.
 *
 * **Supported syntax:**
 * - Shorthand classes (`.foo .bar`), shorthand IDs (`#my-id`), and `key=value` / `key="quoted"` / `key='single-quoted'` pairs inside `{...}`
 * - Inline elements immediately followed by `{...}`: `*em*{.lead}`, `**bold**{.hi #b1}`, `[link](https://example.com){.btn target="_blank"}`, `` `code`{.lang-js} ``, `![alt](url){.thumb}`
 * - Trailing attributes on ATX headings: `## Title {.hero #intro}`
 * - Standalone `{.callout}` line immediately after a block (paragraph, heading, blockquote, list, table, code block, horizontal rule) or as the final line of a paragraph
 * - Clean `class` merging when the target element already carries a `class="..."` attribute
 * - Opt-in `data-[a-z0-9-]+` attributes via `attrs({ allowDataAttributes: true })` and custom safe attributes via `attrs({ allowed: [...] })`
 *
 * **Not supported:**
 * - Event-handler attributes (`on*`), `style`, `srcdoc`, URL attributes (`href`, `src`, `action`, `formaction`, `xlink:href`), `xmlns`, or prototype keys — unconditionally blocked even if passed in `allowed`
 * - Arbitrary `data-*` attributes unless `allowDataAttributes: true` is passed
 * - Bare boolean attributes (`{disabled}`) or prose curly braces (`{name}`, `{a: 1}`) — left as literal text
 * - Attributes inside fenced code blocks, indented code blocks, inline code spans (`` `{.not-attr}` ``), or backslash-escaped braces (`\{.not-attr}`)
 * - Raw HTML tag whitelisting → use `htmlWhitelist`
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, headings, bold, attrs } from 'tinymkdown';
 * const md = tinyMarkdown(headings, bold, attrs());
 * md('## Intro {.hero #top}\n\n**Note**{.badge}').html();
 * // '<h2 class="hero" id="top">Intro</h2>\n<p><strong class="badge">Note</strong></p>'
 * ```
 *
 * @param options - Optional attribute allowlist and `data-*` configuration
 * @returns Configured TinyMarkdown plugin
 */
export function attrs(options: AttrsOptions = {}): Plugin {
  const allowDataAttributes = Boolean(options.allowDataAttributes);
  const allowedSet = new Set(
    (options.allowed ?? DEFAULT_ALLOWED)
      .map((name) => name.toLowerCase())
      .filter((name) => !isBlockedAttr(name))
  );
  const relPolicy: LinkRelPolicyOptions = {
    allowOpener: options.allowOpener,
    noreferrer: options.noreferrer,
    nofollow: options.nofollow,
  };

  return [
    {
      id: 'attrs',
      phase: 'block',
      priority: 60, // Runs after all block parsers (codeBlocks, blockquotes, headings, tables, lists, indentedCodeBlocks)
      transform: (blocks) => {
        const result: IRTuple[] = [];

        for (const block of blocks) {
          const [tag, content] = block;

          // Step 1: Trailing `{...}` on headings (`h1`–`h6`)
          if (HEADING_TAG_REGEX.test(tag) && typeof content === 'string' && content.includes('{')) {
            const extracted = extractHeadingAttrs(content, allowedSet, allowDataAttributes);
            if (extracted) {
              const updated: IRTuple =
                block[3] !== undefined
                  ? [tag, extracted.text, block[2], block[3]]
                  : [tag, extracted.text, block[2]];
              result.push(applyAttrsToBlockTuple(updated, extracted.parsed));
              continue;
            }
          }

          // Step 2: Standalone `{...}` paragraph attaching to the preceding block, or final `{...}` line of a paragraph
          if (tag === 'p' && typeof content === 'string' && content.includes('{')) {
            const standalone = parseStandaloneAttrLine(content, allowedSet, allowDataAttributes);
            if (standalone) {
              const targetIdx = findTargetBlockIndex(result);
              if (targetIdx !== -1) {
                result[targetIdx] = applyAttrsToBlockTuple(result[targetIdx], standalone);
                continue;
              }
            } else {
              const lastNl = content.lastIndexOf('\n');
              if (lastNl !== -1) {
                const tailParsed = parseStandaloneAttrLine(
                  content.slice(lastNl + 1),
                  allowedSet,
                  allowDataAttributes
                );
                if (tailParsed) {
                  const trimmedBlock: IRTuple =
                    block[3] !== undefined
                      ? [tag, content.slice(0, lastNl), block[2], block[3]]
                      : [tag, content.slice(0, lastNl), block[2]];
                  result.push(applyAttrsToBlockTuple(trimmedBlock, tailParsed));
                  continue;
                }
              }
            }
          }

          result.push(block);
        }

        return result;
      },
    },
    {
      id: 'attrs',
      phase: 'inline',
      priority: 88, // Runs after inline tags (images, links, emphasis, bold, italics, footnotes) and before typography/brs (90)
      transform: (text, context) =>
        transformInlineAttrs(text, context, allowedSet, allowDataAttributes, relPolicy),
    },
  ];
}

/**
 * Ergonomic class-only wrapper around `attrs()`.
 * Equivalent to `attrs({ ...options, allowed: ['class'] })` — permits `.class` and
 * `class="..."` attributes while stripping `id` and all other attributes (unless
 * `allowDataAttributes: true` is passed).
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, bold, classes } from 'tinymkdown';
 * const md = tinyMarkdown(bold, classes());
 * md('**Notice**{.alert #ignored}').html();
 * // '<p><strong class="alert">Notice</strong></p>'
 * ```
 *
 * @param options - Optional `attrs` options excluding `allowed`
 * @returns Configured TinyMarkdown plugin
 */
export function classes(options: Omit<AttrsOptions, 'allowed'> = {}): Plugin {
  return attrs({ ...options, allowed: ['class'] });
}
