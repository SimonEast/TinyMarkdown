---
title: "Core Engine & Modular Plugins"
description: How TinyMarkdown's sub-1 KB Core Engine stays tiny by delegating every Markdown syntax rule to tree-shakable plugins and configurable Factory Plugins.
---

# Core Engine & Modular Plugins

Think of TinyMarkdown like a small workbench rather than a packed toolbox. You start with a tiny, safe parser that knows how to wrap paragraphs and escape raw HTML, then plug in only the exact syntax tools your app uses.

## The problem: empty output or giant bundles

Suppose you want users to write headings, bold text, italics, links, and bullet lists in a feedback form. With an all-in-one parser, you get those five features, plus forty others you never asked for. With a bare DIY regex script, you spend your afternoon chasing **XSS** (malicious script injection) bugs and nested list edge cases.

You want the middle ground: a tiny safe base where each feature is a single **tree-shakable** import (meaning your build tool drops any plugin you don't import).

## Core Engine {#core-engine}

Calling `tinyMarkdown()` with zero arguments returns the **Core Engine** (under 1 KB gzipped — see the [live showcase Sizes & Parity panel](https://simoneast.github.io/TinyMarkdown/#stats)). By itself, it does three things:

1. Splits blank-line-separated text into `<p>` paragraphs.
2. Escapes raw HTML so untrusted tags stay harmless text.
3. Runs whatever plugin pipeline you register.

Without plugins, Markdown symbols stay literal characters:

```ts
import { tinyMarkdown } from 'tinymkdown';

const bare = tinyMarkdown();
bare('# Hello **world**').html();
// <p># Hello **world**</p>
```

That looks bare on purpose. Every syntax rule (even `# headings` and `**bold**`) is opt-in so nothing ships in your bundle unless you ask for it.

## Plugins {#plugins}

A **Plugin** is a tree-shakable building block you pass to `tinyMarkdown(...)` to teach the **Core Engine** one piece of syntax (or one output transform). Pass as many as you like:

```ts
import { tinyMarkdown, headings, bold, italics, links, lists } from 'tinymkdown';

const render = tinyMarkdown(headings, bold, italics, links, lists);
render('# Hello **world**\n\n- One\n- *Two*').html();
// <h1>Hello <strong>world</strong></h1>
// <ul>
// <li>One</li>
// <li><em>Two</em></li>
// </ul>
```

Because `package.json` declares `"sideEffects": false` (a signal telling build tools that importing the package doesn't run hidden startup code), bundlers like Vite, Rollup, esbuild, and Webpack drop every plugin you didn't import.

## Compare bare Core Engine vs. with plugins

Switch between these two live boxes, or edit the Markdown inside them, to see what changes when you add plugins to the **Core Engine**:

<LiveMarkdownExample
  title="Bare Core Engine (no plugins)"
  :modules="[]"
  :markdown="'# Hello **world**\n\n- One\n- *Two*'"
/>

<LiveMarkdownExample
  title="Core Engine + headings, bold, italics, links, lists"
  :modules="['headings', 'bold', 'italics', 'links', 'lists']"
  :markdown="'# Hello **world**\n\n- One\n- *Two*'"
/>

## Factory Plugins {#factory-plugins}

Some plugins take optional settings: `brs` lets you turn single newlines into `<br>\n`, `autolink` lets you toggle email linking, and `safeOutput` lets you add `target="_blank"` or `nofollow` to links.

These are **Factory Plugins** (plugins you can optionally call with settings, making them **dual-callable**), and TinyMarkdown lets you use them in two ways:

- **Use the defaults** by passing the plugin directly without parentheses: `tinyMarkdown(brs)`.
- **Customize options** by calling it with an options object: `tinyMarkdown(brs({ breaks: true }))`.

Both examples below run on the exact same input (`"a\nb"`):

```ts
import { tinyMarkdown, brs } from 'tinymkdown';

const withDefaults = tinyMarkdown(brs);
withDefaults('a\nb').html();
// <p>a\nb</p>

withDefaults('a  \nb').html();
// <p>a<br>\nb</p>

const withBreaks = tinyMarkdown(brs({ breaks: true }));
withBreaks('a\nb').html();
// <p>a<br>\nb</p>
```

Because `brs` handles both forms, you never have to remember whether a configurable plugin needs empty `()` parentheses just to get its defaults.

::: details Does plugin registration order matter?
Usually no. Every plugin registers rules with an explicit **phase priority** (for example, block code fences run before inline emphasis, and **Sentinel Stash** placeholders protect code spans from later regex passes). That means `tinyMarkdown(bold, headings)` and `tinyMarkdown(headings, bold)` produce the same output.

Order **does** matter in one case: when you register the *same* plugin ID twice (for example, to override a **Preset**'s default options). In that case, the **last plugin wins** — you'll see how that works on the next page.
:::

::: details How do zero-arg Factory Plugins work both ways?
TinyMarkdown treats any **Plugin** passed to `tinyMarkdown(...)` as either a plain rule array (like `headings`, `bold`, `italics`, `links`, `lists`) or a zero-argument factory function (like `brs`, `autolink`, `htmlWhitelist`, `safeOutput`). When `tinyMarkdown(...)` sees a function, it calls that function with no arguments to get its default plugin array — so `tinyMarkdown(brs)` and `tinyMarkdown(brs())` behave identically.
:::

Now that you can build a parser from scratch, see how to start from a curated bundle and tweak just one option: [Presets & Overriding Options](/learn/presets-and-options).
