import type { Plugin } from '../types';

/**
 * Matches protected segments that must never be typographized: HTML tags,
 * stashed sentinel tokens, and bare HTTP(S) URLs.
 *
 * Subpattern breakdown:
 * - (<[^>]+>): Matches HTML tags (including all attributes such as href, title, class).
 * - \u001A\d+\u001A: Matches TinyMarkdown stash sentinel tokens (inline code, whitelisted HTML, etc.).
 * - https?:\/\/[^\s<"']+: Matches bare HTTP/HTTPS URLs while leaving surrounding quotes outside.
 */
const SKIP_REGEX = /(<[^>]+>|\u001A\d+\u001A|https?:\/\/[^\s<"']+)/g;

/**
 * Matches opening non-void HTML tags so quotes immediately inside them
 * (e.g. `<strong>"hello"</strong>`) open rather than close.
 *
 * Subpattern breakdown:
 * - ^<: Asserts start of an HTML tag.
 * - (?!\/|br|hr|img): Excludes closing tags (`</...>`) and void tags (`<br>`, `<hr>`, `<img>`).
 */
const OPEN_TAG_REGEX = /^<(?!\/|br|hr|img)/i;

/**
 * Matches abbreviated year/decade apostrophes (e.g. `'90s`, `'80s`, `'99`, `"'90s"`)
 * so they become right single quotes (`’`) rather than opening quotes (`‘`).
 *
 * Subpattern breakdown:
 * - ([\s(\[{"—–]): Captures a valid left boundary character (including opening `"`).
 * - ': Matches the leading apostrophe.
 * - (?=\d{2}s?\b): Lookahead asserting a 2-digit year or decade (optional trailing `s`).
 */
const DECADE_APOSTROPHE_REGEX = /([\s(\[{"—–])'(?=\d{2}s?\b)/g;

/**
 * Matches opening straight double quotes preceded by whitespace, opening
 * punctuation, or dashes.
 *
 * Subpattern breakdown:
 * - ([\s(\[{—–]): Captures a valid left boundary character.
 * - ": Matches the straight double quote to convert into `“`.
 */
const OPEN_DOUBLE_QUOTE_REGEX = /([\s(\[{—–])"/g;

/**
 * Matches opening straight single quotes preceded by whitespace, opening
 * punctuation, opening double quote (`“`), or dashes.
 *
 * Subpattern breakdown:
 * - ([\s(\[{“—–]): Captures a valid left boundary character.
 * - ': Matches the straight single quote to convert into `‘`.
 */
const OPEN_SINGLE_QUOTE_REGEX = /([\s(\[{“—–])'/g;

/**
 * Typography plugin module.
 * Converts straight quotes/apostrophes into smart curly quotes (`“...”`, `‘...’`, `don’t`, `’90s`),
 * `---` into em-dashes (`—`), `--` into en-dashes (`–`), and `...` into ellipses (`…`).
 * Strictly skips HTML tags/attributes, stashed code/HTML sentinels, escaped dash runs (`\---`),
 * and bare URLs.
 *
 * **Supported syntax:**
 * - Smart quotes & apostrophes: `"hello"` → `“hello”`, `'hi'` → `‘hi’`, `don't` → `don’t`, `'90s` → `’90s`
 * - Dashes & ellipses: `---` → `—` (em-dash), `--` → `–` (en-dash), `...` → `…` (ellipsis)
 * - Preserves HTML tags/attributes, stashed inline code/HTML sentinels, escaped dash runs (`\---`), and bare `http(s)://` URLs
 *
 * **Not supported:**
 * - Typographic symbols/ligatures (`(c)`, `(r)`, `(tm)`, `+-`, `1/2`) or guillemets (`<<`, `>>`)
 * - Non-English locale quote styles (`„...”`, `«...»`) or foot/inch prime marks (`5'10"` becomes curly quotes)
 * - Standalone `---` horizontal rules when `hr` is enabled (converted to `<hr>` in block phase before `typography` runs)
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, typography } from 'tinymarkdown';
 * const md = tinyMarkdown(typography);
 * md('She said "don\'t wait..." --- really?').html();
 * // '<p>She said “don’t wait…” — really?</p>'
 * ```
 */
export const typography: Plugin = [
  {
    phase: 'inline',
    priority: 90,
    transform: (text, context) =>
      text
        .split(SKIP_REGEX)
        .map((part, idx, parts) => {
          // Odd indices are protected tags/sentinels/URLs; leave untouched.
          if (idx % 2) return part;

          // If immediately preceded by a backslash-escaped hyphen (`\-`, stashed as `-`),
          // keep any contiguous leading hyphens literal so `\---` renders `---` (not `-–`).
          const prevIsEscapedDash =
            idx > 0 && context?.unstash?.(parts[idx - 1]) === '-';
          const leadDashes = prevIsEscapedDash ? (part.match(/^-+/)?.[0] ?? '') : '';
          const body = leadDashes ? part.slice(leadDashes.length) : part;

          // Even indices are plain text: prepend a synthetic boundary char (' ' after
          // start-of-block or opening HTML tag, '-' after escaped dashes, 'x' otherwise)
          // so leading quotes inherit context across tag splits, then strip it with .slice(1).
          const prefix = leadDashes
            ? '-'
            : idx === 0 || OPEN_TAG_REGEX.test(parts[idx - 1])
              ? ' '
              : 'x';

          return (
            leadDashes +
            (prefix + body)
              .replace(/---/g, '—')
              .replace(/--/g, '–')
              .replace(/\.\.\./g, '…')
              .replace(DECADE_APOSTROPHE_REGEX, '$1’')
              .replace(OPEN_DOUBLE_QUOTE_REGEX, '$1“')
              .replace(OPEN_SINGLE_QUOTE_REGEX, '$1‘')
              .replace(/‘"/g, '‘“')
              .replace(/"/g, '”')
              .replace(/'/g, '’')
              .slice(1)
          );
        })
        .join(''),
  },
];
