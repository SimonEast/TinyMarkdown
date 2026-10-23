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
 * Transforms paragraph block tuples into heading IR tuples (`h1`-`h6`).
 */
function parseHeadingBlock([tag, content, attrs]: IRTuple): IRTuple[] {
  if (tag !== 'p' || typeof content !== 'string') {
    return [[tag, content, attrs]];
  }

  // Fast path: if no `#` present, leave block untouched
  if (!content.includes('#')) {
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
    const match = line.match(ATX_HEADING_REGEX);
    if (match) {
      flushP();
      const level = match[1].length;
      result.push([`h${level}`, match[2] ?? '', undefined]);
    } else {
      currentP.push(line);
    }
  }
  flushP();

  return result;
}

/**
 * Headings plugin module.
 * Parses ATX-style headings (`#` through `######`) into `h1` through `h6` block elements.
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, headings } from 'tinymarkdown';
 * const md = tinyMarkdown(headings);
 * md('# Hello World').html(); // '<h1>Hello World</h1>'
 * ```
 */
export const headings: Plugin = [
  {
    phase: 'block',
    priority: 30,
    transform: (blocks) => blocks.flatMap(parseHeadingBlock),
  },
];
