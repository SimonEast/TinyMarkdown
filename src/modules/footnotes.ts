import type { IRTuple, ParseContext, Plugin } from '../types';
import { escapeHtml } from '../utils';

/** Matches a footnote definition line starting with `[^id]:`. */
const FOOTNOTE_DEF_REGEX = /^\[\^([^\]]+)\]:[ \t]*(.*)$/;

/**
 * Matches an inline footnote reference marker `[^id]` while skipping existing HTML tags
 * and stashed sentinels (RT-01), and excluding `[` and `\n` from the ID (RT-09).
 */
const FOOTNOTE_REF_REGEX = /<[^<>]+>|\u001A\d+\u001A|\[\^([^\]\[\n]+)\]/g;

/** Matches serialized `<x-fn data-fn-id="...">...</x-fn>` intermediate tags. */
const RENDERED_DEF_REGEX = /<x-fn data-fn-id="([^"]+)">([\s\S]*?)<\/x-fn>\n?/g;

/** Strips 2–4 leading spaces or a single leading tab from indented continuation lines. */
const DEDENT = /^[ ]{2,4}|\t/;

/** Per-render state tuple: `[definitions, referencedIndex]`. */
type FootnoteState = [Map<string, string>, Map<string, number>];

const FOOTNOTE_STATE_KEY = Symbol();

function getFootnoteState(context?: ParseContext): FootnoteState {
  if (!context?.data) return [new Map(), new Map()];
  let state = context.data.get(FOOTNOTE_STATE_KEY) as FootnoteState | undefined;
  if (!state) {
    state = [new Map(), new Map()];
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
      const [defs] = getFootnoteState(context);
      const result: IRTuple[] = [];
      let currentId: string | null = null;
      let currentLines: string[] = [];
      let currentP: string[] = [];

      const flushP = () => {
        if (currentP.length > 0) {
          result.push(['p', currentP.join('\n')]);
          currentP = [];
        }
      };

      const flushDef = () => {
        if (currentId) {
          const key = String(defs.size);
          defs.set(escapeHtml(currentId), key);
          result.push(['x-fn', currentLines.join('\n'), { 'data-fn-id': key }]);
          currentId = null;
          currentLines = [];
        }
      };

      for (const block of blocks) {
        const [tag, content] = block;
        if (tag !== 'p' || typeof content !== 'string') {
          flushDef();
          flushP();
          result.push(block);
          continue;
        }

        const lines = content.split('\n');
        if (!lines.some((l) => FOOTNOTE_DEF_REGEX.test(l))) {
          if (currentId && lines.every((l) => !l.trim() || /^[ ]{2,}|\t/.test(l))) {
            currentLines.push(...lines.map((l) => l.replace(DEDENT, '')));
            continue;
          }
          flushDef();
          flushP();
          result.push(block);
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
            currentLines.push(line.replace(DEDENT, ''));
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
      const [defs, refs] = getFootnoteState(context);
      if (defs.size === 0) return text;
      return text.replace(FOOTNOTE_REF_REGEX, (match, id?: string) => {
        if (!id || !defs.has(id)) return match;
        let num = refs.get(id);
        if (num === undefined) refs.set(id, (num = refs.size + 1));
        return `<sup id="fnref-${num}"><a href="#fn-${num}" class="footnote-ref">${num}</a></sup>`;
      });
    },
  },
  {
    phase: 'render',
    priority: 60,
    transform: (html, context) => {
      const [defs, refs] = getFootnoteState(context);
      const renderedDefs = new Map<string, string>();
      const cleanedHtml = html
        .replace(RENDERED_DEF_REGEX, (_, key, content) => {
          renderedDefs.set(key, content);
          return '';
        })
        .trim();

      if (refs.size === 0) return cleanedHtml;

      const items = [...refs].map(([id, num]) => {
        const content = renderedDefs.get(defs.get(id) ?? '') ?? '';
        return `<li id="fn-${num}">${content} <a href="#fnref-${num}" class="footnote-backref">↩</a></li>`;
      });

      return `${cleanedHtml}\n<section class="footnotes">\n<hr>\n<ol>\n${items.join('\n')}\n</ol>\n</section>`;
    },
  },
];
