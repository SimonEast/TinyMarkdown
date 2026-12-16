import type { Plugin } from '../types';

/**
 * Strips trailing ASCII spaces from a string in strict O(n) time
 * (avoids regex backtracking on long whitespace runs).
 */
function trimTrailingSpaces(str: string): string {
  let end = str.length;
  while (end > 0 && str[end - 1] === ' ') end--;
  return end === str.length ? str : str.slice(0, end);
}

/**
 * Converts hard line breaks (2+ trailing spaces or trailing `\`) into `<br>\n`,
 * strips leading spaces immediately after `<br>\n`, and strips trailing spaces at block end
 * (CommonMark §6.7) in strict O(n) time.
 */
function transformLineBreaks(text: string): string {
  if (!text.includes('\n')) {
    return trimTrailingSpaces(text);
  }

  const lines = text.split('\n');
  let out = '';
  let afterBr = false;

  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    // Step 1: Strip leading spaces on the line following a hard line break
    if (afterBr) {
      let start = 0;
      while (start < line.length && line[start] === ' ') start++;
      if (start > 0) line = line.slice(start);
    }

    // Step 2: Convert trailing 2+ spaces or trailing backslash before newline into `<br>\n`
    if (i < lines.length - 1) {
      if (line.endsWith('  ')) {
        out += trimTrailingSpaces(line) + '<br>\n';
        afterBr = true;
      } else if (line.endsWith('\\')) {
        out += line.slice(0, -1) + '<br>\n';
        afterBr = true;
      } else {
        out += line + '\n';
        afterBr = false;
      }
    } else {
      // Step 3: Strip trailing spaces at block end (trailing `\` stays literal per CommonMark §6.7)
      out += trimTrailingSpaces(line);
    }
  }

  return out;
}

/**
 * Line breaks plugin module.
 * Converts two trailing spaces or a trailing backslash before a newline into `<br>\n`,
 * strips leading spaces after `<br>\n`, and trims trailing spaces at block end.
 *
 * **Supported syntax:**
 * - Two or more trailing spaces before a newline: `First line  \nSecond line` → `First line<br>\nSecond line`
 * - Trailing backslash before a newline: `First line\\\nSecond line` → `First line<br>\nSecond line`
 * - Strips leading ASCII spaces on the line following `<br>\n` and trailing ASCII spaces at block end (CommonMark §6.7)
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
