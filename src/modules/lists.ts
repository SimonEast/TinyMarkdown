import type { IRTuple, Plugin } from '../types';
import { escapeHtml } from '../utils';

/**
 * Shared Symbol under `context.data` mapping `pre` / `blockquote` IRTuples to their
 * leading column indentation (populated by `codeBlocks` and `blockquotes`).
 */
const BLOCK_INDENT_KEY = Symbol.for('tinymarkdown.blockIndent');

interface ListContainer {
  tag: 'ul' | 'ol';
  marker: string;
  /** Minimum column indent for sibling items (0 at root, or parent's contentIndent). */
  minIndent: number;
  /** Content column of the most recent item (marker indent + marker width + post-marker padding). */
  contentIndent: number;
  items: IRTuple[];
  isLoose: boolean;
  /** True after a nested list or trailing block has been emitted for the current item. */
  hasTrailingBlock: boolean;
}

/**
 * Sticky matcher for a list item bullet or numeric marker, advancing `lastIndex` in-place
 * without slicing the remainder of the line on same-line nested markers (RT-10 O(N) guarantee).
 *
 * Subpattern breakdown:
 * - ([ \t]*): Group 1 — leading spaces/tabs used to compute column indentation.
 * - ([-*+]|\d{1,9}[.)]): Group 2 — bullet marker (`-`, `*`, `+`) or 1–9 digit ordered marker (`1.`, `1)`).
 * - (?:([ \t]+)|$): Group 3 — greedy post-marker spaces/tabs, or end-of-line for an empty item.
 * - y: Sticky flag — anchors at `lastIndex` in O(1) without allocating substrings.
 */
const LIST_MARKER_STICKY = /([ \t]*)([-*+]|\d{1,9}[.)])(?:([ \t]+)|$)/y;

/**
 * Multiline test for quickly detecting whether any line in a block begins with a list marker.
 */
const LIST_ANY_LINE = /^[ \t]*(?:[-*+]|\d{1,9}[.)])(?:[ \t]|$)/m;

/** ATX heading appearing immediately after a list marker (CommonMark #300: `- # Foo`). */
const ATX_HEADING_REST_REGEX = /^(#{1,6})(?:[ \t]+(.*)|[ \t]*)$/;

/** Fenced code block opening/closing lines after stripping container `contentIndent`. */
const FENCE_OPEN_REST_REGEX = /^( {0,3})(`{3,}|~{3,})[ \t]*(\S*)(.*)$/;
const FENCE_CLOSE_REST_REGEX = /^ {0,3}(`+|~+)[ \t]*$/;

/**
 * Measures the column width of leading spaces and tabs starting from `startCol`,
 * expanding tabs to 4-column tab stops per CommonMark §2.2.
 */
function measureIndent(str: string, startCol = 0): number {
  let col = startCol;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === ' ') {
      col += 1;
    } else if (ch === '\t') {
      col += 4 - (col % 4);
    } else {
      break;
    }
  }
  return col - startCol;
}

/**
 * Strips up to `targetCols` leading whitespace columns from `line`, respecting 4-column tab stops.
 */
function stripIndent(line: string, targetCols: number): string {
  let col = 0;
  let idx = 0;
  while (idx < line.length && col < targetCols) {
    const ch = line[idx];
    if (ch === ' ') {
      col += 1;
      idx += 1;
    } else if (ch === '\t') {
      const nextCol = col + (4 - (col % 4));
      if (nextCol > targetCols) {
        return ' '.repeat(nextCol - targetCols) + line.slice(idx + 1);
      }
      col = nextCol;
      idx += 1;
    } else {
      break;
    }
  }
  return line.slice(idx);
}

