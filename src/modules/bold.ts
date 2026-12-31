import type { Plugin } from '../types';

const TRIPLE_ASTERISK_REGEX =
  /<[^<>]+>|\u001A\d+\u001A|\*\*\*(?!\s)((?:[^*<>]|<[^<>]+>)+?)(?<!\s)\*\*\*/g;
const TRIPLE_UNDERSCORE_REGEX =
  /<[^<>]+>|\u001A\d+\u001A|(?<![\p{L}\p{N}_])___(?!\s)((?:[^_<>]|<[^<>]+>|(?<=[\p{L}\p{N}])_(?=[\p{L}\p{N}]))+?)(?<!\s)___(?![\p{L}\p{N}_])/gu;
const DOUBLE_ASTERISK_REGEX =
  /<[^<>]+>|\u001A\d+\u001A|\*\*(?!\s)((?:[^*<>]|<[^<>]+>|\*(?!\*))+?)(?<!\s)\*\*/g;
const DOUBLE_UNDERSCORE_REGEX =
  /<[^<>]+>|\u001A\d+\u001A|(?<![\p{L}\p{N}_])__(?!\s)((?:[^_<>]|<[^<>]+>|_(?!_))+?)(?<!\s)__(?![\p{L}\p{N}_])/gu;

const wrapBoldItalic = (match: string, inner?: string) =>
  inner ? `<strong><em>${inner}</em></strong>` : match;
const wrapBold = (match: string, inner?: string) =>
  inner ? `<strong>${inner}</strong>` : match;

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
 * import { tinyMarkdown, bold } from 'tinymkdown';
 * const md = tinyMarkdown(bold);
 * md('This is **bold**').html(); // '<p>This is <strong>bold</strong></p>'
 * ```
 */
export const bold: Plugin = [
  {
    id: 'bold',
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
