# Loose vs Tight List Semantics

Type: grilling
Status: resolved
Blocked by: None

## Question

How should TinyMarkdown handle CommonMark "loose" vs "tight" list items?

Specific questions to resolve:
1. **Semantic Behavior**: In CommonMark, a list is "tight" if no blank lines separate list items, rendering items directly as `<li>Item</li>`. If any blank line separates items or paragraphs within an item, the entire list (or item) is "loose", wrapping item contents in `<p>Item</p>`.
2. **Phase 1 Partitioning Conflict**: TinyMarkdown's Phase 1 currently splits text on `\n\s*\n` into separate `p` block tuples. Consequently, list items separated by blank lines become isolated blocks before the `lists` module ever sees them.
3. **Architecture Options**:
   - Option A: Add a pre-block hook (priority < 0) or block-stitching logic to rejoin list blocks that have intervening blank lines.
   - Option B: Handle loose list detection inside the `lists` plugin by grouping consecutive list-like paragraphs.
   - Option C: Keep lists intentionally lean/tight by default, and provide loose list wrapping as an optional opt-in or documented deviation.
4. **Complexity & Size Impact**: What is the byte overhead of full loose/tight list tracking, and does it justify the size increase against our extreme minimalism principle?

## Answer

CommonMark parity for loose lists, multi-paragraph continuation, and custom ordered list starts is **fully validated in ~18 lines of code** directly within `src/modules/lists.ts`:

1. **Unified Single Container Across Blank Lines**: When list items are separated by blank lines, they merge into a single `<ul>` or `<ol>` container rather than producing disjoint 1-item lists. This preserves semantic HTML, accessibility (screen reader item counts), and natural browser number incrementing.
2. **Multi-Paragraph Continuation**: If an un-bulleted block follows a list item and is indented by 2+ spaces or a tab, it is recognized as a continuation paragraph of the active `li` rather than breaking the list container.
3. **Loose `<p>` Tag Wrapping**: If a list has blank lines between items or contains multi-paragraph items, it is flagged as `isLoose = true`. Upon container closure, item contents are wrapped in `<p>...</p>`. Tight lists without blank lines remain clean without `<p>` wrappers.
4. **Ordered List Start Attributes**: Ordered lists inspect the first item's marker and generate `<ol start="X">` when $X \neq 1$.
