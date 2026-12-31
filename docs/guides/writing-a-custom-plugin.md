---
title: Write a Custom Plugin
description: Build tree-shakable, XSS-safe TinyMarkdown plugins using BlockHook, InlineHook, RenderHook, and dual-callable factory plugins with id-based option overrides.
---

# Write a Custom Plugin

Build a tree-shakable, XSS-safe custom **Plugin** using TinyMarkdown's 6-phase pipeline — covering block hooks, inline hooks, render hooks, and dual-callable **Factory Plugins** with `id`-based deduplication.

A TinyMarkdown **Plugin** is just an array of hook objects (`Plugin = Hook[]`). Because the **Core Engine** runs a fixed pipeline with no global registry, custom plugins tree-shake cleanly and compose in any order alongside built-in modules and **Presets**.

## Prerequisites

- **Node.js `>= 18`** or a bundler with `tinymkdown` installed (`npm install tinymkdown`).
- Mental model of the 6 phases and sentinel protection: [6-Phase Pipeline & IR](/learn/pipeline-and-ir) and [Security & Threat Models](/learn/security).

## 1. Know the three hook types

Every hook declares a `phase` (`'block'`, `'inline'`, or `'render'`), a numeric `priority` (lower runs first), an optional `id` for deduplication, and a `transform` function:

```ts
export type IRTuple = [
  tag: string,
  content?: string | undefined,
  attributes?: Record<string, string | number | boolean> | undefined,
  raw?: boolean,
];

export interface BlockHook {
  id?: string | symbol;
  phase: 'block';
  priority: number;
  transform: (blocks: IRTuple[], context: ParseContext) => IRTuple[];
}

export interface InlineHook {
  id?: string | symbol;
  phase: 'inline';
  priority: number;
  transform: (text: string, context: ParseContext) => string;
}

export interface RenderHook {
  id?: string | symbol;
  phase: 'render';
  priority: number;
  transform: (html: string, context: ParseContext) => string;
}
```

Choose the narrowest phase that fits your syntax:

- **`block` (Phase 2):** Reshape **IR Tuples** (for example, turning a paragraph into a custom container or callout).
- **`inline` (Phases 3 & 5):** Transform text inside leaf blocks. Priorities `< 50` run in Phase 3 (before Phase 4 `escapeHtml()`); priorities `>= 50` run in Phase 5 (after escaping).
- **`render` (Phase 6):** Post-process the final HTML string (see [Node.js, SSR & Edge Workers](/guides/node-ssr-and-rehype)).

## 2. Write a Block Hook over **IR Tuples**

This block plugin converts paragraphs starting with `NOTE: ` into `<div class="note-box">...</div>` while leaving inner Markdown (like `**backups**`) ready for inline formatting:

```ts
import { tinyMarkdown, bold, type Plugin } from 'tinymkdown';

const noteBlock: Plugin = [
  {
    id: 'note-block',
    phase: 'block',
    priority: 50,
    transform: (blocks) =>
      blocks.map((block) => {
        const [tag, content] = block;
        if (tag === 'p' && typeof content === 'string' && content.startsWith('NOTE: ')) {
          return ['div', content.slice(6), { class: 'note-box' }];
        }
        return block;
      }),
  },
];

const render = tinyMarkdown(bold, noteBlock);
render('NOTE: Remember **backups** before upgrading.\n\nRegular paragraph.').html();
```

Exact HTML output:

```html
<div class="note-box">Remember <strong>backups</strong> before upgrading.</div>
<p>Regular paragraph.</p>
```

Because `raw` (the 4th tuple element) is left `undefined`, TinyMarkdown still escapes raw HTML inside the note and processes `bold` normally.

## 3. Build a dual-callable **Factory Plugin** with `id` overrides

For configurable syntax, export a function that accepts an optional `options` object and returns a `Plugin` array. When callers pass the function *without* parentheses (`tinyMarkdown(mentions)`), TinyMarkdown calls it with zero arguments automatically.

Here's a safe `@mention` inline plugin modeled after built-in **Factory Plugins** like `brs` and `autolink`:

