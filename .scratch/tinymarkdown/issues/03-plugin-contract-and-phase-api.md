# Module Plugin Contract and Lifecycle Registration

Type: grilling
Status: resolved
Blocked by: 01

## Question

What is the exact data structure and signature of an exported TinyMarkdown module?

Key aspects to decide:
- How does a module declare which phase it targets (`block`, `inline`, or `render`) and its execution priority?
- Can a single module export multiple hooks across phases (e.g. `footnotes` or `codeblocks` needing both a block transform and an inline sentinel hook)?
- Does an inline plugin operate purely as `(text: string) => string`, and a block plugin as `(blocks: IRTuple[]) => IRTuple[]`?

## Answer

1. **Module Structure**: An array of hook objects:
   ```typescript
   export type HookPhase = 'block' | 'inline' | 'render';
   export interface Hook<T = any> {
     phase: HookPhase;
     priority: number;
     transform: T;
   }
   export type Plugin = Hook[];
   ```
   A module exports an array of one or more hook objects. This allows single-purpose plugins (e.g. `bold`) to define one inline hook, while composite plugins (e.g. `code` or `footnotes`) register both block and inline/render hooks.
2. **Inline Transformer**: Pure string-to-string transformation `(text: string) => string`. The engine automatically maps this across text-bearing block tuples (`p`, `li`, `h1`-`h6`, `blockquote`), shielding inline plugins from container tags.
3. **Block Transformer**: Array transformation `(blocks: IRTuple[]) => IRTuple[]`. Plugins can use `map`, `filter`, `splice`, or `flatMap` to split paragraphs into headings, lists, or block containers.
4. **Language Support**: Built with TypeScript types and exported as clean, zero-dependency ES modules compatible with both TypeScript and plain JavaScript.
