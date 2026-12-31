import type { ParseContext, Plugin } from '../types';

/** CommonMark §2.1 Unicode whitespace: ASCII tab/LF/FF/CR plus Unicode `Zs` space separators. */
const UNICODE_WHITESPACE = /^[\t\n\f\r\p{Zs}]$/u;

/** CommonMark 0.31.2 §2.1 Unicode punctuation: Unicode general categories P and S. */
const UNICODE_PUNCTUATION = /^[\p{P}\p{S}]$/u;

/** Void / self-closing HTML tag names that do not open a nesting scope. */
const VOID_TAG_PREFIX = /^<(?:br|hr|img|input|wbr)[\s/>]/i;

/** Tuple slot indices for `DelimNode` (erased at compile time). */
const enum D {
  INDEX = 0, // Monotonic sequence index for O(1) openersBottom comparisons
  TOKEN = 1, // Position of this delimiter run in the output `tokens` array
  CHAR = 2, // '*' | '_'
  COUNT = 3, // Remaining unconsumed delimiter count
  ORIG = 4, // Original run length (for CommonMark's Rule of 3)
  FLAGS = 5, // 2-bit flags: bit 0 (1) = canOpen, bit 1 (2) = canClose
  CLOSE = 6, // Closing HTML tags emitted on the left of remaining literal delimiters
  OPEN = 7, // Opening HTML tags emitted on the right of remaining literal delimiters
  PREV = 8, // Previous DelimNode in scope chain
  NEXT = 9, // Next DelimNode in scope chain
}

type DelimNode = [
  number,
  number,
  '*' | '_',
  number,
  number,
  number,
  string,
  string,
  DelimNode | null,
  DelimNode | null,
];

/** Removes a delimiter node from its per-scope doubly-linked stack in O(1). */
function unlink(node: DelimNode): void {
  if (node[D.PREV]) node[D.PREV][D.NEXT] = node[D.NEXT];
  if (node[D.NEXT]) node[D.NEXT][D.PREV] = node[D.PREV];
}

/**
 * Linear-time O(N) CommonMark §6.2 emphasis and strong-emphasis delimiter-stack parser.
 */
