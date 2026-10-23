# TinyMarkdown Technical Specification

**Version:** 1.0.0-draft  
**Status:** Approved & Ready for Implementation  
**Feature:** `tinymarkdown`  
**File:** `.scratch/tinymarkdown/spec.md`

---

## 1. Vision & Architecture Principles

TinyMarkdown is an ultra-lightweight, modular, universal JavaScript library for rendering Markdown into HTML. It is designed around four core tenets:

1. **Ultra-Minimal Core**: Core engine runtime target of `< 500 bytes` (minified + gzipped).
2. **Zero Dependencies & Universal**: Operates identically across Browser, Node.js, SSR, and Edge Workers with zero external dependencies.
3. **Pure Tree-Shaking**: Every syntax element (bold, headings, lists, code) is an independent module. Unused modules never enter the consumer's bundle.
4. **Predictable Multi-Phase Pipeline**: Separates structural block reorganization from text styling to eliminate regex race conditions and syntax corruption.

---

## 2. Core Intermediate Representation (IR)

The Intermediate Representation is a flat array of block tuples, supplemented by structural sentinel markers:

```typescript
export type TagName = string;
export type BlockContent = string | undefined;
export type TagAttributes = Record<string, string | number | boolean> | undefined;

export type IRTuple = [
  tag: TagName,
  content?: BlockContent,
  attributes?: TagAttributes
];
```

### 2.1 Tuple Conventions

- **Leaf Blocks**: Contain text content, e.g. `['p', 'Paragraph text']`, `['h1', 'Heading']`, `['li', 'List item']`.
- **Opening Containers**: `content` is `undefined`, e.g. `['ul']`, `['ol']`, `['blockquote']`.
- **Closing Containers**: Tag begins with `/`, e.g. `['/ul']`, `['/ol']`, `['/blockquote']`.
- **Code Blocks**: Stored as `['pre', '<code class="language-js">...</code>']` with contents pre-escaped and shielded from the inline phase.

### 2.2 Validated HTML5 List Nesting

List items stay single tuples `['li', 'Item text']`. A stack-aware serializer automatically manages `<li>` nesting so child lists (`<ul>`, `<ol>`) are properly contained within their parent `<li>...</li>` tags without requiring explicit `['/li']` IR tuples.

---

## 3. Multi-Phase Pipeline

Execution follows a deterministic 5-stage lifecycle:

```
[Markdown Input String]
          │
          ▼
┌─────────────────────────┐
│ 1. Block Partitioning   │  Splits by `\n\s*\n` into raw `['p', text]` blocks
└─────────────────────────┘
          │
          ▼
┌─────────────────────────┐
│ 2. Block Phase Hooks    │  Transforms `IRTuple[] => IRTuple[]` (Headings, Lists, Blockquotes)
└─────────────────────────┘
          │
          ▼
┌─────────────────────────┐
│ 3. Sentinel Stashing    │  Replaces `code` spans with `\u001A0\u001A` sentinels (escaped at stash)
└─────────────────────────┘
          │
          ▼
┌─────────────────────────┐
│ 4. Inline Phase Hooks   │  Maps `string => string` over text-bearing block tuples (Bold, Italic, Link)
└─────────────────────────┘
          │
          ▼
┌─────────────────────────┐
│ 5. Render & Restore     │  Serializes IR to HTML and restores stashed sentinels
└─────────────────────────┘
          │
          ▼
    [HTML String]
```

### 3.1 Sentinel Stashing (`\u001A`)
- Prevents subsequent inline rules (like `**bold**` or `[links](url)`) from corrupting code contents.
- Delimiter: ASCII 26 Substitute character (`\u001A${index}\u001A`).
- Inline code spans are escaped (`&`, `<`, `>`) immediately when stashed and wrapped in `<code>...</code>`.
- During Phase 5 (Render), `\u001A(\d+)\u001A` is restored directly without re-escaping.

---

## 4. Module Plugin Contract

Every module is an array of one or more lifecycle `Hook` objects.

