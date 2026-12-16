import type { Plugin } from '../types';
import { escapeAttr, escapeHtml, isEscaped, isSafeUrl } from '../utils';

/**
 * Options configuration for the autolink plugin.
 */
export type AutolinkOptions = {
  /** Link explicit `mailto:` URLs and email addresses (default: false) */
  emails?: boolean;
  /** Link bare domains with common TLDs without an explicit scheme (default: false) */
  bareDomains?: boolean;
  /** Link bare `http://` / `https://` URLs (and bare emails when `emails: true`) without angle brackets (default: true) */
  bareUrls?: boolean;
};

/**
 * Splits text into alternating plain-text segments and protected HTML tags or sentinels.
 *
 * Subpattern breakdown:
 * - (<[^>]+>): Matches any existing HTML tag (e.g. `<a ...>`, `</a>`, `<img ... />`, `<strong>`).
 * - |\u001A\d+\u001A: Matches a TinyMarkdown stashed sentinel token (inline code or whitelisted HTML).
 */
const TAG_OR_SENTINEL_SPLIT = /(<[^>]+>|\u001A\d+\u001A)/;

/**
 * Characters percent-encoded in CommonMark §6.5 angle-bracket URI `href` attributes
 * while remaining literal (HTML-escaped) in visible link text.
 *
 * Subpattern breakdown:
 * - [\\[\]^`{|}]: Matches backslash, square brackets, caret, backtick, curly braces, and pipe.
 */
const URI_ENCODE_CHARS = /[\\[\]^`{|}]/g;

/**
 * Common TLDs permitted when `bareDomains: true` is enabled.
 * Strictly restricted so source/media filenames (`README.md`, `index.ts`, `archive.zip`, `clip.mov`)
 * are never falsely hyperlinked.
 */
const COMMON_TLDS =
  'com|org|net|edu|gov|io|co|dev|app|ai|me|uk|au|ca|de|fr|jp|nz|info|biz';

/**
 * Trims trailing sentence punctuation (`.`, `,`, `;`, `:`, `!`, `?`) and unmatched closing
 * parentheses `)` from a matched URL while preserving balanced Wikipedia-style parentheses
 * (e.g. `https://en.wikipedia.org/wiki/Foo_(bar)`) and trailing `&amp;` HTML entities.
 * Runs in strict O(N) linear time.
 */
function trimTrailing(raw: string): [string, string] {
  let end = raw.length;
  let parens = 0;

  // Step 1: Count net parenthesis balance once for O(N) trimming
  for (let i = 0; i < end; i++) {
    if (raw[i] === '(') parens++;
    else if (raw[i] === ')') parens--;
  }

  // Step 2: Strip trailing sentence punctuation and unmatched ')'
  while (end > 0) {
    const ch = raw[end - 1];
    if (ch === ')' && parens < 0) {
      parens++;
      end--;
    } else if (
      '.,:!?'.includes(ch) ||
      (ch === ';' && !raw.endsWith('&amp;', end))
    ) {
      end--;
    } else {
      break;
    }
  }

  return [raw.slice(0, end), raw.slice(end)];
}

