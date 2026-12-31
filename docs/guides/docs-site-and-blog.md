---
title: Build a Docs Site or Blog (GFM & VitePress Extensions)
description: Parse technical docs and blog posts with frontmatter, tables, task lists, heading anchors, table of contents, callout alerts, footnotes, and tabbed code groups.
---

# Build a Docs Site or Blog (GFM & VitePress Extensions)

Parse technical documentation and blog posts with **frontmatter** (metadata blocks at the very top of a file in YAML or TOML format), tables, task lists, heading anchors, generated tables of contents, callout alerts, footnotes, and zero-JS tabbed code groups.

## Prerequisites

- **Node.js `>= 18`** or a bundler with `tinymkdown` installed (`npm install tinymkdown`).
- Background on preset trust boundaries and HTML entities: [Presets & Overriding Options](/learn/presets-and-options), [HTML Entities](/learn/html-entities), and [Security & Threat Models](/learn/security).

## 1. Choose `gfmSafe` vs `vitepress`

Pick your starting preset based on who writes the Markdown:

- **`gfmSafe`** — Use for contributor PRs, public wikis, or community blog posts. It enables common formatting tags (`<kbd>`, `<details>`, `<sub>`, `<sup>`) via `htmlWhitelist()` while escaping `<script>`, `<iframe>`, and `on*` handlers.
- **`vitepress`** — Use only for trusted, author-controlled documentation stored in your repository. It enables `htmlUnrestricted` alongside `frontmatter()`, `footnotes`, `emojis()`, `headingIds({ anchor: { position: 'after' } })`, `toc()`, `containers()`, `alerts()`, `attrs()`, `codeAnnotations()`, `codeGroups()`, and `safeOutput({ targetBlank: true, noreferrer: true })`.

```ts
import { gfmSafe, vitepress } from 'tinymkdown/presets';

gfmSafe('<script>alert(1)</script>').html();
// '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>'

vitepress('<div class="note">hi</div>').html();
// '<div class="note">hi</div>'
```

## 2. Capture frontmatter metadata and generate a TOC

