import type { Plugin } from '../types';

/**
 * Matches either an existing HTML tag (to skip untouched) or single-tilde subscript (`~text~`).
 * Runs in Phase 5 after `escapeHtml()`, `strikethrough` (69), and `footnotes` (85), so earlier
 * HTML tags/attributes (e.g. `<a href="https://example.com/~user~">`) and Phase-3 stashed
 * sentinels (`\u001A<id>\u001A`) remain untouched.
 *
 * All branches and quantifiers are strictly disjoint to guarantee O(N) linear-time execution
 * (ReDoS safe per docs/SECURITY.md Invariant #5):
 *
 * Subpattern breakdown:
 * - (<[^<>]+>): Group 1 — matches any existing HTML tag (disjoint from `<` to prevent O(N^2)
 *   scanning on unclosed `<` runs) so attributes containing `~` are returned unchanged.
 * - (?<!~)~(?!~): Opening delimiter — exactly one tilde, rejecting `~~` strikethrough and `~~~`.
 * - ((?:\\ |[^\s~\\]|\\(?! ))+): Group 2 — one or more non-whitespace, non-tilde characters or
 *   escaped spaces (`\ `); the three alternatives (`\\ `, `[^\s~\\]`, `\\(?! )`) are strictly
 *   mutually exclusive to prevent catastrophic backtracking.
 * - ~(?!~): Closing delimiter — exactly one tilde not followed by another `~`.
 */
const SUB_REGEX = /(<[^<>]+>)|(?<!~)~(?!~)((?:\\ |[^\s~\\]|\\(?! ))+)~(?!~)/g;

/**
 * Matches either an existing HTML tag (to skip untouched) or single-caret superscript (`^text^`).
 * Mirrors `SUB_REGEX` with strictly disjoint O(N) branches and rejects double/triple `^` runs.
 *
 * Subpattern breakdown:
 * - (<[^<>]+>): Group 1 — matches any existing HTML tag so attributes containing `^` are skipped.
 * - (?<!\^)\^(?!\^): Opening delimiter — exactly one caret, rejecting `^^` and `^^^`.
 * - ((?:\\ |[^\s^\\]|\\(?! ))+): Group 2 — one or more non-whitespace, non-caret characters or
 *   escaped spaces (`\ `); all three alternatives are strictly mutually exclusive.
 * - \^(?!\^): Closing delimiter — exactly one caret not followed by another `^`.
 */
const SUP_REGEX = /(<[^<>]+>)|(?<!\^)\^(?!\^)((?:\\ |[^\s^\\]|\\(?! ))+)\^(?!\^)/g;

const wrap = (htmlTag: 'sub' | 'sup') => (_: string, tag: string | undefined, content: string) =>
  tag ?? `<${htmlTag}>${content.replace(/\\ /g, ' ')}</${htmlTag}>`;

/**
 * Opt-in Pandoc / MultiMarkdown subscript & superscript plugin module.
 * Converts single-tilde `~text~` into `<sub>text</sub>` and single-caret `^text^` into
 * `<sup>text</sup>`, rejecting unescaped whitespace and double delimiters (`~~`, `^^`).
 *
 * **Supported syntax:**
 * - Subscript: `H~2~O` → `H<sub>2</sub>O`, `H~2~SO~4~` → `H<sub>2</sub>SO<sub>4</sub>`
 * - Superscript: `x^2^` → `x<sup>2</sup>`, `2^2n+1^` → `2<sup>2n+1</sup>`, `4^th^` → `4<sup>th</sup>`
 * - Escaped spaces inside spans: `foo~a\ b~` → `foo<sub>a b</sub>`, `foo^a\ b^` → `foo<sup>a b</sup>`
 * - Combined and nested sub/sup (`a~i~^2^`, `~x^2^~`, `x^a~1~^`) and backslash escapes (`H\~2\~O`, `x\^2\^`)
 * - Skips existing HTML tags/attributes (`<a href="https://example.com/~user~">`), inline code, fenced code blocks, `~~strikethrough~~`, and `[^footnote]` references
 *
 * **Not supported:**
 * - Unescaped whitespace inside spans (`~a b~`, `^a b^`, tabs, newlines) or empty delimiters (`~~`, `^^`)
 * - Double-tilde strikethrough (`~~deleted~~`) → use `strikethrough`
 * - Footnote references (`[^1]`) → use `footnotes`
 * - Raw `<sub>` / `<sup>` HTML tags → use `htmlWhitelist` or `htmlUnrestricted`
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, subSup } from 'tinymarkdown';
 * const md = tinyMarkdown(subSup);
 * md('H~2~O and x^2^').html(); // '<p>H<sub>2</sub>O and x<sup>2</sup></p>'
 * ```
 */
export const subSup: Plugin = [
  {
    phase: 'inline',
    priority: 86, // Phase 5: after strikethrough (69), bold (70), italics (75), and footnotes (85)
    transform: (text) => text.replace(SUB_REGEX, wrap('sub')).replace(SUP_REGEX, wrap('sup')),
  },
];
