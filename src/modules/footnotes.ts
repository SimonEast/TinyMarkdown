import type { IRTuple, Plugin } from '../types';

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
 * Matches an inline footnote reference marker `[^id]`.
 *
 * Subpattern breakdown:
 * - \[\^: Matches opening `[^`.
 * - ([^\]]+): Captures footnote identifier.
 * - \]: Matches closing bracket.
 * - g: Global flag to match all occurrences in string.
 */
const FOOTNOTE_REF_REGEX = /\[\^([^\]]+)\]/g;

/**
 * Matches serialized `<footnote-def data-fn-id="...">...</footnote-def>` tags.
 *
 * Subpattern breakdown:
 * - <footnote-def data-fn-id=": Opening tag with attribute.
 * - ([^"]+): Captures footnote identifier.
 * - ">: Closes opening tag.
 * - ([\s\S]*?): Non-greedy capture of rendered inner HTML content.
 * - <\/footnote-def>\n?: Matches closing tag and optional trailing newline.
 * - g: Global flag.
 */
const RENDERED_DEF_REGEX = /<footnote-def data-fn-id="([^"]+)">([\s\S]*?)<\/footnote-def>\n?/g;

// Per-parse state tracking definitions and appearance order
let definitions = new Map<string, string>();
let referencedOrder: string[] = [];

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
    transform: (blocks) => {
      definitions = new Map();
      referencedOrder = [];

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
          definitions.set(currentId, text);
          result.push(['footnote-def', text, { 'data-fn-id': currentId }]);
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
    transform: (text) =>
      text.replace(FOOTNOTE_REF_REGEX, (match, id) => {
        if (!definitions.has(id)) {
          return match;
        }

        let idx = referencedOrder.indexOf(id);
        if (idx === -1) {
          referencedOrder.push(id);
          idx = referencedOrder.length - 1;
        }
        const num = idx + 1;
        return `<sup id="fnref-${num}"><a href="#fn-${num}" class="footnote-ref">${num}</a></sup>`;
      }),
  },
  {
    phase: 'render',
    priority: 60,
    transform: (html) => {
      const renderedDefs = new Map<string, string>();
      const cleanedHtml = html.replace(RENDERED_DEF_REGEX, (_, id, content) => {
        renderedDefs.set(id, content);
        return '';
      });

      if (referencedOrder.length === 0) {
        return cleanedHtml.trim();
      }

      const items = referencedOrder
        .map((id, i) => {
          const num = i + 1;
          const content = renderedDefs.get(id) || definitions.get(id) || '';
          return `<li id="fn-${num}">${content} <a href="#fnref-${num}" class="footnote-backref">↩</a></li>`;
        })
        .join('\n');

      return `${cleanedHtml.trim()}\n<section class="footnotes">\n<hr>\n<ol>\n${items}\n</ol>\n</section>`;
    },
  },
];