function parseEmphasis(text: string, context: ParseContext): string {
  if (!text.includes('*') && !text.includes('_')) return text;

  const len = text.length;
  const tokens: string[] = [];
  const allDelims: DelimNode[] = [];
  const scopeHeads: (DelimNode | null)[] = [null];
  const scopeTails: (DelimNode | null)[] = [null];
  const scopeStack: number[] = [0];
  let prevChar = ' ';
  let segStart = 0;
  let i = 0;

  const sentinelChar = (start: number, end: number) =>
    (context.unstash?.(text.slice(start, end + 1)) ?? '').startsWith('<') ? 'a' : '!';

  // Step 1: Tokenize `text` into plain/tag/sentinel segments and per-scope delimiter chains
  while (i < len) {
    const ch = text[i];

    // Case A: Skip existing Phase-5 HTML tags (`<...>`) and update container scope
    if (ch === '<') {
      const gt = text.indexOf('>', i + 1);
      if (gt !== -1) {
        const tag = text.slice(i, gt + 1);
        if (tag[1] === '/') {
          if (scopeStack.length > 1) scopeStack.pop();
          prevChar = 'a';
        } else if (tag.endsWith('/>') || VOID_TAG_PREFIX.test(tag)) {
          prevChar = 'a';
        } else {
          scopeStack.push(scopeHeads.length);
          scopeHeads.push(null);
          scopeTails.push(null);
          prevChar = ' ';
        }
        i = gt + 1;
        continue;
      }
    }

    // Case B: Skip Phase-3 stash sentinels (`\u001A<id>\u001A`)
    if (ch === '\u001A') {
      const end = text.indexOf('\u001A', i + 1);
      if (end !== -1) {
        prevChar = sentinelChar(i, end);
        i = end + 1;
        continue;
      }
    }

    // Case C: Collect a contiguous run of `*` or `_` delimiters
    if (ch === '*' || ch === '_') {
      if (i > segStart) tokens.push(text.slice(segStart, i));

      const runStart = i;
      while (i < len && text[i] === ch) i++;
      const runLen = i - runStart;

      // Determine the effective character immediately after this delimiter run
      let nextChar = ' ';
      if (i < len) {
        const nc = text[i];
        if (nc === '<') {
          const gt = text.indexOf('>', i + 1);
          nextChar = gt !== -1 ? (text[i + 1] === '/' ? ' ' : 'a') : nc;
        } else if (nc === '\u001A') {
          const end = text.indexOf('\u001A', i + 1);
          nextChar = end !== -1 ? sentinelChar(i, end) : nc;
        } else {
          nextChar = text.slice(i, i + (text.codePointAt(i)! > 0xffff ? 2 : 1));
        }
      }

      // CommonMark §6.2 left-flanking and right-flanking classification
      const prevIsWs = UNICODE_WHITESPACE.test(prevChar);
      const nextIsWs = UNICODE_WHITESPACE.test(nextChar);
      const prevIsPunct = UNICODE_PUNCTUATION.test(prevChar);
      const nextIsPunct = UNICODE_PUNCTUATION.test(nextChar);

      const leftFlanking = !nextIsWs && (!nextIsPunct || prevIsWs || prevIsPunct);
      const rightFlanking = !prevIsWs && (!prevIsPunct || nextIsWs || nextIsPunct);

      const canOpen =
        ch === '*' ? leftFlanking : leftFlanking && (!rightFlanking || prevIsPunct);
      const canClose =
        ch === '*' ? rightFlanking : rightFlanking && (!leftFlanking || nextIsPunct);

      const tokenIndex = tokens.length;
      tokens.push(text.slice(runStart, i));

      if (canOpen || canClose) {
        const scope = scopeStack[scopeStack.length - 1];
        const prevTail = scopeTails[scope];
        const node: DelimNode = [
          allDelims.length,
          tokenIndex,
          ch,
          runLen,
          runLen,
          (canOpen ? 1 : 0) | (canClose ? 2 : 0),
          '',
          '',
          prevTail,
          null,
        ];
        if (prevTail) prevTail[D.NEXT] = node;
        else scopeHeads[scope] = node;
        scopeTails[scope] = node;
        allDelims.push(node);
      }

      prevChar = ch;
      segStart = i;
      continue;
    }

    // Plain character: advance by full code point and update `prevChar`
    const step = text.codePointAt(i)! > 0xffff ? 2 : 1;
    prevChar = text.slice(i, i + step);
    i += step;
  }

  if (segStart < len) tokens.push(text.slice(segStart));
  if (allDelims.length === 0) return text;

  // Step 2: Resolve each scope's isolated delimiter chain independently in strict O(N) time.
  const openersBottom = new Int32Array(12);

  for (let s = 0; s < scopeHeads.length; s++) {
    let closer = scopeHeads[s];
    if (closer === null) continue;

    openersBottom.fill(-1);

    while (closer !== null) {
      if (!(closer[D.FLAGS] & 2)) {
        closer = closer[D.NEXT];
        continue;
      }

      const bottomKey =
        (closer[D.CHAR] === '_' ? 6 : 0) +
        (closer[D.ORIG] % 3) * 2 +
        (closer[D.FLAGS] & 1);
      const bottomIndex = openersBottom[bottomKey];

      // Search backward within this scope for the nearest compatible opener
      let opener = closer[D.PREV];
      while (opener !== null) {
        if (opener[D.INDEX] <= bottomIndex) {
          opener = null;
          break;
        }
        if (
          opener[D.FLAGS] & 1 &&
          opener[D.CHAR] === closer[D.CHAR] &&
          !(
            ((opener[D.FLAGS] & 2) || (closer[D.FLAGS] & 1)) &&
            closer[D.ORIG] % 3 !== 0 &&
            (opener[D.ORIG] + closer[D.ORIG]) % 3 === 0
          )
        ) {
          break;
        }
        opener = opener[D.PREV];
      }

      if (opener !== null) {
        const useDelims = closer[D.COUNT] >= 2 && opener[D.COUNT] >= 2 ? 2 : 1;
        const tag = useDelims === 2 ? 'strong' : 'em';

        opener[D.COUNT] -= useDelims;
        closer[D.COUNT] -= useDelims;

        opener[D.OPEN] = `<${tag}>${opener[D.OPEN]}`;
        closer[D.CLOSE] += `</${tag}>`;

        opener[D.NEXT] = closer;
        closer[D.PREV] = opener;

        if (opener[D.COUNT] === 0) unlink(opener);

        if (closer[D.COUNT] === 0) {
          const nextCloser = closer[D.NEXT];
          unlink(closer);
          closer = nextCloser;
        }
      } else {
        openersBottom[bottomKey] = closer[D.PREV] ? closer[D.PREV][D.INDEX] : -1;
        const nextCloser = closer[D.NEXT];
        if (!(closer[D.FLAGS] & 1)) unlink(closer);
        closer = nextCloser;
      }
    }
  }

  // Step 3: Materialize delimiter tokens (`closeTags + remaining literal chars + openTags`)
  for (const delim of allDelims) {
    if (delim[D.CLOSE] || delim[D.OPEN]) {
      tokens[delim[D.TOKEN]] =
        delim[D.CLOSE] + delim[D.CHAR].repeat(delim[D.COUNT]) + delim[D.OPEN];
    }
  }

  return tokens.join('');
}

/**
 * Full CommonMark §6.2 emphasis and strong-emphasis plugin module.
 * Drop-in replacement for `bold` + `italics` implementing the linear-time O(N)
 * CommonMark delimiter-stack algorithm (full nesting, Rule of 3, Unicode punctuation
 * flanking, intraword `_` suppression, and HTML/sentinel isolation).
 *
 * Runs at inline priority `69` (strictly after `links` at `68` so link URLs are never
 * corrupted regardless of registration order, and before `bold` at `70` / `italics` at `75`
 * so accidental combinations resolve cleanly without double-wrapping).
 *
 * **Supported syntax:**
 * - Emphasis: `*italic*`, `_italic_`
 * - Strong emphasis: `**bold**`, `__bold__`
 * - Nested & overlapping runs: `***both***` → `<em><strong>both</strong></em>`,
 *   `***foo** bar*`, `**foo *bar **baz** bim* bop**`, `*(*foo*)*`, `_(_foo_)_`
 * - CommonMark Rule of 3, Unicode punctuation flanking (`*$*alpha.`), intraword `_` suppression (`foo_bar_baz`),
 *   and HTML/link scope isolation (`*foo [*bar*](/url)*`, `*[bar*](/url)`)
 *
 * **Not supported:**
 * - Strikethrough (`~~text~~`) — use the dedicated `strikethrough` module
 * - Ultra-minimal regex-only parsing — use the lightweight `bold` and/or `italics` modules instead
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, emphasis } from 'tinymkdown';
 * const md = tinyMarkdown(emphasis);
 * md('***foo** bar*').html(); // '<p><em><strong>foo</strong> bar</em></p>'
 * ```
 */
export const emphasis: Plugin = [
  {
    id: 'emphasis',
    phase: 'inline',
    priority: 69,
    transform: parseEmphasis,
  },
];
