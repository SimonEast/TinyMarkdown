import { isEscaped } from '../utils';
import { isFenceOpen } from './fenceState';

/**
 * Configuration options for {@link completePartialMarkdown}.
 */
export interface CompletePartialMarkdownOptions {
  /**
   * Auto-close unclosed inline code spans (`` ` ``, ``` `` ```).
   * @default true
   */
  inlineCode?: boolean;
  /**
   * Auto-close unclosed bold and italic delimiters (`**`, `__`, `*`, `_`, `***`,
   * including partial closers such as `**bold*` -> `**bold**`).
   * @default true
   */
  emphasis?: boolean;
  /**
   * Auto-close unclosed GFM strikethrough delimiters (`~~`, including `~~del~` -> `~~del~~`).
   * @default true
   */
  strikethrough?: boolean;
  /**
   * Neutralize incomplete trailing links (`[label](url` -> `label`) and strip
   * incomplete trailing images (`![alt](url` / `![alt` -> `""`) without ever
   * auto-closing `)` on partial URLs.
   * @default true
   */
  links?: boolean;
  /**
   * Strip an incomplete trailing raw HTML tag fragment (`<scr`, `<a href="..."`)
   * instead of auto-closing it with `>`.
   * @default true
   */
  incompleteHtml?: boolean;
}

type Span = [start: number, end: number];

interface DelimiterEntry {
  char: string;
  len: number;
  endPos: number;
}

/**
 * Matches ASCII alphanumeric word characters used to suppress intraword `_` emphasis
 * (e.g. `snake_case_var`).
 *
 * Subpattern breakdown:
 * - [A-Za-z0-9]: Single ASCII letter or digit.
 */
const WORD_CHAR_REGEX = /[A-Za-z0-9]/;

/**
 * Matches the first character after `<` that starts an HTML tag, closing tag,
 * comment, or declaration (`<div`, `</div`, `<!--`, `<!DOC`).
 *
 * Subpattern breakdown:
 * - [a-zA-Z!/]: ASCII letter, `!`, or `/`.
 */
const HTML_TAG_START_REGEX = /[a-zA-Z!/]/;

/** Returns `true` when `ch` is empty (string edge) or ASCII whitespace. */
function isSpaceOrEdge(ch: string): boolean {
  return !ch || ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r';
}

/**
 * Scans backwards from the end of `text` to find the start offset of the active
 * trailing block (immediately after the last blank line `\n[ \t\r]*\n`).
 * Runs in O(tail) time with zero allocations.
 */
function findTrailingBlockStart(text: string): number {
  let i = text.length - 1;
  while (i >= 0) {
    const nl = text.lastIndexOf('\n', i);
    if (nl === -1) return 0;
    let j = nl - 1;
    while (j >= 0 && (text[j] === ' ' || text[j] === '\t' || text[j] === '\r')) {
      j--;
    }
    if (j < 0 || text[j] === '\n') {
      return nl + 1;
    }
    i = j;
  }
  return 0;
}

/**
 * Scans inline backtick code spans in `tail` in strictly linear O(N) time and,
 * when `closeInlineCode` is true, auto-closes a trailing unclosed code span.
 * Returns the updated tail string and sorted protected code span ranges.
 */
function scanAndHealInlineCode(
  tail: string,
  closeInlineCode: boolean
): { tail: string; codeSpans: Span[] } {
  const runs: Array<{ pos: number; len: number }> = [];
  const lastRunByLen = new Map<number, number>();

  // Step 1: Collect all backtick runs and record the last index of each run length
  let i = 0;
  while (i < tail.length) {
    if (tail[i] === '`') {
      const start = i;
      while (i < tail.length && tail[i] === '`') i++;
      const runLen = i - start;
      lastRunByLen.set(runLen, runs.length);
      runs.push({ pos: start, len: runLen });
    } else {
      i++;
    }
  }

  // Step 2: Pair opening runs with matching closing runs; heal a trailing unclosed span
  const codeSpans: Span[] = [];
  for (let r = 0; r < runs.length; r++) {
    const opener = runs[r];
    if (isEscaped(tail, opener.pos)) continue;

    if ((lastRunByLen.get(opener.len) ?? -1) > r) {
      // Find the next run with exact matching length (each skipped inner run is visited once)
      let k = r + 1;
      while (k < runs.length && runs[k].len !== opener.len) k++;
      if (k < runs.length) {
        codeSpans.push([opener.pos, runs[k].pos + runs[k].len]);
        r = k;
        continue;
      }
    }

    // Unclosed inline code span: close only when non-empty content follows the opener
    const contentStart = opener.pos + opener.len;
    if (closeInlineCode && contentStart < tail.length) {
      // Insert a separating space when content ends with a backtick so closing ticks do not merge
      const pad = tail[tail.length - 1] === '`' ? ' ' : '';
      tail += pad + '`'.repeat(opener.len);
    }
    // Protect everything inside the (now-closed or still-open) code span from further healing
    codeSpans.push([opener.pos, tail.length]);
    break;
  }

  return { tail, codeSpans };
}

