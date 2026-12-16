import type { ParseContext, Plugin } from '../types';

/**
 * CommonMark §2.1 Unicode whitespace: ASCII tab/LF/FF/CR plus Unicode `Zs` space separators.
 * Subpattern breakdown:
 * - [\t\n\f\r]: CommonMark ASCII whitespace control characters.
 * - \p{Zs}: Unicode Space_Separator general category (includes ASCII space U+0020 and U+00A0).
 */
const UNICODE_WHITESPACE = /^[\t\n\f\r\p{Zs}]$/u;

/**
 * CommonMark 0.31.2 §2.1 Unicode punctuation: Unicode general categories P (Punctuation)
 * and S (Symbol, including `$`, `£`, `€`, `+`, `=`, `^`, `~`, `<`, `>`).
 * Subpattern breakdown:
 * - \p{P}: All Unicode punctuation categories (Pc, Pd, Pe, Pf, Pi, Po, Ps).
 * - \p{S}: All Unicode symbol categories (Sc, Sk, Sm, So).
 */
const UNICODE_PUNCTUATION = /^[\p{P}\p{S}]$/u;

/**
 * Void / self-closing HTML tag names that do not open a nesting scope.
 * Subpattern breakdown:
 * - ^<(?:br|hr|img|input|wbr)[\s/>]: Matches void inline tags case-insensitively.
 */
const VOID_TAG_PREFIX = /^<(?:br|hr|img|input|wbr)[\s/>]/i;

interface DelimNode {
  /** Monotonic sequence index for O(1) openersBottom comparisons even after node removal. */
  index: number;
  /** Position of this delimiter run in the output `tokens` array. */
  tokenIndex: number;
  char: '*' | '_';
  /** Remaining unconsumed delimiter count. */
  count: number;
  /** Original run length, used for CommonMark's Rule of 3. */
  origCount: number;
  canOpen: boolean;
  canClose: boolean;
  /** Closing HTML tags emitted on the left of remaining literal delimiters. */
  closeTags: string;
  /** Opening HTML tags emitted on the right of remaining literal delimiters. */
  openTags: string;
  prev: DelimNode | null;
  next: DelimNode | null;
}

/** Classifies a Phase-3 sentinel (`\u001A<id>\u001A`) for flanking: HTML element -> `'a'`, escaped punct -> `'!'`. */
function sentinelChar(sentinel: string, context: ParseContext): string {
  const resolved = context.unstash ? context.unstash(sentinel) : '';
  return resolved.startsWith('<') ? 'a' : '!';
}

/** Removes a delimiter node from its per-scope doubly-linked stack in O(1). */
function unlink(node: DelimNode): void {
  if (node.prev) node.prev.next = node.next;
  if (node.next) node.next.prev = node.prev;
}

/**
 * Linear-time O(N) CommonMark §6.2 emphasis and strong-emphasis delimiter-stack parser.
 *
 * Skips existing HTML tags (`<...>`) and Phase-3 `\u001A<id>\u001A` sentinels so URLs,
 * HTML attributes, and inline code spans are never corrupted. Isolates delimiter chains
 * per HTML container scope so emphasis never crosses mismatched open/close tags (e.g.
 * `*[bar*](/url)`) and never scans across prior closed scopes (guaranteeing strict O(N)
 * worst-case time even with thousands of links/tags).
 *
 * @param text - Phase-5 inline text (post-escaping)
 * @param context - Per-render parse context (used to classify `\u001A` sentinels)
 * @returns Inline HTML string with resolved `<em>` / `<strong>` tags
 */
