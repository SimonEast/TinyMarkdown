import type { Plugin } from '../types';

/**
 * Matches either an existing HTML tag (to skip untouched) or double-plus inserted text (`++text++`).
 * Runs in Phase 5 after `escapeHtml()`, `images`, and `links`, so earlier HTML tags/attributes
 * (e.g. `<a href=".../++foo++">`) are skipped cleanly without corruption, while Phase-3 stashed
 * sentinels (`\u001A<id>\u001A` from `inlineCode`, `htmlWhitelist`, and backslash escapes) remain
 * protected.
 *
 * All branches and quantifiers are strictly disjoint to guarantee O(N) linear-time execution
 * (ReDoS safe per docs/SECURITY.md Invariant #5):
 *
 * Subpattern breakdown:
 * - (<[^<>]+>): Group 1 — matches any existing HTML tag (disjoint from `<` to prevent O(N^2)
 *   scanning on unclosed `<` runs) so attributes containing `++` are returned unchanged.
 * - (?<!\+)\+\+(?!\+|\s): Opening delimiter — exactly two `+` characters, not preceded by `+`,
 *   and not followed by `+` (rejects `+++` / `++++`) or whitespace (rejects `++ text ++` and `C++ and G++`).
 * - ((?:<[^<>]+>|[^<+]|\+(?!\+))+?): Group 2 — non-greedy inner content allowing nested Phase-5 HTML
 *   tags (e.g. `<a href="...?a++b">...</a>`), plain characters, and single `+` (`<[^<>]+>`, `[^<+]`,
 *   and `\+(?!\+)` are mutually exclusive, preventing catastrophic backtracking).
 * - (?<!\s|\+): Ensures the inner content does not end with whitespace (rejects `++text ++`) or `+`.
 * - \+\+(?!\+): Closing delimiter — exactly two `+` characters, not followed by a third `+`.
 */
const INS_REGEX =
  /(<[^<>]+>)|(?<!\+)\+\+(?!\+|\s)((?:<[^<>]+>|[^<+]|\+(?!\+))+?)(?<!\s|\+)\+\+(?!\+)/g;

/**
 * Opt-in inserted-text plugin module (`markdown-it-ins` convention).
 * Converts `++inserted text++` into `<ins>inserted text</ins>` while rejecting
 * space-padded (`++ text ++`), empty (`++++`), and 3+ plus (`+++`) runs.
 *
 * **Supported syntax:**
 * - Double-plus inserted text: `++inserted++` → `<ins>inserted</ins>` (allows inner single `+`, e.g. `++1 + 2++`)
 * - Composes with inline formatting (`++**bold**++`, `**++bold++**`, `~~old~~ ++new++`, `[++link++](https://example.com)`)
 * - Skips existing HTML tags/attributes (`<a href=".../++foo++">`) and stashed code/escape/HTML sentinels
 *
 * **Not supported:**
 * - Single-plus (`+text+`), 3+ plus (`+++text+++`), space-padded (`++ text ++`), empty (`++++`), or nested (`++a ++b++ c++`) runs
 * - Strikethrough / deleted text (`~~text~~`) → use `strikethrough`
 * - Highlight / mark (`==text==`) → use `mark`
 * - Bold/italic emphasis (`*text*`, `**text**`) → use `emphasis` (or `bold` / `italics`)
 * - Raw `<ins>` HTML tags → use `htmlWhitelist` or `htmlUnrestricted`
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, ins } from 'tinymkdown';
 * const md = tinyMarkdown(ins);
 * md('This is ++inserted++').html(); // '<p>This is <ins>inserted</ins></p>'
 * ```
 */
export const ins: Plugin = [
  {
    phase: 'inline',
    priority: 69,
    transform: (text) =>
      text.replace(INS_REGEX, (_, tag: string | undefined, content: string) =>
        tag ?? `<ins>${content}</ins>`
      ),
  },
];
