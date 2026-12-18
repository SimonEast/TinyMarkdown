import type { IRTuple, Plugin } from '../types';
import { escapeHtml } from '../utils';

/**
 * Matches a MultiMarkdown / PHP Markdown Extra (`:`) or compact Pandoc / `markdown-it-deflist` (`~`)
 * definition marker at the start of a line.
 *
 * Subpattern breakdown:
 * - ^ {0,3}: Optional 0–3 leading spaces (4+ spaces or a leading tab belong to indented code blocks).
 * - (?::|~(?!~)): Literal `:` or single `~` (negative lookahead excludes `~~` strikethrough and `~~~` code fences).
 * - [ \t]+: At least one space or tab (avoids matching `:shortcode:` emojis, `::`, `~sub~`, or bare `:`/`~`).
 * - (.*)$: Group 1 — definition text on the marker line (may be empty if continued on the next line).
 */
const DEF_MARKER_REGEX = /^ {0,3}(?::|~(?!~))[ \t]+(.*)$/;

/**
 * Matches a line indented by 4+ spaces or a leading tab (0–3 spaces + tab),
 * used both to defer top-level indented code blocks to `indentedCodeBlocks` and
 * to recognize/dedent indented continuation blocks inside an active `<dd>`.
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
 * Transforms paragraph blocks containing MultiMarkdown (`:`) or compact (`~`) definition lists
 * into semantic `['dl']`, `['dt', term]`, `['dd', def]`, `['/dl']` IR tuples.
 *
 * Blank-line-separated indented continuation blocks (4-space/tab paragraphs and 8-space/double-tab
 * indented code blocks) immediately following a `<dd>` stay inside that `<dd>` as `<p>` and
 * `<pre><code>` children instead of closing `</dl>` early.
 *
 * All `<dt>`, `<dd>`, and `<p>` tuples emit standard text-bearing IR tuples (`raw` unset) so their
 * contents flow through TinyMarkdown's normal Phase-3/4 HTML escaping and Phase-5 inline pipeline;
 * nested `<pre><code>` blocks explicitly HTML-escape their text and set `isRaw = true`.
 */
function parseDefinitionLists(blocks: IRTuple[]): IRTuple[] {
  const result: IRTuple[] = [];

  for (const block of blocks) {
    const [tag, content] = block;

    if (tag !== 'p' || typeof content !== 'string') {
      result.push(block);
      continue;
    }

    // Step 1: Consume blank-line-separated indented continuation blocks inside an active `<dd>`
    if (result[result.length - 1]?.[0] === '/dl' && INDENTED_CODE_LINE_REGEX.test(content)) {
      const indentedLines = content.split('\n');
      if (indentedLines.every((l) => !l.trim() || INDENTED_CODE_LINE_REGEX.test(l))) {
        result.pop(); // Reopen `</dl>`

        const prev = result[result.length - 1];
        if (prev?.[0] === '/dd') {
          result.pop(); // Reopen already-expanded multi-block `<dd>`
        } else if (prev?.[0] === 'dd' && typeof prev[1] === 'string') {
          result.pop();
          result.push(['dd']);
          if (prev[1].length > 0) result.push(['p', prev[1]]);
        } else {
          result.push(['/dl'], block);
          continue;
        }

        // Dedent one 4-column level; if all non-empty lines remain 4+ cols indented, emit `<pre><code>`
        const dedented = indentedLines.map((l) => l.replace(INDENTED_CODE_LINE_REGEX, ''));
        if (dedented.every((l) => !l.trim() || INDENTED_CODE_LINE_REGEX.test(l))) {
          const codeLines = dedented.map((l) => l.replace(INDENTED_CODE_LINE_REGEX, ''));
          result.push([
            'pre',
            `<code>${escapeHtml(codeLines.join('\n') + '\n')}</code>`,
            undefined,
            true,
          ]);
        } else {
          result.push(['p', dedented.join('\n')]);
        }

        result.push(['/dd'], ['/dl']);
        continue;
      }
    }

    // Step 2: Fast-skip paragraphs without any `:` or `~` marker candidate
    if (!content.includes(':') && !content.includes('~')) {
      result.push(block);
      continue;
    }

    const lines = content.split('\n');

    // Step 3: Defer top-level 4-space / tab-indented blocks to `indentedCodeBlocks`
    if (INDENTED_CODE_LINE_REGEX.test(lines[0])) {
      result.push(block);
      continue;
    }

    const firstDefIdx = lines.findIndex((line) => DEF_MARKER_REGEX.test(line));
    if (firstDefIdx === -1) {
      result.push(block);
      continue;
    }

    // Step 4: Resolve `<dt>` terms and whether to merge into an immediately preceding `<dl>`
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
        // Orphan `: Definition` / `~ Definition` with no preceding term — leave as a plain paragraph
        result.push(block);
        continue;
      }
    }

    // Step 5: Open a new `<dl>` or reopen the previous adjacent `<dl>` to merge them
    if (mergeWithPrevDl) {
      result.pop();
    } else {
      result.push(['dl']);
    }

    for (const term of terms) {
      result.push(['dt', term]);
    }

    // Step 6: Parse `: ` / `~ ` definitions and their lazy or indented continuation lines in O(N)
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
 * Implements MultiMarkdown / PHP Markdown Extra (`:`) and compact Pandoc / `markdown-it-deflist` (`~`)
 * definition lists, converting term/definition pairs into semantic `<dl>`, `<dt>`, and `<dd>` HTML elements.
 *
 * **Supported syntax:**
 * - Single term & definition (`:` or compact `~`): `Apple\n: Pomaceous fruit.`, `Term\n  ~ Definition`
 * - Multiple definitions per term: `Apple\n: Definition 1\n: Definition 2` (tight or separated by a blank line)
 * - Multiple terms sharing definitions: `Term 1\nTerm 2\n: Shared definition`
 * - Lazy (unindented) and indented (spaces or tabs) continuation lines inside `<dd>`
 * - Multi-paragraph definitions and nested 8-space/double-tab indented code blocks inside `<dd>`
 * - Merging adjacent `<dl>` blocks separated by a blank line, plus loose `Term\n\n: Definition` spacing
 * - Inline formatting (`bold`, `italics`, `inlineCode`, `links`, etc.) inside both `<dt>` and `<dd>`
 *
 * **Not supported:**
 * - Nested lists, blockquotes, tables, or fenced code blocks inside `<dd>`
 * - Standard unordered/ordered lists (`- item`, `1. item`) → use `lists`
 * - Footnote definitions (`[^1]: note`) → use `footnotes`
 * - Strikethrough (`~~text~~`) → use `strikethrough`; subscript (`~text~`) → use `subSup`
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, definitionLists } from 'tinymkdown';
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
