import type { Plugin } from '../types';

/**
 * Matches italic text surrounded by single asterisks (*text*) or single underscores (_text_).
 * Enforces CommonMark space-flanking rules so spaced operators (`2 * 3 * 4`, `* foo *`, `_ foo _`)
 * never falsely render as `<em>`.
 * Uses Unicode-aware alphanumeric boundary checks on underscore delimiters to prevent intraword
 * formatting (`foo_bar_baz`, `пристаням_стремятся_`) while permitting outer-flanked runs that
 * contain inner intraword underscores (`_foo_bar_baz_`).
 * Strict disjoint branches prevent catastrophic backtracking (ReDoS safe).
 *
 * Subpattern breakdown:
 * - ITALIC_ASTERISK_REGEX:
 *   - \*(?!\s): Opening `*` not followed by whitespace.
 *   - ((?:[^*]|\*(?=\s))+?): Inner text allowing space-followed literal `*` (e.g. `*foo * bar*`).
 *   - (?<!\s)\*: Closing `*` not preceded by whitespace.
 * - ITALIC_UNDERSCORE_REGEX:
 *   - (?<![\p{L}\p{N}_])_(?!\s): Opening `_` at non-word boundary, not followed by whitespace.
 *   - ((?:[^_]|(?<=[\p{L}\p{N}])_(?=[\p{L}\p{N}])|(?<=\s)_(?=\s))+?): Inner text allowing intraword
 *     or space-padded literal `_` without premature closing.
 *   - (?<!\s)_(?![\p{L}\p{N}_]): Closing `_` not preceded by whitespace, at non-word boundary.
 */
const ITALIC_ASTERISK_REGEX = /\*(?!\s)((?:[^*]|\*(?=\s))+?)(?<!\s)\*/g;
const ITALIC_UNDERSCORE_REGEX =
  /(?<![\p{L}\p{N}_])_(?!\s)((?:[^_]|(?<=[\p{L}\p{N}])_(?=[\p{L}\p{N}])|(?<=\s)_(?=\s))+?)(?<!\s)_(?![\p{L}\p{N}_])/gu;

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
 * import { tinyMarkdown, italics } from 'tinymarkdown';
 * const md = tinyMarkdown(italics);
 * md('This is *italic*').html(); // '<p>This is <em>italic</em></p>'
 * ```
 */
export const italics: Plugin = [
  {
    phase: 'inline',
    priority: 75,
    transform: (text) =>
      text
        .replace(ITALIC_ASTERISK_REGEX, '<em>$1</em>')
        .replace(ITALIC_UNDERSCORE_REGEX, '<em>$1</em>'),
  },
];
