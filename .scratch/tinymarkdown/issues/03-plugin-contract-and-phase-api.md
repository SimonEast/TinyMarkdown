# Module Plugin Contract and Lifecycle Registration

Type: grilling
Status: open
Blocked by: 01

## Question

What is the exact data structure and signature of an exported TinyMarkdown module?

Key aspects to decide:
- How does a module declare which phase it targets (`block`, `inline`, or `render`) and its execution priority?
- Can a single module export multiple hooks across phases (e.g. `footnotes` or `codeblocks` needing both a block transform and an inline sentinel hook)?
- Does an inline plugin operate purely as `(text: string) => string`, and a block plugin as `(blocks: IRTuple[]) => IRTuple[]`?
