import type { IRTuple, ParseContext, Plugin } from '../types';
import { escapeHtml } from '../utils';

/**
 * Matches a footnote definition line starting with `[^id]:`.
 *
 * Subpattern breakdown:
 * - ^\[\^: Matches opening `[^` anchored at start of line.
 * - ([^\]]+): Captures footnote identifier.
 * - \]: Matches closing bracket.
 * - :[ \t]*: Matches colon followed by optional horizontal whitespace.
 * - (.*)$: Captures remainder of line as initial definition content.
 */
const FOOTNOTE_DEF_REGEX = /^\[\^([^\]]+)\]:[ \t]*(.*)$/;

/**
 * Matches an inline footnote reference marker `[^id]` while skipping existing HTML tags
 * and stashed sentinels (RT-01), and excluding `[` and `\n` from the ID so unclosed
 * `'[^'.repeat(N)` inputs match in strict O(N) linear time (RT-09).
 *
 * Subpattern breakdown:
 * - <[^<>]+>: Skips existing HTML tags intact.
 * - |\u001A\d+\u001A: Skips stashed sentinel tokens intact.
 * - |\[\^([^\]\[\n]+)\]: Matches `[^id]` and captures footnote identifier without `[`, `]`, or `\n`.
 * - g: Global flag to match all occurrences in string.
 */
const FOOTNOTE_REF_REGEX = /<[^<>]+>|\u001A\d+\u001A|\[\^([^\]\[\n]+)\]/g;

/**
 * Matches serialized `<footnote-def data-fn-id="...">...</footnote-def>` tags.
 *
 * Subpattern breakdown:
 * - <footnote-def data-fn-id=": Opening tag with numeric index attribute.
 * - ([^"]+): Captures numeric definition key.
 * - ">: Closes opening tag.
 * - ([\s\S]*?): Non-greedy capture of rendered inner HTML content.
 * - <\/footnote-def>\n?: Matches closing tag and optional trailing newline.
 * - g: Global flag.
 */
const RENDERED_DEF_REGEX = /<footnote-def data-fn-id="([^"]+)">([\s\S]*?)<\/footnote-def>\n?/g;

interface FootnoteState {
  /** Maps HTML-escaped footnote ID to its numeric data-fn-id key */
  definitions: Map<string, string>;
  /** Ordered list of referenced footnote IDs */
  referencedOrder: string[];
  /** O(1) lookup from footnote ID to 1-based reference number (RT-09) */
  referencedIndex: Map<string, number>;
}

const FOOTNOTE_STATE_KEY = Symbol.for('tinymarkdown.footnotes.state');

function getFootnoteState(context?: ParseContext): FootnoteState {
  if (!context?.data) {
    return { definitions: new Map(), referencedOrder: [], referencedIndex: new Map() };
  }
  let state = context.data.get(FOOTNOTE_STATE_KEY) as FootnoteState | undefined;
  if (!state) {
    state = { definitions: new Map(), referencedOrder: [], referencedIndex: new Map() };
    context.data.set(FOOTNOTE_STATE_KEY, state);
  }
  return state;
}

/**
 * Footnotes plugin module.
 * Converts inline `[^id]` markers into superscript reference links, captures
 * `[^id]: definition` blocks, and appends a `<section class="footnotes">` container
 * with backlink arrows (`↩`) at the end of the document.
 *
 * Footnotes are numbered sequentially (1, 2, 3...) based on their order of
 * appearance in the text, not definition order. Unreferenced definitions are omitted,
 * and unmatched markers remain literal text.
 *
 * **Supported syntax:**
 * - Inline footnote references: `Here is a note[^1].`, `Named note[^note-id].`
 * - Footnote definitions: `[^1]: Note content` (with inline formatting inside definitions)
 * - Indented multi-line and blank-line-separated continuation lines (2–4 spaces or tab)
 * - Sequential numbering by first appearance, automatic `<section class="footnotes">` with `↩` backlinks
 *
 * **Not supported:**
 * - Inline footnote syntax (`^[inline note]`)
 * - Nested block elements (lists, blockquotes, fenced code blocks) inside footnote definitions
 * - Separate numbered backlinks (`↩`, `↩²`) when the same footnote is referenced multiple times
 * - Standard reference-style links (`[id]: https://example.com`) → use `referenceLinks`
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, footnotes } from 'tinymarkdown';
 * const md = tinyMarkdown(footnotes);
 * md('Here is a note[^1].\n\n[^1]: Note content').html();
 * ```
 */
