import type { Plugin } from '../types';

const ITALIC_ASTERISK_REGEX =
  /<[^<>]+>|\u001A\d+\u001A|\*(?!\s)((?:[^*<>]|<[^<>]+>|\*(?=\s))+?)(?<!\s)\*/g;
const ITALIC_UNDERSCORE_REGEX =
  /<[^<>]+>|\u001A\d+\u001A|(?<![\p{L}\p{N}_])_(?!\s)((?:[^_<>]|<[^<>]+>|(?<=[\p{L}\p{N}])_(?=[\p{L}\p{N}])|(?<=\s)_(?=\s))+?)(?<!\s)_(?![\p{L}\p{N}_])/gu;

const wrapItalic = (match: string, inner?: string) =>
  inner ? `<em>${inner}</em>` : match;

/**
 * Italics text plugin module.
 * Lightweight regex-based parser that converts `*text*` and `_text_` into `<em>text</em>`.
 *
 * **Supported syntax:**
 * - Single-delimiter emphasis: `*italic*`, `_italic_`
 * - Space-flanking enforcement (`2 * 3 * 4`, `* foo *`, `_ foo _` stay literal) and Unicode-aware
 *   intraword underscore suppression (`foo_bar_baz` stays literal; `_foo_bar_baz_` works)
 *
 * **Not supported:**
 * - Bold (`**text**`, `__text__`) or bold-italic (`***text***`) → use `bold` or `emphasis`
 * - Full CommonMark §6.2 nested/overlapping emphasis runs (`*foo *bar* baz*`), Rule of 3,
 *   Unicode punctuation flanking edge cases, or HTML/link scope isolation → use `emphasis`
 * - Strikethrough (`~~text~~`) → use `strikethrough`
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, italics } from 'tinymkdown';
 * const md = tinyMarkdown(italics);
 * md('This is *italic*').html(); // '<p>This is <em>italic</em></p>'
 * ```
 */
export const italics: Plugin = [
  {
    id: 'italics',
    phase: 'inline',
    priority: 75,
    transform: (text) =>
      text
        .replace(ITALIC_ASTERISK_REGEX, wrapItalic)
        .replace(ITALIC_UNDERSCORE_REGEX, wrapItalic),
  },
];