/**
 * Autolink plugin module.
 * Automatically converts CommonMark §6.5 angle-bracket autolinks (in Phase 3 at priority 18,
 * preserving backslashes inside URLs and enforcing `isSafeUrl()`) and optional bare `http://` /
 * `https://` URLs, emails, and common-TLD domains (in Phase 5 at priority 72) into clickable `<a>`
 * elements, while skipping existing HTML tags, anchor contents, and stashed sentinels (inline code).
 *
 * **Supported syntax:**
 * - Angle-bracket URI autolinks (CommonMark §6.5): `<https://example.com>`, `<http://foo.bar/a?x=1&y=2>`, `<https://../>`
 * - Angle-bracket email autolinks (when `emails: true`): `<user@example.com>`, `<mailto:user@example.com>`, `<MAILTO:FOO@BAR.BAZ>`
 * - Bare `http://` / `https://` URLs (default `bareUrls: true`): `https://example.com`, with smart trailing punctuation & balanced parenthesis trimming
 * - Bare email addresses & `mailto:` links (when `emails: true` and `bareUrls: true`): `user@example.com`, `mailto:user@example.com`
 * - Bare domains with common TLDs (when `bareDomains: true`): `www.example.com`, `example.org/docs`
 * - Backslash-escaped delimiters (`\<https://example.com>`) remain literal text (SEC-11)
 *
 * **Not supported:**
 * - Arbitrary non-allowlisted URI schemes (`<irc://...>`, `<a+b+c:d>`, `<made-up-scheme://...>`, `<localhost:5001/foo>`, `<javascript:...>`, `<data:...>`, `<vbscript:...>`, `<file:...>`) — intentionally rejected by `isSafeUrl()` for XSS security
 * - Inline Markdown links `[text](url)` → use `links`
 * - Reference-style links `[text][id]` → use `referenceLinks`
 * - Uncommon TLDs or filenames (`README.md`, `index.ts`) in `bareDomains` mode — intentionally ignored to prevent false positives
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, autolink } from 'tinymarkdown';
 * const md = tinyMarkdown(autolink({ emails: true, bareDomains: true }));
 * md('Visit https://example.com or email hi@example.com').html();
 * ```
 *
 * @param options - Optional autolink configuration (`emails`, `bareDomains`, `bareUrls`)
 * @returns Configured TinyMarkdown plugin
 */
