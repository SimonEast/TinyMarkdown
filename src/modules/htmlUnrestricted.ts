import type { IRTuple, ParseContext, Plugin } from '../types';
import { isEscaped } from '../utils';

// ============================================================================
// 1. HTML Block Grammar (CommonMark §4.6 Types 1–7)
// ============================================================================

/**
 * Matches a blank-line separator between blocks produced by Phase 1b partitioning (`/\n\s*\n/`).
 */
const BLANK_GAP_REGEX = /^\n\s*\n$/;

/**
 * Matches a candidate fenced code block opener (0–3 spaces + 3+ backticks or tildes)
 * so `parseHtmlBlocks` (priority 19) passes fenced code lines through untouched to
 * `codeBlocks` (priority 20) while allowing already-open HTML blocks to consume fences
 * verbatim until a blank line (CommonMark §4.6 #161).
 */
const OPEN_FENCE_REGEX = /^ {0,3}(`{3,}|~{3,})[ \t]*(\S*)(.*)$/;

/**
 * Matches a candidate fenced code block closing line (0–3 spaces + backticks or tildes).
 */
const CLOSE_FENCE_REGEX = /^ {0,3}(`+|~+)[ \t]*$/;

/**
 * CommonMark §4.6 Types 1–5 `[start, end]` rules (rawtext, comments, processing instructions,
 * CDATA, and declarations), all of which may span blank lines until their end condition matches.
 * Note: Type 5 (`<![CDATA[`) precedes Type 4 (`<![a-zA-Z]`) so CDATA is not misclassified.
 */
const HTML_BLOCK_RULES: [RegExp, RegExp][] = [
  [/^ {0,3}<(?:pre|script|style|textarea)(?:[ \t>]|$)/i, /<\/(?:pre|script|style|textarea)>/i],
  [/^ {0,3}<!--/, /-->/],
  [/^ {0,3}<\?/, /\?>/],
  [/^ {0,3}<!\[CDATA\[/, /\]\]>/],
  [/^ {0,3}<![a-zA-Z]/, />/],
];

/**
 * CommonMark §4.6 Type 6 start condition: standard block-level HTML tags (62 tag names).
 * Terminates on the next blank line and may interrupt a paragraph.
 */
const HTML_BLOCK_TYPE6_START =
  /^ {0,3}<\/?(?:address|article|aside|base(?:font)?|blockquote|body|caption|center|col(?:group)?|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame(?:set)?|h[1-6]|head(?:er)?|hr|html|iframe|legend|li|link|main|menu(?:item)?|nav|noframes|ol|opt(?:group|ion)|p|param|search|section|summary|t(?:able|body|d|foot|h|head|itle|r|rack)|ul)(?:[ \t]|\/?>|$)/i;

const TAG_NAME = '[a-zA-Z][a-zA-Z0-9-]*';
const attrList = (ws: string, noSentinel = '') =>
  `(?:${ws}+[a-zA-Z_:][a-zA-Z0-9_.:-]*(?:${ws}*=${ws}*(?:[^\\s"'=<>\`${noSentinel}]+|'[^'${noSentinel}]*'|"[^"${noSentinel}]*"))?)*`;

/**
 * CommonMark §4.6 Type 7 start condition: a complete single-line open tag (excluding
 * Type 1 rawtext tag names) or closing tag followed only by optional horizontal whitespace.
 */
const HTML_BLOCK_TYPE7_START = new RegExp(
  `^ {0,3}<(?:(?!(?:pre|script|style|textarea)[ \\t/>])${TAG_NAME}${attrList('[ \\t]')}[ \\t]*\\/?|\\/${TAG_NAME}[ \\t]*)>[ \\t]*$`,
  'i'
);

/**
 * Per-render `context.data` key storing raw HTML block strings so Phase 6b can
 * restore them verbatim via collision-proof `<\u001AhbN>` placeholders without
 * modifying Core Engine serialization.
 */
const HTML_BLOCK_STATE_KEY = Symbol.for('tinymarkdown.htmlUnrestricted.blocks');

/**
 * Matches internal raw HTML block placeholders emitted by `serializeIR`.
 */
const HTML_BLOCK_PLACEHOLDER_REGEX = /<\u001Ahb(\d+)>/g;

// ============================================================================
// 2. Inline Raw HTML Grammar (CommonMark §6.6)
// ============================================================================

/**
 * Sticky (`y`) regex matching a CommonMark §6.6 open tag at the current scanner offset.
 * Excludes `\u001A` inside attribute values so Phase-3 sentinels from `inlineCode` are
 * never nested inside a raw HTML stash (SEC-08).
 */
const INLINE_OPEN_TAG_REGEX = new RegExp(`<${TAG_NAME}${attrList('\\s', '\u001A')}\\s*\\/?>`, 'y');

