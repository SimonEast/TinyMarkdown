import type { IRTuple, ParseContext, Plugin } from '../types';
import { escapeHtml } from '../utils';

/**
 * Matches a footnote definition line starting with `[^id]:`.
 *
 * Subpattern breakdown:
 * - `^\[\^`: Anchors to start of line followed by `[^`.
 * - `([^\]]+)`: Group 1 — footnote identifier (disjoint from `]`).
 * - `\]:[ \t]*(.*)$`: Closing `]:`, optional horizontal whitespace, and Group 2 first-line text.
 */
const FOOTNOTE_DEF_REGEX = /^\[\^([^\]]+)\]:[ \t]*(.*)$/;

/**
 * Matches protected HTML tags and stashed sentinels (to skip untouched, RT-01),
 * named footnote references `[^id]`, or inline footnotes `^[text]` in strict linear O(N) time.
 *
 * Subpattern breakdown:
 * - `<[^<>]+>`: Skips existing HTML tags and their attributes.
 * - `\u001A\d+\u001A`: Skips TinyMarkdown stash sentinels (inline code, raw HTML, backslash escapes, autolinks).
 * - `\[\^([^\]\[\n]+)\]`: Group 1 — named footnote reference ID (disjoint from `[`, `]`, `\n` per RT-09).
 * - `\^\[(?!\^)([^\]\[\n]+)\]`: Group 2 — inline footnote text (non-empty, disjoint from `[`, `]`, `\n`;
 *   `(?!\^)` prevents stealing a closing `^` before a named footnote like `x^2^[^1]`).
 */
const FOOTNOTE_REF_REGEX = /<[^<>]+>|\u001A\d+\u001A|\[\^([^\]\[\n]+)\]|\^\[(?!\^)([^\]\[\n]+)\]/g;

/** Matches serialized `<x-fn data-fn-id="...">...</x-fn>` intermediate paragraph tags. */
const RENDERED_DEF_REGEX = /<x-fn data-fn-id="([^"]+)">([\s\S]*?)<\/x-fn>\n?/g;

/** Strips 2–4 leading spaces or a single leading tab from indented continuation lines. */
const DEDENT = /^(?:[ ]{2,4}|\t)/;

interface FootnoteRef {
  num: number;
  count: number;
  /** Set only for inline footnotes (`^[...]`); named footnotes resolve via `defs` + `renderedDefs`. */
  inlineHtml?: string;
}

interface FootnoteState {
  defs: Map<string, string>;
  refs: Map<string | symbol, FootnoteRef>;
  nextKey: number;
}

const FOOTNOTE_STATE_KEY = Symbol();

function getFootnoteState(context?: ParseContext): FootnoteState {
  const fresh = (): FootnoteState => ({ defs: new Map(), refs: new Map(), nextKey: 0 });
  if (!context?.data) return fresh();
  let state = context.data.get(FOOTNOTE_STATE_KEY) as FootnoteState | undefined;
  if (!state) {
    state = fresh();
    context.data.set(FOOTNOTE_STATE_KEY, state);
  }
  return state;
}

