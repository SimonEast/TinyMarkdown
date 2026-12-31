---
title: Add Syntax Highlighting & Math (KaTeX)
description: Highlight fenced code blocks with Prism or Shiki, add line highlighting and titles, and render inline or display LaTeX math safely with KaTeX.
---

# Add Syntax Highlighting & Math (KaTeX)

Add syntax highlighting to fenced code blocks, highlight specific lines with `codeAnnotations`, and render inline `$...$` or display `$$...$$` LaTeX equations safely with KaTeX — all without bundling heavy highlighters or math engines into TinyMarkdown itself.

## Prerequisites

- **Node.js `>= 18`** or a bundler with `tinymkdown` installed (`npm install tinymkdown`).
- Optional peer packages installed separately as needed:
  - For syntax highlighting: `npm install prismjs` or `npm install shiki`.
  - For math typesetting: `npm install katex` (plus `katex/dist/katex.min.css` in your app).
- Background on how plugins transform HTML in Phase 6 and why custom renderers require trusted output: [6-Phase Pipeline & IR](/learn/pipeline-and-ir) and [Security & Threat Models](/learn/security).

## 1. Highlight fenced code blocks synchronously

By default, `codeBlocks` emits escaped `<pre><code class="language-ts">...</code></pre>` blocks with zero highlighting markup. Add `codeHighlight()` to decode each block's escaped text, pass `(code, lang)` to a synchronous highlighter, and splice the result back in:

```ts
import { tinyMarkdown, codeBlocks, codeHighlight } from 'tinymkdown';

const md = tinyMarkdown(
  codeBlocks,
  codeHighlight({
    aliases: { ts: 'typescript' },
    highlight: (code, lang) =>
      `<span class="tok-${lang}">${code.replace(/</g, '&lt;')}</span>`,
  }),
);

md('```ts\nconst x = 1 < 2;\n```').html();
// '<pre><code class="language-ts"><span class="tok-typescript">const x = 1 &lt; 2;\n</span></code></pre>'
```

TinyMarkdown ships two zero-dependency adapters alongside `codeHighlight()` so you don't have to write glue code:

- **Prism (`prismHighlighter`):** Returns inner `<code>` HTML. Pass your imported `Prism` instance with loaded grammars; missing grammars safely return `null` and fall back to escaped plain code.

```ts
import Prism from 'prismjs';
import 'prismjs/components/prism-typescript';
import { tinyMarkdown, codeBlocks, codeHighlight, prismHighlighter } from 'tinymkdown';

const md = tinyMarkdown(
  codeBlocks,
  codeHighlight({
    aliases: { ts: 'typescript' },
    highlight: prismHighlighter(Prism),
  }),
);
md('```ts\nconst count = 1;\n```').html();
```

- **Shiki (`shikiHighlighter`):** Returns a full `<pre class="shiki">...</pre>` replacement. Because `tinyMarkdown(...).html()` is synchronous, initialize Shiki *once* beforehand with `await createHighlighter(...)`, then pass the instance in:

```ts
import { createHighlighter } from 'shiki';
import { tinyMarkdown, codeBlocks, codeHighlight, shikiHighlighter } from 'tinymkdown';

const highlighter = await createHighlighter({
  themes: ['github-dark'],
  langs: ['ts', 'js'],
});

const md = tinyMarkdown(
  codeBlocks,
  codeHighlight({
    aliases: { ts: 'typescript' },
    highlight: shikiHighlighter(highlighter, { theme: 'github-dark' }),
  }),
);
```

If you need async highlighting per request without preloading Shiki, parse synchronously with `codeBlocks` first, then post-process `<pre><code>` elements after `.html()` returns.

`codeHighlight()` also accepts `fallbackLang` (for fences with no language tag) and `onError(error, lang)` (so a throwing highlighter falls back to escaped code instead of crashing the render).

## 2. Add line highlighting, titles, and magic comments

`codeHighlight` handles token colors; `codeAnnotations()` handles VitePress-style line highlighting (`{2,4-5}`), bracketed titles (`[sum.ts]`), line numbers (`:line-numbers`), and magic comments (`// [!code highlight]`, `// [!code focus]`, `// [!code ++]`, `// [!code --]`, `// [!code warning]`, `// [!code error]`):

