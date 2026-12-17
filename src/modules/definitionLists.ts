import type { IRTuple, Plugin } from '../types';

/**
 * Matches a MultiMarkdown / PHP Markdown Extra definition marker at the start of a line.
 *
 * Subpattern breakdown:
 * - ^ {0,3}: Optional 0–3 leading spaces (4+ spaces or a leading tab belong to indented code blocks).
 * - :: Literal colon marker.
 * - [ \t]+: At least one space or tab (avoids matching `:shortcode:` emojis, `::`, or bare `:`).
 * - (.*)$: Group 1 — definition text on the marker line (may be empty if continued on the next line).
 */
const DEF_MARKER_REGEX = /^ {0,3}:[ \t]+(.*)$/;

/**
 * Matches a line indented by 4+ spaces or a leading tab (0–3 spaces + tab),
 * deferring to `indentedCodeBlocks` rather than treating it as a definition list term or marker.
 *
 * Subpattern breakdown:
 * - ^: Start of line.
 * - (?: {4}| {0,3}\t): Either 4 spaces or 0–3 spaces followed by a tab.
 */
const INDENTED_CODE_LINE_REGEX = /^(?: {4}| {0,3}\t)/;

/**
 * Strips leading spaces or tabs from indented `<dd>` continuation lines while
 * preserving trailing spaces (e.g. `  ` hard line breaks for `brs`).
 *
 * Subpattern breakdown:
 * - ^[ \t]+: One or more leading spaces or tabs at the start of a continuation line.
 */
const LEADING_WS_REGEX = /^[ \t]+/;

/**
 * Transforms paragraph blocks containing MultiMarkdown / PHP Markdown Extra definition lists
 * into semantic `['dl']`, `['dt', term]`, `['dd', def]`, `['/dl']` IR tuples.
 *
 * All `<dt>` and `<dd>` tuples emit standard text-bearing IR tuples (`raw` unset) so their
 * contents flow through TinyMarkdown's normal Phase-3/4 HTML escaping and Phase-5 inline pipeline.
 */
function parseDefinitionLists(blocks: IRTuple[]): IRTuple[] {
  const result: IRTuple[] = [];

  for (const block of blocks) {
    const [tag, content] = block;

    // Step 1: Fast-skip non-paragraph blocks and paragraphs without any colon
    if (tag !== 'p' || typeof content !== 'string' || !content.includes(':')) {
      result.push(block);
      continue;
    }

    const lines = content.split('\n');

    // Step 2: Defer 4-space / tab-indented blocks to `indentedCodeBlocks`
    if (INDENTED_CODE_LINE_REGEX.test(lines[0])) {
      result.push(block);
      continue;
    }

    const firstDefIdx = lines.findIndex((line) => DEF_MARKER_REGEX.test(line));
    if (firstDefIdx === -1) {
      result.push(block);
      continue;
    }

    // Step 3: Resolve `<dt>` terms and whether to merge into an immediately preceding `<dl>`
    let terms: string[] = [];
    let mergeWithPrevDl = false;

    if (firstDefIdx > 0) {
      terms = lines.slice(0, firstDefIdx).map((l) => l.trim());
      mergeWithPrevDl = result[result.length - 1]?.[0] === '/dl';
    } else {
      const prev = result[result.length - 1];
      if (prev?.[0] === 'p' && typeof prev[1] === 'string' && !INDENTED_CODE_LINE_REGEX.test(prev[1])) {
        // Loose definition list: `Term\n\n: Definition`
        result.pop();
        terms = prev[1].split('\n').map((l) => l.trim());
        mergeWithPrevDl = result[result.length - 1]?.[0] === '/dl';
      } else if (prev?.[0] === '/dl') {
        // Blank-line-separated continuation definition under the previous term
        mergeWithPrevDl = true;
      } else {
        // Orphan `: Definition` with no preceding term — leave as a plain paragraph
        result.push(block);
        continue;
      }
    }

    // Step 4: Open a new `<dl>` or reopen the previous adjacent `<dl>` to merge them
    if (mergeWithPrevDl) {
      result.pop();
    } else {
      result.push(['dl']);
    }

    for (const term of terms) {
      result.push(['dt', term]);
    }

    // Step 5: Parse `: ` definitions and their lazy or indented continuation lines in O(N)
    let currentDd: string[] | null = null;
    const flushDd = () => {
      if (currentDd !== null) {
        result.push(['dd', currentDd.join('\n')]);
        currentDd = null;
      }
    };

    for (let i = firstDefIdx; i < lines.length; i++) {
      const match = DEF_MARKER_REGEX.exec(lines[i]);
      if (match) {
        flushDd();
        currentDd = match[1] ? [match[1]] : [];
      } else {
        // `i === firstDefIdx` always matches `DEF_MARKER_REGEX`, so `currentDd` is initialized here
        currentDd!.push(lines[i].replace(LEADING_WS_REGEX, ''));
      }
    }
    flushDd();

    result.push(['/dl']);
  }

  return result;
}

/**
 * Definition Lists plugin module (strictly opt-in).
 * Implements MultiMarkdown / PHP Markdown Extra definition lists, converting term/definition
 * pairs into semantic `<dl>`, `<dt>`, and `<dd>` HTML elements.
 *
 * **Supported syntax:**
 * - Single term & definition: `Apple\n: Pomaceous fruit of plants of the genus Malus.`
 * - Multiple definitions per term: `Apple\n: Definition 1\n: Definition 2` (tight or separated by a blank line)
 * - Multiple terms sharing definitions: `Term 1\nTerm 2\n: Shared definition`
 * - Lazy (unindented) and indented (spaces or tabs) continuation lines inside `<dd>`
 * - Merging adjacent `<dl>` blocks separated by a blank line, plus loose `Term\n\n: Definition` spacing
 * - Inline formatting (`bold`, `italics`, `inlineCode`, `links`, etc.) inside both `<dt>` and `<dd>`
 *
 * **Not supported:**
 * - Multi-paragraph (`<p>`-wrapped) definitions or nested block elements (lists, code blocks, blockquotes) inside `<dd>`
 * - Standard unordered/ordered lists (`- item`, `1. item`) → use `lists`
 * - Footnote definitions (`[^1]: note`) → use `footnotes`
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, definitionLists } from 'tinymarkdown';
 * const md = tinyMarkdown(definitionLists);
 * md('Apple\n: Pomaceous fruit.').html();
 * // '<dl>\n<dt>Apple</dt>\n<dd>Pomaceous fruit.</dd>\n</dl>'
 * ```
 */
export const definitionLists: Plugin = [
  {
    phase: 'block',
    // After `lists` (50) and `taskLists` (52), before `indentedCodeBlocks` (55)
    priority: 53,
    transform: parseDefinitionLists,
  },
];
