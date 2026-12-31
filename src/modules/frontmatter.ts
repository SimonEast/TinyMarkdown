import type { IRTuple, ParseContext, Plugin } from '../types';

/**
 * Shared Symbol storing the post-frontmatter document body in `context.data`
 * so standalone block parsers (such as `commonmarkSpec`) parse the stripped source.
 */
export const FRONTMATTER_BODY_KEY = Symbol.for('tinymarkdown.frontmatter.body');

/**
 * Configuration options for the `frontmatter` plugin factory.
 */
export interface FrontmatterOptions {
  /**
   * Optional callback invoked whenever a valid leading frontmatter block is stripped.
   * Receives the raw inner text (between the opening and closing delimiter lines,
   * with `\n` line endings) and the detected format (`'yaml'` or `'toml'`).
   *
   * TinyMarkdown intentionally does not bundle a YAML or TOML parser; pass `raw`
   * to your preferred parser if you need structured metadata.
   */
  onFrontmatter?: (raw: string, format: 'yaml' | 'toml') => void;

  /**
   * Frontmatter delimiter formats to recognize.
   * Defaults to `['yaml', 'toml']`.
   * - `'yaml'`: `---` ... `---` (or `...`)
   * - `'toml'`: `+++` ... `+++`
   */
  formats?: ('yaml' | 'toml')[];
}

/**
 * Strips leading blank or horizontal-whitespace-only lines from the remaining document body.
 *
 * Subpattern breakdown:
 * - `^`: Anchors to the start of the remaining document text.
 * - `(?:[^\S\n]*\n)+`: Matches one or more blank lines (`[^\S\n]` is strictly disjoint from `\n`, guaranteeing linear O(N) time).
 */
const LEADING_BLANK_LINES_REGEX = /^(?:[^\S\n]*\n)+/;

/**
 * Splits remaining document text into paragraph chunks on blank-line separators,
 * matching TinyMarkdown core Phase 1b partitioning in strict linear O(N) time.
 *
 * Subpattern breakdown:
 * - `\n`: Newline terminating a paragraph line.
 * - `(?:[^\S\n]*\n)+`: One or more blank/whitespace-only separator lines (`[^\S\n]` disjoint from `\n`).
 */
const BLANK_LINE_SPLIT_REGEX = /\n(?:[^\S\n]*\n)+/;

/**
 * Matches a valid top-level YAML mapping key line (`key: value`, `key:`, `"key": value`, or `'key': value`)
 * in strict linear O(N) time so Markdown banners wrapped in `--- ... ---` are not misparsed as frontmatter.
 *
 * Subpattern breakdown:
 * - `^`: Anchors to column 0 (top-level key, rejecting indented prose or list items).
 * - `(?:[A-Za-z0-9_.-]+|"[^"\n]+"|'[^'\n]+')`: Unquoted or quoted YAML key (mutually disjoint first chars).
 * - `[ \t]*`: Optional horizontal whitespace before the colon.
 * - `:(?:[ \t]|$)`: Colon followed by whitespace or end-of-line (rejects bare URLs like `https://...`).
 */
const YAML_KEY_REGEX = /^(?:[A-Za-z0-9_.-]+|"[^"\n]+"|'[^'\n]+')[ \t]*:(?:[ \t]|$)/;

/**
 * Matches a valid top-level TOML key-value assignment (`key = value`) or table header (`[table]` / `[[table]]`)
 * in strict linear O(N) time.
 *
 * Subpattern breakdown:
 * - `^`: Anchors to column 0.
 * - `(?:[A-Za-z0-9_.-]+|"[^"\n]+"|'[^'\n]+')[ \t]*=`: Unquoted or quoted TOML key followed by `=`.
 * - `\[{1,2}[A-Za-z0-9_."' \t-]+\]{1,2}[ \t]*(?:#.*)?$`: TOML table or array-of-tables header (rejects Markdown links `[a](url)`).
 */