/**
 * Scans `tail` outside `codeSpans` to record completed link destination ranges
 * `(...)` and, when `neutralize` is true, safely neutralize trailing incomplete
 * links (`[label](url` -> `label`) and strip incomplete images (`![alt](url` /
 * `![alt` / `![alt]` -> `""`).
 *
 * Security rationale:
 * - Never appends `)` to partial `[label](url` (prevents broken relative links like
 *   `href="java"` from `[click](java` and prevents `autolink` from linking partial URLs).
 * - Never auto-closes partial `![alt](url` (prevents firing broken HTTP image requests
 *   on every streamed token).
 */
function scanAndNeutralizeLinks(
  tail: string,
  codeSpans: Span[],
  neutralize: boolean
): { tail: string; mutated: boolean; destSpans: Span[] } {
  const bracketStack: Array<{ start: number; labelStart: number; isImage: boolean }> = [];
  const destSpans: Span[] = [];
  let activeLink: {
    start: number;
    labelStart: number;
    labelEnd: number;
    parenStart: number;
    isImage: boolean;
    parenDepth: number;
  } | null = null;

  let spanIdx = 0;
  let i = 0;
  while (i < tail.length) {
    // Advance past any protected inline code span
    while (spanIdx < codeSpans.length && codeSpans[spanIdx][1] <= i) spanIdx++;
    if (spanIdx < codeSpans.length && i >= codeSpans[spanIdx][0]) {
      i = codeSpans[spanIdx][1];
      continue;
    }

    const ch = tail[i];
    if (ch === '\\' && i + 1 < tail.length) {
      i += 2;
      continue;
    }

    if (ch === '[') {
      const isImage = i > 0 && tail[i - 1] === '!' && !isEscaped(tail, i - 1);
      bracketStack.push({ start: isImage ? i - 1 : i, labelStart: i + 1, isImage });
      i++;
      continue;
    }

    if (ch === ']' && bracketStack.length > 0) {
      const opener = bracketStack.pop()!;
      if (tail[i + 1] === '(') {
        activeLink = {
          start: opener.start,
          labelStart: opener.labelStart,
          labelEnd: i,
          parenStart: i + 1,
          isImage: opener.isImage,
          parenDepth: 1,
        };
        i += 2;
        continue;
      }
      // Strip a dangling `![alt]` at EOF right before `(` arrives
      if (neutralize && opener.isImage && i === tail.length - 1) {
        return { tail: tail.slice(0, opener.start), mutated: true, destSpans };
      }
      i++;
      continue;
    }

    if (activeLink) {
      if (ch === '(') {
        activeLink.parenDepth++;
      } else if (ch === ')') {
        activeLink.parenDepth--;
        if (activeLink.parenDepth === 0) {
          destSpans.push([activeLink.parenStart, i + 1]);
          activeLink = null;
        }
      }
    }

    i++;
  }

  if (neutralize) {
    if (activeLink) {
      const replacement = activeLink.isImage
        ? ''
        : tail.slice(activeLink.labelStart, activeLink.labelEnd);
      return {
        tail: tail.slice(0, activeLink.start) + replacement,
        mutated: true,
        destSpans: destSpans.filter(([, end]) => end <= activeLink!.start),
      };
    }

    // Strip an unclosed trailing `![alt...` image opener before `]` arrives
    for (let k = bracketStack.length - 1; k >= 0; k--) {
      if (bracketStack[k].isImage) {
        const imgStart = bracketStack[k].start;
        return {
          tail: tail.slice(0, imgStart),
          mutated: true,
          destSpans: destSpans.filter(([, end]) => end <= imgStart),
        };
      }
    }
  }

  return { tail, mutated: false, destSpans };
}

/**
 * Strips an incomplete trailing raw HTML tag fragment (`<scr`, `<a href="..."`,
 * `</div`, `<!--`) outside protected code spans. Never appends `>`.
 */
function stripIncompleteHtmlTag(tail: string, codeSpans: Span[]): string {
  const minPos = codeSpans.length > 0 ? codeSpans[codeSpans.length - 1][1] : 0;
  const lt = tail.lastIndexOf('<');
  if (
    lt >= minPos &&
    lt + 1 < tail.length &&
    !isEscaped(tail, lt) &&
    HTML_TAG_START_REGEX.test(tail[lt + 1]) &&
    tail.indexOf('>', lt + 1) === -1
  ) {
    return tail.slice(0, lt);
  }
  return tail;
}

