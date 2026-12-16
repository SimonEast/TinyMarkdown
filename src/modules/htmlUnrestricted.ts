import type { IRTuple, ParseContext, Plugin } from '../types';
import { isEscaped } from '../utils';

// ============================================================================
// 1. HTML Block Grammar (CommonMark §4.6 Types 1–7)
// ============================================================================

/**
 * Matches a blank-line separator between blocks produced by Phase 1b partitioning (`/\n\s*\n/`).
 *
 * Subpattern breakdown:
 * - ^\n: Leading newline terminating the previous block.
 * - \s*: Zero or more whitespace characters (additional blank lines or whitespace-only lines).
 * - \n$: Trailing newline preceding the next block.
 */
const BLANK_GAP_REGEX = /^\n\s*\n$/;

/**
 * Matches a candidate fenced code block opener (0–3 spaces + 3+ backticks or tildes)
 * so `parseHtmlBlocks` (priority 19) passes fenced code lines through untouched to
 * `codeBlocks` (priority 20) while allowing already-open HTML blocks to consume fences
 * verbatim until a blank line (CommonMark §4.6 #161).
 *
 * Subpattern breakdown:
 * - ^ {0,3}: 0 to 3 leading ASCII spaces.
 * - (`{3,}|~{3,}): 3 or more backticks or tildes.
 * - [ \t]*: Optional horizontal whitespace.
 * - (\S*)(.*)$: First info-string token and remainder (checked for disallowed backticks).
 */
const OPEN_FENCE_REGEX = /^ {0,3}(`{3,}|~{3,})[ \t]*(\S*)(.*)$/;

/**
 * Matches a candidate fenced code block closing line (0–3 spaces + backticks or tildes).
 *
 * Subpattern breakdown:
 * - ^ {0,3}: 0 to 3 leading ASCII spaces.
 * - (`+|~+): Closing fence character run.
 * - [ \t]*$: Optional trailing spaces/tabs only.
 */
const CLOSE_FENCE_REGEX = /^ {0,3}(`+|~+)[ \t]*$/;

/**
 * CommonMark §4.6 Type 1 start condition: rawtext HTML blocks (`<pre>`, `<script>`,
 * `<style>`, `<textarea>`), which may span blank lines until a matching end tag.
 *
 * Subpattern breakdown:
 * - ^ {0,3}: Allows 0 to 3 leading spaces (4+ spaces is an indented code block).
 * - <(?:pre|script|style|textarea): Case-insensitive rawtext tag name.
 * - (?:[ \t>]|$): Followed by horizontal whitespace, `>`, or end of line.
 * - i: Case-insensitive flag.
 */
const HTML_BLOCK_TYPE1_START = /^ {0,3}<(?:pre|script|style|textarea)(?:[ \t>]|$)/i;

/**
 * CommonMark §4.6 Type 1 end condition: any line containing a closing rawtext tag.
 *
 * Subpattern breakdown:
 * - <\/(?:pre|script|style|textarea)>: Closing tag for any Type 1 element (case-insensitive).
 */
const HTML_BLOCK_TYPE1_END = /<\/(?:pre|script|style|textarea)>/i;

/**
 * CommonMark §4.6 Type 2–5 start/end conditions (comments, processing instructions,
 * declarations, and CDATA sections), all of which may span blank lines.
 *
 * Subpattern breakdown:
 * - Type 2: `^ {0,3}<!--` ending on a line containing `-->`.
 * - Type 3: `^ {0,3}<\?` ending on a line containing `?>`.
 * - Type 4: `^ {0,3}<![a-zA-Z]` ending on a line containing `>`.
 * - Type 5: `^ {0,3}<!\[CDATA\[` ending on a line containing `]]>`.
 */
const HTML_BLOCK_TYPE2_START = /^ {0,3}<!--/;
const HTML_BLOCK_TYPE2_END = /-->/;
const HTML_BLOCK_TYPE3_START = /^ {0,3}<\?/;
const HTML_BLOCK_TYPE3_END = /\?>/;
const HTML_BLOCK_TYPE4_START = /^ {0,3}<![a-zA-Z]/;
const HTML_BLOCK_TYPE4_END = />/;
const HTML_BLOCK_TYPE5_START = /^ {0,3}<!\[CDATA\[/;
const HTML_BLOCK_TYPE5_END = /\]\]>/;

/**
 * CommonMark §4.6 Type 6 start condition: standard block-level HTML tags.
 * Terminates on the next blank line and may interrupt a paragraph.
 *
 * Subpattern breakdown:
 * - ^ {0,3}: Allows 0 to 3 leading spaces.
 * - <\/?: Opening `<` or closing `</` delimiter.
 * - (?:address|...|ul): All 62 CommonMark 0.31.2 block-level HTML tag names (case-insensitive).
 * - (?:[ \t]|\/?>|$): Followed by space, tab, `>`, `/>`, or end of line.
 */
const HTML_BLOCK_TYPE6_START =
  /^ {0,3}<\/?(?:address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h1|h2|h3|h4|h5|h6|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul)(?:[ \t]|\/?>|$)/i;

/**
 * CommonMark §4.6 Type 7 start condition: a complete single-line open tag (excluding
 * Type 1 rawtext tag names) or closing tag followed only by optional horizontal whitespace.
 * Terminates on the next blank line and CANNOT interrupt a paragraph.
 *
 * Subpattern breakdown:
 * - ^ {0,3}: Allows 0 to 3 leading spaces.
 * - <(?: ... | ... ): Opening `<` followed by either an open tag or a closing tag:
 *   - Open tag: negative lookahead excluding `pre|script|style|textarea`, ASCII tag name
 *     `[a-zA-Z][a-zA-Z0-9-]*`, zero or more whitespace-separated valid attributes
 *     (`[ \t]+name(?:[ \t]*=[ \t]*(?:unquoted|'single'|"double"))?`), optional `[ \t]*\/?`.
 *   - Closing tag: `\/[a-zA-Z][a-zA-Z0-9-]*[ \t]*`.
 * - >[ \t]*$: Closing `>` followed only by optional spaces/tabs until end of line.
 * - i: Case-insensitive flag (for the Type 1 exclusion lookahead).
 */
const HTML_BLOCK_TYPE7_START =
  /^ {0,3}<(?:(?!(?:pre|script|style|textarea)(?:[ \t/>]))[a-zA-Z][a-zA-Z0-9-]*(?:[ \t]+[a-zA-Z_:][a-zA-Z0-9_.:-]*(?:[ \t]*=[ \t]*(?:[^\s"'=<>`]+|'[^']*'|"[^"]*"))?)*[ \t]*\/?|\/[a-zA-Z][a-zA-Z0-9-]*[ \t]*)>[ \t]*$/i;

