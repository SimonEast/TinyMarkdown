# Loose vs Tight List Semantics

Type: grilling
Status: open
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