function parseEmphasis(text: string, context: ParseContext): string {
  // Fast exit when no emphasis delimiters exist in the block
  if (!text.includes('*') && !text.includes('_')) return text;

  const len = text.length;
  const tokens: string[] = [];
  const allDelims: DelimNode[] = [];

  // Per-HTML-container-scope delimiter chains: prevents cross-tag misnesting AND prevents
  // O(N^2) backward walks across unclosed delimiters inside thousands of prior closed tags.
  const scopeHeads: (DelimNode | null)[] = [null];
  const scopeTails: (DelimNode | null)[] = [null];

  // Step 1: Tokenize `text` into plain/tag/sentinel segments and per-scope delimiter chains
  const scopeStack: number[] = [0];
  let prevChar = ' ';
  let segStart = 0;
  let i = 0;

  while (i < len) {
    const ch = text[i];

    // Case A: Skip existing Phase-5 HTML tags (`<...>`) and update container scope
    if (ch === '<') {
      const gt = text.indexOf('>', i + 1);
      if (gt !== -1) {
        const tag = text.slice(i, gt + 1);
        const isClose = tag[1] === '/';
        const isVoid = tag.endsWith('/>') || VOID_TAG_PREFIX.test(tag);

        if (isClose) {
          if (scopeStack.length > 1) scopeStack.pop();
          prevChar = 'a'; // Outside a closed inline element acts as non-ws, non-punct
        } else if (isVoid) {
          prevChar = 'a'; // Void inline element (e.g. <img>) acts as non-ws, non-punct
        } else {
          const newScope = scopeHeads.length;
          scopeHeads.push(null);
          scopeTails.push(null);
          scopeStack.push(newScope);
          prevChar = ' '; // Start of an inline container (e.g. <a>) acts as boundary whitespace
        }

        i = gt + 1;
        continue;
      }
    }

    // Case B: Skip Phase-3 stash sentinels (`\u001A<id>\u001A`)
    if (ch === '\u001A') {
      const end = text.indexOf('\u001A', i + 1);
      if (end !== -1) {
        prevChar = sentinelChar(text.slice(i, end + 1), context);
        i = end + 1;
        continue;
      }
    }

    // Case C: Collect a contiguous run of `*` or `_` delimiters
    if (ch === '*' || ch === '_') {
      if (i > segStart) {
        tokens.push(text.slice(segStart, i));
      }

      const runStart = i;
      while (i < len && text[i] === ch) i++;
      const runLen = i - runStart;

      // Determine the effective character immediately after this delimiter run
      let nextChar = ' ';
      if (i < len) {
        const nc = text[i];
        if (nc === '<') {
          const gt = text.indexOf('>', i + 1);
          if (gt !== -1) {
            // Closing tag ends the current inline container (-> boundary whitespace);
            // opening/void tag starts an inline element (-> non-ws, non-punct).
            nextChar = text[i + 1] === '/' ? ' ' : 'a';
          } else {
            nextChar = nc;
          }
        } else if (nc === '\u001A') {
          const end = text.indexOf('\u001A', i + 1);
          nextChar = end !== -1 ? sentinelChar(text.slice(i, end + 1), context) : nc;
        } else {
          nextChar = String.fromCodePoint(text.codePointAt(i)!);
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
        const node: DelimNode = {
          index: allDelims.length,
          tokenIndex,
          char: ch,
          count: runLen,
          origCount: runLen,
          canOpen,
          canClose,
          closeTags: '',
          openTags: '',
          prev: prevTail,
          next: null,
        };
        if (prevTail) prevTail.next = node;
        else scopeHeads[scope] = node;
        scopeTails[scope] = node;
        allDelims.push(node);
      }

      prevChar = ch;
      segStart = i;
      continue;
    }

    // Plain character: advance by full code point and update `prevChar`
    const cp = text.codePointAt(i)!;
    const step = cp > 0xffff ? 2 : 1;
    prevChar = step === 2 ? String.fromCodePoint(cp) : ch;
    i += step;
  }

  if (segStart < len) {
    tokens.push(text.slice(segStart));
  }

  // Fast exit if no potentially active delimiters were found
  if (allDelims.length === 0) return text;

  // Step 2: Resolve each scope's isolated delimiter chain independently in strict O(N) time.
  // Fixed 12-slot `openersBottom` array indexes `(char, origCount % 3, canOpen)` per scope.
  const openersBottom = new Int32Array(12);

  for (let s = 0; s < scopeHeads.length; s++) {
    let closer = scopeHeads[s];
    if (closer === null) continue;

    openersBottom.fill(-1);

    while (closer !== null) {
      if (!closer.canClose) {
        closer = closer.next;
        continue;
      }

      const bottomKey =
        (closer.char === '_' ? 6 : 0) +
        (closer.origCount % 3) * 2 +
        (closer.canOpen ? 1 : 0);
      const bottomIndex = openersBottom[bottomKey];

      // Search backward within this scope for the nearest compatible opener
      let opener = closer.prev;
      let found = false;

      while (opener !== null && opener.index > bottomIndex) {
        if (opener.canOpen && opener.char === closer.char) {
          // CommonMark Rule of 3: when either run can both open and close, disallow matches
          // whose combined original lengths are a multiple of 3 unless both are multiples of 3.
          const ruleOf3Blocked =
            (opener.canClose || closer.canOpen) &&
            closer.origCount % 3 !== 0 &&
            (opener.origCount + closer.origCount) % 3 === 0;

          if (!ruleOf3Blocked) {
            found = true;
            break;
          }
        }
        opener = opener.prev;
      }

      if (found && opener !== null) {
        const useDelims = closer.count >= 2 && opener.count >= 2 ? 2 : 1;
        const isStrong = useDelims === 2;

        opener.count -= useDelims;
        closer.count -= useDelims;

        // Opening tags accumulate right-to-left (innermost first -> outermost last);
        // closing tags accumulate left-to-right (innermost first -> outermost last).
        opener.openTags = (isStrong ? '<strong>' : '<em>') + opener.openTags;
        closer.closeTags += isStrong ? '</strong>' : '</em>';

        // Discard all intermediate delimiters strictly between `opener` and `closer`
        opener.next = closer;
        closer.prev = opener;

        if (opener.count === 0) unlink(opener);

        if (closer.count === 0) {
          const nextCloser = closer.next;
          unlink(closer);
          closer = nextCloser;
        }
        // If `closer.count > 0`, keep `closer` active to match remaining delimiters
      } else {
        // No opener matched: raise lower bound so future identical closers skip this prefix
        openersBottom[bottomKey] = closer.prev ? closer.prev.index : -1;
        const nextCloser = closer.next;
        if (!closer.canOpen) unlink(closer);
        closer = nextCloser;
      }
    }
  }

  // Step 3: Materialize delimiter tokens (`closeTags + remaining literal chars + openTags`)
  for (const delim of allDelims) {
    if (delim.closeTags || delim.openTags) {
      tokens[delim.tokenIndex] =
        delim.closeTags + delim.char.repeat(delim.count) + delim.openTags;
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
 * import { tinyMarkdown, emphasis } from 'tinymarkdown';
 * const md = tinyMarkdown(emphasis);
 * md('***foo** bar*').html(); // '<p><em><strong>foo</strong> bar</em></p>'
 * ```
 */
export const emphasis: Plugin = [
  {
    phase: 'inline',
    priority: 69,
    transform: parseEmphasis,
  },
];