const TOML_ENTRY_REGEX =
  /^(?:(?:[A-Za-z0-9_.-]+|"[^"\n]+"|'[^'\n]+')[ \t]*=|\[{1,2}[A-Za-z0-9_."' \t-]+\]{1,2}[ \t]*(?:#.*)?$)/;

/**
 * Returns true if `str[start..end)` consists solely of ASCII spaces (`' '`) or tabs (`'\t'`).
 * Pure O(k) scan with zero regex backtracking.
 */
function isHorizontalWhitespaceOnly(str: string, start: number, end: number): boolean {
  for (let i = start; i < end; i++) {
    const ch = str.charCodeAt(i);
    if (ch !== 32 && ch !== 9) return false;
  }
  return true;
}

/**
 * Returns true if the first non-whitespace character in `str[start..end)` is `#` (YAML/TOML comment).
 */
function isCommentLine(str: string, start: number, end: number): boolean {
  for (let i = start; i < end; i++) {
    const ch = str.charCodeAt(i);
    if (ch === 32 || ch === 9) continue;
    return ch === 35; // '#'
  }
  return false;
}

/**
 * Checks whether the line slice `str[pos..end)` is a valid closing delimiter for `format`.
 */
function isClosingDelimiter(
  str: string,
  pos: number,
  end: number,
  format: 'yaml' | 'toml'
): boolean {
  if (end - pos < 3) return false;
  const matchesMarker =
    format === 'yaml'
      ? str.startsWith('---', pos) || str.startsWith('...', pos)
      : str.startsWith('+++', pos);
  return matchesMarker && isHorizontalWhitespaceOnly(str, pos + 3, end);
}

/**
 * Frontmatter plugin factory.
 * Strips leading YAML (`---` ... `---` or `...`) or TOML (`+++` ... `+++`) metadata blocks
 * at the very start of a document before any other block parser runs (Phase 2, priority `5`),
 * ensuring frontmatter text never enters the HTML output.
 *
 * Non-empty, non-comment blocks must contain at least one valid top-level YAML (`key: value` / `key:`)
 * or TOML (`key = value` / `[table]`) line so leading horizontal-rule Markdown banners
 * (`---\n__Advertisement :)__\n---`) render normally as `<hr>` + Markdown.
 *
 * Strictly linear O(N) line scanning with zero `eval`, zero bundled YAML/TOML parsing, and
 * zero prototype-pollution or HTML-injection surface.
 *
 * **Supported syntax:**
 * - Leading YAML frontmatter delimited by `---` and closed by `---` or `...` (line 0 only, empty/comment-only or containing at least one `key:` line)
 * - Leading TOML frontmatter delimited by `+++` and closed by `+++` (line 0 only, empty/comment-only or containing at least one `key =` or `[table]` line)
 * - Optional leading UTF-8 BOM (`\uFEFF`), optional trailing spaces/tabs on delimiter lines,
 *   blank lines and `#` comments inside frontmatter, and `\r\n` / `\r` / `\n` line endings
 * - Optional `onFrontmatter(raw, format)` callback and `formats` filter (`['yaml', 'toml']` by default)
 *
 * **Not supported:**
 * - Parsing YAML or TOML into JavaScript objects (use `onFrontmatter` with your own parser)
 * - JSON (`{ ... }`), bare-scalar YAML documents without any `key:` entry, or custom delimiters
 * - Indented opening delimiters (`   ---`), 4+ marker characters (`----`), or mid-document `---`
 *   (handled as thematic breaks by `hr` or setext `<h2>` headings by `headings`)
 * - Unclosed opening delimiters or non-frontmatter horizontal-rule banners (left untouched so normal Markdown parsing handles them gracefully)
 * - Note: TinyMarkdown's core Phase 1 strips leading blank lines before Phase 2 hooks run
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, frontmatter, headings } from 'tinymkdown';
 *
 * let meta = '';
 * const md = tinyMarkdown(
 *   frontmatter({ onFrontmatter: (raw) => { meta = raw; } }),
 *   headings
 * );
 * md('---\ntitle: Hello\n---\n\n# World').html(); // '<h1>World</h1>'
 * // meta === 'title: Hello'
 * ```
 *
 * @param options - Optional configuration for callback and enabled formats
 * @returns Configured TinyMarkdown plugin module
 */
export function frontmatter(options: FrontmatterOptions = {}): Plugin {
  const formats = options.formats ?? ['yaml', 'toml'];
  const allowYaml = formats.includes('yaml');
  const allowToml = formats.includes('toml');
  const onFrontmatter = options.onFrontmatter;

  return [
    {
      id: 'frontmatter',
      phase: 'block',
      priority: 5, // Runs before all other block hooks (htmlUnrestricted 19, codeBlocks 20, headings 30, hr 35)
      transform(blocks: IRTuple[], context: ParseContext): IRTuple[] {
        // Step 1: Fast exit when disabled or document has no leading paragraph block
        if ((!allowYaml && !allowToml) || blocks.length === 0) return blocks;
        if (blocks[0][0] !== 'p' || typeof blocks[0][1] !== 'string') return blocks;

        // Step 2: Obtain normalized document source (preferring engine's context.raw)
        const source =
          context?.raw ?? blocks.map((b) => (typeof b[1] === 'string' ? b[1] : '')).join('\n\n');

        // Step 3: Validate opening delimiter on line 0 (allowing a single leading UTF-8 BOM)
        const start = source.charCodeAt(0) === 0xfeff ? 1 : 0;
        const firstNewline = source.indexOf('\n', start);
        if (firstNewline === -1) return blocks;

        let format: 'yaml' | 'toml' | undefined;
        if (
          allowYaml &&
          source.startsWith('---', start) &&
          isHorizontalWhitespaceOnly(source, start + 3, firstNewline)
        ) {
          format = 'yaml';
        } else if (
          allowToml &&
          source.startsWith('+++', start) &&
          isHorizontalWhitespaceOnly(source, start + 3, firstNewline)
        ) {
          format = 'toml';
        } else {
          return blocks;
        }

        // Step 4: Scan line-by-line in O(N) time for the first matching closing delimiter
        // while verifying that non-empty, non-comment interior lines contain a valid YAML/TOML entry.
        const entryRegex = format === 'yaml' ? YAML_KEY_REGEX : TOML_ENTRY_REGEX;
        const bodyStart = firstNewline + 1;
        let pos = bodyStart;
        let hasContentLine = false;
        let hasValidEntry = false;

        while (pos <= source.length) {
          const nextNewline = source.indexOf('\n', pos);
          const lineEnd = nextNewline === -1 ? source.length : nextNewline;

          if (isClosingDelimiter(source, pos, lineEnd, format)) {
            // Reject non-empty blocks with no valid YAML/TOML entry (e.g. `---\n__Advertisement :)__\n---`)
            if (hasContentLine && !hasValidEntry) return blocks;

            const rawFrontmatter = pos > bodyStart ? source.slice(bodyStart, pos - 1) : '';
            onFrontmatter?.(rawFrontmatter, format);

            // Step 5: Re-partition the remaining document body cleanly into paragraph IR tuples
            const rest =
              nextNewline === -1
                ? ''
                : source.slice(nextNewline + 1).replace(LEADING_BLANK_LINES_REGEX, '');
            context?.data?.set(FRONTMATTER_BODY_KEY, rest);
            if (!rest.trim()) return [];
            return rest
              .split(BLANK_LINE_SPLIT_REGEX)
              .map((chunk): IRTuple => ['p', chunk, undefined]);
          }

          if (!isHorizontalWhitespaceOnly(source, pos, lineEnd) && !isCommentLine(source, pos, lineEnd)) {
            hasContentLine = true;
            if (!hasValidEntry && entryRegex.test(source.slice(pos, lineEnd))) {
              hasValidEntry = true;
            }
          }

          if (nextNewline === -1) break;
          pos = nextNewline + 1;
        }

        // Unclosed opening delimiter: leave document untouched for normal Markdown parsing
        return blocks;
      },
    },
  ];
}
