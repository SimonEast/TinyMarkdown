/**
 * Canonical HTML normalizer for Markdown conformance testing.
 *
 * Normalizes cosmetic HTML serialization differences between TinyMarkdown and
 * CommonMark reference output (such as `<br />` vs `<br>`, `<hr />` vs `<hr>`,
 * `&quot;` vs `"` in HTML text nodes, trailing newlines, and inter-block-tag
 * whitespace) while preserving significant whitespace inside `<pre>...</pre>`
 * blocks, inline elements, and `&quot;` inside HTML tag attributes.
 */

/**
 * Matches `<pre>...</pre>` blocks so their internal whitespace is preserved verbatim.
 *
 * Subpattern breakdown:
 * - <pre\b[^>]*>: Opening `<pre>` tag with optional attributes.
 * - [\s\S]*?: Lazily matches all content inside the `<pre>` element, including newlines.
 * - <\/pre>: Closing `</pre>` tag.
 */
const PRE_BLOCK_REGEX = /<pre\b[^>]*>[\s\S]*?<\/pre>/gi;

/**
 * Matches XHTML-style self-closing `<br />` and `<hr />` void tags.
 *
 * Subpattern breakdown:
 * - <(br|hr): Opening tag name (`br` or `hr`, case-insensitive).
 * - \s*\/>: Optional whitespace followed by self-closing `/>`.
 */
const VOID_SELF_CLOSE_REGEX = /<(br|hr)\s*\/>/gi;

/**
 * Matches horizontal/newline whitespace immediately before or after block-level tags.
 *
 * Subpattern breakdown:
 * - [ \t]*\n[ \t]*: A newline with optional surrounding spaces/tabs.
 * - (?=<\/?(?:...)\b): Lookahead for an opening or closing block-level HTML tag.
 */
const BLOCK_TAG_NAMES =
  'p|h[1-6]|ul|ol|li|blockquote|pre|hr|div|table|thead|tbody|tr|th|td';
const BEFORE_BLOCK_TAG_REGEX = new RegExp(
  `[ \\t]*\\n[ \\t]*(?=<\\/?(?:${BLOCK_TAG_NAMES})\\b)`,
  'gi'
);
const AFTER_BLOCK_TAG_REGEX = new RegExp(
  `(<\\/?(?:${BLOCK_TAG_NAMES})\\b[^>]*>)[ \\t]*\\n[ \\t]*`,
  'gi'
);

/**
 * Matches HTML tags intact alongside `&quot;` in text nodes so double-quote entity
 * normalization only applies to text content outside `<...>` tags.
 *
 * Subpattern breakdown:
 * - (<[^>]*>): Captures an HTML tag verbatim so attribute values (`&quot;`) are never altered.
 * - |&quot;: Matches `&quot;` in HTML text nodes outside tags.
 */
const TEXT_QUOT_REGEX = /(<[^>]*>)|&quot;/g;

/**
 * Normalizes an HTML string for fair conformance comparison.
 *
 * Examples:
 * normalizeHtml('<p>Hi<br />\nthere</p>\n') → '<p>Hi<br>\nthere</p>'
 * normalizeHtml('<hr />\n') → '<hr>'
 * normalizeHtml('<ul>\n<li>a</li>\n</ul>\n') → '<ul><li>a</li></ul>'
 * normalizeHtml('<p>&quot;hi&quot;</p>') → '<p>"hi"</p>'
 *
 * @param {string} html - Raw HTML output from a Markdown parser or spec fixture
 * @returns {string} Canonicalized HTML string
 */
export function normalizeHtml(html) {
  // Step 1: Normalize line endings to LF
  let result = String(html).replace(/\r\n?/g, '\n');

  // Step 2: Stash `<pre>...</pre>` blocks so code whitespace is never altered
  const preBlocks = [];
  result = result.replace(PRE_BLOCK_REGEX, (match) => {
    const idx = preBlocks.length;
    preBlocks.push(match);
    return `\u001APRE${idx}\u001A`;
  });

  // Step 3: Normalize self-closing void tags (`<br />` -> `<br>`, `<hr />` -> `<hr>`)
  result = result.replace(VOID_SELF_CLOSE_REGEX, (_, tag) => `<${tag.toLowerCase()}>`);

  // Step 4: Collapse insignificant newlines/indentation around block-level tags
  result = result
    .replace(BEFORE_BLOCK_TAG_REGEX, '')
    .replace(AFTER_BLOCK_TAG_REGEX, '$1')
    .trim();

  // Step 5: Restore `<pre>...</pre>` blocks verbatim
  result = result.replace(/\u001APRE(\d+)\u001A/g, (_, idx) => preBlocks[Number(idx)]);

  // Step 6: Normalize `&quot;` to `"` strictly in HTML text nodes (preserving `&quot;` in attributes)
  return result.replace(TEXT_QUOT_REGEX, (_, tag) => tag ?? '"');
}
