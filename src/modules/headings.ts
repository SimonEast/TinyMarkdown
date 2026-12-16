import type { IRTuple, Plugin } from '../types';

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
 * Matches an unordered list item (`-`, `*`, `+`) or a thematic break line (3+ `-`, `*`, or `_`),
 * used to prevent Setext underlines from hijacking preceding list items or horizontal rules.
 *
 * Subpattern breakdown:
 * - ^ {0,3}: Allows 0 to 3 leading ASCII spaces.
 * - [-*+](?:[ \t]|$): Matches unordered list marker followed by space/tab or end-of-line.
 * - (?:(?:-[ \t]*){3,}|(?:\*[ \t]*){3,}|(?:_[ \t]*){3,})$: Matches a thematic break line.
 */
const SETEXT_BLOCKER_BULLET_OR_HR_REGEX =
  /^ {0,3}(?:[-*+](?:[ \t]|$)|(?:(?:-[ \t]*){3,}|(?:\*[ \t]*){3,}|(?:_[ \t]*){3,})$)/;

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
 * Checks whether accumulated preceding lines can legally form a Setext heading
 * (returns false if empty or if the preceding block is a list item or thematic break).
 */
function canFormSetext(lines: string[]): boolean {
  if (lines.length === 0) return false;
  const first = lines[0];
  if (SETEXT_BLOCKER_BULLET_OR_HR_REGEX.test(first) || SETEXT_BLOCKER_ANY_OL_REGEX.test(first)) {
    return false;
  }
  if (lines.length > 1) {
    const last = lines[lines.length - 1];
    if (
      SETEXT_BLOCKER_BULLET_OR_HR_REGEX.test(last) ||
      SETEXT_BLOCKER_INTERRUPT_OL_REGEX.test(last)
    ) {
      return false;
    }
  }
  return true;
}

/**
 * Transforms paragraph block tuples into heading IR tuples (`h1`-`h6`).
 * Supports both ATX (`#`) and Setext (`===` / `---`) heading syntax.
 */
function parseHeadingBlock([tag, content, attrs]: IRTuple): IRTuple[] {
  if (tag !== 'p' || typeof content !== 'string') {
    return [[tag, content, attrs]];
  }

  // Fast path: if no `#`, `=`, or `-` present, leave block untouched
  if (!content.includes('#') && !content.includes('=') && !content.includes('-')) {
    return [[tag, content, attrs]];
  }

  const lines = content.split('\n');
  const result: IRTuple[] = [];
  let currentP: string[] = [];

  const flushP = () => {
    if (currentP.length > 0) {
      result.push(['p', currentP.join('\n'), undefined]);
      currentP = [];
    }
  };

  for (const line of lines) {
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

    const setextMatch = line.match(SETEXT_UNDERLINE_REGEX);
    if (setextMatch && currentP.length > 0) {
      // CommonMark §4.3 / §4.4 (#115): leading 4-space/tab-indented lines belong to an
      // indented code block, not a Setext heading. Split them off if paragraph lines follow,
      // or reject the Setext underline when all preceding lines are indented code.
      let firstNonIndented = 0;
      while (
        firstNonIndented < currentP.length &&
        INDENTED_CODE_LINE_REGEX.test(currentP[firstNonIndented])
      ) {
        firstNonIndented++;
      }
      const candidate = firstNonIndented > 0 ? currentP.slice(firstNonIndented) : currentP;
      if (canFormSetext(candidate)) {
        if (firstNonIndented > 0) {
          result.push(['p', currentP.slice(0, firstNonIndented).join('\n'), undefined]);
        }
        const headingText = candidate.join('\n');
        currentP = [];
        const level = setextMatch[1][0] === '=' ? 1 : 2;
        result.push([`h${level}`, headingText, undefined]);
        continue;
      }
    }

    currentP.push(line);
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
 * - Setext headings: `Title\n===` → `<h1>`, `Subtitle\n---` → `<h2>` (including multi-line heading text, 0–3 leading ASCII spaces)
 *
 * **Not supported:**
 * - Heading levels beyond 6 (`#######`), missing whitespace after `#` (`#Heading`), or 4+ leading spaces / tab-indented headings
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
    transform: (blocks) => blocks.flatMap(parseHeadingBlock),
  },
];
