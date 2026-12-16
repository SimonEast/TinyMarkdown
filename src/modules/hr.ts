import type { IRTuple, Plugin } from '../types';

/**
 * Matches thematic breaks (horizontal rules) formed by 3 or more hyphens, asterisks, or underscores,
 * with 0 to 3 leading ASCII spaces and optional horizontal whitespace between/after markers.
 *
 * Subpattern breakdown:
 * - ^ {0,3}: Allows 0 to 3 leading ASCII spaces only (4+ spaces or tabs are not thematic breaks).
 * - (?:-[ \t]*){3,}: 3 or more hyphens with optional trailing spaces/tabs per marker.
 * - (?:\*[ \t]*){3,}: 3 or more asterisks with optional trailing spaces/tabs per marker.
 * - (?:_[ \t]*){3,}: 3 or more underscores with optional trailing spaces/tabs per marker.
 * - $: Asserts end of line.
 */
const HR_REGEX = /^ {0,3}(?:(?:-[ \t]*){3,}|(?:\*[ \t]*){3,}|(?:_[ \t]*){3,})$/;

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
 * **Supported syntax:**
 * - Three or more hyphens, asterisks, or underscores on a line: `---`, `***`, `___`
 * - Optional 0–3 leading ASCII spaces and spaces/tabs between or after markers: `- - -`, ` * * * `
 *
 * **Not supported:**
 * - Mixed characters on the same line (`-*-`), fewer than 3 markers (`--`, `**`, `__`), or trailing non-whitespace text (`--- foo`)
 * - Lines indented by 4+ spaces or tabs → use `indentedCodeBlocks`
 * - Setext `<h2>` underlines (`Heading\n---`) → handled by `headings` (at higher block priority 30)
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