export const footnotes: Plugin = [
  {
    phase: 'block',
    priority: 35,
    transform: (blocks, context) => {
      const state = getFootnoteState(context);
      const result: IRTuple[] = [];
      let currentId: string | null = null;
      let currentLines: string[] = [];
      let currentP: string[] = [];

      const flushP = () => {
        if (currentP.length > 0) {
          result.push(['p', currentP.join('\n'), undefined]);
          currentP = [];
        }
      };

      const flushDef = () => {
        if (currentId) {
          const text = currentLines.join('\n');
          // Key by numeric index so special chars (", &, <) in IDs cannot desync attribute lookup
          const key = String(state.definitions.size);
          state.definitions.set(escapeHtml(currentId), key);
          result.push(['footnote-def', text, { 'data-fn-id': key }]);
          currentId = null;
          currentLines = [];
        }
      };

      for (const [tag, content, attrs] of blocks) {
        if (tag !== 'p' || typeof content !== 'string') {
          flushDef();
          flushP();
          result.push([tag, content, attrs]);
          continue;
        }

        const lines = content.split('\n');
        const hasDef = lines.some((l) => FOOTNOTE_DEF_REGEX.test(l));

        if (!hasDef) {
          if (currentId && lines.every((l) => !l.trim() || /^[ ]{2,}|\t/.test(l))) {
            currentLines.push(...lines.map((l) => l.replace(/^[ ]{2,4}|\t/, '')));
            continue;
          }
          flushDef();
          flushP();
          result.push([tag, content, attrs]);
          continue;
        }

        for (const line of lines) {
          const match = line.match(FOOTNOTE_DEF_REGEX);
          if (match) {
            flushP();
            flushDef();
            currentId = match[1];
            currentLines.push(match[2]);
          } else if (currentId && (line.startsWith(' ') || line.startsWith('\t'))) {
            currentLines.push(line.replace(/^[ ]{2,4}|\t/, ''));
          } else {
            flushDef();
            currentP.push(line);
          }
        }
        flushP();
      }

      flushDef();
      return result;
    },
  },
  {
    phase: 'inline',
    priority: 85,
    transform: (text, context) => {
      const state = getFootnoteState(context);
      if (state.definitions.size === 0) return text;
      return text.replace(FOOTNOTE_REF_REGEX, (match, id?: string) => {
        if (!id || !state.definitions.has(id)) {
          return match;
        }

        let num = state.referencedIndex.get(id);
        if (num === undefined) {
          state.referencedOrder.push(id);
          num = state.referencedOrder.length;
          state.referencedIndex.set(id, num);
        }
        return `<sup id="fnref-${num}"><a href="#fn-${num}" class="footnote-ref">${num}</a></sup>`;
      });
    },
  },
  {
    phase: 'render',
    priority: 60,
    transform: (html, context) => {
      const state = getFootnoteState(context);
      const renderedDefs = new Map<string, string>();
      const cleanedHtml = html.replace(RENDERED_DEF_REGEX, (_, key, content) => {
        renderedDefs.set(key, content);
        return '';
      });

      if (state.referencedOrder.length === 0) {
        return cleanedHtml.trim();
      }

      const items = state.referencedOrder
        .map((id, i) => {
          const num = i + 1;
          const content = renderedDefs.get(state.definitions.get(id) ?? '') ?? '';
          return `<li id="fn-${num}">${content} <a href="#fnref-${num}" class="footnote-backref">↩</a></li>`;
        })
        .join('\n');

      return `${cleanedHtml.trim()}\n<section class="footnotes">\n<hr>\n<ol>\n${items}\n</ol>\n</section>`;
    },
  },
];
