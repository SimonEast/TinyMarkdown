import type { IRTuple, Plugin } from '../types';

interface ListContainer {
  tag: 'ul' | 'ol';
  marker: string;
  indent: number;
  items: IRTuple[];
  isLoose?: boolean;
}

/**
 * Matches a list item bullet or numeric marker, including empty list items (e.g. `-`, `1.`, `1)`).
 *
 * Subpattern breakdown:
 * - ^([ \t]*): Captures leading spaces/tabs to calculate indentation depth.
 * - ([-*+]|\d{1,9}[.)]): Captures bullet marker (`-`, `*`, `+`) or 1–9 digit ordered marker (`1.`, `1)`).
 * - (?:[ \t]+(.*)|)$: Either requires at least one space/tab followed by item content, or matches
 *   an empty list item ending immediately after the marker.
 */
const LIST_ITEM_REGEX = /^([ \t]*)([-*+]|\d{1,9}[.)])(?:[ \t]+(.*)|)$/;

/**
 * Lists plugin module.
 * Converts unordered (`-`, `*`, `+`) and ordered (`1.`, `1)`) markdown lists into
 * `['ul']`/`['ol']`, `['li', text]`, and `['/ul']`/`['/ol']` IR tuples.
 * Supports arbitrary indentation nesting, mixed list types, empty items, marker-change
 * list splitting, and CommonMark paragraph-interruption rules.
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
    transform: (blocks, context) => {
      const result: IRTuple[] = [];
      const stack: ListContainer[] = [];
      let currentP: string[] = [];

      const flushP = () => {
        if (currentP.length > 0) {
          result.push(['p', currentP.join('\n'), undefined]);
          currentP = [];
        }
      };

      const popContainer = () => {
        const closed = stack.pop()!;
        if (closed.isLoose) {
          const openP = context.stash('<p>');
          const closeP = context.stash('</p>');
          for (const item of closed.items) {
            if (typeof item[1] === 'string' && item[1].length > 0 && !item[1].startsWith(openP)) {
              item[1] = item[1]
                .split(/\n\s*\n/)
                .map((p) => `${openP}${p}${closeP}`)
                .join('\n');
            }
          }
        }
        result.push([`/${closed.tag}`, undefined, undefined]);
      };

      const closeContainersUntil = (targetIndent: number) => {
        while (stack.length > 0 && targetIndent < stack[stack.length - 1].indent) {
          popContainer();
        }
      };

      const closeAllContainers = () => closeContainersUntil(-1);

      for (let b = 0; b < blocks.length; b++) {
        const [tag, content, attrs] = blocks[b];
        if (tag !== 'p' || typeof content !== 'string') {
          closeAllContainers();
          flushP();
          result.push([tag, content, attrs]);
          continue;
        }

        const lines = content.split('\n');
        const hasListLine = lines.some((l) => LIST_ITEM_REGEX.test(l));

        if (!hasListLine) {
          if (stack.length > 0 && lines.every((l) => !l.trim() || /^[ ]{2,}|\t/.test(l))) {
            const isCodeIndent = lines.some((l) => /^(?: {4}|\t)/.test(l));
            const hasFutureList =
              isCodeIndent &&
              blocks
                .slice(b + 1)
                .some(([, c]) => typeof c === 'string' && c.split('\n').some((l) => LIST_ITEM_REGEX.test(l)));

            if (!isCodeIndent || hasFutureList) {
              const current = stack[stack.length - 1];
              const lastLi = current.items[current.items.length - 1];
              if (lastLi) {
                const unindented = lines.map((l) => l.replace(/^[ ]{2,4}|\t/, '')).join('\n');
                lastLi[1] = (lastLi[1] ? lastLi[1] + '\n\n' : '') + unindented;
                stack.forEach((c) => (c.isLoose = true));
                continue;
              }
            }
          }
          closeAllContainers();
          flushP();
          result.push([tag, content, attrs]);
          continue;
        }

        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          const match = line.match(LIST_ITEM_REGEX);
          if (match) {
            const indent = match[1].length;
            const marker = match[2];
            const itemText = match[3] ?? '';
            const isOl = /^\d/.test(marker);
            const startNum = isOl ? parseInt(marker, 10) : 1;

            // CommonMark §5.3: only ordered lists starting at 1 (`1.` / `1)`) and non-empty
            // items may interrupt an ongoing paragraph (prevents wrapped prose like `14. The...`
            // from accidentally starting an `<ol start="14">`).
            if (currentP.length > 0 && ((isOl && startNum !== 1) || !itemText.trim())) {
              currentP.push(line);
              continue;
            }

            flushP();
            const listTag = isOl ? 'ol' : 'ul';
            // Track exact bullet character (`-`/`*`/`+`) or ordered delimiter (`.`/`)`)
            const markerType = isOl ? marker[marker.length - 1] : marker;

            if (i === 0 && stack.length > 0) {
              closeContainersUntil(indent);
              // Only mark existing list loose if this block continues the same list
              // (not when switching bullet markers or ordered delimiters at the same indent)
              if (
                stack.length > 0 &&
                (stack[stack.length - 1].indent !== indent ||
                  stack[stack.length - 1].marker === markerType)
              ) {
                stack.forEach((c) => (c.isLoose = true));
              }
            }

            if (stack.length === 0 || indent > stack[stack.length - 1].indent) {
              const startAttr = isOl && startNum !== 1 ? { start: startNum } : undefined;
              stack.push({ tag: listTag, marker: markerType, indent, items: [] });
              result.push([listTag, undefined, startAttr]);
            } else {
              closeContainersUntil(indent);

              // Split into a new list when list type, bullet marker, or ordered delimiter changes
              if (
                stack.length > 0 &&
                stack[stack.length - 1].indent === indent &&
                stack[stack.length - 1].marker !== markerType
              ) {
                popContainer();
                const startAttr = isOl && startNum !== 1 ? { start: startNum } : undefined;
                stack.push({ tag: listTag, marker: markerType, indent, items: [] });
                result.push([listTag, undefined, startAttr]);
              }
            }

            const liTuple: IRTuple = ['li', itemText, undefined];
            stack[stack.length - 1].items.push(liTuple);
            result.push(liTuple);
          } else if (stack.length > 0 && (line.startsWith(' ') || line.startsWith('\t'))) {
            // Indented continuation line for previous li item
            const lastTuple = result[result.length - 1];
            if (lastTuple && lastTuple[0] === 'li') {
              lastTuple[1] = (lastTuple[1] || '') + '\n' + line.trim();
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
      return result;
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
 * (`<li>Parent<ul><li>Child</li></ul></li>`).
 * Delays closing `</li>` when immediately followed by a child list container.
 *
 * Subpattern breakdown:
 * - /^<[uo]l[ >]/: Matches opening `<ul>` or `<ol>` tag with boundary.
 * - /^<\/[uo]l>/: Matches closing `</ul>` or `</ol>` tag.
 */
function fixListNesting(html: string): string {
  if (!html.includes('<ul') && !html.includes('<ol')) return html;

  const lines = html.split('\n');
  const result: string[] = [];
  const liStack: number[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (/^<[uo]l[ >]/.test(trimmed)) {
      if (result.length > 0 && result[result.length - 1].endsWith('</li>')) {
        result[result.length - 1] = result[result.length - 1].slice(0, -5);
        liStack.push(1);
      } else {
        liStack.push(0);
      }
      result.push(line);
    } else if (/^<\/[uo]l>/.test(trimmed)) {
      result.push(line);
      if (liStack.pop()) {
        result.push('</li>');
      }
    } else {
      result.push(line);
    }
  }

  return result.join('\n');
}