```typescript
export type HookPhase = 'block' | 'inline' | 'render';

export interface BlockHook {
  phase: 'block';
  priority: number;
  transform: (blocks: IRTuple[]) => IRTuple[];
}

export interface InlineHook {
  phase: 'inline';
  priority: number;
  transform: (text: string) => string;
}

export interface RenderHook {
  phase: 'render';
  priority: number;
  transform: (html: string) => string;
}

export type Hook = BlockHook | InlineHook | RenderHook;
export type Plugin = Hook[];
```

### 4.1 Priority Conventions

Lower numbers execute first:
- `10 - 29`: Early block structures (Code blocks, Blockquotes)
- `30 - 49`: Standard blocks (Headings, Horizontal rules)
- `50 - 69`: Complex containers (Lists, Tables)
- `70 - 89`: Standard inline transforms (Links, Images, Bold, Italic)
- `90 - 99`: Late cleanup & typography (Line breaks `<br>`, entity decoding)

---

## 5. Consumer API

### 5.1 Factory & Callable Parser

```javascript
import { tinyMarkdown, bold, italics, headings } from 'tinymarkdown';

// Configured reusable parser instance
const md = tinyMarkdown(bold, italics, headings);

// Execution
const res = md('# Hello **World**');
res.html();     // Serialized HTML string
res.ir;         // Read-only IRTuple[] for AST inspection/debugging
res.toString(); // Alias returning html()

// Convenience direct call
md.render('# Hello **World**'); // Returns string
```

### 5.2 Curried One-Liner

```javascript
import { tinyMarkdown, bold } from 'tinymarkdown';

const html = tinyMarkdown(bold)('This is **bold**.').html();
```

---

## 6. Standard Presets & Packaging

### 6.1 Presets

1. **`basic`** (Chat, comments, notifications):
   - Modules: `headings`, `bold`, `italics`, `links`, `inlineCode`.
2. **`standard`** (Articles, READMEs, documentation):
   - Modules: `basic` + `lists` (unordered & ordered), `codeBlocks`, `blockquotes`, `images`, `hr`.

### 6.2 Subpath Exports

Configured in `package.json`:
- `tinymarkdown`: Core factory + standalone module exports.
- `tinymarkdown/presets`: Pre-bundled plugin arrays (`basicPreset`, `standardPreset`) and pre-configured instances (`tinyMarkdownBasic`, `tinyMarkdownStandard`).

---

## 7. Security & Entity Handling

1. **No Browser DOM APIs for Decoding**: Avoids mutation XSS (mXSS) via `textarea.innerHTML`, data loss on `</textarea>`, and SSR hydration mismatches.
2. **Deterministic Regex Decoding**: Core handles the 6 primary entities (`&amp;`, `&lt;`, `&gt;`, `&quot;`, `&apos;`, `&nbsp;`) plus full numeric decimal/hex code points with Unicode `\uFFFD` fallback.
3. **Pluggable Named Entities**: Full WHATWG 2,125 named character references table is available via an optional plugin (`@tinymarkdown/plugin-entities`), keeping the core under size budget.

---

## 8. Implementation Roadmap (v1 Execution Plan)

### Step 1: Engine Foundation & Build Setup
- Set up Vite / TypeScript build config producing ESM & CJS with `.d.ts`.
- Implement `core/engine.ts` (pipeline runner, sentinel stasher, stack-aware HTML5 serializer).
- Unit tests for core engine runner.

### Step 2: Inline Modules
- Implement `modules/inlineCode.ts` (sentinel stasher hook).
- Implement `modules/bold.ts`, `modules/italics.ts`.
- Implement `modules/links.ts` and `modules/images.ts`.
- Implement `modules/brs.ts`.

### Step 3: Block Modules
- Implement `modules/headings.ts` (h1-h6).
- Implement `modules/codeBlocks.ts` (fenced code with lang class).
- Implement `modules/blockquotes.ts`.
- Implement `modules/lists.ts` (ordered + unordered with nested indentation).
- Implement `modules/hr.ts`.

### Step 4: Presets & Packaging
- Implement `presets/basic.ts` and `presets/standard.ts`.
- Configure `package.json` subpath exports and bundle size tracking (`size-limit`).
- Complete integration tests and verification.