```ts
import { tinyMarkdown, inlineCode, bold, isSafeUrl, escapeAttr, type Plugin } from 'tinymkdown';

export interface MentionsOptions {
  basePath?: string;
  className?: string;
}

/** Returns true when index is preceded by an odd number of backslashes. */
const isEscaped = (text: string, index: number): boolean => {
  let count = 0;
  for (let i = index - 1; i >= 0 && text[i] === '\\'; i--) count++;
  return count % 2 === 1;
};

/**
 * Matches either an existing HTML tag (left untouched) or an @username at the start
 * of text or after whitespace, `(`, or `>`.
 * The two choices never match the same characters, so scanning stays fast even on long input.
 */
const MENTION_REGEX = /(<[^<>]+>)|(?<=^|[\s(>])@([a-zA-Z0-9_-]+)/g;

export function mentions(options: MentionsOptions = {}): Plugin {
  const basePath = options.basePath ?? '/users/';
  const className = options.className ?? 'mention';
  const safeBase = isSafeUrl(basePath) ? basePath : '/users/';

  return [
    {
      id: 'mentions',
      phase: 'inline',
      priority: 70, // Phase 5: runs after Phase 4 escaping, links, and bold
      transform: (text) =>
        text.replace(MENTION_REGEX, (match, tag: string | undefined, username: string, offset: number) => {
          if (tag) return tag;
          if (isEscaped(text, offset)) return match;
          const href = `${safeBase}${encodeURIComponent(username)}`;
          return `<a class="${escapeAttr(className)}" href="${escapeAttr(href)}">@${username}</a>`;
        }),
    },
  ];
}

const renderDefault = tinyMarkdown(inlineCode, bold, mentions);
renderDefault('Thanks @alice, **@bob**, and `@not-a-mention`. Email: dev@example.com').html();
// '<p>Thanks <a class="mention" href="/users/alice">@alice</a>, <strong><a class="mention" href="/users/bob">@bob</a></strong>, and <code>@not-a-mention</code>. Email: dev@example.com</p>'

const renderTeam = tinyMarkdown(
  inlineCode,
  mentions,
  mentions({ basePath: '/team/', className: 'team-mention' }),
);
renderTeam('Ping @carol and \\@dave').html();
// '<p>Ping <a class="team-mention" href="/team/carol">@carol</a> and @dave</p>'
```

Notice how stamping the shared `id: 'mentions'` makes the second `mentions({ ... })` call cleanly replace the first ("last plugin wins"), so `@carol` links to `/team/carol` with `class="team-mention"`. Meanwhile, inline code stays protected by Phase-3 **Sentinel Stashes**, email addresses stay plain text, and `\@dave` stays unlinked.

## Edge cases & safety rules

::: warning Never emit unescaped user text after Phase 4
If your plugin runs in Phase 3 (`priority < 50`) and emits trusted HTML tags, pass that HTML to `context.stash(html)` so Phase 4 skips it. If your plugin runs in Phase 5 or Phase 6 and inserts user-provided strings into attributes or text, escape them with `escapeAttr()` or `escapeHtml()`.
:::

- **Wrap single hooks in an array:** Always return `Hook[]` (`Plugin`) — bare single hook objects aren't accepted by `tinyMarkdown(...)`.
- **Never match `\u001A` sentinels inside Phase-3 regexes:** TinyMarkdown wraps stashed code, escapes, and allowed HTML inside `\u001A<id>\u001A`. Exclude `\u001A` from broad character classes in Phase-3 scanners so you don't corrupt protected tokens.
- **Check backslash escapes before matching delimiters:** On Phase-3 plugins, check `isEscaped(text, offset)` before consuming a delimiter so users can escape your syntax with `\`. (On Phase-5 plugins like `mentions` above, TinyMarkdown's backslash-escape hook runs in Phase 3 for ASCII punctuation; keeping `isEscaped` as a guard handles cases where no punctuation escaper is loaded.)
- **Validate URLs and unstash first:** Whenever a plugin emits `href` or `src` from user input, call `context.unstash?.(rawUrl)` first (if it could contain a sentinel), verify `isSafeUrl(url)`, and finish with `escapeAttr(url)`.
- **Keep regexes fast on long input:** Avoid nested quantifiers (`(a+)+`) or overlapping alternatives that make the regex engine retry many paths (ReDoS). Follow built-in modules like [`mark`](/reference/modules-extensions#mark) by keeping each choice separate — `<[^<>]+>` skips existing HTML tags cleanly without matching plain text.

Next: bringing an existing project over from another parser? Read [Migrate from `marked`, `markdown-it`, or TinyMarkdown v1](/guides/migrating-to-tinymarkdown).
