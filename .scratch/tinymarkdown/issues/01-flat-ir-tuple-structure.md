# Validate Flat IR Tuple Structure for Nested Blocks

Type: prototype
Status: open

## Question

How should nested containers (nested unordered/ordered lists, blockquotes containing lists, code blocks inside lists) be represented in the flat Intermediate Representation (IR) tuple format (`['tag', 'content', attrs]`)?

Can opening and closing sentinel markers (e.g., `['ul']`, `['li', 'Item']`, `['/ul']`) reliably handle indentation depth and arbitrary nesting without ambiguity, or does it become unwieldy compared to a lightweight tree?
