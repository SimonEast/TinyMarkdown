import type { IRTuple, Plugin, TagAttributes } from '../types';
import { isSafeUrl } from '../utils';
import { enforceAnchorRel, isExternalHref, type LinkRelPolicyOptions } from '../internal/linkPolicy';

// ============================================================================
// 1. Public Options & Security Allowlists
// ============================================================================

/**
 * Configuration options for the `markdownInHtml` plugin.
 */
export interface MarkdownInHtmlOptions extends LinkRelPolicyOptions {
  /**
   * Permitted container HTML tag names that may activate `markdown="1"|"block"|"span"` parsing.
   * Defaults to 15 safe semantic container tags (`div`, `section`, `article`, `aside`, `details`,
   * `summary`, `figure`, `figcaption`, `header`, `footer`, `main`, `nav`, `blockquote`, `span`, `p`).
   *
   * Dangerous executable/foreign/rawtext tags (`script`, `iframe`, `object`, `embed`, `style`,
   * `svg`, `math`, `frame`, `frameset`, `applet`, `base`, `link`, `meta`) are always hard-blocked
   * even if listed here. For fully trusted raw HTML, use `htmlUnrestricted`.
   */
  allowedTags?: string[];
  /**
   * Permitted HTML attributes preserved on the emitted container tag (supports trailing `*`
   * prefix wildcards such as `'aria-*'` and `'data-*'`).
   * Defaults to `['id', 'class', 'title', 'dir', 'lang', 'role', 'open', 'aria-*', 'data-*']`.
   *
   * Event handlers (`on*`), `style`, `srcdoc`, and `markdown` are always stripped even if listed here.
   * Any opted-in URL-bearing attribute (`href`, `src`, `cite`, `srcset`, `ping`, etc.) is validated
   * via entity-decoded `isSafeUrl()`.
   */
  allowedAttributes?: string[];
}

/** Default safe semantic container HTML tags permitted for Markdown-in-HTML blocks. */
const DEFAULT_ALLOWED_TAGS =
  'div section article aside details summary figure figcaption header footer main nav blockquote span p'.split(
    ' '
  );

/** Default safe attributes preserved on container tags (supports `aria-*` and `data-*` wildcards). */
const DEFAULT_ALLOWED_ATTRIBUTES =
  'id class title dir lang role open aria-* data-*'.split(' ');

/**
 * Dangerous executable, foreign, and document-metadata tags hard-blocked regardless of
 * user-supplied `allowedTags` configuration (docs/SECURITY.md).
 */
const HARD_BLOCKED_TAGS = new Set(
  'script iframe object embed style svg math frame frameset applet base link meta'.split(' ')
);

/** Prototype property names never permitted as emitted attribute keys. */
const PROTOTYPE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Single-URL attributes whose values must pass entity-decoded `isSafeUrl()` validation
 * if a host opts into them via `allowedAttributes` (SEC-03, SEC-15).
 */
const URL_ATTRIBUTES = new Set(
  'href src poster action formaction data cite background longdesc lowsrc dynsrc codebase classid profile manifest icon itemid itemtype usemap archive xlink:href'.split(
    ' '
  )
);

/** Placeholder tag shielding `<p markdown="span">` from downstream Phase-2 block hooks until priority 99. */
const SPAN_P_TAG = '\u001Ap';

// ============================================================================
// 2. Linear-Time Grammar Patterns & Helpers
// ============================================================================

/** HTML5 ASCII whitespace separator (RT-12). */
const WS = /[ \t\n\f\r]+/;

/** Fast-path case-insensitive check for `markdown` attribute before scanning an opening tag. */
const HAS_MARKDOWN_ATTR_REGEX = /markdown/i;

/**
 * Matches a candidate fenced code block opening line (CommonMark §4.5) so `<div markdown="1">`
 * inside fenced code blocks is never touched.
 *
 * Subpattern breakdown:
 * - ^ {0,3}: 0 to 3 leading ASCII spaces.
 * - (`{3,}|~{3,}): 3+ backticks or tildes.
 * - [ \t]*(\S*)(.*)$: Optional info string (backtick fences reject backticks in info string).
 */
