import type { IRTuple, ParseContext, Plugin } from '../types';

/**
 * Shared Symbol under `context.data` populated by `blockquotes` to mark 0-based line indices
 * inside a specific paragraph `IRTuple` that were absorbed via lazy continuation
 * (CommonMark §4.3 / #93: a Setext heading underline cannot be a lazy continuation line).
 */
const BQ_LAZY_LINES_KEY = Symbol.for('tinymarkdown.bq.lazyLines');

/**
 * Matches an ATX heading line with 0 to 3 leading spaces and 1 to 6 opening `#` characters.
 * Requires horizontal whitespace or end-of-line immediately after the opening `#` run.
 *
 * Subpattern breakdown:
 * - ^ {0,3}: Allows 0 to 3 leading ASCII spaces only (tabs or 4+ spaces are not headings).
 * - (#{1,6}): Captures 1 to 6 opening `#` characters indicating heading depth.
 * - (?:[ \t]+(.*)|[ \t]*)$: Captures heading content after space/tab, or allows an empty heading.
 */
const ATX_HEADING_REGEX = /^ {0,3}(#{1,6})(?:[ \t]+(.*)|[ \t]*)$/;

/**
 * Matches an optional closing `#` sequence on an already edge-trimmed ATX heading string.
 *
 * Subpattern breakdown:
 * - (?:^|[ \t]): Either the entire trimmed content is `#`s (empty heading like `### ###`)
 *   or the closing `#` run is preceded by a space/tab.
 * - #+$: One or more closing `#` characters at the end of the trimmed content.
 */
const ATX_CLOSING_HASHES_REGEX = /(?:^|[ \t])#+$/;

/**
 * Matches a Setext heading underline formed by one or more `=` or `-` characters,
 * with up to 3 leading spaces and optional trailing horizontal whitespace.
 *
 * Subpattern breakdown:
 * - ^ {0,3}: Allows 0 to 3 leading ASCII spaces only (tabs cannot start a Setext underline).
 * - (=+|-+): Captures sequence of 1 or more `=` or `-` characters.
 * - [ \t]*$: Optional trailing spaces/tabs until end of line.
 */
const SETEXT_UNDERLINE_REGEX = /^ {0,3}(=+|-+)[ \t]*$/;

/**
 * Matches a thematic break line (3 or more `-`, `*`, or `_` with optional spaces/tabs),
 * used to split preceding horizontal rules off before a Setext heading (#96) and prevent
 * Setext underlines from hijacking a thematic break.
 *
 * Subpattern breakdown:
 * - ^ {0,3}: Allows 0 to 3 leading ASCII spaces.
 * - (?:(?:-[ \t]*){3,}|(?:\*[ \t]*){3,}|(?:_[ \t]*){3,})$: 3+ matching divider markers with optional spaces/tabs.
 */
const THEMATIC_BREAK_REGEX = /^ {0,3}(?:(?:-[ \t]*){3,}|(?:\*[ \t]*){3,}|(?:_[ \t]*){3,})$/;

/**
 * Matches an unordered list item (`-`, `*`, `+`) at the start of a line,
 * used to prevent Setext underlines from hijacking preceding list items.
 *
 * Subpattern breakdown:
 * - ^ {0,3}: Allows 0 to 3 leading ASCII spaces.
 * - [-*+]: Unordered list marker character.
 * - (?:[ \t]|$): Followed by space/tab or end-of-line.
 */
const SETEXT_BLOCKER_BULLET_REGEX = /^ {0,3}[-*+](?:[ \t]|$)/;

/**
 * Matches any ordered list marker (`1.`, `14)`, etc.) at the start of a block.
 *
 * Subpattern breakdown:
 * - ^ {0,3}: Allows 0 to 3 leading ASCII spaces.
 * - \d{1,9}[.)]: 1 to 9 digits followed by `.` or `)`.
 * - (?:[ \t]|$): Followed by space/tab or end of line (empty item).
 */
const SETEXT_BLOCKER_ANY_OL_REGEX = /^ {0,3}\d{1,9}[.)](?:[ \t]|$)/;