/**
 * Per-render `context.data` key storing raw HTML block strings so Phase 6b can
 * restore them verbatim via collision-proof `<\u001AhbN>` placeholders without
 * modifying Core Engine serialization.
 */
const HTML_BLOCK_STATE_KEY = Symbol.for('tinymarkdown.htmlUnrestricted.blocks');

/**
 * Matches internal raw HTML block placeholders emitted by `serializeIR` for
 * `['\u001Ahb<index>', undefined, undefined, true]` tuples.
 *
 * Subpattern breakdown:
 * - <\u001Ahb: Opening placeholder prefix (safe because Phase 1 strips `\u001A` from user input).
 * - (\d+): Captures the zero-based index into the per-render raw HTML block array.
 * - >: Closing delimiter added by `serializeIR`.
 * - g: Global flag.
 */
const HTML_BLOCK_PLACEHOLDER_REGEX = /<\u001Ahb(\d+)>/g;

// ============================================================================
// 2. Inline Raw HTML Grammar (CommonMark §6.6)
// ============================================================================

/**
 * Sticky (`y`) regex matching a CommonMark §6.6 open tag at the current scanner offset.
 * Excludes `\u001A` inside attribute values so Phase-3 sentinels from `inlineCode` are
 * never nested inside a raw HTML stash (SEC-08).
 *
 * Subpattern breakdown:
 * - <[a-zA-Z][a-zA-Z0-9-]*: Opening `<` and valid HTML5 / Web Component tag name.
 * - (?:\s+[a-zA-Z_:][a-zA-Z0-9_.:-]*(?:\s*=\s*(?:[^\s"'=<>`\u001A]+|'[^'\u001A]*'|"[^"\u001A]*"))?)*:
 *   Zero or more whitespace-separated attributes (boolean or key=value with unquoted,
 *   single-quoted, or double-quoted values). Disjoint prefixes ensure linear-time matching.
 * - \s*\/?>: Optional whitespace, optional self-closing `/`, and closing `>`.
 * - y: Sticky flag anchored at `lastIndex`.
 */
