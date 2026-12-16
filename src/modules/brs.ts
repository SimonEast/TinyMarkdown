import type { Plugin } from '../types';

/**
 * Strips trailing ASCII spaces from a string in strict O(n) time
 * (avoids regex backtracking on long whitespace runs and preserves NBSP).
 */
function trimTrailingSpaces(str: string): string {
  let end = str.length;
  while (end > 0 && str[end - 1] === ' ') end--;
  return end === str.length ? str : str.slice(0, end);
}

/**
 * Converts hard line breaks (2+ trailing spaces or trailing `\`) into `<br>\n`,
 * strips leading spaces on every paragraph/continuation line (CommonMark §4.8 / §6.7–6.8),
 * and strips trailing spaces before soft line breaks and at block end in strict O(n) time.
 */
function transformLineBreaks(text: string): string {
  const lines = text.split('\n');
  const last = lines.length - 1;
  return lines
    .map((raw, i) => {
      const line = raw.replace(/^ +/, '');
      if (i === last) return trimTrailingSpaces(line);
      if (line.endsWith('  ')) return trimTrailingSpaces(line) + '<br>';
      return line.endsWith('\\') ? line.slice(0, -1) + '<br>' : trimTrailingSpaces(line);
    })
    .join('\n');
}

/**
 * Line breaks plugin module.
 * Converts two trailing spaces or a trailing backslash before a newline into `<br>\n`,
 * strips leading ASCII spaces on paragraph/continuation lines, and trims trailing ASCII
 * spaces before soft line breaks and at block end (CommonMark §4.8, §6.7, §6.8).
 *
 * **Supported syntax:**
 * - Two or more trailing spaces before a newline: `First line  \nSecond line` → `First line<br>\nSecond line`
 * - Trailing backslash before a newline: `First line\\\nSecond line` → `First line<br>\nSecond line`
 * - Strips leading ASCII spaces on each paragraph/continuation line (e.g. `  aaa\n bbb` → `aaa\nbbb`)
 * - Strips trailing ASCII space before soft line breaks (`foo \n baz` → `foo\nbaz`) and trailing spaces at block end
 *
 * **Not supported:**
 * - Soft line breaks converted to `<br>` (single `\n` without 2+ trailing spaces or `\` stays a newline)
 * - Trailing tabs as hard line breaks (only ASCII spaces or `\` trigger `<br>\n`)
 * - Raw `<br>` HTML tags → use `htmlWhitelist` or `htmlUnrestricted`
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, brs } from 'tinymarkdown';
 * const md = tinyMarkdown(brs);
 * md('First line  \nSecond line').html(); // '<p>First line<br>\nSecond line</p>'
 * ```
 */
export const brs: Plugin = [
  {
    phase: 'inline',
    priority: 90,
    transform: transformLineBreaks,
  },
];