```ts
import { tinyMarkdown, codeAnnotations, codeBlocks } from 'tinymkdown';

const md = tinyMarkdown(codeAnnotations(), codeBlocks);

md('```ts {2} [sum.ts]\nfunction add(a: number, b: number) {\n  return a + b;\n}\n```').html();
// '<div class="vp-code-block"><div class="vp-code-title">sum.ts</div><pre><code class="language-ts"><span class="line">function add(a: number, b: number) {</span>\n<span class="line highlighted">  return a + b;</span>\n<span class="line">}</span>\n</code></pre></div>'
```

Unannotated fenced blocks pass straight through `codeAnnotations()` untouched to `codeBlocks`, keeping output clean unless you pass `codeAnnotations({ lineNumbers: true })`.

## 3. Render inline and display math safely with KaTeX

Without a `render` callback, `math()` emits HTML-escaped TeX inside `<span class="math math-inline">` and `<div class="math math-display">` elements. Pass `delimiters: true` if you run client-side MathJax or KaTeX auto-render:

```ts
import { tinyMarkdown, math } from 'tinymkdown';

const escaped = tinyMarkdown(math());
escaped('Energy: $E = mc^2$').html();
// '<p>Energy: <span class="math math-inline">E = mc^2</span></p>'

escaped('$$\nE = mc^2\n$$').html();
// '<div class="math math-display">E = mc^2</div>'

const withDelimiters = tinyMarkdown(math({ delimiters: true }));
withDelimiters('Energy: $E = mc^2$').html();
// '<p>Energy: <span class="math math-inline">\\(E = mc^2\\)</span></p>'
```

To render math directly with KaTeX on the server or client, supply a `render` callback with `trust: false`, `maxSize: 20`, and `throwOnError: false`:

```ts
import katex from 'katex';
import { tinyMarkdown, math } from 'tinymkdown';

const md = tinyMarkdown(
  math({
    render: (tex, displayMode) =>
      katex.renderToString(tex, {
        displayMode,
        trust: false,
        maxSize: 20,
        throwOnError: false,
      }),
  }),
);
```

Remember to import `katex/dist/katex.min.css` in your app stylesheet so fractions, matrices, and integral symbols align properly.

## Try it live

Edit the inline equation, display block, currency sentence, or TypeScript block below. Notice how `$10 to $20` stays plain text while `$E = mc^2$` and `$$\int_0^1 x^2\,dx$$` typeset with KaTeX:

<LiveMarkdownExample
  title="KaTeX math alongside currency and fenced code"
  preset="gfmSafe"
  :katex="true"
  :markdown="'Tickets cost $10 to $20 each.\n\nEinstein wrote $E = mc^2$, and the area under $x^2$ is:\n\n$$\n\\int_0^1 x^2 \\, dx = \\frac{1}{3}\n$$\n\n```ts\nconst energy = (mass: number) => mass * 299_792_458 ** 2;\n```'"
/>

## Edge cases & gotchas

- **Currency amounts stay literal:** `math()` follows Pandoc/GitHub rules: opening `$` can't be followed by whitespace, and closing `$` can't be preceded by whitespace or followed by a digit or `$`.

```ts
import { tinyMarkdown, math } from 'tinymkdown';

const md = tinyMarkdown(math());
md('Price is $10 to $20 today.').html();
// '<p>Price is $10 to $20 today.</p>'
```

- **Why `trust: false` and `maxSize` are mandatory for untrusted math:** A custom `math({ render })` callback inserts returned HTML verbatim. Leaving KaTeX's `trust` enabled allows `\href{javascript:...}` links or HTML attributes, and leaving `maxSize` unbounded lets attackers render giant layout-breaking symbols. Always set `trust: false`, `maxSize: 20`, and `throwOnError: false`.
- **Sanitized `language-*` classes on code fences:** `codeBlocks` truncates the language token at `&` before stripping anything outside `[a-zA-Z0-9_+#.;-]`:

```ts
import { tinyMarkdown, codeBlocks } from 'tinymkdown';

tinyMarkdown(codeBlocks)('```js&#x20;xss\n1\n```').html();
// '<pre><code class="language-js">1\n</code></pre>'
```

- **Trusted highlighter output:** `codeHighlight()` inserts the string returned by `highlight(code, lang)` directly into the rendered HTML. Use well-maintained tokenizers (like Shiki or Prism) that escape source tokens, and never construct raw HTML strings around unescaped `code`.
- **Display math does not cross blank lines:** Unclosed `$$` stays literal so a single typo never swallows the rest of the document.

::: tip Next steps
- Understand Phase 2 block hooks, Phase 3 stashing, and Phase 6 render hooks in [6-Phase Pipeline & IR](/learn/pipeline-and-ir).
- Check custom callback trust boundaries in [Security & Threat Models](/learn/security).
:::
