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
function transformLineBreaks(text: string, breaks: boolean): string {
  const lines = text.split('\n');
  const last = lines.length - 1;
  return lines
    .map((raw, i) => {
      const line = raw.replace(/^ +/, '');
      if (i === last) return trimTrailingSpaces(line);
      if (line.endsWith('  ')) return trimTrailingSpaces(line) + '<br>';
      if (line.endsWith('\\')) return line.slice(0, -1) + '<br>';
      return trimTrailingSpaces(line) + (breaks ? '<br>' : '');
    })
    .join('\n');
}

/**
 * Configuration options for {@link brs}.
 */
export interface BrsOptions {
  /**
   * When `true`, converts soft line breaks (single `\n` inside a paragraph/block)
   * into `<br>\n` (GitHub/chat-style line breaks). Never emits double `<br><br>`
   * when a line already has 2+ trailing spaces or a trailing `\`.
   * @default false
   */
  breaks?: boolean;
}

/**
 * Line breaks plugin module.
 * Converts two trailing spaces or a trailing backslash before a newline into `<br>\n`,
 * strips leading ASCII spaces on paragraph/continuation lines, and trims trailing ASCII
 * spaces before soft line breaks and at block end (CommonMark §4.8, §6.7, §6.8).
 *
 * Works both bare (`tinyMarkdown(brs)`) and called (`tinyMarkdown(brs({ breaks: true }))`).
 *
 * **Supported syntax:**
 * - Two or more trailing spaces before a newline: `First line  \nSecond line` → `First line<br>\nSecond line`
 * - Trailing backslash before a newline: `First line\\\nSecond line` → `First line<br>\nSecond line`
 * - Soft line breaks when `breaks: true`: `First line\nSecond line` → `First line<br>\nSecond line`
 * - Strips leading ASCII spaces on each paragraph/continuation line (e.g. `  aaa\n bbb` → `aaa\nbbb`)
 * - Strips trailing ASCII space before soft line breaks (`foo \n baz` → `foo\nbaz`) and trailing spaces at block end
 *
 * **Not supported:**
 * - Trailing tabs as hard line breaks (only ASCII spaces or `\` trigger `<br>\n`)
 * - Raw `<br>` HTML tags → use `htmlWhitelist` or `htmlUnrestricted`
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, brs } from 'tinymkdown';
 * const md = tinyMarkdown(brs);
 * md('First line  \nSecond line').html(); // '<p>First line<br>\nSecond line</p>'
 *
 * const chat = tinyMarkdown(brs({ breaks: true }));
 * chat('First line\nSecond line').html(); // '<p>First line<br>\nSecond line</p>'
 * ```
 */
export function brs(options: BrsOptions = {}): Plugin {
  const breaks = options?.breaks === true;
  return [
    {
      id: 'brs',
      phase: 'inline',
      priority: 90,
      transform: (text) => transformLineBreaks(text, breaks),
    },
  ];
}
