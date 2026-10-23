import type { IRTuple, Plugin } from '../types';

interface ListContainer {
  tag: 'ul' | 'ol';
  indent: number;
}

/**
 * Matches a list item bullet or numeric marker.
 *
 * Subpattern breakdown:
 * - ^([ \t]*): Captures leading spaces to calculate indentation depth.
 * - ([-*+]|\d+\.): Captures bullet marker (`-`, `*`, `+`) or ordered marker (`1.`, `2.`).
 * - [ \t]+: Requires at least one space/tab after marker.
 * - (.*)$: Captures the item text content.
 */
const LIST_ITEM_REGEX = /^([ \t]*)([-*+]|\d+\.)[ \t]+(.*)$/;

/**
 * Lists plugin module.
 * Converts unordered (`-`, `*`, `+`) and ordered (`1.`) markdown lists into
 * `['ul']`/`['ol']`, `['li', text]`, and `['/ul']`/`['/ol']` IR tuples.
 * Supports arbitrary indentation nesting and mixed list types.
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
      let currentP: string[] = [];

      const flushP = () => {
        if (currentP.length > 0) {
          result.push(['p', currentP.join('\n'), undefined]);
          currentP = [];
        }
      };

      const closeContainersUntil = (targetIndent: number) => {
        while (stack.length > 0 && targetIndent < stack[stack.length - 1].indent) {
          const closed = stack.pop()!;
          result.push([`/${closed.tag}`, undefined, undefined]);
        }
      };

      const closeAllContainers = () => {
        while (stack.length > 0) {
          const closed = stack.pop()!;
          result.push([`/${closed.tag}`, undefined, undefined]);
        }
      };

      for (const [tag, content, attrs] of blocks) {
        if (tag !== 'p' || typeof content !== 'string') {
          closeAllContainers();
          flushP();
          result.push([tag, content, attrs]);
          continue;
        }

        const lines = content.split('\n');
        const hasListLine = lines.some((l) => LIST_ITEM_REGEX.test(l));

        if (!hasListLine) {
          closeAllContainers();
          flushP();
          result.push([tag, content, attrs]);
          continue;
        }

        for (const line of lines) {
          const match = line.match(LIST_ITEM_REGEX);
          if (match) {
            flushP();
            const indent = match[1].length;
            const marker = match[2];
            const itemText = match[3];
            const listTag = /^\d+\./.test(marker) ? 'ol' : 'ul';

            if (stack.length === 0 || indent > stack[stack.length - 1].indent) {
              stack.push({ tag: listTag, indent });
              result.push([listTag, undefined, undefined]);
            } else {
              closeContainersUntil(indent);

              // If at same indent but list type changed (e.g. ul -> ol)
              if (
                stack.length > 0 &&
                stack[stack.length - 1].indent === indent &&
                stack[stack.length - 1].tag !== listTag
              ) {
                const closed = stack.pop()!;
                result.push([`/${closed.tag}`, undefined, undefined]);
                stack.push({ tag: listTag, indent });
                result.push([listTag, undefined, undefined]);
              }
            }

            result.push(['li', itemText, undefined]);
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