/**
 * Lists plugin module.
 * Converts unordered (`-`, `*`, `+`) and ordered (`1.`, `1)`) markdown lists into
 * `['ul']`/`['ol']`, `['li', text]` (or `['li']` / `['p', ...]` / `['/li']` for loose lists),
 * and `['/ul']`/`['/ol']` IR tuples.
 * Supports CommonMark §5.2–5.3 `contentIndent` nesting, custom `start="N"` attributes,
 * marker-change list splitting, tight vs. loose `<p>` wrapping, multi-paragraph list items,
 * same-line nested lists, empty items, and paragraph-interruption rules.
 *
 * **Supported syntax:**
 * - Unordered lists (`- item`, `* item`, `+ item`) and ordered lists (`1. item`, `1) item`, 1–9 digits, custom `start="N"`)
 * - Nested lists via CommonMark `contentIndent` (spaces or 4-column tab stops) and same-line nesting (`- - nested`)
 * - Tight vs. loose list `<p>` wrapping, multi-paragraph indented continuations, empty items (`-`), and marker-change list splitting
 * - Indented fenced code blocks (` ``` ` / `~~~`), indented blockquotes (`>`), thematic breaks (`- * * *`), and ATX headings (`- # Foo`) inside list items
 *
 * **Not supported:**
 * - Task list checkboxes (`- [ ] Todo`, `- [x] Done`) → use `taskLists` (alongside `lists`)
 * - Indented code blocks (4+ spaces beyond container) → use `indentedCodeBlocks`
 * - Definition lists (`Term\n: Definition`) → use `definitionLists`
 * - Same-line fenced code blocks inside list items (`- ```\n  b\n  ``` `) or Setext headings after list markers → use `commonmarkSpec`
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, lists } from 'tinymkdown';
 * const md = tinyMarkdown(lists);
 * md('- Item 1\n- Item 2').html();
 * // '<ul>\n<li>Item 1</li>\n<li>Item 2</li>\n</ul>'
 * ```
 */
