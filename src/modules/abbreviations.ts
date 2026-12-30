import type { IRTuple, ParseContext, Plugin } from '../types';
import { escapeAttr, escapeHtml } from '../utils';

/**
 * Matches a MultiMarkdown / `markdown-it-abbr` abbreviation definition line:
 * `*[TERM]: Expansion text`
 *
 * Subpattern breakdown:
 * - ^[ ]{0,3}: Optional 0–3 leading spaces (4+ spaces belong to `indentedCodeBlocks`).
 * - \*\[([^\]]+)\]: Literal `*[` followed by Group 1 — one or more non-`]` characters for the term.
 * - :[ \t]*: Literal colon followed by optional horizontal whitespace.
 * - (.*)$: Group 2 — the expansion title text (may be empty).
 */
const ABBR_DEF_REGEX = /^[ ]{0,3}\*\[([^\]]+)\]:[ \t]*(.*)$/;

/**
 * Maximum allowed abbreviation key length (in characters).
 * Caps Trie depth so worst-case scanning stays strictly linear O(128 * N) = O(N),
 * preventing quadratic O(N * L) algorithmic DoS on untrusted multi-word/punctuation keys.
 */
const MAX_ABBR_KEY_LEN = 128;

/**
 * Maximum allowed abbreviation title length (in characters).
 * Caps per-definition expansion size to prevent server-side heap amplification (VULN-011).
 */
const MAX_ABBR_TITLE_LEN = 512;

/**
 * Matches a single Unicode letter, digit, or underscore to enforce whole-word boundaries
 * without relying on ASCII-only `\b` (which breaks on punctuation-ending keys like `C++` or `e.g.`).
 *
 * Subpattern breakdown:
 * - \p{L}: Any Unicode letter.
 * - \p{N}: Any Unicode number.
 * - _: Underscore (standard identifier character).
 */
const WORD_CHAR_REGEX = /[\p{L}\p{N}_]/u;

/**
 * Sticky matcher for HTML character references (`&amp;`, `&lt;`, `&#39;`, `&#x27;`, etc.).
 * Used to skip over serialized HTML entities so abbreviations like `amp` never corrupt `&amp;`.
 *
 * Subpattern breakdown:
 * - &: Literal ampersand at `lastIndex`.
 * - (?:[a-zA-Z]+|#\d+|#x[0-9a-fA-F]+): Named, decimal numeric, or hexadecimal numeric entity body.
 * - ;: Terminating semicolon.
 * - y: Sticky flag — matches only at `lastIndex` in O(1) failure time (zero scanning ahead).
 */
