import type { Plugin } from '../types';

/**
 * Matches either an existing HTML tag (to skip untouched) or double-equals highlight (`==text==`).
 * Runs in Phase 5 after `escapeHtml()`, `images`, and `links`, so earlier HTML tags/attributes
 * (e.g. `<a href=".../==foo==">`) are skipped cleanly without corruption, while Phase-3 stashed
 * sentinels (`\u001A<id>\u001A` from `inlineCode`, `htmlWhitelist`, and backslash escapes) remain
 * protected.
 *
 * All branches and quantifiers are strictly disjoint to guarantee O(N) linear-time execution
 * (ReDoS safe per docs/SECURITY.md Invariant #5):
 *
 * Subpattern breakdown:
 * - (<[^<>]+>): Group 1 — matches any existing HTML tag (disjoint from `<` to prevent O(N^2)
 *   scanning on unclosed `<` runs) so attributes containing `==` are returned unchanged.
 * - (?<!=)==(?!=|\s): Opening delimiter — exactly two `=` characters, not preceded by `=`, and not
 *   followed by `=` (rejects `===` / `====`) or whitespace (rejects `== text ==`).
 * - ((?:<[^<>]+>|[^<=]|=(?!=))+?): Group 2 — non-greedy inner content allowing nested Phase-5 HTML
 *   tags (e.g. `<a href="...?a==b">...</a>`), plain characters, and single `=` (`<[^<>]+>`, `[^<=]`,
 *   and `=(?!=)` are mutually exclusive, preventing catastrophic backtracking).
 * - (?<!\s|=): Ensures the inner content does not end with whitespace (rejects `==text ==`) or `=`.
 * - ==(?!=): Closing delimiter — exactly two `=` characters, not followed by a third `=`.
 */
const MARK_REGEX =
  /(<[^<>]+>)|(?<!=)==(?!=|\s)((?:<[^<>]+>|[^<=]|=(?!=))+?)(?<!\s|=)==(?!=)/g;

/**
 * Opt-in highlight / mark plugin module (`markdown-it-mark` / Obsidian convention).
 * Converts `==highlighted text==` into `<mark>highlighted text</mark>` while rejecting
 * space-padded (`== text ==`) and 3+ equals (`===`) runs.
 *
 * **Supported syntax:**
 * - Double-equals highlight: `==highlighted==` → `<mark>highlighted</mark>` (allows inner single `=`, e.g. `==a = b==`)
 * - Composes with inline formatting (`==**bold**==`, `**==bold==**`, `[==link==](https://example.com)`)
 * - Skips existing HTML tags/attributes (`<a href=".../==foo==">`) and stashed code/escape/HTML sentinels
 *
 * **Not supported:**
 * - Single-equals (`=text=`), 3+ equals (`===text===`), space-padded (`== text ==`), empty (`====`), or nested (`==a ==b== c==`) runs
 * - Strikethrough (`~~text~~`) → use `strikethrough`
 * - Bold/italic emphasis (`*text*`, `**text**`) → use `emphasis` (or `bold` / `italics`)
 * - Raw `<mark>` HTML tags → use `htmlWhitelist` or `htmlUnrestricted`
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, mark } from 'tinymarkdown';
 * const md = tinyMarkdown(mark);
 * md('This is ==highlighted==').html(); // '<p>This is <mark>highlighted</mark></p>'
 * ```
 */
export const mark: Plugin = [
  {
    phase: 'inline',
    priority: 69,
    transform: (text) =>
      text.replace(MARK_REGEX, (_, tag: string | undefined, content: string) =>
        tag ?? `<mark>${content}</mark>`
      ),
  },
];