/**
 * Sticky (`y`) regex matching a CommonMark §6.6 closing tag (no attributes permitted).
 */
const INLINE_CLOSE_TAG_REGEX = new RegExp(`<\\/${TAG_NAME}\\s*>`, 'y');

// ============================================================================
// 3. Phase-2 HTML Block Parser
// ============================================================================

/**
 * Checks if `line` opens a CommonMark §4.6 HTML block.
 * Returns the end-condition regex for Types 1–5, `null` for blank-line-terminated
 * Types 6–7, or `undefined` if the line does not start an HTML block.
 */
function matchHtmlBlockStart(line: string, canInterruptParagraph: boolean): RegExp | null | undefined {
  if (!line.includes('<')) return undefined;
  for (const [start, end] of HTML_BLOCK_RULES) {
    if (start.test(line)) return end;
  }
  if (HTML_BLOCK_TYPE6_START.test(line)) return null;
  // Type 7 cannot interrupt a paragraph and requires a closing `>` on the same line
  if (!canInterruptParagraph && line.includes('>') && HTML_BLOCK_TYPE7_START.test(line)) {
    return null;
  }
  return undefined;
}

/**
 * Returns (creating if needed) the per-render raw HTML block storage list.
 */
function getHtmlBlockStore(context: ParseContext): string[] {
  let store = context.data.get(HTML_BLOCK_STATE_KEY) as string[] | undefined;
  if (!store) {
    store = [];
    context.data.set(HTML_BLOCK_STATE_KEY, store);
  }
  return store;
}

/**
 * Scans `p` tuples for CommonMark §4.6 HTML blocks (Types 1–7) and replaces them
 * with raw placeholder tuples (`['\u001AhbN', undefined, undefined, true]`) so they
 * bypass Phase 3–5 escaping/inline formatting and render without `<p>` wrapping.
 */
function parseHtmlBlocks(blocks: IRTuple[], context?: ParseContext, useRaw = true): IRTuple[] {
  if (!context?.data) return blocks;

  const store = getHtmlBlockStore(context);
  const raw = useRaw ? context.raw : undefined;
  const result: IRTuple[] = [];
  let rawPos = 0;

  let inHtmlBlock = false;
  // `RegExp` for Types 1–5 (span blank lines until end regex matches); `null` for Types 6–7 (end on blank line)
  let endRegex: RegExp | null = null;
  let inFence = false;
  let fenceChar = '';
  let fenceLength = 0;
  let htmlLines: string[] = [];
  let currentP: string[] = [];

  const flushP = () => {
    if (currentP.length > 0) {
      result.push(['p', currentP.join('\n')]);
      currentP = [];
    }
  };

  const flushHtml = () => {
    if (htmlLines.length > 0) {
      const idx = store.push(htmlLines.join('\n')) - 1;
      result.push([`\u001Ahb${idx}`, undefined, undefined, true]);
      htmlLines = [];
    }
    inHtmlBlock = false;
    endRegex = null;
  };

  for (const block of blocks) {
    const [tag, content] = block;
    if (tag !== 'p' || typeof content !== 'string') {
      if (inHtmlBlock) flushHtml();
      inFence = false;
      flushP();
      result.push(block);
      continue;
    }

    // Step 1: Recover exact blank/whitespace-only gap lines between blocks for Types 1–5
    let gapLines: string[] = [''];
    if (raw !== undefined) {
      const idx = raw.indexOf(content, rawPos);
      if (idx !== -1) {
        if (inHtmlBlock && endRegex !== null && idx > rawPos) {
          const gap = raw.slice(rawPos, idx);
          if (BLANK_GAP_REGEX.test(gap)) {
            gapLines = gap.slice(1, -1).split('\n');
          }
        }
        rawPos = idx + content.length;
      }
    }

    if (
      !inHtmlBlock &&
      !inFence &&
      !content.includes('<') &&
      !content.includes('```') &&
      !content.includes('~~~')
    ) {
      result.push(block);
      continue;
    }

    if (inHtmlBlock && endRegex !== null) {
      htmlLines.push(...gapLines);
    }

    // Step 2: Scan lines for HTML block start and end conditions (shielding fenced code blocks)
    const lines = content.split('\n');
    for (const line of lines) {
      if (inFence) {
        currentP.push(line);
        const closeMatch = line.match(CLOSE_FENCE_REGEX);
        if (closeMatch && closeMatch[1][0] === fenceChar && closeMatch[1].length >= fenceLength) {
          inFence = false;
        }
      } else if (inHtmlBlock) {
        htmlLines.push(line);
        if (endRegex !== null && endRegex.test(line)) {
          flushHtml();
        }
      } else {
        const fenceMatch = line.match(OPEN_FENCE_REGEX);
        if (fenceMatch && !(fenceMatch[1][0] === '`' && (fenceMatch[2] + fenceMatch[3]).includes('`'))) {
          inFence = true;
          fenceChar = fenceMatch[1][0];
          fenceLength = fenceMatch[1].length;
          currentP.push(line);
        } else {
          const matchedEnd = matchHtmlBlockStart(line, currentP.length > 0);
          if (matchedEnd !== undefined) {
            flushP();
            inHtmlBlock = true;
            endRegex = matchedEnd;
            htmlLines.push(line);
            // Types 1–5 may start and end on the same line (e.g. `<!-- foo -->*bar*`, `<!DOCTYPE html>`)
            if (endRegex !== null && endRegex.test(line)) {
              flushHtml();
            }
          } else {
            currentP.push(line);
          }
        }
      }
    }

    // Step 3: Blank-line boundary at end of `p` chunk terminates Types 6–7 (and flushes any paragraph)
    if (inHtmlBlock && endRegex === null) {
      flushHtml();
    }
    if (!inHtmlBlock && !inFence && currentP.length === lines.length) {
      result.push(block);
      currentP = [];
    } else {
      flushP();
    }
  }

  if (inHtmlBlock) {
    flushHtml();
  }

  return result;
}