/**
 * Footnotes plugin module.
 * Converts inline `[^id]` references and `^[inline text]` footnotes into sequentially
 * numbered superscript links, captures `[^id]: definition` blocks (including multi-paragraph
 * indented continuations), and appends a `<section class="footnotes">` container with
 * deduplicated reference IDs and per-occurrence backlink arrows (`↩`) at the end of the document.
 *
 * Footnotes are numbered sequentially (1, 2, 3...) based on their order of appearance in
 * the text, not definition order. Unreferenced definitions are omitted, and unmatched
 * `[^id]` markers remain literal text.
 *
 * **Supported syntax:**
 * - Named footnote references: `Here is a note[^1].`, `Named note[^note-id].`
 * - Inline footnotes: `Inline note^[Text with **bold** and \`code\`].` (numbered alongside named footnotes, respecting escapes and code spans)
 * - Repeated references to the same footnote with unique IDs (`fnref-2`, `fnref-2-2`, ...) and separate `↩` backlinks
 * - Footnote definitions: `[^1]: Note content` (with inline formatting inside definitions)
 * - Indented multi-line continuations and blank-line-separated multi-paragraph definitions (wrapped in `<p>...</p>`)
 * - Sequential numbering by first appearance, automatic `<section class="footnotes">` with `↩` backlinks
 *
 * **Not supported:**
 * - Nested block elements (lists, blockquotes, fenced code blocks) inside footnote definitions
 * - Nested unescaped square brackets inside inline footnotes (`^[a [b] c]` — escape inner brackets or use `[^id]`)
 * - Standard reference-style links (`[id]: https://example.com`) → use `referenceLinks`
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, footnotes } from 'tinymkdown';
 * const md = tinyMarkdown(footnotes);
 * md('Here is a note[^1] and inline^[Quick note].\n\n[^1]: Note content').html();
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
      let currentParagraphs: string[] = [];
      let currentP: string[] = [];

      const flushP = () => {
        if (currentP.length > 0) {
          result.push(['p', currentP.join('\n')]);
          currentP = [];
        }
      };

      const flushPara = () => {
        if (currentLines.length > 0) {
          const text = currentLines.join('\n');
          if (text.length > 0) currentParagraphs.push(text);
          currentLines = [];
        }
      };

      const flushDef = () => {
        if (currentId) {
          flushPara();
          const key = String(state.nextKey++);
          state.defs.set(escapeHtml(currentId), key);
          if (currentParagraphs.length === 0) {
            result.push(['x-fn', '', { 'data-fn-id': key }]);
          } else {
            for (const para of currentParagraphs) {
              result.push(['x-fn', para, { 'data-fn-id': key }]);
            }
          }
          currentId = null;
          currentParagraphs = [];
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
            flushPara();
            currentParagraphs.push(lines.map((l) => l.replace(DEDENT, '')).join('\n'));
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
            currentLines = [match[2]];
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
      const state = getFootnoteState(context);
      if (!text.includes('[') || (state.defs.size === 0 && !text.includes('^['))) return text;

      return text.replace(FOOTNOTE_REF_REGEX, (match, id?: string, inlineText?: string) => {
        if (id !== undefined) {
          if (!state.defs.has(id)) return match;
          let ref = state.refs.get(id);
          if (!ref) {
            ref = { num: state.refs.size + 1, count: 1 };
            state.refs.set(id, ref);
          } else {
            ref.count++;
          }
          const refId = ref.count === 1 ? `fnref-${ref.num}` : `fnref-${ref.num}-${ref.count}`;
          return `<sup id="${refId}"><a href="#fn-${ref.num}" class="footnote-ref">${ref.num}</a></sup>`;
        }

        if (inlineText !== undefined) {
          const num = state.refs.size + 1;
          state.refs.set(Symbol(), { num, count: 1, inlineHtml: inlineText });
          return `<sup id="fnref-${num}"><a href="#fn-${num}" class="footnote-ref">${num}</a></sup>`;
        }

        return match;
      });
    },
  },
  {
    phase: 'render',
    priority: 60,
    transform: (html, context) => {
      const state = getFootnoteState(context);
      const renderedDefs = new Map<string, string[]>();
      const cleanedHtml = html
        .replace(RENDERED_DEF_REGEX, (_, key: string, content: string) => {
          const list = renderedDefs.get(key);
          if (list) list.push(content);
          else renderedDefs.set(key, [content]);
          return '';
        })
        .trim();

      if (state.refs.size === 0) return cleanedHtml;

      const items = [...state.refs].map(([refKey, { num, count, inlineHtml }]) => {
        const backrefs = Array.from({ length: count }, (_, i) => {
          const refId = i === 0 ? `fnref-${num}` : `fnref-${num}-${i + 1}`;
          return `<a href="#${refId}" class="footnote-backref">↩</a>`;
        }).join(' ');

        if (inlineHtml !== undefined) {
          const content = context?.unstash?.(inlineHtml) ?? inlineHtml;
          return `<li id="fn-${num}">${content} ${backrefs}</li>`;
        }

        const paragraphs =
          renderedDefs.get(typeof refKey === 'string' ? (state.defs.get(refKey) ?? '') : '') ?? [''];
        if (paragraphs.length === 1) {
          return `<li id="fn-${num}">${paragraphs[0]} ${backrefs}</li>`;
        }

        const body = paragraphs
          .map((p, idx) =>
            idx === paragraphs.length - 1 ? `<p>${p} ${backrefs}</p>` : `<p>${p}</p>`
          )
          .join('\n');
        return `<li id="fn-${num}">${body}</li>`;
      });

      return `${cleanedHtml}\n<section class="footnotes">\n<hr>\n<ol>\n${items.join('\n')}\n</ol>\n</section>`;
    },
  },
];
