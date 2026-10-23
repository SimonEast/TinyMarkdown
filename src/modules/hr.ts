import type { IRTuple, Plugin } from '../types';

/**
 * Matches thematic breaks (horizontal rules) formed by 3 or more hyphens, asterisks, or underscores.
 * Allows optional horizontal whitespace between characters.
 *
 * Subpattern breakdown:
 * - ^(?:[ \t]*-[ \t]*){3,}\$: 3 or more hyphens with optional horizontal spaces.
 * - ^(?:[ \t]*\*[ \t]*){3,}\$: 3 or more asterisks with optional horizontal spaces.
 * - ^(?:[ \t]*_[ \t]*){3,}\$: 3 or more underscores with optional horizontal spaces.
 */
const HR_REGEX =
  /^(?:[ \t]*-[ \t]*){3,}$|^(?:[ \t]*\*[ \t]*){3,}$|^(?:[ \t]*_[ \t]*){3,}$/;

/**
 * Transforms paragraph block tuples into horizontal rule IR tuples (`['hr']`).
 */
function parseHrBlock([tag, content, attrs]: IRTuple): IRTuple[] {
  if (tag !== 'p' || typeof content !== 'string') {
    return [[tag, content, attrs]];
  }

  // Fast path: if no divider character present, leave block untouched
  if (!content.includes('-') && !content.includes('*') && !content.includes('_')) {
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
    if (HR_REGEX.test(line)) {
      flushP();
      result.push(['hr', undefined, undefined]);
    } else {
      currentP.push(line);
    }
  }
  flushP();

  return result;
}

/**
 * Horizontal rule plugin module.
 * Parses thematic break dividers (`---`, `***`, `___`) into `<hr>` elements.
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, hr } from 'tinymarkdown';
 * const md = tinyMarkdown(hr);
 * md('---').html(); // '<hr>'
 * ```
 */
export const hr: Plugin = [
  {
    phase: 'block',
    priority: 35,
    transform: (blocks) => blocks.flatMap(parseHrBlock),
  },
];
