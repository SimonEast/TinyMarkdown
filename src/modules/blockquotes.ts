import type { IRTuple, ParseContext, Plugin } from '../types';

/**
 * Shared Symbol under `context.data` used to record 0-based line indices of blockquote
 * lazy continuation lines that resemble Setext underlines (keyed by paragraph `IRTuple`
 * reference in a `WeakMap`) so `headings` ignores them per CommonMark §4.3 (#93) without
 * colliding with identical text in other blocks.
 */
const BQ_LAZY_LINES_KEY = Symbol.for('tinymarkdown.bq.lazyLines');

/**
 * Matches a blockquote line prefixed with `>`.
 *
 * Subpattern breakdown:
 * - ^ {0,3}: Allows 0 to 3 leading ASCII indentation spaces (tabs or 4+ spaces are indented code).
 * - >: Matches the blockquote marker character.
 * - [ \t]?: Consumes optional single space/tab after marker.
 * - (.*)$: Captures the inner content of the quoted line.
 */
const BLOCKQUOTE_LINE_REGEX = /^ {0,3}>[ \t]?(.*)$/;

/**
 * Matches an ATX heading line (CommonMark §4.2), which interrupts an active paragraph
 * and cannot itself be lazily continued.
 *
 * Subpattern breakdown:
 * - ^ {0,3}: 0 to 3 leading ASCII spaces.
 * - #{1,6}: 1 to 6 opening `#` characters.
 * - (?:[ \t]|$): Followed by space/tab or end of line.
 */
const ATX_HEADING_REGEX = /^ {0,3}#{1,6}(?:[ \t]|$)/;

/**
 * Matches a thematic break line (`---`, `***`, `___`, CommonMark §4.1), which interrupts
 * an active paragraph and cannot itself be lazily continued.
 *
 * Subpattern breakdown:
 * - ^ {0,3}: 0 to 3 leading ASCII spaces.
 * - (?:(?:-[ \t]*){3,}|(?:\*[ \t]*){3,}|(?:_[ \t]*){3,})$: 3+ matching divider characters with optional spaces/tabs.
 */
const THEMATIC_BREAK_REGEX = /^ {0,3}(?:(?:-[ \t]*){3,}|(?:\*[ \t]*){3,}|(?:_[ \t]*){3,})$/;

/**
 * Matches a fenced code block opening line (CommonMark §4.5), which interrupts an active
 * paragraph and prevents lazy continuation while open.
 *
 * Subpattern breakdown:
 * - ^ {0,3}: 0 to 3 leading ASCII spaces.
 * - (`{3,})[^`]*: 3+ backticks with info string containing no backticks.
 * - (~{3,}).*: 3+ tildes with optional info string.
 */
const FENCE_OPEN_REGEX = /^ {0,3}(?:(`{3,})[^`]*|(~{3,}).*)$/;

/**
 * Matches a fenced code block closing line (CommonMark §4.5).
 *
 * Subpattern breakdown:
 * - ^ {0,3}: 0 to 3 leading ASCII spaces.
 * - (`{3,}|~{3,}): 3+ backticks or 3+ tildes.
 * - [ \t]*$: Optional trailing horizontal whitespace.
 */