// ============================================================================
// 4. Phase-3 Linear-Time Inline Raw HTML Scanner
// ============================================================================

const isAsciiAlpha = (code: number) => (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
const isWs = (ch: string) => ch === ' ' || ch === '\t' || ch === '\n';

/**
 * Scans `text` in linear `O(N)` time for valid CommonMark §6.6 inline Raw HTML
 * (open tags, closing tags, HTML comments, processing instructions, declarations,
 * and CDATA sections) and stashes matched tokens via `context.stash()`.
 */
function stashInlineRawHtml(text: string, context: ParseContext): string {
  // Fast path: cannot contain any HTML construct without both `<` and `>`
  if (!text.includes('<') || !text.includes('>')) return text;

  const lastGt = text.lastIndexOf('>');
  let out = '';
  let lastCopied = 0;
  let cursor = 0;

  // Monotonic cached positions ensure strictly O(N) scanning even when sentinels
  // or repeated unclosed openers precede a single closing delimiter (-2 = unsearched).
  let nextSentinel = text.indexOf('\u001A');
  const closeCache = [-2, -2, -2, -2];
  const findClose = (slot: number, delim: string, from: number): number => {
    const c = closeCache[slot];
    return c === -2 || (c !== -1 && c < from) ? (closeCache[slot] = text.indexOf(delim, from)) : c;
  };

  while (cursor < lastGt) {
    const pos = text.indexOf('<', cursor);
    if (pos === -1 || pos >= lastGt) break;

    // Step 1: Respect backslash-escaped opening `<` (SEC-11)
    if (isEscaped(text, pos)) {
      cursor = pos + 1;
      continue;
    }

    const next = text[pos + 1];
    let matchEnd = -1;

    // Step 2: Dispatch by second character for O(1) branch selection
    if (next === '!') {
      if (text.startsWith('<!--', pos)) {
        if (text[pos + 4] === '>') {
          // CommonMark 0.31.2 short HTML5 comment `<!-->`
          matchEnd = pos + 5;
        } else if (text.startsWith('->', pos + 4)) {
          // CommonMark 0.31.2 short HTML5 comment `<!--->`
          matchEnd = pos + 6;
        } else {
          const end = findClose(0, '-->', pos + 4);
          if (end !== -1) matchEnd = end + 3;
        }
      } else if (text.startsWith('<![CDATA[', pos)) {
        const end = findClose(1, ']]>', pos + 9);
        if (end !== -1) matchEnd = end + 3;
      } else if (isAsciiAlpha(text.charCodeAt(pos + 2))) {
        const end = findClose(2, '>', pos + 3);
        if (end !== -1) matchEnd = end + 1;
      }
    } else if (next === '?') {
      const end = findClose(3, '?>', pos + 2);
      if (end !== -1) matchEnd = end + 2;
    } else if (next === '/') {
      INLINE_CLOSE_TAG_REGEX.lastIndex = pos;
      const m = INLINE_CLOSE_TAG_REGEX.exec(text);
      if (m) matchEnd = pos + m[0].length;
    } else if (isAsciiAlpha(text.charCodeAt(pos + 1))) {
      INLINE_OPEN_TAG_REGEX.lastIndex = pos;
      const m = INLINE_OPEN_TAG_REGEX.exec(text);
      if (m) matchEnd = pos + m[0].length;
    }

    // Step 3: Skip angle-bracket Markdown link/image destinations (`[...](<url>)` / `![...](<url> "title")`)
    // so Phase-5 `inlineLinkParser` parses them with full `isSafeUrl()` and `sanitizeLinkAttr()` checks (CommonMark #580)
    if (matchEnd !== -1) {
      let prev = pos - 1;
      while (prev >= 0 && isWs(text[prev])) prev--;
      if (prev >= 1 && text[prev] === '(' && text[prev - 1] === ']') {
        let after = matchEnd;
        while (after < text.length && isWs(text[after])) after++;
        const ch = text[after];
        if (ch === ')' || ch === '"' || ch === "'") {
          cursor = pos + 1;
          continue;
        }
      }

      // Step 4: Stash match unless it would nest an existing Phase-3 sentinel (SEC-08)
      if (nextSentinel !== -1 && nextSentinel < pos) {
        nextSentinel = text.indexOf('\u001A', pos);
      }
      if (nextSentinel === -1 || nextSentinel >= matchEnd) {
        out += text.slice(lastCopied, pos) + context.stash(text.slice(pos, matchEnd));
        lastCopied = matchEnd;
        cursor = matchEnd;
        continue;
      }
    }

    cursor = pos + 1;
  }

  return lastCopied === 0 ? text : out + text.slice(lastCopied);
}

// ============================================================================
// 5. Exported Plugin
// ============================================================================

/**
 * HTML Unrestricted plugin module (opt-in only — NOT included in `standardPreset`, `qaPreset`, or `gfmSafePreset`).
 *
 * @security **TRUSTED INPUT ONLY.** This module permits arbitrary raw HTML blocks and inline HTML
 * (including `<script>`, `<iframe>`, `<style>`, and event handlers) verbatim without
 * sanitization. Only use it for trusted Markdown input; for untrusted user content,
 * use `htmlWhitelist` (or `gfmSafePreset` / `qaPreset`) instead.
 *
 * **Supported syntax:**
 * - CommonMark §4.6 HTML blocks (Types 1–7) emitted directly without `<p>` wrapping:
 *   - Type 1 rawtext blocks (`<pre>`, `<script>`, `<style>`, `<textarea>`) spanning blank lines
 *   - Type 2 HTML comments (`<!-- ... -->`) spanning blank lines
 *   - Type 3 processing instructions (`<? ... ?>`) spanning blank lines
 *   - Type 4 declarations (`<!DOCTYPE html>`, `<!ENTITY ...>`)
 *   - Type 5 CDATA sections (`<![CDATA[ ... ]]>`) spanning blank lines
 *   - Type 6 standard block-level HTML tags (`<div>`, `<table>`, `<section>`, etc.) terminating on blank lines
 *   - Type 7 standalone complete open or closing tags alone on a line (cannot interrupt paragraphs)
 * - CommonMark §6.6 inline Raw HTML:
 *   - Valid open tags with boolean, unquoted, single-quoted, or double-quoted attributes (`<span class="x">`, `<user-card id='1' />`)
 *   - Valid closing tags (`</span>`, `</user-card >`)
 *   - HTML comments (including HTML5 `<!-->` and `<!--->`)
 *   - Processing instructions (`<?php ... ?>`), declarations (`<!ELEMENT ...>`), and CDATA (`<![CDATA[...]]>`)
 * - Backslash-escaped `<` (`\<script>`) remains escaped as literal text (`SEC-11`).
 *
 * **Not supported:**
 * - Sanitized/safe HTML allowlisting for untrusted input → use `htmlWhitelist`
 * - Escaping double quotes (`"` → `&quot;`) inside rejected/escaped inline text (Core Engine `escapeHtml` intentionally escapes `&`, `<`, `>` only)
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, htmlUnrestricted } from 'tinymarkdown';
 * const md = tinyMarkdown(htmlUnrestricted);
 * md('<div class="box">\n  <script>alert(1)</script>\n</div>').html();
 * ```
 */
export const htmlUnrestricted: Plugin = [
  {
    phase: 'block',
    priority: 19, // Before codeBlocks (20) so Type 6/7 HTML blocks consume following fences (#161) while shielding active fences
    transform: (blocks, context) => parseHtmlBlocks(blocks, context, true),
  },
  {
    phase: 'block',
    priority: 27.5, // Before post-blockquote codeBlocks (28) to parse HTML blocks inside blockquotes
    transform: (blocks, context) =>
      blocks.some(([tag]) => tag === 'blockquote')
        ? parseHtmlBlocks(blocks, context, false)
        : blocks,
  },
  {
    phase: 'inline',
    priority: 15, // Runs after inlineCode (10) so backtick code spans stay protected
    transform: stashInlineRawHtml,
  },
  {
    phase: 'render',
    priority: 90, // Restores raw HTML blocks after lists (50) and footnotes (60) render hooks
    transform: (html, context) => {
      const store = context?.data?.get(HTML_BLOCK_STATE_KEY) as string[] | undefined;
      if (!store || store.length === 0) return html;
      return html.replace(HTML_BLOCK_PLACEHOLDER_REGEX, (_, idx: string) => store[Number(idx)] ?? '');
    },
  },
];
