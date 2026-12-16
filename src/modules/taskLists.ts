import type { IRTuple, Plugin } from '../types';

/**
 * Matches a GFM task list item marker (`[ ]`, `[x]`, or `[X]`) at the start of a list item
 * (`<li>`) or the first `<p>` inside a loose `['li', undefined]` container.
 *
 * Strictly anchored at `^` with disjoint tokens to guarantee O(1) per-item / O(N) total execution
 * (ReDoS safe per docs/SECURITY.md Invariant #5):
 *
 * Subpattern breakdown:
 * - ^: Anchors to the very beginning of the list item content (ignores mid-sentence `[ ]` and
 *   secondary paragraphs in multi-paragraph loose items).
 * - \[([ xX])\]: Group 1 — checkbox state character: single space `' '` (unchecked) or `'x'`/`'X'`
 *   (checked).
 * - (?=\s): Lookahead requiring at least one whitespace character after `]` (GFM §5.3), leaving
 *   the whitespace itself in the remaining text and rejecting bare `[ ]` or `[ ]foo`.
 */
const TASK_ITEM_REGEX = /^\[([ xX])\](?=\s)/;

/**
 * Opt-in GFM task lists plugin module.
 * Transforms leading `[ ] `, `[x] `, and `[X] ` inside list items (`<li>`) into disabled
 * checkbox `<input>` elements while leaving paragraphs, code spans, and code blocks untouched.
 * Requires the `lists` module to produce `<li>` IR tuples.
 *
 * **Supported syntax:**
 * - Unchecked task items: `- [ ] Todo` → `<li><input type="checkbox" disabled> Todo</li>`
 * - Checked task items (case-insensitive): `- [x] Done`, `- [X] Done` → `<li><input type="checkbox" checked disabled> Done</li>`
 * - Works in unordered, ordered, nested, and loose lists (requires trailing whitespace after `]`)
 *
 * **Not supported:**
 * - Standalone usage without `lists` enabled (requires `lists` to produce `<li>` tuples)
 * - Checkboxes outside list items (paragraphs, headings, code spans/blocks), mid-sentence `[ ]`, or `[ ]text` without whitespace after `]`
 * - Custom state markers (`[-]`, `[~]`, `[?]`) or interactive/enabled checkboxes (always emits `disabled`)
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, lists, taskLists } from 'tinymarkdown';
 * const md = tinyMarkdown(lists, taskLists);
 * md('- [ ] Todo\n- [x] Done').html();
 * // '<ul>\n<li><input type="checkbox" disabled> Todo</li>\n<li><input type="checkbox" checked disabled> Done</li>\n</ul>'
 * ```
 */
export const taskLists: Plugin = [
  {
    phase: 'block',
    priority: 52, // Runs right after `lists` (50) and before `indentedCodeBlocks` (55)
    transform: (blocks, context) =>
      blocks.map((block, idx): IRTuple => {
        const [tag, content, attrs, isRaw] = block;
        const prev = idx > 0 ? blocks[idx - 1] : undefined;
        const isFirstLooseListPara =
          tag === 'p' && prev !== undefined && prev[0] === 'li' && prev[1] === undefined;

        // Stash constant checkbox HTML so Phase 4 escapes only the user-authored task text
        return (tag === 'li' || isFirstLooseListPara) && !isRaw && typeof content === 'string'
          ? [
              tag,
              content.replace(TASK_ITEM_REGEX, (_, state: string) =>
                context.stash(
                  `<input type="checkbox"${state === ' ' ? '' : ' checked'} disabled>`
                )
              ),
              attrs,
            ]
          : block;
      }),
  },
];