const FENCE_CLOSE_REGEX = /^ {0,3}(`{3,}|~{3,})[ \t]*$/;

/**
 * Matches a Setext heading underline (CommonMark §4.3).
 *
 * Subpattern breakdown:
 * - ^ {0,3}: 0 to 3 leading ASCII spaces.
 * - (?:=+|-+): 1 or more `=` or `-` characters.
 * - [ \t]*$: Optional trailing horizontal whitespace.
 */
const SETEXT_UNDERLINE_REGEX = /^ {0,3}(?:=+|-+)[ \t]*$/;

/**
 * Matches a 4-column indented line (4 spaces or 0–3 spaces + tab, CommonMark §4.4).
 *
 * Subpattern breakdown:
 * - ^(?: {4}| {0,3}\t): 4 leading ASCII spaces or 0–3 spaces followed by a tab.
 */
const INDENTED_CODE_REGEX = /^(?: {4}| {0,3}\t)/;

/**
 * Matches any list item line inside a blockquote to determine whether it opens a paragraph.
 *
 * Subpattern breakdown:
 * - ^ {0,3}: 0 to 3 leading ASCII spaces.
 * - (?:[-*+]|\d{1,9}[.)]): Unordered or ordered list marker.
 * - (?:[ \t]+(.*)|[ \t]*)$: Captures optional item content after whitespace.
 */
const LIST_ITEM_REGEX = /^ {0,3}(?:[-*+]|\d{1,9}[.)])(?:[ \t]+(.*)|[ \t]*)$/;

/**
 * Matches a paragraph-interrupting list item (CommonMark §5.2): unordered marker (`-`, `*`, `+`)
 * or ordered `1.` / `1)` followed by whitespace and non-blank content.
 *
 * Subpattern breakdown:
 * - ^ {0,3}: 0 to 3 leading ASCII spaces.
 * - (?:[-*+]|1[.)]): Unordered marker or `1.` / `1)` ordered marker.
 * - [ \t]+\S: At least one space/tab followed by non-whitespace content.
 */
const LIST_INTERRUPT_REGEX = /^ {0,3}(?:[-*+]|1[.)])[ \t]+\S/;

/**
 * Matches CommonMark §4.6 HTML block Types 1–6, which interrupt an active paragraph
 * and cannot be lazily continued.
 *
 * Subpattern breakdown:
 * - ^ {0,3}<: 0 to 3 leading ASCII spaces followed by `<`.
 * - !--|\?|![A-Za-z]|!\[CDATA\[: HTML comment (Type 2), processing instruction (Type 3),
 *   declaration (Type 4), or CDATA section (Type 5).
 * - \/?(?:...)(?:[ \t]|$|\/?>): Opening/closing Type 1 (`pre`, `script`, `style`, `textarea`)
 *   or Type 6 block-level HTML tag followed by whitespace, end of line, `>`, or `/>`.
 */
const HTML_BLOCK_INTERRUPT_REGEX =
  /^ {0,3}<(?:!--|\?|![A-Za-z]|!\[CDATA\[|\/?(?:address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h1|h2|h3|h4|h5|h6|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|nav|noframes|ol|optgroup|option|p|param|pre|script|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul)(?:[ \t]|$|\/?>))/i;

/**
 * Strips any nested `>` prefixes from an already-stripped blockquote line in a single
 * O(D) linear index scan (zero intermediate allocations or regex backtracking) to inspect
 * the innermost leaf line for paragraph-continuation state.
 */
function stripNestedQuotes(line: string): string {
  let pos = 0;
  const len = line.length;
  while (pos < len) {
    let spaces = 0;
    while (spaces < 3 && pos + spaces < len && line[pos + spaces] === ' ') {
      spaces++;
    }
    const gt = pos + spaces;
    if (gt < len && line[gt] === '>') {
      pos = gt + 1;
      if (pos < len && (line[pos] === ' ' || line[pos] === '\t')) {
        pos++;
      }
    } else {
      break;
    }
  }
  return pos > 0 ? line.slice(pos) : line;
}

/**
 * Returns true if a non-`>` line interrupts an active paragraph (and therefore terminates
 * the blockquote instead of acting as a CommonMark §5.1 lazy continuation line).
 */
function canInterruptParagraph(line: string): boolean {
  if (!line.trim()) return true;
  return (
    ATX_HEADING_REGEX.test(line) ||
    THEMATIC_BREAK_REGEX.test(line) ||
    FENCE_OPEN_REGEX.test(line) ||
    LIST_INTERRUPT_REGEX.test(line) ||
    HTML_BLOCK_INTERRUPT_REGEX.test(line)
  );
}

type WorkItem =
  | { kind: 'emit'; tuple: IRTuple }
  | { kind: 'parse'; block: IRTuple };

/**
 * Iteratively parses blockquote containers into `out` using an explicit LIFO work stack,
 * supporting CommonMark §5.1 lazy continuation lines and arbitrarily deep nesting (5,000+ levels)
 * without risking JS call-stack overflow (RT-05).
 */
function parseBlockquotesInto(blocks: IRTuple[], out: IRTuple[], context?: ParseContext): void {
  const workStack: WorkItem[] = [];
  for (let i = blocks.length - 1; i >= 0; i--) {
    workStack.push({ kind: 'parse', block: blocks[i] });
  }

  while (workStack.length > 0) {
    const item = workStack.pop()!;
    if (item.kind === 'emit') {
      out.push(item.tuple);
      continue;
    }

    const block = item.block;
    const [tag, content] = block;
    if (tag !== 'p' || typeof content !== 'string' || !content.includes('>')) {
      out.push(block);
      continue;
    }

    const lazyMap = context?.data.get(BQ_LAZY_LINES_KEY) as
      | WeakMap<IRTuple, Set<number>>
      | undefined;
    const inheritedLazy = lazyMap?.get(block);
    const lines = content.split('\n');
    const pending: WorkItem[] = [];
    let currentP: string[] = [];
    let currentPStart = 0;
    let quoteLines: string[] = [];
    let lazyFlags: boolean[] = [];
    let inOpenParagraph = false;
    let openFenceChar = '';
    let openFenceLen = 0;

    const flushP = () => {
      if (currentP.length > 0) {
        const pTuple: IRTuple = ['p', currentP.join('\n'), undefined];
        if (inheritedLazy && lazyMap) {
          let shifted: Set<number> | undefined;
          const pEnd = currentPStart + currentP.length;
          for (const idx of inheritedLazy) {
            if (idx >= currentPStart && idx < pEnd) {
              if (!shifted) shifted = new Set();
              shifted.add(idx - currentPStart);
            }
          }
          if (shifted) {
            lazyMap.set(pTuple, shifted);
          }
        }
        pending.push({ kind: 'emit', tuple: pTuple });
        currentP = [];
      }
    };

    const flushQuote = () => {
      if (quoteLines.length > 0) {
        // Step 1: Trim outer blank `>` lines in O(n) time (avoids regex backtracking)
        let start = 0;
        let end = quoteLines.length;
        while (start < end && !quoteLines[start].trim()) start++;
        while (end > start && !quoteLines[end - 1].trim()) end--;

        const activeLines = quoteLines.slice(start, end);
        const activeLazy = lazyFlags.slice(start, end);
        quoteLines = [];
        lazyFlags = [];
        inOpenParagraph = false;
        openFenceChar = '';
        openFenceLen = 0;

        // CommonMark §5.1: empty `>` blockquotes render as `<blockquote></blockquote>` with no inner `<p>`
        if (activeLines.length === 0) {
          pending.push({ kind: 'emit', tuple: ['blockquote', '', undefined] });
          return;
        }

        // Step 2: Partition inner lines by blank lines into paragraph blocks while
        // preserving lazy-continuation metadata per IRTuple for Setext suppression (#93)
        const innerBlocks: IRTuple[] = [];
        let chunkLines: string[] = [];
        let chunkLazy: boolean[] = [];

        const pushChunk = () => {
          if (chunkLines.length === 0) return;
          const tuple: IRTuple = ['p', chunkLines.join('\n'), undefined];
          if (context) {
            let lazySetextIndices: Set<number> | undefined;
            for (let j = 0; j < chunkLines.length; j++) {
              if (chunkLazy[j] && SETEXT_UNDERLINE_REGEX.test(chunkLines[j])) {
                if (!lazySetextIndices) lazySetextIndices = new Set();
                lazySetextIndices.add(j);
              }
            }
            if (lazySetextIndices) {
              let map = context.data.get(BQ_LAZY_LINES_KEY) as
                | WeakMap<IRTuple, Set<number>>
                | undefined;
              if (!map) {
                map = new WeakMap();
                context.data.set(BQ_LAZY_LINES_KEY, map);
              }
              map.set(tuple, lazySetextIndices);
            }
          }
          innerBlocks.push(tuple);
          chunkLines = [];
          chunkLazy = [];
        };

        for (let i = 0; i < activeLines.length; i++) {
          if (!activeLines[i].trim()) {
            pushChunk();
          } else {
            chunkLines.push(activeLines[i]);
            chunkLazy.push(activeLazy[i]);
          }
        }
        pushChunk();

        // Step 3: Enqueue opening tag, inner blocks to parse, and closing tag onto the work stack
        pending.push({ kind: 'emit', tuple: ['blockquote', undefined, undefined] });
        for (const innerBlock of innerBlocks) {
          pending.push({ kind: 'parse', block: innerBlock });
        }
        pending.push({ kind: 'emit', tuple: ['/blockquote', undefined, undefined] });
      }
    };

    for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
      const line = lines[lineIdx];
      const match = line.match(BLOCKQUOTE_LINE_REGEX);
      if (match) {
        flushP();
        const inner = match[1];
        quoteLines.push(inner);
        lazyFlags.push(false);

        // Only inspect leaf line for lazy-continuation state when a following line exists
        if (lineIdx + 1 < lines.length) {
          const leaf = stripNestedQuotes(inner);
          if (openFenceChar) {
            const closeMatch = leaf.match(FENCE_CLOSE_REGEX);
            if (
              closeMatch &&
              closeMatch[1][0] === openFenceChar &&
              closeMatch[1].length >= openFenceLen
            ) {
              openFenceChar = '';
              openFenceLen = 0;
            }
            inOpenParagraph = false;
          } else if (!leaf.trim()) {
            inOpenParagraph = false;
          } else {
            const fenceOpen = leaf.match(FENCE_OPEN_REGEX);
            if (fenceOpen) {
              const marker = fenceOpen[1] ?? fenceOpen[2];
              openFenceChar = marker[0];
              openFenceLen = marker.length;
              inOpenParagraph = false;
            } else if (
              ATX_HEADING_REGEX.test(leaf) ||
              THEMATIC_BREAK_REGEX.test(leaf) ||
              HTML_BLOCK_INTERRUPT_REGEX.test(leaf) ||
              (inOpenParagraph && SETEXT_UNDERLINE_REGEX.test(leaf)) ||
              (!inOpenParagraph && INDENTED_CODE_REGEX.test(leaf))
            ) {
              inOpenParagraph = false;
            } else {
              const listMatch = leaf.match(LIST_ITEM_REGEX);
              if (listMatch) {
                inOpenParagraph = Boolean(listMatch[1]?.trim());
              } else {
                inOpenParagraph = true;
              }
            }
          }
        }
      } else if (inOpenParagraph && !canInterruptParagraph(line)) {
        // CommonMark §5.1: lazy continuation of an open paragraph inside the active blockquote
        quoteLines.push(line);
        lazyFlags.push(true);
      } else {
        flushQuote();
        if (currentP.length === 0) currentPStart = lineIdx;
        currentP.push(line);
      }
    }

    if (currentP.length === lines.length) {
      out.push(block);
      continue;
    }

    flushP();
    flushQuote();

    // Push pending items in reverse order so they pop in document order
    for (let i = pending.length - 1; i >= 0; i--) {
      workStack.push(pending[i]);
    }
  }
}

/**
 * Parses blockquote containers from IR tuples, supporting CommonMark §5.1 lazy
 * continuation lines while respecting block-interrupting constructs.
 */
function parseBlockquotes(blocks: IRTuple[], context?: ParseContext): IRTuple[] {
  const out: IRTuple[] = [];
  parseBlockquotesInto(blocks, out, context);
  return out;
}

/**
 * Blockquotes plugin module.
 * Converts lines prefixed with `>` into `<blockquote>...</blockquote>` containers.
 * Strips quote markers, supports CommonMark §5.1 lazy continuation lines, and iteratively
 * parses inner blocks (supporting arbitrary multi-level nested quotes, headings, and subsequent inline formatting).
 *
 * **Supported syntax:**
 * - Single and multi-line blockquotes: `> Quoted text` (0–3 leading ASCII spaces, optional space/tab after `>`)
 * - Multi-paragraph blockquotes separated by blank `>` lines: `> First\n>\n> Second`
 * - Multi-level nested blockquotes: `> Outer\n> > Inner` (iterative stack supports 5,000+ nesting levels)
 * - CommonMark lazy continuation lines: `> bar\nbaz` (including across nested blockquotes like `> > > foo\nbar` and `>>> foo\n> bar\n>>baz`) until a blank line or block-interrupting construct (ATX heading, thematic break, fenced code block, list item, or HTML block)
 * - Empty blockquotes: `>` → `<blockquote></blockquote>`
 * - Inner block and inline elements (headings, lists, tables, fenced code blocks, and inline formatting)
 *
 * **Not supported:**
 * - Lines indented by 4+ spaces or tabs before `>` (indented code blocks → use `indentedCodeBlocks`)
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