`frontmatter()` strips leading YAML (`---`) or TOML (`+++`) blocks before other block parsers run and hands the raw text to your `onFrontmatter(raw, format)` callback (TinyMarkdown doesn't bundle a YAML or TOML parser).

`headingIds()` assigns unique URL-safe `id` attributes and optional permalink anchors, and `toc()` replaces standalone `[[toc]]` or `[TOC]` lines with a nested `<nav class="table-of-contents">` matching those exact IDs:

```ts
import {
  tinyMarkdown,
  frontmatter,
  headings,
  headingIds,
  toc,
  blockquotes,
  alerts,
  codeGroups,
  codeBlocks,
  footnotes,
} from 'tinymkdown';

let meta = '';
let metaFormat: 'yaml' | 'toml' = 'yaml';

const renderArticle = tinyMarkdown(
  frontmatter({
    onFrontmatter: (raw, format) => {
      meta = raw;
      metaFormat = format;
    },
  }),
  headings,
  headingIds({ anchor: { position: 'after' } }),
  toc({ minLevel: 2, maxLevel: 3 }),
  blockquotes,
  alerts(),
  codeGroups(),
  codeBlocks,
  footnotes,
);

const html = renderArticle(
  '---\ntitle: Release Notes\n---\n\n[[toc]]\n\n## Overview\n\n### Details\n\n> [!TIP] Quick setup\n> Run the installer.\n\n## Overview\n\nSee the note[^1].\n\n[^1]: Zero runtime dependencies.',
).html();
// meta       === 'title: Release Notes'
// metaFormat === 'yaml'
```

Exact output produced by `renderArticle(...)`:

```html
<nav class="table-of-contents">
<ul>
<li><a href="#overview">Overview</a>
<ul>
<li><a href="#details">Details</a></li>
</ul>
</li>
<li><a href="#overview-1">Overview</a></li>
</ul>
</nav>
<h2 id="overview">Overview <a class="header-anchor" href="#overview" aria-hidden="true">#</a></h2>
<h3 id="details">Details <a class="header-anchor" href="#details" aria-hidden="true">#</a></h3>
<div class="markdown-alert markdown-alert-tip">
<p class="markdown-alert-title">Quick setup</p>
<p>Run the installer.</p>
</div>
<h2 id="overview-1">Overview <a class="header-anchor" href="#overview-1" aria-hidden="true">#</a></h2>
<p>See the note<sup id="fnref-1"><a href="#fn-1" class="footnote-ref">1</a></sup>.</p>
<section class="footnotes">
<hr>
<ol>
<li id="fn-1">Zero runtime dependencies. <a href="#fnref-1" class="footnote-backref">↩</a></li>
</ol>
</section>
```

The second `## Overview` heading automatically becomes `id="overview-1"`, and the TOC link updates to match.

## 3. Add tabbed code groups and callout containers

For multi-package-manager install snippets or collapsible notes, compose `codeGroups()` (`::: code-group`) and `containers()` (`::: tip`, `::: info`, `::: warning`, `::: danger`, `::: details`, `::: raw`):

- `codeGroups()` outputs accessible, zero-JS CSS radio-button tabs (`<div class="vp-code-group">`). Pass `{ idPrefix: 'doc-cg-' }` to isolate radio `id` and `name` attributes when rendering multiple articles on one page.
- `alerts()` handles GitHub-style `> [!NOTE]`, `> [!TIP]`, `> [!IMPORTANT]`, `> [!WARNING]`, and `> [!CAUTION]` blockquotes (requires `blockquotes`).
- `containers()` handles VitePress-style `::: tip Custom title ... :::` blocks and `{open}` on `::: details`.

If you want `gfmSafe` security plus selected VitePress extensions, compose them directly instead of starting from `vitepress`:

```ts
import { tinyMarkdown, frontmatter, headingIds, toc, alerts, containers, codeGroups, footnotes } from 'tinymkdown';
import { gfmSafe } from 'tinymkdown/presets';

const safeDocs = tinyMarkdown(
  gfmSafe,
  frontmatter(),
  headingIds({ prefix: 'doc-', prefixExistingIds: true, anchor: true }),
  toc(),
  alerts(),
  containers(),
  codeGroups({ idPrefix: 'doc-cg-' }),
  footnotes,
);
```

## Try it live

Explore tables, task lists, GitHub-style callout alerts, and footnotes together in **Safe Mode**:

<LiveMarkdownExample
  title="Technical article with tables, task lists, alerts, and footnotes"
  preset="gfmSafe"
  :modules="['alerts', 'footnotes']"
  :markdown="'## Release checklist\n\n- [x] Verify bundle budgets\n- [ ] Publish release notes\n\n| Package | Runtime deps |\n| --- | --- |\n| `tinymkdown` | `0` |\n\n> [!TIP] Zero-JS callouts\n> Style `.markdown-alert` classes with your CSS.\n\nSee the footnote for details[^1].\n\n[^1]: Footnotes number automatically by order of appearance.'"
/>

## Edge cases & gotchas

- **Keep raw HTML trust boundaries clear:** `vitepress` includes `htmlUnrestricted`. Never pass community PRs or user-submitted blog comments through `vitepress` — compose `gfmSafe` with the specific extension plugins you want instead.
- **Duplicate slugs & `prefixExistingIds`:** Repeated headings get `-1`, `-2` suffixes automatically. When user-authored IDs or `{#custom}` attributes are enabled, pass `headingIds({ prefix: 'doc-', prefixExistingIds: true })` so existing IDs like `#location` or `#__proto__` are also prefixed against DOM clobbering (where HTML `id` attributes overwrite built-in browser globals).
- **Choosing `htmlEntitiesLite` vs `htmlEntities`:** Neither `gfmSafe` nor `vitepress` bundles the HTML5 named entity table. Add `htmlEntitiesLite` (around 1 KB gzipped) for common publishing entities (`&nbsp;`, `&mdash;`, `&copy;`, `&rsquo;`, numeric references), or `htmlEntities` (several KB gzipped) only when your articles require full HTML5 named-entity coverage. See the [live showcase Sizes & Parity page](https://simoneast.github.io/TinyMarkdown/#stats) for exact build-time measurements.
- **Empty `frontmatter` blocks and horizontal-rule banners:** Leading `---` blocks are only stripped when empty/comment-only or containing at least one top-level `key:` line (or `key =` / `[table]` for TOML `+++`), so a banner like `---\nWelcome\n---` renders safely as horizontal rules and prose.

::: tip Next steps
- Compare all 7 presets and how option overrides work in [Presets & Overriding Options](/learn/presets-and-options).
- Check when entity decoding pays for itself in [HTML Entities](/learn/html-entities).
:::