/**
 * Merges two sorted span lists into a single sorted non-overlapping list of
 * ranges to skip during emphasis/strikethrough scanning.
 */
function mergeSkipSpans(a: Span[], b: Span[]): Span[] {
  if (b.length === 0) return a;
  if (a.length === 0) return b;
  const combined = [...a, ...b].sort((x, y) => x[0] - y[0]);
  const merged: Span[] = [combined[0]];
  for (let i = 1; i < combined.length; i++) {
    const prev = merged[merged.length - 1];
    const curr = combined[i];
    if (curr[0] <= prev[1]) {
      if (curr[1] > prev[1]) prev[1] = curr[1];
    } else {
      merged.push(curr);
    }
  }
  return merged;
}

/**
 * Auto-closes unclosed emphasis (`**`, `__`, `*`, `_`, `***`) and strikethrough
 * (`~~`) delimiters in `tail`, inserting closing markers before trailing
 * whitespace so right-flanking CommonMark rules hold.
 */
function healEmphasisAndStrike(
  tail: string,
  skipSpans: Span[],
  healEmphasis: boolean,
  healStrike: boolean
): string {
  // Split trailing whitespace so inserted closing delimiters remain right-flanking
  let coreEnd = tail.length;
  while (coreEnd > 0 && isSpaceOrEdge(tail[coreEnd - 1])) coreEnd--;
  if (coreEnd === 0) return tail;

  const coreTail = tail.slice(0, coreEnd);
  const trailingWs = tail.slice(coreEnd);

  const stack: DelimiterEntry[] = [];
  let spanIdx = 0;
  let i = 0;

  while (i < coreTail.length) {
    while (spanIdx < skipSpans.length && skipSpans[spanIdx][1] <= i) spanIdx++;
    if (spanIdx < skipSpans.length && i >= skipSpans[spanIdx][0]) {
      i = skipSpans[spanIdx][1];
      continue;
    }

    const ch = coreTail[i];
    if (ch === '\\' && i + 1 < coreTail.length) {
      i += 2;
      continue;
    }

    if (ch !== '*' && ch !== '_' && ch !== '~') {
      i++;
      continue;
    }

    const start = i;
    while (i < coreTail.length && coreTail[i] === ch) i++;
    let runLen = i - start;

    if (ch === '~') {
      if (!healStrike || runLen > 2) continue;
      // Single `~` only acts as a partial closer at EOF when `~~` is open on the stack
      if (runLen === 1) {
        const top = stack[stack.length - 1];
        if (i !== coreTail.length || !top || top.char !== '~') continue;
      }
    } else {
      if (!healEmphasis || runLen > 3) continue;
    }

    const prev = start > 0 ? coreTail[start - 1] : '';
    const next = i < coreTail.length ? coreTail[i] : '';

    // Flanking rules: `_` cannot open/close intraword (or open directly after `/` in URLs)
    const canOpen =
      !isSpaceOrEdge(next) && (ch !== '_' || (!WORD_CHAR_REGEX.test(prev) && prev !== '/'));
    const canClose = !isSpaceOrEdge(prev) && (ch !== '_' || !WORD_CHAR_REGEX.test(next));

    // Step 1: Close matching delimiters on the stack (LIFO)
    if (canClose) {
      while (runLen > 0 && stack.length > 0) {
        const top = stack[stack.length - 1];
        if (top.char !== ch) break;

        if (runLen === top.len) {
          stack.pop();
          runLen = 0;
        } else if (runLen < top.len) {
          // Only partially consume an opener when this run cannot open an inner span
          // (e.g. `**bold*` at EOF or `***bold** and`), preserving `**a*b` -> `**a*b***`.
          if (!canOpen) {
            top.len -= runLen;
            runLen = 0;
          } else {
            break;
          }
        } else {
          // `runLen > top.len` (e.g. `***` closing inner `*` then outer `**`)
          runLen -= top.len;
          stack.pop();
        }
      }
    }

    // Step 2: Push any remaining left-flanking opener onto the stack
    if (runLen > 0 && canOpen) {
      // Avoid pushing a bare single `~` as an opener
      if (ch === '~' && runLen < 2) continue;
      stack.push({ char: ch, len: runLen, endPos: i });
    }
  }

  // Drop bare openers at EOF that have no content following them
  while (stack.length > 0 && stack[stack.length - 1].endPos >= coreTail.length) {
    stack.pop();
  }

  if (stack.length === 0) return tail;

  let closing = '';
  for (let k = stack.length - 1; k >= 0; k--) {
    closing += stack[k].char.repeat(stack[k].len);
  }

  return coreTail + closing + trailingWs;
}

