import type { IRTuple, Plugin } from '../types';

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
 * Anchored line test for quickly detecting whether a line begins with a list marker.
 */
const LIST_ITEM_TEST_REGEX = /^[ \t]*(?:[-*+]|\d{1,9}[.)])(?:[ \t]|$)/;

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
 *
 * **Not supported:**
 * - Task list checkboxes (`- [ ] Todo`, `- [x] Done`) → use `taskLists` (alongside `lists`)
 * - Indented code blocks (4+ spaces beyond container) → use `indentedCodeBlocks`
 * - Definition lists (`Term\n: Definition`) or nested block containers (fenced code blocks / blockquotes) inside list items
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, lists } from 'tinymarkdown';
 * const md = tinyMarkdown(lists);
 * md('- Item 1\n- Item 2').html();
 * // '<ul>\n<li>Item 1</li>\n<li>Item 2</li>\n</ul>'
 * ```
 */
export const lists: Plugin = [
  {
    phase: 'block',
    priority: 50,
    transform: (blocks) => {
      const result: IRTuple[] = [];
      const stack: ListContainer[] = [];
      const looseItems = new Set<IRTuple>();
      let currentP: string[] = [];

      // Step 1: Precompute the last block index containing a list marker in O(N) so
      // indented-code lookahead stays O(1) per block instead of O(N^2).
      let lastListBlockIndex = -1;
      for (let b = blocks.length - 1; b >= 0; b--) {
        const [tag, content] = blocks[b];
        if (
          tag === 'p' &&
          typeof content === 'string' &&
          content.split('\n').some((l) => LIST_ITEM_TEST_REGEX.test(l))
        ) {
          lastListBlockIndex = b;
          break;
        }
      }

      const flushP = () => {
        if (currentP.length > 0) {
          result.push(['p', currentP.join('\n'), undefined]);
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
        result.push([`/${closed.tag}`, undefined, undefined]);
      };

      const closeAllContainers = () => {
        while (stack.length > 0) {
          popContainer();
        }
      };

      /**
       * Attempts to attach a blank-line-separated indented continuation paragraph to the
       * deepest open list container whose `contentIndent` accommodates `firstLine`.
       * Returns `true` if attached, or closes all containers and returns `false`.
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
          result.push(['p', unindented, undefined]);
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
        if (stack.length === 0) return indent < 4;
        const top = stack[stack.length - 1];
        if (indent >= top.contentIndent) {
          return indent < top.contentIndent + 4;
        }
        // Find the deepest ancestor container that this indent could be a sibling of
        for (let k = stack.length - 1; k >= 0; k--) {
          if (indent >= stack[k].minIndent) {
            return indent < stack[k].minIndent + 4;
          }
        }
        return indent < 4;
      };

      // Step 2: Walk each partitioned block and emit list/item/paragraph IR tuples.
      for (let b = 0; b < blocks.length; b++) {
        const [tag, content, attrs] = blocks[b];
        if (tag !== 'p' || typeof content !== 'string') {
          closeAllContainers();
          flushP();
          result.push([tag, content, attrs]);
          continue;
        }

        const lines = content.split('\n');
        const hasListLine = lines.some((l) => LIST_ITEM_TEST_REGEX.test(l));

        if (!hasListLine) {
          if (stack.length > 0 && tryAttachContinuation(lines, b)) {
            continue;
          }
          closeAllContainers();
          flushP();
          result.push([tag, content, attrs]);
          continue;
        }

        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          LIST_MARKER_STICKY.lastIndex = 0;
          const match = LIST_MARKER_STICKY.exec(line);
          const leadingIndent = match ? measureIndent(match[1]) : 0;

          if (match && isValidListMarkerIndent(leadingIndent)) {
            const marker = match[2];
            const firstRestStart = LIST_MARKER_STICKY.lastIndex;
            const isOl = /^\d/.test(marker);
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
            let isFirstInBlock = i === 0;

            while (true) {
              const indent = baseCol + measureIndent(curMatch[1], baseCol);
              const curMarker = curMatch[2];
              const curSpaces = curMatch[3] ?? '';
              const curIsOl = /^\d/.test(curMarker);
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
                const startAttr = curIsOl && curStartNum !== 1 ? { start: curStartNum } : undefined;
                stack.push({
                  tag: listTag,
                  marker: markerType,
                  minIndent,
                  contentIndent,
                  items: [],
                  isLoose: false,
                  hasTrailingBlock: false,
                });
                result.push([listTag, undefined, startAttr]);
              } else {
                const top = stack[stack.length - 1];
                if (top.marker !== markerType) {
                  const prevMinIndent = top.minIndent;
                  popContainer();
                  const startAttr = curIsOl && curStartNum !== 1 ? { start: curStartNum } : undefined;
                  stack.push({
                    tag: listTag,
                    marker: markerType,
                    minIndent: prevMinIndent,
                    contentIndent,
                    items: [],
                    isLoose: false,
                    hasTrailingBlock: false,
                  });
                  result.push([listTag, undefined, startAttr]);
                } else {
                  top.contentIndent = contentIndent;
                  top.hasTrailingBlock = false;
                }
              }

              // Check for an immediate nested list marker on the same line (CommonMark #298–#299)
              if (hasContent) {
                LIST_MARKER_STICKY.lastIndex = restStart;
                const innerMatch = LIST_MARKER_STICKY.exec(line);
                if (innerMatch && measureIndent(innerMatch[1], contentIndent) < 4) {
                  const liTuple: IRTuple = ['li', '', undefined];
                  stack[stack.length - 1].items.push(liTuple);
                  result.push(liTuple);
                  curMatch = innerMatch;
                  restStart = LIST_MARKER_STICKY.lastIndex;
                  baseCol = contentIndent;
                  isFirstInBlock = false;
                  continue;
                }
              }

              const itemText = hasContent ? line.slice(restStart) : '';
              const liTuple: IRTuple = ['li', itemText, undefined];
              stack[stack.length - 1].items.push(liTuple);
              result.push(liTuple);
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
          expanded.push(['li', undefined, undefined]);
          for (const para of tuple[1].split(/\n\s*\n/)) {
            expanded.push(['p', para, undefined]);
          }
          expanded.push(['/li', undefined, undefined]);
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
 * for loose list items, and keeps parent `<li>` open across trailing continuation paragraphs
 * emitted after a nested sublist.
 *
 * Subpattern breakdown:
 * - /^<[uo]l[ >]/: Matches opening `<ul>` or `<ol>` tag with boundary.
 * - /^<\/[uo]l>/: Matches closing `</ul>` or `</ol>` tag.
 * - /^<li[ >]/: Matches opening `<li>` tag with boundary.
 */
function fixListNesting(html: string): string {
  if (!html.includes('<ul') && !html.includes('<ol')) return html;

  const normalized = html
    .replace(/<li>\n<p>/g, '<li><p>')
    .replace(/<\/p>\n<\/li>/g, '</p></li>');

  const lines = normalized.split('\n');
  const result: string[] = [];
  // Tracks whether each active list container currently has an unclosed parent `<li>`
  const openLi: boolean[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (/^<[uo]l[ >]/.test(trimmed)) {
      if (result.length > 0 && result[result.length - 1].endsWith('</li>')) {
        result[result.length - 1] = result[result.length - 1].slice(0, -5);
        if (openLi.length > 0) openLi[openLi.length - 1] = true;
      }
      openLi.push(false);
      result.push(line);
    } else if (/^<\/[uo]l>/.test(trimmed)) {
      if (openLi.pop()) {
        result.push('</li>');
      }
      result.push(line);
    } else {
      if (/^<li[ >]/.test(trimmed) && openLi.length > 0 && openLi[openLi.length - 1]) {
        result.push('</li>');
        openLi[openLi.length - 1] = false;
      }
      result.push(line);
    }
  }

  return result.join('\n');
}
