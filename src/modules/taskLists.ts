import type { IRTuple, Plugin } from '../types';

/**
 * Matches a GFM task list item marker (`[ ]`, `[x]`, or `[X]`) at the start of a list item
 * (`<li>`), optionally preceded by a stashed `<p>` sentinel emitted by `lists` for loose lists.
 *
 * Strictly anchored at `^` with disjoint tokens to guarantee O(1) per-item / O(N) total execution
 * (ReDoS safe per docs/SECURITY.md Invariant #5):
 *
 * Subpattern breakdown:
 * - ^: Anchors to the very beginning of the `<li>` content (ignores mid-sentence `[ ]` and
 *   secondary paragraphs in multi-paragraph loose items).
 * - (\u001A\d+\u001A)?: Group 1 — optional leading sentinel token (e.g. stashed `<p>` from `lists`
 *   in loose lists). Literal `\u001A` in user input is already stripped in Phase 1.
 * - \[([ xX])\]: Group 2 — checkbox state character: single space `' '` (unchecked) or `'x'`/`'X'`
 *   (checked).
 * - (?=\s): Lookahead requiring at least one whitespace character after `]` (GFM §5.3), leaving
 *   the whitespace itself in the remaining text and rejecting bare `[ ]` or `[ ]foo`.
 */
const TASK_ITEM_REGEX = /^(\u001A\d+\u001A)?\[([ xX])\](?=\s)/;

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
      blocks.map((block): IRTuple => {
        const [tag, content, attrs, isRaw] = block;
        // Stash constant checkbox HTML so Phase 4 escapes only the user-authored task text
        return tag === 'li' && !isRaw && typeof content === 'string'
          ? [
              tag,
              content.replace(
                TASK_ITEM_REGEX,
                (_, open = '', state: string) =>
                  open +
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