/**
 * Completes partial/unclosed Markdown syntax in the active trailing block so
 * progressive LLM/AI streams render smoothly without flashing raw delimiters,
 * broken relative links, premature image fetches, or partial HTML tags.
 *
 * Call this on every streaming frame before `md.render(...)`, then render the
 * raw unhealed buffer once the stream finishes.
 *
 * **Supported syntax:**
 * - Unclosed inline code spans (`` `code `` -> `` `code` ``, `` ``a `b` `` -> `` ``a `b` `` ``)
 * - Unclosed bold and italic delimiters (`**bold`, `__bold`, `*em`, `_em`, `***both`,
 *   partial closers like `**bold*` -> `**bold**`, and nested `**bold *em` -> `**bold *em***`)
 * - Unclosed GFM strikethrough (`~~old` -> `~~old~~`, `~~old~` -> `~~old~~`)
 * - Safe neutralization of incomplete trailing links (`[label](https://ex` -> `label`,
 *   never auto-closing `)`) and images (`![alt](https://ex` / `![alt` -> `""`)
 * - Safe stripping of incomplete trailing raw HTML tags (`<scr`, `<a href="..."`,
 *   never auto-closing `>`)
 * - Automatic pass-through inside open fenced code blocks (```` ``` ```` / `~~~`)
 *   and strict scoping to the trailing block after the last blank line
 *
 * **Not supported:**
 * - Stateful block caching or incremental DOM diffing -> planned for Phase 2 (`createMarkdownStream`)
 * - Partial GFM table header/delimiter synthesis (TinyMarkdown's `tables` module already streams partial body rows natively)
 * - Auto-closing raw HTML tags or partial link/image URLs (intentionally disabled for security)
 * - Block-level marker suppression for dangling `###`, `- `, or `>` shells
 *
 * Example:
 * ```ts
 * import { tinyMarkdownGfmSafe } from 'tinymarkdown';
 * import { completePartialMarkdown } from 'tinymarkdown/streaming';
 *
 * // While streaming:
 * const html = tinyMarkdownGfmSafe.render(completePartialMarkdown('Hello **world'));
 * // '<p>Hello <strong>world</strong></p>'
 * ```
 *
 * @param markdown - Partial Markdown buffer accumulated so far from a stream
 * @param options - Optional flags to toggle individual healing passes
 * @returns Healed Markdown safe to pass to any TinyMarkdown parser instance
 */
export function completePartialMarkdown(
  markdown: string,
  options: CompletePartialMarkdownOptions = {}
): string {
  if (!markdown) return markdown;

  // Step 1: Never mutate content inside an open fenced code block
  if (isFenceOpen(markdown)) return markdown;

  const {
    inlineCode = true,
    emphasis = true,
    strikethrough = true,
    links = true,
    incompleteHtml = true,
  } = options;

  // Step 2: Scope healing linearly to the active trailing block after the last blank line
  const tailStart = findTrailingBlockStart(markdown);
  const prefix = tailStart > 0 ? markdown.slice(0, tailStart) : '';
  let tail = tailStart > 0 ? markdown.slice(tailStart) : markdown;
  if (!tail) return markdown;

  // Step 3: Scan and optionally close unclosed inline code spans first so code stays protected
  let { tail: codeHealedTail, codeSpans } = scanAndHealInlineCode(tail, inlineCode);
  tail = codeHealedTail;

  // Step 4: Neutralize incomplete trailing links/images and collect completed link destinations
  const linkResult = scanAndNeutralizeLinks(tail, codeSpans, links);
  tail = linkResult.tail;
  if (linkResult.mutated) {
    // Re-index code spans on the shortened tail (label shifted left by 1 when `[` was removed)
    ({ tail, codeSpans } = scanAndHealInlineCode(tail, inlineCode));
  }

  // Step 5: Strip any incomplete trailing raw HTML tag fragment outside code spans (never append `>`)
  if (incompleteHtml) {
    tail = stripIncompleteHtmlTag(tail, codeSpans);
  }

  // Step 6: Auto-close unclosed emphasis and strikethrough delimiters outside code & link URLs
  if (emphasis || strikethrough) {
    const skipSpans = mergeSkipSpans(codeSpans, linkResult.destSpans);
    tail = healEmphasisAndStrike(tail, skipSpans, emphasis, strikethrough);
  }

  return prefix + tail;
}
