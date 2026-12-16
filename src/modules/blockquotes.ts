import type { IRTuple, Plugin } from '../types';

/**
 * Matches a blockquote line prefixed with `>`.
 *
 * Subpattern breakdown:
 * - ^[ \t]{0,3}: Allows 0 to 3 leading indentation spaces.
 * - >: Matches the blockquote marker character.
 * - [ \t]?: Consumes optional single space after marker.
 * - (.*)$: Captures the inner content of the quoted line.
 */
const BLOCKQUOTE_LINE_REGEX = /^[ \t]{0,3}>[ \t]?(.*)$/;

/**
 * Recursively parses blockquote containers from IR tuples.
 */
function parseBlockquotes(blocks: IRTuple[]): IRTuple[] {
  return blocks.flatMap(([tag, content, attrs]): IRTuple[] => {
    if (tag !== 'p' || typeof content !== 'string') {
      return [[tag, content, attrs]];
    }

    // Fast path: if no `>` present, return block unchanged
    if (!content.includes('>')) {
      return [[tag, content, attrs]];
    }

    const lines = content.split('\n');
    const result: IRTuple[] = [];
    let currentP: string[] = [];
    let quoteLines: string[] = [];

    const flushP = () => {
      if (currentP.length > 0) {
        result.push(['p', currentP.join('\n'), undefined]);
        currentP = [];
      }
    };

    const flushQuote = () => {
      if (quoteLines.length > 0) {
        // Trim outer blank `>` lines in O(n) time (avoids regex backtracking on repeated blank `>` lines)
        let start = 0;
        let end = quoteLines.length;
        while (start < end && !quoteLines[start].trim()) start++;
        while (end > start && !quoteLines[end - 1].trim()) end--;
        const innerText = quoteLines.slice(start, end).join('\n');
        quoteLines = [];

        // CommonMark §5.1: empty `>` blockquotes render as `<blockquote></blockquote>` with no inner `<p>`
        if (start === end) {
          result.push(['blockquote', '', undefined]);
          return;
        }

        // Partition inner text by blank lines into initial paragraph blocks
        const innerBlocks: IRTuple[] = innerText
          .split(/\n\s*\n/)
          .map((chunk) => ['p', chunk, undefined]);

        // Recursively parse any nested blockquotes within the container
        const parsedInner = parseBlockquotes(innerBlocks);

        result.push(['blockquote', undefined, undefined]);
        result.push(...parsedInner);
        result.push(['/blockquote', undefined, undefined]);
      }
    };

    for (const line of lines) {
      const match = line.match(BLOCKQUOTE_LINE_REGEX);
      if (match) {
        flushP();
        quoteLines.push(match[1]);
      } else {
        flushQuote();
        currentP.push(line);
      }
    }

    flushP();
    flushQuote();

    return result;
  });
}

/**
 * Blockquotes plugin module.
 * Converts lines prefixed with `>` into `<blockquote>...</blockquote>` containers.
 * Strips quote markers and recursively parses inner blocks (supporting multi-level
 * nested quotes, headings, and subsequent inline formatting).
 *
 * **Supported syntax:**
 * - Single and multi-line blockquotes: `> Quoted text` (0–3 leading spaces/tabs, optional space after `>`)
 * - Multi-paragraph blockquotes separated by blank `>` lines: `> First\n>\n> Second`
 * - Multi-level nested blockquotes: `> Outer\n> > Inner`
 * - Empty blockquotes: `>` → `<blockquote></blockquote>`
 * - Inner block and inline elements (headings, lists, tables, fenced code blocks, and inline formatting)
 *
 * **Not supported:**
 * - Lazy continuation lines (a non-`>` line immediately after `> text` ends the blockquote and starts a new `<p>`)
 * - Lines indented by 4+ spaces/tabs before `>` (indented code blocks → use `indentedCodeBlocks`)
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, blockquotes } from 'tinymarkdown';
 * const md = tinyMarkdown(blockquotes);
 * md('> Quoted text').html();
 * // '<blockquote>\n<p>Quoted text</p>\n</blockquote>'
 * ```
 */
export const blockquotes: Plugin = [
  {
    phase: 'block',
    priority: 25,
    transform: parseBlockquotes,
  },
];