const INLINE_OPEN_TAG_REGEX =
  /<[a-zA-Z][a-zA-Z0-9-]*(?:\s+[a-zA-Z_:][a-zA-Z0-9_.:-]*(?:\s*=\s*(?:[^\s"'=<>`\u001A]+|'[^'\u001A]*'|"[^"\u001A]*"))?)*\s*\/?>/y;

/**
 * Sticky (`y`) regex matching a CommonMark §6.6 closing tag (no attributes permitted).
 *
 * Subpattern breakdown:
 * - <\/: Opening `</` delimiter.
 * - [a-zA-Z][a-zA-Z0-9-]*: Valid tag name.
 * - \s*>: Optional trailing whitespace before `>`.
 * - y: Sticky flag anchored at `lastIndex`.
 */
const INLINE_CLOSE_TAG_REGEX = /<\/[a-zA-Z][a-zA-Z0-9-]*\s*>/y;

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
  if (HTML_BLOCK_TYPE1_START.test(line)) return HTML_BLOCK_TYPE1_END;
  if (HTML_BLOCK_TYPE2_START.test(line)) return HTML_BLOCK_TYPE2_END;
  if (HTML_BLOCK_TYPE3_START.test(line)) return HTML_BLOCK_TYPE3_END;
  if (HTML_BLOCK_TYPE5_START.test(line)) return HTML_BLOCK_TYPE5_END;
  if (HTML_BLOCK_TYPE4_START.test(line)) return HTML_BLOCK_TYPE4_END;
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
      result.push(['p', currentP.join('\n'), undefined]);
      currentP = [];
    }
  };

  const flushHtml = () => {
    if (htmlLines.length > 0) {
      const idx = store.length;
      store.push(htmlLines.join('\n'));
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
  let nextCommentClose = -2;
  let nextPiClose = -2;
  let nextCdataClose = -2;
  let nextDeclClose = -2;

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
          if (nextCommentClose === -2 || (nextCommentClose !== -1 && nextCommentClose < pos + 4)) {
            nextCommentClose = text.indexOf('-->', pos + 4);
          }
          if (nextCommentClose !== -1) matchEnd = nextCommentClose + 3;
        }
      } else if (text.startsWith('<![CDATA[', pos)) {
        if (nextCdataClose === -2 || (nextCdataClose !== -1 && nextCdataClose < pos + 9)) {
          nextCdataClose = text.indexOf(']]>', pos + 9);
        }
        if (nextCdataClose !== -1) matchEnd = nextCdataClose + 3;
      } else {
        const declChar = text.charCodeAt(pos + 2);
        // ASCII letter A–Z or a–z: CommonMark §6.6 declaration `<!LETTER ...>`
        if ((declChar >= 65 && declChar <= 90) || (declChar >= 97 && declChar <= 122)) {
          if (nextDeclClose === -2 || (nextDeclClose !== -1 && nextDeclClose < pos + 3)) {
            nextDeclClose = text.indexOf('>', pos + 3);
          }
          if (nextDeclClose !== -1) matchEnd = nextDeclClose + 1;
        }
      }
    } else if (next === '?') {
      if (nextPiClose === -2 || (nextPiClose !== -1 && nextPiClose < pos + 2)) {
        nextPiClose = text.indexOf('?>', pos + 2);
      }
      if (nextPiClose !== -1) matchEnd = nextPiClose + 2;
    } else if (next === '/') {
      INLINE_CLOSE_TAG_REGEX.lastIndex = pos;
      const m = INLINE_CLOSE_TAG_REGEX.exec(text);
      if (m) matchEnd = pos + m[0].length;
    } else {
      const code = text.charCodeAt(pos + 1);
      if ((code >= 65 && code <= 90) || (code >= 97 && code <= 122)) {
        INLINE_OPEN_TAG_REGEX.lastIndex = pos;
        const m = INLINE_OPEN_TAG_REGEX.exec(text);
        if (m) matchEnd = pos + m[0].length;
      }
    }

    // Step 3: Skip angle-bracket Markdown link/image destinations (`[...](<url>)` / `![...](<url> "title")`)
    // so Phase-5 `inlineLinkParser` parses them with full `isSafeUrl()` and `sanitizeLinkAttr()` checks (CommonMark #580)
    if (matchEnd !== -1) {
      let prev = pos - 1;
      while (prev >= 0 && (text[prev] === ' ' || text[prev] === '\t' || text[prev] === '\n')) {
        prev--;
      }
      if (prev >= 1 && text[prev] === '(' && text[prev - 1] === ']') {
        let after = matchEnd;
        while (after < text.length && (text[after] === ' ' || text[after] === '\t' || text[after] === '\n')) {
          after++;
        }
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
