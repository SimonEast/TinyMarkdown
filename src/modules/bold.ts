import type { Plugin } from '../types';

/**
 * Matches triple or double asterisks/underscores for bold and bold-italic while skipping
 * existing HTML tags (`<[^<>]+>`) and stashed sentinels (`\u001A\d+\u001A`) so delimiters
 * inside tag attributes are never formatted (RT-01).
 * Enforces CommonMark space-flanking rules: opening delimiters cannot be followed
 * by whitespace `(?!\s)` and closing delimiters cannot be preceded by whitespace `(?<!\s)`.
 * Uses Unicode-aware alphanumeric boundary checks `(?<![\p{L}\p{N}_])` / `(?![\p{L}\p{N}_])`
 * on underscore delimiters to avoid false bolding in code or Unicode identifiers
 * (e.g. `foo__bar__baz`, `пристаням__стремятся__`) while permitting outer-flanked runs
 * with inner single underscores (e.g. `__foo_bar__`).
 * Strict disjoint branches prevent catastrophic backtracking (ReDoS safe).
 *
 * Subpattern breakdown:
 * - <[^<>]+>|\u001A\d+\u001A: Skips existing HTML tags and sentinel tokens intact.
 * - TRIPLE_ASTERISK_REGEX:
 *   - \*\*\*(?!\s): Opening `***` not followed by whitespace.
 *   - ((?:[^*<>]|<[^<>]+>)+?): Non-greedy capture of inner content allowing atomic HTML tags without `*`.
 *   - (?<!\s)\*\*\*: Closing `***` not preceded by whitespace.
 * - TRIPLE_UNDERSCORE_REGEX:
 *   - (?<![\p{L}\p{N}_])___(?!\s): Opening `___` at non-word boundary, not followed by whitespace.
 *   - ((?:[^_<>]|<[^<>]+>|(?<=[\p{L}\p{N}])_(?=[\p{L}\p{N}]))+?): Inner text allowing HTML tags and intraword `_`.
 *   - (?<!\s)___(?![\p{L}\p{N}_]): Closing `___` not preceded by whitespace, at non-word boundary.
 * - DOUBLE_ASTERISK_REGEX:
 *   - \*\*(?!\s): Opening `**` not followed by whitespace.
 *   - ((?:[^*<>]|<[^<>]+>|\*(?!\*))+?): Inner text allowing HTML tags and single `*` without `**`.
 *   - (?<!\s)\*\*: Closing `**` not preceded by whitespace.
 * - DOUBLE_UNDERSCORE_REGEX:
 *   - (?<![\p{L}\p{N}_])__(?!\s): Opening `__` at non-word boundary, not followed by whitespace.
 *   - ((?:[^_<>]|<[^<>]+>|_(?!_))+?): Inner text allowing HTML tags and single `_` without `__`.
 *   - (?<!\s)__(?![\p{L}\p{N}_]): Closing `__` not preceded by whitespace, at non-word boundary.
 */
const TRIPLE_ASTERISK_REGEX =
  /<[^<>]+>|\u001A\d+\u001A|\*\*\*(?!\s)((?:[^*<>]|<[^<>]+>)+?)(?<!\s)\*\*\*/g;
const TRIPLE_UNDERSCORE_REGEX =
  /<[^<>]+>|\u001A\d+\u001A|(?<![\p{L}\p{N}_])___(?!\s)((?:[^_<>]|<[^<>]+>|(?<=[\p{L}\p{N}])_(?=[\p{L}\p{N}]))+?)(?<!\s)___(?![\p{L}\p{N}_])/gu;
const DOUBLE_ASTERISK_REGEX =
  /<[^<>]+>|\u001A\d+\u001A|\*\*(?!\s)((?:[^*<>]|<[^<>]+>|\*(?!\*))+?)(?<!\s)\*\*/g;
const DOUBLE_UNDERSCORE_REGEX =
  /<[^<>]+>|\u001A\d+\u001A|(?<![\p{L}\p{N}_])__(?!\s)((?:[^_<>]|<[^<>]+>|_(?!_))+?)(?<!\s)__(?![\p{L}\p{N}_])/gu;

const wrapBoldItalic = (match: string, inner?: string) =>
  inner !== undefined ? `<strong><em>${inner}</em></strong>` : match;
const wrapBold = (match: string, inner?: string) =>
  inner !== undefined ? `<strong>${inner}</strong>` : match;

/**
 * Bold text plugin module.
 * Lightweight regex-based parser that converts `**text**` and `__text__` into
 * `<strong>text</strong>`, and `***text***` / `___text___` into
 * `<strong><em>text</em></strong>`.
 *
 * **Supported syntax:**
 * - Strong emphasis: `**bold**`, `__bold__`
 * - Combined bold-italic: `***bold italic***`, `___bold italic___`
 * - Space-flanking enforcement (`** not bold **` stays literal) and Unicode-aware
 *   intraword underscore suppression (`foo__bar__baz` stays literal; `__foo_bar__` works)
 * - Inner single `*` or `_` delimiters preserved for companion `italics` parsing (`**bold *and italic***`)
 *
 * **Not supported:**
 * - Single-delimiter italics (`*italic*`, `_italic_`) → use `italics` or `emphasis`
 * - Full CommonMark §6.2 nested/overlapping delimiter runs (`***foo** bar*`, `**a **b** c**`),
 *   Rule of 3, Unicode punctuation flanking edge cases, or HTML/link scope isolation → use `emphasis`
 * - Strikethrough (`~~text~~`) → use `strikethrough`
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, bold } from 'tinymarkdown';
 * const md = tinyMarkdown(bold);
 * md('This is **bold**').html(); // '<p>This is <strong>bold</strong></p>'
 * ```
 */
export const bold: Plugin = [
  {
    phase: 'inline',
    priority: 70,
    transform: (text) =>
      text
        .replace(TRIPLE_ASTERISK_REGEX, wrapBoldItalic)
        .replace(TRIPLE_UNDERSCORE_REGEX, wrapBoldItalic)
        .replace(DOUBLE_ASTERISK_REGEX, wrapBold)
        .replace(DOUBLE_UNDERSCORE_REGEX, wrapBold),
  },
];