const OPEN_FENCE_REGEX = /^ {0,3}(`{3,}|~{3,})[ \t]*(\S*)(.*)$/;

/**
 * Matches a candidate fenced code block closing line (CommonMark §4.5).
 *
 * Subpattern breakdown:
 * - ^ {0,3}: 0 to 3 leading ASCII spaces.
 * - (`+|~+): Closing fence run.
 * - [ \t]*$: Optional trailing horizontal whitespace.
 */
const CLOSE_FENCE_REGEX = /^ {0,3}(`+|~+)[ \t]*$/;

/**
 * Matches the start of a candidate container open tag with 0–3 leading ASCII spaces
 * (4+ spaces or tabs are indented code blocks and never match).
 *
 * Subpattern breakdown:
 * - ^ {0,3}<: 0 to 3 leading ASCII spaces followed by `<`.
 * - ([a-zA-Z][a-zA-Z0-9-]*): HTML tag name (must start with ASCII letter).
 * - (?=[ \t\f\r]): Must be followed by HTML5 horizontal whitespace (since a `markdown` attribute is required).
 */
const OPEN_TAG_START_REGEX = /^ {0,3}<([a-zA-Z][a-zA-Z0-9-]*)(?=[ \t\f\r])/;

/**
 * Matches a closing HTML tag at the end of a line.
 *
 * Subpattern breakdown:
 * - <\/([a-zA-Z][a-zA-Z0-9-]*): Closing tag name.
 * - [ \t]*>[ \t]*$: Optional horizontal whitespace before/after `>`.
 */
const TRAILING_CLOSE_TAG_REGEX = /<\/([a-zA-Z][a-zA-Z0-9-]*)[ \t]*>[ \t]*$/;

/**
 * Matches individual HTML attributes (`key="val"`, `key='val'`, `key=val`, or boolean `key`)
 * using strict HTML5 ASCII whitespace `[ \t\n\f\r]` (RT-12).
 *
 * Subpattern breakdown:
 * - ([a-zA-Z0-9_:-]+): Attribute name.
 * - (?:[ \t\n\f\r]*=[ \t\n\f\r]*(?:"([^"]*)"|'([^']*)'|([^ \t\n\f\r"'=<>`]+)))?: Optional value.
 */
const ATTR_REGEX =
  /([a-zA-Z0-9_:-]+)(?:[ \t\n\f\r]*=[ \t\n\f\r]*(?:"([^"]*)"|'([^']*)'|([^ \t\n\f\r"'=<>`]+)))?/g;

type MarkdownMode = 'block' | 'span';

interface ParsedOpenTag {
  tagName: string;
  mode: MarkdownMode;
  attrs: TagAttributes;
  endIdx: number;
}

interface ContainerFrame {
  tagName: string;
  mode: MarkdownMode;
  attrs: TagAttributes;
  /** Tracks nested plain (non-`markdown`) opening tags of the same tag name so their `</tag>` does not close this container early. */
  sameTagDepth: number;
  /** Accumulated inner lines when `mode === 'span'`. */
  spanLines: string[];
}

/**
 * Decodes numeric (decimal/hex, with optional semicolon) and URL-relevant named HTML entities
 * (`&colon;`, `&tab;`, `&newline;`) before `isSafeUrl()` validation (SEC-03).
 */
