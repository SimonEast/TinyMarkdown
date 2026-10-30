import type { IRTuple, Plugin } from '../types';

/**
 * Matches an ATX heading line starting with 1 to 6 `#` characters.
 * Requires space before heading content (if non-empty) and supports optional closing hashes (e.g. `## Heading ##`).
 *
 * Subpattern breakdown:
 * - ^(#{1,6}): Captures 1 to 6 opening `#` characters indicating heading depth.
 * - (?:[ \t]+(.*?))?: Matches optional space/tab followed by heading content.
 * - (?:[ \t]+#+)?: Matches optional closing `#` sequence preceded by whitespace.
 * - $: Asserts end of line.
 */
const ATX_HEADING_REGEX = /^(#{1,6})(?:[ \t]+(.*?))?(?:[ \t]+#+)?$/;

/**
 * Matches a Setext heading underline formed by one or more `=` or `-` characters,
 * with up to 3 leading indentation spaces and optional trailing whitespace.
 *
 * Subpattern breakdown:
 * - ^[ \t]{0,3}: Allows 0 to 3 leading spaces.
 * - (=+|-+): Captures sequence of 1 or more `=` or `-` characters.
 * - [ \t]*$: Optional trailing spaces/tabs until end of line.
 */
const SETEXT_UNDERLINE_REGEX = /^[ \t]{0,3}(=+|-+)[ \t]*$/;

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
      result.push([`h${level}`, atxMatch[2] ?? '', undefined]);
      continue;
    }

    const setextMatch = line.match(SETEXT_UNDERLINE_REGEX);
    if (setextMatch && currentP.length > 0) {
      const headingText = currentP.join('\n');
      currentP = [];
      const level = setextMatch[1][0] === '=' ? 1 : 2;
      result.push([`h${level}`, headingText, undefined]);
      continue;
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
