import type { Plugin } from '../types';

/**
 * Matches either an existing HTML tag (to skip untouched) or GFM strikethrough (`~~text~~`).
 * Runs in Phase 5 after `escapeHtml()`, `images`, and `links`, so earlier HTML tags/attributes
 * (e.g. `<a href=".../~~foo~~">`) are skipped cleanly without corruption, while Phase-3 stashed
 * sentinels (`\u001A<id>\u001A`) remain protected.
 *
 * All branches and quantifiers are strictly disjoint to guarantee O(N) linear-time execution
 * (ReDoS safe per docs/SECURITY.md Invariant #5):
 *
 * Subpattern breakdown:
 * - (<[^<>]+>): Group 1 — matches any existing HTML tag (disjoint from `<` to prevent O(N^2)
 *   scanning on unclosed `<` runs) so attributes containing `~~` are returned unchanged.
 * - (?<!~)~~(?!~|\s): Opening delimiter — exactly two tildes, not preceded by `~`, and not
 *   followed by `~` (rejects `~~~` / `~~~~`) or whitespace (rejects `~~ foo ~~`).
 * - ((?:<[^<>]+>|[^<~]|~(?!~))+?): Group 2 — non-greedy inner content allowing nested Phase-5 HTML
 *   tags (e.g. `<a href="...?a~~b">...</a>`), plain characters, and single tildes (`<[^<>]+>`,
 *   `[^<~]`, and `~(?!~)` are mutually exclusive, preventing catastrophic backtracking) (D-05).
 * - (?<!\s|~): Ensures the inner content does not end with whitespace (rejects `~~foo ~~`) or `~`.
 * - ~~(?!~): Closing delimiter — exactly two tildes, not followed by a third `~`.
 */
const STRIKETHROUGH_REGEX =
  /(<[^<>]+>)|(?<!~)~~(?!~|\s)((?:<[^<>]+>|[^<~]|~(?!~))+?)(?<!\s|~)~~(?!~)/g;

/**
 * Opt-in GFM strikethrough plugin module.
 * Converts `~~text~~` into `<del>text</del>` while rejecting space-padded (`~~ text ~~`)
 * and 3+ tilde (`~~~`) runs.
 *
 * **Supported syntax:**
 * - Double-tilde strikethrough: `~~deleted~~` → `<del>deleted</del>` (allows inner single `~`, e.g. `~~a ~ b~~`)
 * - Skips existing HTML tags/attributes (`<a href=".../~~foo~~">`) and stashed code/HTML sentinels
 *
 * **Not supported:**
 * - Single-tilde (`~text~`), 3+ tilde (`~~~text~~~`), space-padded (`~~ text ~~`), empty (`~~~~`), or nested (`~~a ~~b~~ c~~`) runs
 * - Bold/italic emphasis (`*text*`, `**text**`) → use `emphasis` (or `bold` / `italics`)
 * - Raw `<del>` / `<s>` HTML tags → use `htmlWhitelist` or `htmlUnrestricted`
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, strikethrough } from 'tinymkdown';
 * const md = tinyMarkdown(strikethrough);
 * md('This is ~~deleted~~').html(); // '<p>This is <del>deleted</del></p>'
 * ```
 */
export const strikethrough: Plugin = [
  {
    phase: 'inline',
    priority: 69,
    transform: (text) =>
      text.replace(STRIKETHROUGH_REGEX, (_, tag: string | undefined, content: string) =>
        tag ?? `<del>${content}</del>`
      ),
  },
];