const decodeUrlEntities = (str: string): string =>
  str.replace(
    /&(?:#(x[0-9a-f]+|\d+)|(colon|tab|newline));?/gi,
    (_, num, named) =>
      named
        ? named.toLowerCase() === 'colon'
          ? ':'
          : ''
        : +('0' + num) < 65536
          ? String.fromCharCode(+('0' + num))
          : ''
  );

/**
 * Validates every candidate URL in a `srcset`/`imagesrcset` (comma-separated)
 * or `ping` (whitespace-separated) attribute after entity decoding (SEC-15).
 */
function isSafeUrlList(rawValue: string, byComma: boolean): boolean {
  const items = decodeUrlEntities(rawValue)
    .trim()
    .split(byComma ? ',' : WS)
    .map((entry) => (byComma ? entry.trim().split(WS, 1)[0] : entry))
    .filter(Boolean);
  return items.length > 0 && items.every((u) => isSafeUrl(u));
}

/**
 * Counts net unclosed plain open/close occurrences of `tagName` in `text` using a linear
 * `O(N)` scanner (no regex backtracking), ignoring self-closing tags and quoted attributes.
 */
function countSameTagDelta(text: string, tagName: string): number {
  if (!text.includes('<')) return 0;
  let delta = 0;
  let i = 0;
  const len = text.length;
  const tagLen = tagName.length;

  while (i < len) {
    const pos = text.indexOf('<', i);
    if (pos === -1) break;

    const isClose = text[pos + 1] === '/';
    const nameStart = isClose ? pos + 2 : pos + 1;
    const candidate = text.slice(nameStart, nameStart + tagLen).toLowerCase();
    const afterName = text[nameStart + tagLen];

    if (
      candidate === tagName &&
      (afterName === '>' || afterName === '/' || afterName === ' ' || afterName === '\t')
    ) {
      // Scan forward to matching `>` while skipping quoted attribute values
      let j = nameStart + tagLen;
      let closed = false;
      while (j < len) {
        const ch = text[j];
        if (ch === '"' || ch === "'") {
          const qEnd = text.indexOf(ch, j + 1);
          if (qEnd === -1) break;
          j = qEnd + 1;
        } else if (ch === '>') {
          closed = true;
          break;
        } else {
          j++;
        }
      }
      if (closed) {
        if (isClose) {
          delta--;
        } else if (text[j - 1] !== '/') {
          delta++;
        }
        i = j + 1;
        continue;
      }
    }
    i = pos + 1;
  }

  return delta;
}

// ============================================================================
// 3. Opening Tag Parser & Attribute Sanitizer
// ============================================================================

/**
 * Parses a candidate `<tag ... markdown="1"|"block"|"span">` opening tag at the start of `line`
 * in strictly linear `O(N)` time, enforcing tag/attribute allowlists and security hard-blocks.
 */
function parseMarkdownOpenTag(
  line: string,
  allowedTags: Set<string>,
  allowedExactAttrs: Set<string>,
  allowedAttrPrefixes: string[],
  relPolicy: LinkRelPolicyOptions
): ParsedOpenTag | null {
  if (!line.includes('<') || !line.includes('>') || !HAS_MARKDOWN_ATTR_REGEX.test(line)) {
    return null;
  }

  const startMatch = line.match(OPEN_TAG_START_REGEX);
  if (!startMatch) return null;

  const tagName = startMatch[1].toLowerCase();
  if (!allowedTags.has(tagName) || HARD_BLOCKED_TAGS.has(tagName)) {
    return null;
  }

  // Step 1: Linearly scan from end of tag name to closing `>` (skipping quoted values, rejecting `<` / `\u001A`)
  const attrStart = startMatch[0].length;
  let i = attrStart;
  const len = line.length;
  let endIdx = -1;

  while (i < len) {
    const ch = line[i];
    if (ch === '"' || ch === "'") {
      const qEnd = line.indexOf(ch, i + 1);
      if (qEnd === -1) return null;
      i = qEnd + 1;
    } else if (ch === '>') {
      endIdx = i;
      break;
    } else if (ch === '<' || ch === '\u001A') {
      return null;
    } else {
      i++;
    }
  }

  if (endIdx === -1) return null;

  // Reject self-closing tags (e.g. `<div markdown="1" />`)
  let prev = endIdx - 1;
  while (prev >= attrStart && (line[prev] === ' ' || line[prev] === '\t')) prev--;
  if (prev >= attrStart && line[prev] === '/') return null;

  const rawAttrs = line.slice(attrStart, endIdx);

  // Step 2: Parse attributes (HTML5 first-attribute-wins deduplication), detect `markdown` mode, and sanitize
  let mode: MarkdownMode | null = null;
  let seenAttrs: Set<string> | undefined;
  let firstAttrName = '';
  let safeAttrs: Record<string, string> | undefined;
  let hasTargetBlank = false;
  let anchorRelRaw: string | null = null;
  let anchorHref: string | null = null;

  ATTR_REGEX.lastIndex = 0;
  let attrMatch: RegExpExecArray | null;

  while ((attrMatch = ATTR_REGEX.exec(rawAttrs)) !== null) {
    const attrName = attrMatch[1].toLowerCase();
    if (!firstAttrName) {
      firstAttrName = attrName;
    } else {
      if (!seenAttrs) seenAttrs = new Set([firstAttrName]);
      if (seenAttrs.has(attrName)) continue;
      seenAttrs.add(attrName);
    }

    const attrValue = attrMatch[2] ?? attrMatch[3] ?? attrMatch[4];

    // Check `markdown` trigger attribute (stripped from emitted HTML)
    if (attrName === 'markdown') {
      const normalizedVal = attrValue?.toLowerCase();
      if (normalizedVal === '1' || normalizedVal === 'block') {
        mode = 'block';
      } else if (normalizedVal === 'span') {
        mode = 'span';
      } else {
        return null; // `markdown="0"` or unrecognized value does not activate Markdown-in-HTML
      }
      continue;
    }

    // Hard-block event handlers (`on*`), `style`, `srcdoc`, and prototype keys
    if (
      attrName.startsWith('on') ||
      attrName === 'style' ||
      attrName === 'srcdoc' ||
      PROTOTYPE_KEYS.has(attrName)
    ) {
      continue;
    }

    const isAllowed =
      allowedExactAttrs.has(attrName) ||
      allowedAttrPrefixes.some((prefix) => attrName.startsWith(prefix));
    if (!isAllowed) continue;

    // Tabnabbing & frame-targeting hardening when host opts into `<a>` (V11-02 / SEC-23)
    if (tagName === 'a' && attrName === 'target') {
      if (attrValue?.toLowerCase() !== '_blank') continue;
      hasTargetBlank = true;
      if (!safeAttrs) safeAttrs = Object.create(null) as Record<string, string>;
      safeAttrs.target = '_blank';
      continue;
    }

    if (tagName === 'a' && attrName === 'rel') {
      if (attrValue === undefined) continue;
      anchorRelRaw = attrValue;
      continue;
    }

    if (attrValue !== undefined) {
      // Validate opted-in URL-bearing attributes after entity decoding (SEC-03, SEC-15)
      if (
        (URL_ATTRIBUTES.has(attrName) && !isSafeUrl(decodeUrlEntities(attrValue))) ||
        ((attrName === 'srcset' || attrName === 'imagesrcset' || attrName === 'ping') &&
          !isSafeUrlList(attrValue, attrName !== 'ping'))
      ) {
        continue;
      }
      if (tagName === 'a' && attrName === 'href') {
        anchorHref = decodeUrlEntities(attrValue).trim();
      }
      if (!safeAttrs) safeAttrs = Object.create(null) as Record<string, string>;
      // Escape `<` and `>` here; Core `serializeIR` escapes `"` via `escapeAttr()` (SEC-09)
      safeAttrs[attrName] = attrValue.replace(/</g, '&lt;').replace(/>/g, '&gt;');
    } else {
      if (!safeAttrs) safeAttrs = Object.create(null) as Record<string, string>;
      safeAttrs[attrName] = '';
    }
  }

  if (!mode) return null;

  // Enforce link `rel` policy when host opts into `<a>` (V11-02 / SEC-23)
  if (tagName === 'a') {
    const tokens = enforceAnchorRel(
      anchorRelRaw,
      hasTargetBlank,
      isExternalHref(anchorHref),
      relPolicy
    );
    if (tokens.length > 0) {
      if (!safeAttrs) safeAttrs = Object.create(null) as Record<string, string>;
      safeAttrs.rel = tokens.join(' ').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }
  }

  return {
    tagName,
    mode,
    attrs: safeAttrs,
    endIdx: endIdx + 1,
  };
}

// ============================================================================
// 4. Phase-2 Iterative Block Scanner
// ============================================================================

/**
 * Scans `p` tuples iteratively using an explicit container stack, emitting opening/closing
 * IR container tuples for `markdown="1"`/`"block"` and inline leaf tuples for `markdown="span"`,
 * while shielding fenced and indented code blocks.
 */
function transformMarkdownInHtml(
  blocks: IRTuple[],
  allowedTags: Set<string>,
  allowedExactAttrs: Set<string>,
  allowedAttrPrefixes: string[],
  relPolicy: LinkRelPolicyOptions
): IRTuple[] {
  const result: IRTuple[] = [];
  const stack: ContainerFrame[] = [];
  let inFence = false;
  let fenceChar = '';
  let fenceLength = 0;
  let currentP: string[] = [];

  const flushP = () => {
    if (currentP.length > 0) {
      result.push(['p', currentP.join('\n')]);
      currentP = [];
    }
  };

  const emitSpanFrame = (frame: ContainerFrame) => {
    const tag = frame.tagName === 'p' ? SPAN_P_TAG : frame.tagName;
    result.push([tag, frame.spanLines.join('\n').trim(), frame.attrs]);
  };

  const closeAllContainers = () => {
    flushP();
    while (stack.length > 0) {
      const frame = stack.pop()!;
      if (frame.mode === 'span') {
        emitSpanFrame(frame);
      } else {
        result.push([`/${frame.tagName}`]);
      }
    }
  };

  for (const block of blocks) {
    const [tag, content] = block;
    if (tag !== 'p' || typeof content !== 'string') {
      closeAllContainers();
      inFence = false;
      result.push(block);
      continue;
    }

    // Fast path: when outside any active container or fence and no `<` or fence markers exist, pass through
    if (
      stack.length === 0 &&
      !inFence &&
      !content.includes('<') &&
      !content.includes('```') &&
      !content.includes('~~~')
    ) {
      result.push(block);
      continue;
    }

    // Preserve blank line separator inside an open `span` container across Phase 1b chunk boundaries
    const activeTop = stack[stack.length - 1];
    if (activeTop?.mode === 'span' && activeTop.spanLines.length > 0) {
      activeTop.spanLines.push('');
    }

    const lines = content.split('\n');
    for (const line of lines) {
      // Step 1: Shield active fenced code blocks (CommonMark §4.5)
      if (inFence) {
        currentP.push(line);
        const closeMatch = line.match(CLOSE_FENCE_REGEX);
        if (
          closeMatch &&
          closeMatch[1][0] === fenceChar &&
          closeMatch[1].length >= fenceLength
        ) {
          inFence = false;
        }
        continue;
      }

      const top = stack[stack.length - 1];

      // Step 2: Inside a `span` container, collect inline content until matching closing tag
      if (top?.mode === 'span') {
        const closeMatch = line.match(TRAILING_CLOSE_TAG_REGEX);
        if (closeMatch && closeMatch[1].toLowerCase() === top.tagName) {
          const beforeClose = line.slice(0, closeMatch.index);
          const delta = countSameTagDelta(beforeClose, top.tagName);
          if (top.sameTagDepth + delta <= 0) {
            if (beforeClose.length > 0) top.spanLines.push(beforeClose);
            stack.pop();
            emitSpanFrame(top);
            continue;
          }
        }
        top.sameTagDepth = Math.max(0, top.sameTagDepth + countSameTagDelta(line, top.tagName));
        top.spanLines.push(line);
        continue;
      }

      // Step 3: Detect fenced code block opener (passes through untouched to `codeBlocks`)
      const fenceMatch = line.match(OPEN_FENCE_REGEX);
      if (
        fenceMatch &&
        !(fenceMatch[1][0] === '`' && (fenceMatch[2] + fenceMatch[3]).includes('`'))
      ) {
        inFence = true;
        fenceChar = fenceMatch[1][0];
        fenceLength = fenceMatch[1].length;
        currentP.push(line);
        continue;
      }

      // Step 4: Detect `<tag ... markdown="1"|"block"|"span">` opening tag
      const openTag = parseMarkdownOpenTag(
        line,
        allowedTags,
        allowedExactAttrs,
        allowedAttrPrefixes,
        relPolicy
      );
      if (openTag) {
        flushP();
        const afterOpen = line.slice(openTag.endIdx);
        const closeMatch = afterOpen.match(TRAILING_CLOSE_TAG_REGEX);

        if (closeMatch && closeMatch[1].toLowerCase() === openTag.tagName) {
          const inner = afterOpen.slice(0, closeMatch.index);
          if (countSameTagDelta(inner, openTag.tagName) === 0) {
            // Single-line container: `<tag markdown="...">inner</tag>`
            if (openTag.mode === 'span') {
              const emitTag = openTag.tagName === 'p' ? SPAN_P_TAG : openTag.tagName;
              result.push([emitTag, inner.trim(), openTag.attrs]);
            } else {
              result.push([openTag.tagName, undefined, openTag.attrs]);
              if (inner.trim().length > 0) {
                result.push(['p', inner]);
              }
              result.push([`/${openTag.tagName}`]);
            }
            continue;
          }
        }

        // Multi-line container: push frame onto iterative stack
        const frame: ContainerFrame = {
          tagName: openTag.tagName,
          mode: openTag.mode,
          attrs: openTag.attrs,
          sameTagDepth: 0,
          spanLines: [],
        };
        stack.push(frame);

        if (openTag.mode === 'block') {
          result.push([openTag.tagName, undefined, openTag.attrs]);
          if (afterOpen.length > 0) {
            frame.sameTagDepth = Math.max(0, countSameTagDelta(afterOpen, openTag.tagName));
            currentP.push(afterOpen);
          }
        } else if (afterOpen.length > 0) {
          frame.sameTagDepth = Math.max(0, countSameTagDelta(afterOpen, openTag.tagName));
          frame.spanLines.push(afterOpen);
        }
        continue;
      }

      // Step 5: Detect closing tag for the active `block` container frame
      if (top) {
        const closeMatch = line.match(TRAILING_CLOSE_TAG_REGEX);
        if (closeMatch && closeMatch[1].toLowerCase() === top.tagName) {
          const beforeClose = line.slice(0, closeMatch.index);
          const delta = countSameTagDelta(beforeClose, top.tagName);
          if (top.sameTagDepth + delta <= 0) {
            if (beforeClose.trim().length > 0) {
              currentP.push(beforeClose);
            }
            flushP();
            stack.pop();
            result.push([`/${top.tagName}`]);
            continue;
          }
        }
        top.sameTagDepth = Math.max(0, top.sameTagDepth + countSameTagDelta(line, top.tagName));
      }

      currentP.push(line);
    }

    // Flush paragraph chunk at Phase 1b blank-line boundary
    flushP();
  }

  closeAllContainers();

  return result;
}

// ============================================================================
// 5. Exported Plugin Factory
// ============================================================================

/**
 * Markdown Inside HTML Blocks plugin module (strictly opt-in — NOT included in `basicPreset` or `standardPreset`).
 * Implements PHP Markdown Extra / Kramdown / MultiMarkdown / Jekyll `<tag markdown="1">` containers
 * so authors can wrap Markdown blocks or inline spans in semantic HTML elements without requiring
 * extra blank lines around the wrapper tags.
 *
 * Secure by default: only permits a strict allowlist of safe semantic container tags and safe
 * attributes (`id`, `class`, `title`, `dir`, `lang`, `role`, `open`, `aria-*`, `data-*`),
 * hard-blocks dangerous tags (`script`, `iframe`, `object`, `embed`, `style`, `svg`, `math`, etc.)
 * and dangerous attributes (`on*`, `style`, `srcdoc`), enforces `rel="noopener"` (and strips `opener`
 * unless `allowOpener: true`) on opted-in `<a target="_blank">` tags, and routes all inner Markdown
 * through TinyMarkdown's normal Phase-2 block, Phase-4 `escapeHtml`, and Phase-5 inline pipeline.
 *
 * Security posture: unlike `htmlWhitelist()` (which excludes `id` and `class` by default), this
 * opt-in container module permits `id` and `class` by default for styling callouts and layout
 * wrappers. For untrusted input where DOM clobbering or host-CSS collisions are a concern, narrow
 * `allowedAttributes` or pair with `safeOutput({ idPrefix })`.
 *
 * **Supported syntax:**
 * - Block Markdown inside safe HTML containers: `<div class="callout" markdown="1">...</div>`, `<div markdown=1>...</div>`, `<section markdown='block'>...</section>`
 * - Inline-only Markdown without `<p>` wrapping: `<span class="badge" markdown="span">**New**</span>`, `<p class="lead" markdown="span">**Bold**</p>`
 * - Single-line and multi-line containers (with or without blank lines before/after wrapper tags)
 * - Arbitrarily deep nested `<div markdown="1">` containers via an iterative stack (and tracking of plain inner same-tag elements)
 * - Containers inside blockquotes (`> <div markdown="1">...</div>`)
 * - Automatic shielding of `<div markdown="1">` inside fenced (` ``` ` / `~~~`) and indented (4-space / tab) code blocks
 * - Coexistence with `htmlUnrestricted`, `htmlWhitelist()`, and `codeBlocks` (regardless of registration order)
 * - Custom `allowedTags` and `allowedAttributes` options (with URL validation on opted-in URL attributes)
 *
 * **Not supported:**
 * - `markdown="0"` (explicitly disabled — left untouched as literal text or for `htmlUnrestricted` / `htmlWhitelist`)
 * - Self-closing tags (`<div markdown="1" />`) and multi-line opening tags spanning multiple lines
 * - Arbitrary unsanitized raw HTML or `<script>`/`<iframe>`/`<svg>`/`<style>` tags → use `htmlUnrestricted` (trusted input only)
 * - General inline/block HTML allowlisting without `markdown="..."` → use `htmlWhitelist`
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, markdownInHtml, bold, lists } from 'tinymkdown';
 * const md = tinyMarkdown(markdownInHtml(), bold, lists);
 * md('<div class="callout" markdown="1">\n**Bold**\n\n- Item 1\n</div>').html();
 * // '<div class="callout">\n<p><strong>Bold</strong></p>\n<ul>\n<li>Item 1</li>\n</ul>\n</div>'
 * ```
 *
 * @param options - Optional tag and attribute allowlist overrides
 * @returns Configured TinyMarkdown plugin
 */
export function markdownInHtml(options: MarkdownInHtmlOptions = {}): Plugin {
  const allowedTags = new Set(
    (options.allowedTags ?? DEFAULT_ALLOWED_TAGS)
      .map((t) => t.toLowerCase())
      .filter((t) => !HARD_BLOCKED_TAGS.has(t))
  );

  const allowedExactAttrs = new Set<string>();
  const allowedAttrPrefixes: string[] = [];
  for (const rawAttr of options.allowedAttributes ?? DEFAULT_ALLOWED_ATTRIBUTES) {
    const attr = rawAttr.toLowerCase();
    if (attr.endsWith('*') && attr.length > 1) {
      allowedAttrPrefixes.push(attr.slice(0, -1));
    } else {
      allowedExactAttrs.add(attr);
    }
  }

  const relPolicy: LinkRelPolicyOptions = {
    allowOpener: options.allowOpener,
    noreferrer: options.noreferrer,
    nofollow: options.nofollow,
  };

  const run = (blocks: IRTuple[]): IRTuple[] =>
    transformMarkdownInHtml(blocks, allowedTags, allowedExactAttrs, allowedAttrPrefixes, relPolicy);

  return [
    {
      id: 'markdownInHtml',
      phase: 'block',
      priority: 18, // Runs before htmlUnrestricted (19) and codeBlocks (20) while shielding fenced code blocks
      transform: run,
    },
    {
      id: 'markdownInHtml',
      phase: 'block',
      priority: 27, // Runs after blockquotes (25) and before post-blockquote htmlUnrestricted (27.5) / codeBlocks (28)
      transform: (blocks) => (blocks.some(([tag]) => tag === 'blockquote') ? run(blocks) : blocks),
    },
    {
      id: 'markdownInHtml',
      phase: 'block',
      priority: 99, // Restores shielded `<p markdown="span">` leaf tuples right before Phase 3 inline hooks
      transform: (blocks) =>
        blocks.some(([tag]) => tag === SPAN_P_TAG)
          ? blocks.map((b) => (b[0] === SPAN_P_TAG ? (['p', b[1], b[2]] as IRTuple) : b))
          : blocks,
    },
  ];
}