/**
 * Matches a paragraph-interrupting ordered list marker (`1.` or `1)`).
 *
 * Subpattern breakdown:
 * - ^ {0,3}: Allows 0 to 3 leading ASCII spaces.
 * - 1[.)]: Specifically marker `1.` or `1)`.
 * - [ \t]: Followed by space/tab (empty list items cannot interrupt paragraphs).
 */
const SETEXT_BLOCKER_INTERRUPT_OL_REGEX = /^ {0,3}1[.)][ \t]/;

/**
 * Matches a line indented by at least 4 columns (4 spaces, or 0–3 spaces followed by a tab),
 * which begins an indented code block rather than a paragraph (CommonMark §4.4).
 *
 * Subpattern breakdown:
 * - ^(?: {4}| {0,3}\t): Matches 4 leading ASCII spaces or 0–3 spaces followed by 1 tab.
 */
const INDENTED_CODE_LINE_REGEX = /^(?: {4}| {0,3}\t)/;

/**
 * Strips leading ASCII spaces and tabs in strict O(n) time (avoids regex backtracking
 * on long whitespace runs and preserves NBSP per CommonMark §4.2 / §4.3).
 */
function trimLeadingSpacesAndTabs(str: string): string {
  let start = 0;
  const end = str.length;
  while (start < end && (str[start] === ' ' || str[start] === '\t')) start++;
  return start > 0 ? str.slice(start) : str;
}

/**
 * Strips leading and trailing ASCII spaces and tabs in strict O(n) time
 * (avoids regex backtracking on long whitespace runs and preserves NBSP per CommonMark §4.2).
 */
function trimSpacesAndTabs(str: string): string {
  let start = 0;
  let end = str.length;
  while (start < end && (str[start] === ' ' || str[start] === '\t')) start++;
  while (end > start && (str[end - 1] === ' ' || str[end - 1] === '\t')) end--;
  return str.slice(start, end);
}

/**
 * Checks in O(1) whether `lines[start..]` can legally form a Setext heading
 * (returns false if empty or if the preceding block is a list item or thematic break).
 */
function canFormSetext(lines: string[], start: number): boolean {
  const count = lines.length - start;
  if (count <= 0) return false;
  const first = lines[start];
  if (
    SETEXT_BLOCKER_BULLET_REGEX.test(first) ||
    THEMATIC_BREAK_REGEX.test(first) ||
    SETEXT_BLOCKER_ANY_OL_REGEX.test(first)
  ) {
    return false;
  }
  if (count > 1) {
    const last = lines[lines.length - 1];
    if (
      SETEXT_BLOCKER_BULLET_REGEX.test(last) ||
      THEMATIC_BREAK_REGEX.test(last) ||
      SETEXT_BLOCKER_INTERRUPT_OL_REGEX.test(last)
    ) {
      return false;
    }
  }
  return true;
}

/**
 * Transforms paragraph block tuples into heading IR tuples (`h1`-`h6`).
 * Supports both ATX (`#`) and Setext (`===` / `---`) heading syntax in strict O(N) time.
 */