export const lists: Plugin = [
  {
    id: 'lists',
    phase: 'block',
    priority: 50,
    transform: (blocks, context) => {
      const result: IRTuple[] = [];
      const stack: ListContainer[] = [];
      const looseItems = new Set<IRTuple>();
      const indentMap = context?.data.get(BLOCK_INDENT_KEY) as
        | WeakMap<IRTuple, number>
        | undefined;
      let currentP: string[] = [];
      let justAbsorbedContainer = false;

      // Step 1: Precompute the last block index containing a list marker in O(N) so
      // indented-code lookahead stays O(1) per block instead of O(N^2).
      let lastListBlockIndex = -1;
      for (let b = blocks.length - 1; b >= 0; b--) {
        const [tag, content] = blocks[b];
        if (tag === 'p' && typeof content === 'string' && LIST_ANY_LINE.test(content)) {
          lastListBlockIndex = b;
          break;
        }
      }

      const flushP = () => {
        if (currentP.length > 0) {
          result.push(['p', currentP.join('\n')]);
          currentP = [];
        }
      };

      const popContainer = () => {
        const closed = stack.pop()!;
        if (closed.isLoose) {
          for (const item of closed.items) {
            if (typeof item[1] === 'string' && item[1].length > 0) {
              looseItems.add(item);
            }
          }
        }
        result.push([`/${closed.tag}`]);
      };

      const closeAllContainers = () => {
        while (stack.length > 0) {
          popContainer();
        }
      };

      const pushContainer = (
        tag: 'ol' | 'ul',
        marker: string,
        minIndent: number,
        contentIndent: number,
        isOl: boolean,
        startNum: number
      ) => {
        stack.push({
          tag,
          marker,
          minIndent,
          contentIndent,
          items: [],
          isLoose: false,
          hasTrailingBlock: false,
        });
        result.push([tag, undefined, isOl && startNum !== 1 ? { start: startNum } : undefined]);
      };

      const pushLi = (text: string) => {
        const liTuple: IRTuple = ['li', text];
        stack[stack.length - 1].items.push(liTuple);
        result.push(liTuple);
      };

      /**
       * Attempts to attach a blank-line-separated indented continuation paragraph (or
       * raw 4+ space indented fenced code block / blockquote) to the deepest open list
       * container whose `contentIndent` accommodates `firstLine`.
       */
      const tryAttachContinuation = (contLines: string[], blockIndex: number): boolean => {
        const lineIndent = measureIndent(contLines[0]);

        // Pop deeper sublists whose contentIndent exceeds this continuation's indent
        while (stack.length > 0 && lineIndent < stack[stack.length - 1].contentIndent) {
          popContainer();
        }

        if (stack.length === 0) return false;

        const current = stack[stack.length - 1];
        const lastLi = current.items[current.items.length - 1];

        // Cluster A: raw 4+ space indented fenced code block or blockquote inside list item (#263)
        if (lastLi && lineIndent >= current.contentIndent) {
          const strippedFirst = stripIndent(contLines[0], current.contentIndent);
          const fenceMatch = strippedFirst.match(FENCE_OPEN_REST_REGEX);
          if (
            fenceMatch &&
            !(fenceMatch[2][0] === '`' && (fenceMatch[3] + fenceMatch[4]).includes('`'))
          ) {
            const fenceIndent = fenceMatch[1].length;
            const fenceChar = fenceMatch[2][0];
            const fenceLen = fenceMatch[2].length;
            const safeLang = fenceMatch[3].split('&', 1)[0].replace(/[^a-zA-Z0-9_+#.;-]/g, '');
            const codeLines: string[] = [];
            for (let k = 1; k < contLines.length; k++) {
              const inner = stripIndent(contLines[k], current.contentIndent);
              const closeMatch = inner.match(FENCE_CLOSE_REST_REGEX);
              if (closeMatch && closeMatch[1][0] === fenceChar && closeMatch[1].length >= fenceLen) {
                break;
              }
              codeLines.push(
                fenceIndent > 0 ? inner.replace(/^ +/, (m) => m.slice(fenceIndent)) : inner
              );
            }
            const body = codeLines.length > 0 ? codeLines.join('\n') + '\n' : '';
            current.hasTrailingBlock = true;
            current.isLoose = true;
            result.push([
              'pre',
              `<code${safeLang ? ` class="language-${safeLang}"` : ''}>${escapeHtml(body)}</code>`,
              undefined,
              true,
            ]);
            return true;
          }
          if (/^ {0,3}>(?:[ \t]|$)/.test(strippedFirst)) {
            const innerLines = contLines.map((l) =>
              stripIndent(l, current.contentIndent).replace(/^ {0,3}>[ \t]?/, '')
            );
            current.hasTrailingBlock = true;
            current.isLoose = true;
            result.push(['blockquote']);
            result.push(['p', innerLines.join('\n')]);
            result.push(['/blockquote']);
            return true;
          }
        }

        // CommonMark §5.2 Rule 3: an empty list item followed by a blank line cannot absorb
        // subsequent indented blocks. Also defer 4+ space indented code blocks after a list
        // when no further list items follow (preserves `indentedCodeBlocks` compatibility).
        const isStandaloneCode =
          lineIndent >= current.contentIndent + 4 ||
          (lineIndent >= 4 && lineIndent > current.contentIndent && blockIndex >= lastListBlockIndex);

        if (!lastLi || (!lastLi[1] && !current.hasTrailingBlock) || isStandaloneCode) {
          closeAllContainers();
          return false;
        }

        const unindented = contLines.map((l) => l.replace(/^[ \t]+/, '')).join('\n');
        if (current.hasTrailingBlock) {
          result.push(['p', unindented]);
        } else {
          lastLi[1] = `${lastLi[1]}\n\n${unindented}`;
        }
        // Only the container owning this multi-paragraph item becomes loose (CommonMark §5.3)
        current.isLoose = true;
        return true;
      };

      /**
       * Checks whether a list marker match at `indent` is a valid list marker
       * (0–3 columns beyond its container base) rather than a 4+ space indented line.
       */
      const isValidListMarkerIndent = (indent: number): boolean => {
        for (let k = stack.length - 1; k >= 0; k--) {
          const base = indent >= stack[k].contentIndent ? stack[k].contentIndent : stack[k].minIndent;
          if (indent >= base) return indent < base + 4;
        }
        return indent < 4;
      };

      // Step 2: Walk each partitioned block and emit list/item/paragraph IR tuples.
      for (let b = 0; b < blocks.length; b++) {
        const block = blocks[b];
        const [tag, content] = block;
        if (tag !== 'p' || typeof content !== 'string') {
          // Cluster A: absorb indented `pre` or `blockquote` blocks produced by `codeBlocks`/`blockquotes`
          if ((tag === 'pre' || tag === 'blockquote') && stack.length > 0) {
            const blockIndent = indentMap?.get(block);
            if (blockIndent !== undefined) {
              while (stack.length > 0 && blockIndent < stack[stack.length - 1].contentIndent) {
                popContainer();
              }
              if (stack.length > 0) {
                flushP();
                stack[stack.length - 1].hasTrailingBlock = true;
                if (tag === 'pre' || content === '') {
                  result.push(block);
                } else {
                  let bqDepth = 0;
                  while (b < blocks.length) {
                    const cur = blocks[b];
                    result.push(cur);
                    if (cur[0] === 'blockquote' && cur[1] !== '') bqDepth++;
                    else if (cur[0] === '/blockquote') {
                      bqDepth--;
                      if (bqDepth <= 0) break;
                    }
                    b++;
                  }
                }
                justAbsorbedContainer = true;
                continue;
              }
            }
          }
          justAbsorbedContainer = false;
          closeAllContainers();
          flushP();
          result.push(block);
          continue;
        }

        const wasAfterContainer = justAbsorbedContainer;
        justAbsorbedContainer = false;

        if (!LIST_ANY_LINE.test(content)) {
          if (stack.length > 0 && tryAttachContinuation(content.split('\n'), b)) {
            continue;
          }
          closeAllContainers();
          flushP();
          result.push(block);
          continue;
        }

        const lines = content.split('\n');
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          LIST_MARKER_STICKY.lastIndex = 0;
          const match = LIST_MARKER_STICKY.exec(line);
          const leadingIndent = match ? measureIndent(match[1]) : 0;

          if (match && isValidListMarkerIndent(leadingIndent)) {
            const marker = match[2];
            const firstRestStart = LIST_MARKER_STICKY.lastIndex;
            const isOl = marker >= '0';
            const startNum = isOl ? parseInt(marker, 10) : 1;

            // CommonMark §5.3: only ordered lists starting at 1 (`1.` / `1)`) and non-empty
            // items may interrupt an ongoing paragraph.
            if (currentP.length > 0 && ((isOl && startNum !== 1) || firstRestStart >= line.length)) {
              currentP.push(line);
              continue;
            }

            flushP();

            // Iteratively unwrap same-line nested markers (e.g. `- - foo`, `1. - 2. foo`)
            // using sticky `lastIndex` in-place so `'- '.repeat(N)` stays strictly O(N) (RT-10).
            let curMatch: RegExpExecArray = match;
            let restStart = firstRestStart;
            let baseCol = 0;
            let isFirstInBlock = i === 0 && !wasAfterContainer;

            // Precompute trailing thematic-break eligibility once per line from the right
            // (VULN-014) so each same-line nested marker iteration checks HR rules in O(1)
            // without calling `line.slice(restStart)` on every iteration.
            // `hrRunStart` is the earliest index where `line.slice(hrRunStart)` contains only
            // `hrChar` and `[ \t]`; `hrThirdLast` is the 3rd-from-last `hrChar` index (-1 if < 3).
            let hrChar = '';
            let hrRunStart = line.length;
            let hrThirdLast = -1;
            let hrCount = 0;
            for (let p = line.length - 1; p >= firstRestStart; p--) {
              const ch = line[p];
              if (ch === ' ' || ch === '\t') {
                hrRunStart = p;
                continue;
              }
              if (!hrChar && (ch === '-' || ch === '*' || ch === '_')) {
                hrChar = ch;
                hrRunStart = p;
                hrCount = 1;
                continue;
              }
              if (ch === hrChar) {
                hrRunStart = p;
                hrCount += 1;
                if (hrCount === 3) hrThirdLast = p;
                continue;
              }
              break;
            }

            while (true) {
              const indent = baseCol + measureIndent(curMatch[1], baseCol);
              const curMarker = curMatch[2];
              const curSpaces = curMatch[3] ?? '';
              const curIsOl = curMarker >= '0';
              const curStartNum = curIsOl ? parseInt(curMarker, 10) : 1;
              const listTag: 'ol' | 'ul' = curIsOl ? 'ol' : 'ul';
              const markerType = curIsOl ? curMarker[curMarker.length - 1] : curMarker;

              // CommonMark §5.2: compute item content column from marker width + post-marker spaces
              const afterMarkerCol = indent + curMarker.length;
              const hasContent = restStart < line.length;
              const spaceWidth = hasContent ? measureIndent(curSpaces, afterMarkerCol) : 1;
              const contentIndent = afterMarkerCol + (spaceWidth >= 5 ? 1 : spaceWidth);

              // Close deeper nested lists whose minIndent exceeds this item's indent
              while (stack.length > 0 && indent < stack[stack.length - 1].minIndent) {
                popContainer();
              }

              // Mark target container loose when a blank line separated this item from the prior
              // item (skipping when switching bullet/delimiter marker at the same level).
              if (isFirstInBlock && stack.length > 0) {
                const top = stack[stack.length - 1];
                if (indent >= top.contentIndent || top.marker === markerType) {
                  top.isLoose = true;
                }
              }

              if (stack.length === 0 || indent >= stack[stack.length - 1].contentIndent) {
                if (stack.length > 0) {
                  stack[stack.length - 1].hasTrailingBlock = true;
                }
                const minIndent = stack.length > 0 ? stack[stack.length - 1].contentIndent : 0;
                pushContainer(listTag, markerType, minIndent, contentIndent, curIsOl, curStartNum);
              } else {
                const top = stack[stack.length - 1];
                if (top.marker !== markerType) {
                  const prevMinIndent = top.minIndent;
                  popContainer();
                  pushContainer(listTag, markerType, prevMinIndent, contentIndent, curIsOl, curStartNum);
                } else {
                  top.contentIndent = contentIndent;
                  top.hasTrailingBlock = false;
                }
              }

              // Cluster A: thematic break inside list item (CommonMark #61: `- * * *`)
              if (
                hasContent &&
                hrThirdLast >= restStart &&
                restStart >= hrRunStart &&
                line[restStart] === hrChar
              ) {
                pushLi('');
                result.push(['hr']);
                stack[stack.length - 1].hasTrailingBlock = true;
                break;
              }

              // Cluster A: ATX heading inside list item (CommonMark #300: `- # Foo`)
              if (hasContent && line[restStart] === '#') {
                const atxMatch = line.slice(restStart).match(ATX_HEADING_REST_REGEX);
                if (atxMatch) {
                  const level = atxMatch[1].length;
                  const headingText = (atxMatch[2] ?? '')
                    .replace(/^[ \t]+|[ \t]+$/g, '')
                    .replace(/(?:^|[ \t])#+$/, '')
                    .replace(/[ \t]+$/, '');
                  pushLi('');
                  result.push([`h${level}`, headingText]);
                  stack[stack.length - 1].hasTrailingBlock = true;
                  break;
                }
              }

              // Check for an immediate nested list marker on the same line (CommonMark #298–#299)
              if (hasContent) {
                LIST_MARKER_STICKY.lastIndex = restStart;
                const innerMatch = LIST_MARKER_STICKY.exec(line);
                if (innerMatch && measureIndent(innerMatch[1], contentIndent) < 4) {
                  pushLi('');
                  curMatch = innerMatch;
                  restStart = LIST_MARKER_STICKY.lastIndex;
                  baseCol = contentIndent;
                  isFirstInBlock = false;
                  continue;
                }
              }

              pushLi(hasContent ? line.slice(restStart) : '');
              break;
            }
          } else if (i === 0 && stack.length > 0) {
            // Blank-line-separated continuation line at the start of a mixed block (CommonMark #316, #319)
            if (!tryAttachContinuation([line], b)) {
              currentP.push(line);
            }
          } else if (stack.length > 0 && currentP.length === 0 && (line.startsWith(' ') || line.startsWith('\t'))) {
            // Indented continuation line within the same paragraph of the active list item
            const lastTuple = result[result.length - 1];
            if (lastTuple && (lastTuple[0] === 'li' || lastTuple[0] === 'p')) {
              lastTuple[1] = (lastTuple[1] ? `${lastTuple[1]}\n` : '') + line.trim();
            } else {
              closeAllContainers();
              currentP.push(line);
            }
          } else {
            closeAllContainers();
            currentP.push(line);
          }
        }
        flushP();
      }

      closeAllContainers();

      // Step 3: Expand loose list items into separate `['li']`, `['p', ...]`, `['/li']` IR tuples
      // in a single O(N) pass instead of stashing `<p>`/`</p>` inside inline text (RT-04).
      if (looseItems.size === 0) return result;
      const expanded: IRTuple[] = [];
      for (const tuple of result) {
        if (looseItems.has(tuple) && typeof tuple[1] === 'string') {
          expanded.push(['li']);
          for (const para of tuple[1].split(/\n\s*\n/)) {
            expanded.push(['p', para]);
          }
          expanded.push(['/li']);
        } else {
          expanded.push(tuple);
        }
      }
      return expanded;
    },
  },
  {
    phase: 'render',
    priority: 50,
    transform: fixListNesting,
  },
];

/**
 * Post-processes serialized HTML to ensure strict HTML5 list nesting
 * (`<li>Parent<ul><li>Child</li></ul></li>`), keeps compact `<li><p>...</p></li>` formatting
 * for loose list items, and keeps parent `<li>` open across trailing continuation blocks
 * (`<pre>`, `<blockquote>`, `<hr>`, `<h1>`–`<h6>`, `<p>`) emitted inside a list item.
 */
function fixListNesting(html: string): string {
  if (!html.includes('<ul') && !html.includes('<ol')) return html;

  const lines = html
    .replace(/<li>\n<p>/g, '<li><p>')
    .replace(/<\/p>\n<\/li>/g, '</p></li>')
    .split('\n');
  const result: string[] = [];
  // Tracks whether each active list container currently has an unclosed parent `<li>`
  const openLi: boolean[] = [];
  // Tracks nesting depth inside <blockquote> / <pre> blocks within an open <li>
  let nestedBlockDepth = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (nestedBlockDepth > 0) {
      if (/^<(?:blockquote|pre)[ >]/.test(trimmed) && !/<\/(?:blockquote|pre)>/.test(trimmed)) {
        nestedBlockDepth++;
      } else if (trimmed === '</blockquote>' || trimmed.includes('</pre>')) {
        nestedBlockDepth--;
      }
      result.push(line);
      continue;
    }

    if (/^<(?:[uo]l|blockquote|pre|hr|h[1-6])[ >]/.test(trimmed)) {
      if (result.length > 0 && result[result.length - 1].endsWith('</li>')) {
        result[result.length - 1] = result[result.length - 1].slice(0, -5);
        if (openLi.length > 0) openLi[openLi.length - 1] = true;
      }
      if (/^<[uo]l[ >]/.test(trimmed)) {
        openLi.push(false);
      } else if (/^<(?:blockquote|pre)[ >]/.test(trimmed) && !/<\/(?:blockquote|pre)>/.test(trimmed)) {
        nestedBlockDepth++;
      }
    } else if (/^<\/[uo]l>/.test(trimmed)) {
      if (openLi.pop()) {
        result.push('</li>');
      }
    } else if (/^<li[ >]/.test(trimmed) && openLi.length > 0 && openLi[openLi.length - 1]) {
      result.push('</li>');
      openLi[openLi.length - 1] = false;
    }
    result.push(line);
  }

  return result.join('\n');
}