export function autolink(options: AutolinkOptions = {}): Plugin {
  const { emails = false, bareDomains = false, bareUrls = true } = options;

  // Regex subpattern breakdown (all quantifiers are disjoint or boundary-guarded to prevent ReDoS):
  // - Phase-3 `rawUrlChar`: `[^\s\x00-\x1F<>"\x7F]` — excludes whitespace, ASCII control chars
  //   (including `\u001A` stash sentinels per SEC-08/Invariant #2), `<`, `>`, `"`, and DEL.
  // - Phase-3 `angleMatcher`: `<(https?://<rawUrlChar>+|(?:mailto:)?<email>)>` — matches
  //   angle-bracket autolinks before `BACKSLASH_ESCAPE_HOOK` (priority 20) so `\*` stays intact.
  // - Phase-5 `urlChar`: `(?:[^\s<>"'&]|&amp;)` — valid bare URL body char, allowing Phase-4-escaped
  //   `&amp;` while stopping cleanly at quotes, whitespace, `&lt;`, and `&gt;`.
  // - `email`: `[a-z0-9._%+-]+@(?:[a-z0-9-]+\.)+[a-z]{2,}` — disjoint dot-terminated domain labels.
  // - Bare `http(s)://`: `(?<![a-z0-9])https?:\/\/[a-z0-9\[]<urlChar>*` — requires a host char.
  // - Opt-in emails: `(?<![a-z0-9._%+-])(?:mailto:)?<email>` — negative lookbehind prevents O(N^2) retries.
  // - Opt-in bare domains: `(?<![a-z0-9./@_-])(?:[a-z0-9-]+\.)+(?:<COMMON_TLDS>)(?![a-z0-9-]|\.[a-z0-9])(?::\d+)?(?:[/?#]<urlChar>*)?`
  //   — restricts to common TLDs, avoids email domains and unknown multi-label suffixes, and supports optional port/path.
  const email = '[a-z0-9._%+-]+@(?:[a-z0-9-]+\\.)+[a-z]{2,}';

  // Phase-3 matcher for angle-bracket autolinks (`<https://...>`, `<mailto:...>`, `<user@domain>`)
  const rawUrlChar = '[^\\s\\x00-\\x1F<>"\\x7F]';
  const rawSchemeUrl = `https?:\\/\\/${rawUrlChar}+`;
  const angleMatcher = new RegExp(
    `<(${emails ? `${rawSchemeUrl}|(?:mailto:)?${email}` : rawSchemeUrl})>`,
    'gi'
  );

  // Phase-5 matcher for bare URLs, optional bare emails, and optional bare domains
  const urlChar = '(?:[^\\s<>"\'&]|&amp;)';
  const schemeUrl = `https?:\\/\\/[a-z0-9\\[]${urlChar}*`;
  const branches: string[] = [];
  if (bareUrls) {
    branches.push(`(?<![a-z0-9])${schemeUrl}`);
    if (emails) branches.push(`(?<![a-z0-9._%+-])(?:mailto:)?${email}`);
  }
  if (bareDomains) {
    branches.push(
      `(?<![a-z0-9./@_-])(?:[a-z0-9-]+\\.)+(?:${COMMON_TLDS})(?![a-z0-9-]|\\.[a-z0-9])(?::\\d+)?(?:[/?#]${urlChar}*)?`
    );
  }
  const bareMatcher = branches.length > 0 ? new RegExp(branches.join('|'), 'gi') : null;

  const hooks: Plugin = [
    {
      phase: 'inline',
      priority: 18, // Phase 3: after inlineCode (10) & HTML plugins (15), before BACKSLASH_ESCAPE_HOOK (20)
      transform: (text, context) =>
        text.replace(angleMatcher, (full, raw: string, offset: number) => {
          // Step 1: If `<` is backslash-escaped (`\<https://...>`), stash the inner URL as
          // escaped text so priority-20 turns `\<` into `&lt;`, Phase 4 turns `>` into `&gt;`,
          // and Phase-5 bare autolinking does not re-link it.
          if (isEscaped(text, offset)) {
            return `<${context.stash(escapeHtml(raw))}>`;
          }

          // Step 2: Skip `<url>` when it is a Markdown link/image destination (`[...](<url>)`)
          let prev = offset - 1;
          while (prev >= 0 && (text[prev] === ' ' || text[prev] === '\t')) prev--;
          if (prev >= 1 && text[prev] === '(' && text[prev - 1] === ']') {
            return full;
          }

          // Step 3: Validate protocol allowlist, percent-encode RFC 3986 unsafe chars per CommonMark §6.5,
          // HTML-escape href & visible text, and stash the rendered anchor.
          const rawHref = /^(?:https?:|mailto:)/i.test(raw) ? raw : `mailto:${raw}`;
          if (!isSafeUrl(rawHref)) return full;

          const encodedHref = rawHref.replace(
            URI_ENCODE_CHARS,
            (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`
          );
          const safeHref = escapeAttr(escapeHtml(encodedHref));
          return context.stash(`<a href="${safeHref}">${escapeHtml(raw)}</a>`);
        }),
    },
  ];

  if (bareMatcher) {
    hooks.push({
      phase: 'inline',
      priority: 72,
      transform: (text, context) => {
        // Step 1: Split around existing HTML tags and stashed sentinels
        let anchorDepth = 0;

        // Step 2: Transform only plain-text segments outside <a>...</a> and tags
        return text
          .split(TAG_OR_SENTINEL_SPLIT)
          .map((part, idx) => {
            if (idx & 1) {
              // Unstash Phase-3 sentinels (e.g. htmlWhitelist `<a>` / `</a>`) when tracking
              // anchorDepth so bare URLs inside whitelisted anchors are never double-wrapped (RT-14).
              // Self-contained `<a ...>...</a>` sentinels from Phase-3 autolink do not alter depth.
              const resolved = part.startsWith('\u001A') ? (context.unstash?.(part) ?? part) : part;
              if (
                /^<a[\s>]/i.test(resolved) &&
                !resolved.endsWith('/>') &&
                !/<\/a[\s>]/i.test(resolved)
              ) {
                anchorDepth++;
              } else if (/^<\/a[\s>]/i.test(resolved) && anchorDepth) {
                anchorDepth--;
              }
              return part;
            }
            if (anchorDepth || !part) return part;

            return part.replace(bareMatcher, (full) => {
              const [raw, tail] = trimTrailing(full);
              const href = /^(?:https?:|mailto:)/i.test(raw)
                ? raw
                : emails && /^[^/?#]+@/.test(raw)
                  ? `mailto:${raw}`
                  : `https://${raw}`;
              // Stash the rendered anchor so downstream Phase-5 hooks (italics, footnotes,
              // typography) cannot corrupt `href` or break out of attributes (RT-01).
              return isSafeUrl(href)
                ? `${context.stash(`<a href="${escapeAttr(href)}">${raw}</a>`)}${tail}`
                : full;
            });
          })
          .join('');
      },
    });
  }

  return hooks;
}