function parseHeadingBlock(block: IRTuple, context?: ParseContext): IRTuple[] {
  const [tag, content] = block;
  if (tag !== 'p' || typeof content !== 'string') {
    return [block];
  }

  // Fast path: if no `#`, `=`, or `-` present, leave block untouched
  if (!content.includes('#') && !content.includes('=') && !content.includes('-')) {
    return [block];
  }

  const lazyLines = (
    context?.data.get(BQ_LAZY_LINES_KEY) as WeakMap<IRTuple, Set<number>> | undefined
  )?.get(block);
  const lines = content.split('\n');
  const result: IRTuple[] = [];
  let currentP: string[] = [];
  // Track the first non-indented line after the latest thematic break in O(1) to avoid
  // O(N^2) backward rescans on repeated failed Setext underlines (e.g. `- item\n=\n=...`).
  let firstNonIndentedIdx = -1;

  const flushP = () => {
    if (currentP.length > 0) {
      result.push(['p', currentP.join('\n'), undefined]);
      currentP = [];
      firstNonIndentedIdx = -1;
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const atxMatch = line.match(ATX_HEADING_REGEX);
    if (atxMatch) {
      flushP();
      const level = atxMatch[1].length;
      // Trim outer spaces/tabs, strip optional closing `#` run, then trim again
      const trimmed = trimSpacesAndTabs(atxMatch[2] ?? '');
      const headingText = trimSpacesAndTabs(trimmed.replace(ATX_CLOSING_HASHES_REGEX, ''));
      result.push([`h${level}`, headingText, undefined]);
      continue;
    }

    // CommonMark §4.3 (#93): a Setext underline cannot be a blockquote lazy continuation line
    const setextMatch = !lazyLines?.has(i) ? line.match(SETEXT_UNDERLINE_REGEX) : null;
    if (setextMatch && firstNonIndentedIdx !== -1) {
      // Step 1: O(1) prefix boundary past any preceding thematic break (#96) and leading
      // 4-space/tab-indented code lines (#115); validate without copying currentP first.
      const prefixEnd = firstNonIndentedIdx;
      if (canFormSetext(currentP, prefixEnd)) {
        if (prefixEnd > 0) {
          result.push(['p', currentP.slice(0, prefixEnd).join('\n'), undefined]);
        }
        const candidate = prefixEnd > 0 ? currentP.slice(prefixEnd) : currentP;
        const headingText = trimSpacesAndTabs(
          candidate.map(trimLeadingSpacesAndTabs).join('\n')
        );
        currentP = [];
        firstNonIndentedIdx = -1;
        const level = setextMatch[1][0] === '=' ? 1 : 2;
        result.push([`h${level}`, headingText, undefined]);
        continue;
      }
    }

    const idx = currentP.length;
    currentP.push(line);
    if (THEMATIC_BREAK_REGEX.test(line)) {
      firstNonIndentedIdx = -1;
    } else if (firstNonIndentedIdx === -1 && !INDENTED_CODE_LINE_REGEX.test(line)) {
      firstNonIndentedIdx = idx;
    }
  }
  flushP();

  return result;
}

/**
 * Headings plugin module.
 * Parses ATX-style headings (`#` through `######`) and Setext-style headings (`===` / `---`)
 * into `h1` through `h6` block elements.
 *
 * **Supported syntax:**
 * - ATX headings (levels 1–6): `# H1` through `###### H6` (0–3 leading ASCII spaces, space/tab after `#`)
 * - Optional closing `#` sequence preceded by space/tab (`## Heading ##`) and empty ATX headings (`##`)
 * - Setext headings: `Title\n===` → `<h1>`, `Subtitle\n---` → `<h2>` (0–3 leading ASCII spaces on text and underline, multi-line heading text with per-line leading and outer trailing spaces/tabs trimmed)
 * - Consecutive Setext headings following a thematic break (`---\nFoo\n---\nBar\n---`)
 *
 * **Not supported:**
 * - Heading levels beyond 6 (`#######`), missing whitespace after `#` (`#Heading`), or 4+ leading spaces / tab-indented headings or Setext underlines
 * - Setext underlines on blockquote lazy continuation lines (rendered as literal paragraph text per CommonMark §4.3)
 * - Custom heading ID attributes (`# Title {#custom-id}`) or auto-generated slug `id` attributes
 * - Standalone horizontal rules (`---`, `***`, `___`) → use `hr`
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, headings } from 'tinymarkdown';
 * const md = tinyMarkdown(headings);
 * md('# Hello World').html(); // '<h1>Hello World</h1>'
 * md('Title\n=====').html(); // '<h1>Title</h1>'
 * ```
 */
export const headings: Plugin = [
  {
    phase: 'block',
    priority: 30,
    transform: (blocks, context) => blocks.flatMap((block) => parseHeadingBlock(block, context)),
  },
];