const HTML_ENTITY_STICKY = /&(?:[a-zA-Z]+|#\d+|#x[0-9a-fA-F]+);/y;

/** Prefix-tree node backed by `Map` (immune to prototype keys like `__proto__` or `constructor`). */
interface TrieNode {
  children: Map<string, TrieNode>;
  title?: string;
}

/** Per-render state stored in `context.data`: raw `escapedTerm -> escapedTitle` map, lazy Trie, and expansion budget counter. */
interface AbbrState {
  defs: Map<string, string>;
  trie?: TrieNode;
  expandedBytes: number;
}

const ABBR_STATE_KEY = Symbol();

function getAbbrState(context?: ParseContext): AbbrState {
  if (!context?.data) return { defs: new Map(), expandedBytes: 0 };
  let state = context.data.get(ABBR_STATE_KEY) as AbbrState | undefined;
  if (!state) {
    state = { defs: new Map(), expandedBytes: 0 };
    context.data.set(ABBR_STATE_KEY, state);
  }
  return state;
}

/**
 * Builds a character-level prefix tree from the collected `escapedTerm -> escapedTitle` map.
 * Using a `Map`-backed Trie eliminates dynamic regex construction (zero regex injection,
 * zero ReDoS, and safe handling of prototype keys like `__proto__` and `constructor`).
 */
function buildAbbrTrie(defs: Map<string, string>): TrieNode {
  const root: TrieNode = { children: new Map() };
  for (const [term, title] of defs) {
    let node = root;
    for (let i = 0; i < term.length; i++) {
      const ch = term[i];
      let next = node.children.get(ch);
      if (!next) {
        next = { children: new Map() };
        node.children.set(ch, next);
      }
      node = next;
    }
    node.title = title;
  }
  return root;
}

/**
 * Scans Phase-5 inline text in linear O(N) time and wraps whole-word abbreviation matches
 * in stashed `<abbr title="...">...</abbr>` elements.
 */
function replaceAbbreviations(
  text: string,
  state: AbbrState,
  root: TrieNode,
  context: ParseContext
): string {
  const len = text.length;
  const maxExpandedBytes = Math.max((context.raw?.length ?? len) * 10, 65_536);
  if (state.expandedBytes >= maxExpandedBytes) return text;
  let out = '';
  let last = 0;
  let i = 0;

  while (i < len) {
    const ch = text[i];

    // Step 1: Skip Phase-5 HTML tags (`<...>`) verbatim so tag names and attributes are never mutated.
    // Stops at the first `>` or nested `<` so every character is visited at most twice (O(N)).
    if (ch === '<') {
      let j = i + 1;
      while (j < len && text[j] !== '>' && text[j] !== '<') j++;
      i = j < len && text[j] === '>' ? j + 1 : j;
      continue;
    }

    // Step 2: Skip Phase-3 stashed sentinels (`\u001A<id>\u001A`) verbatim (code spans, HTML, escapes).
    if (ch === '\u001A') {
      const close = text.indexOf('\u001A', i + 1);
      i = close !== -1 ? close + 1 : i + 1;
      continue;
    }

    // Step 3: At a valid left word boundary, walk the Trie to find the longest whole-word match.
    if ((i === 0 || !WORD_CHAR_REGEX.test(text[i - 1])) && root.children.has(ch)) {
      let node: TrieNode | undefined = root;
      let bestEnd = -1;
      let bestTitle: string | undefined;

      for (let j = i; j < len; j++) {
        node = node.children.get(text[j]);
        if (!node) break;
        if (node.title !== undefined) {
          const nextEnd = j + 1;
          if (nextEnd === len || !WORD_CHAR_REGEX.test(text[nextEnd])) {
            bestEnd = nextEnd;
            bestTitle = node.title;
          }
        }
      }

      if (bestEnd !== -1 && bestTitle !== undefined) {
        const matchText = text.slice(i, bestEnd);
        const expansion = `<abbr title="${bestTitle}">${matchText}</abbr>`;
        if (state.expandedBytes + expansion.length > maxExpandedBytes) {
          // VULN-011: Per-parse expansion budget exceeded; emit remaining text verbatim.
          return last === 0 ? text : out + text.slice(last);
        }
        state.expandedBytes += expansion.length;
        out += text.slice(last, i);
        // Stash the emitted `<abbr>` so no downstream Phase-5 hook can alter its `title` attribute.
        out += context.stash(expansion);
        i = bestEnd;
        last = bestEnd;
        continue;
      }
    }

    // Step 4: Skip HTML entities (`&amp;`, `&lt;`, etc.) verbatim after Step 3 so keys like `amp`
    // never match inside `&amp;` while keys containing `&` (e.g. `R&D` -> `R&amp;D`) still match.
    if (ch === '&') {
      HTML_ENTITY_STICKY.lastIndex = i;
      const entityMatch = HTML_ENTITY_STICKY.exec(text);
      if (entityMatch) {
        i += entityMatch[0].length;
        continue;
      }
    }

    i++;
  }

  return last === 0 ? text : out + text.slice(last);
}

/**
 * Opt-in abbreviations plugin module (MultiMarkdown / `markdown-it-abbr` convention).
 * Strips `*[TERM]: Expansion` definitions during the block phase and expands whole-word
 * occurrences into `<abbr title="Expansion">TERM</abbr>` during the inline phase.
 *
 * **Supported syntax:**
 * - Abbreviation definitions: `*[HTML]: Hyper Text Markup Language` (0–3 leading spaces; anywhere in document; last definition wins)
 * - Whole-word, case-sensitive expansion with longest-match precedence (`HTML5` before `HTML`)
 * - Punctuation, regex-metacharacter, and multi-word keys (`C++`, `Node.js`, `R&D`, `e.g.`, `.NET`, `New York`)
 * - Works across paragraphs, headings, lists, blockquotes, tables, and footnotes while skipping code spans, code blocks, HTML tags/attributes, and entities
 *
 * **Not supported:**
 * - Abbreviation keys longer than 128 characters or titles longer than 512 characters (ignored to prevent algorithmic DoS and output amplification)
 * - Case-insensitive or partial-word matching (`HTML` will not match `XHTML` or `HTML5`)
 * - Inline Markdown formatting inside the `title` expansion (titles are plain text, HTML- and attribute-escaped)
 * - Footnote definitions (`[^id]: note`) → use `footnotes`
 * - Reference link definitions (`[id]: https://example.com`) → use `referenceLinks`
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, abbreviations } from 'tinymkdown';
 * const md = tinyMarkdown(abbreviations);
 * md('The HTML spec.\n\n*[HTML]: Hyper Text Markup Language').html();
 * // '<p>The <abbr title="Hyper Text Markup Language">HTML</abbr> spec.</p>'
 * ```
 */
export const abbreviations: Plugin = [
  {
    phase: 'block',
    // After `codeBlocks` (20/28) and `blockquotes` (25); before `headings` (30), `hr` (35), `tables` (40), `lists` (50)
    priority: 29,
    transform: (blocks, context) => {
      const state = getAbbrState(context);
      const result: IRTuple[] = [];

      for (const block of blocks) {
        const [tag, content] = block;
        // Skip non-paragraph blocks and raw `p` tuples (V11-04: preserves `alerts` titles with `isRaw: true` and `attrs`)
        if (tag !== 'p' || block[3] || typeof content !== 'string') {
          result.push(block);
          continue;
        }

        const lines = content.split('\n');
        const keptLines: string[] = [];

        for (const line of lines) {
          const match = line.match(ABBR_DEF_REGEX);
          const trimmedTitle = match ? match[2].trim() : '';
          if (
            match &&
            match[1].length <= MAX_ABBR_KEY_LEN &&
            match[1].trim() &&
            trimmedTitle.length <= MAX_ABBR_TITLE_LEN
          ) {
            // Escape term to match Phase-4 `escapeHtml()` body text (e.g. `R&D` -> `R&amp;D`),
            // and escape title with both `escapeHtml()` and `escapeAttr()` for safe double-quoted attributes.
            state.defs.set(escapeHtml(match[1]), escapeAttr(escapeHtml(trimmedTitle)));
          } else {
            keptLines.push(line);
          }
        }

        if (keptLines.length === lines.length) {
          result.push(block);
        } else if (keptLines.length > 0) {
          result.push(block[2] !== undefined ? ['p', keptLines.join('\n'), block[2]] : ['p', keptLines.join('\n')]);
        }
      }

      return result;
    },
  },
  {
    phase: 'inline',
    // Runs last in Phase 5 (after `links`, formatting, `typography`, and `emojis`) so earlier HTML tags are intact
    priority: 96,
    transform: (text, context) => {
      const state = getAbbrState(context);
      if (state.defs.size === 0) return text;
      state.trie ??= buildAbbrTrie(state.defs);
      return replaceAbbreviations(text, state, state.trie, context);
    },
  },
];
