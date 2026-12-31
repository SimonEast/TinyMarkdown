---
title: Embed Custom UI Components Without MDX
description: Render styled or interactive custom HTML elements inside Markdown using markdownInHtml, htmlWhitelist, and native Web Components — with zero eval and strict CSP compatibility.
---

# Embed Custom UI Components Without MDX

Render interactive or styled custom UI components inside Markdown using `markdownInHtml`, `htmlWhitelist`, and native Web Components (Custom Elements) — with zero `eval` and strict CSP (Content Security Policy) compatibility.

Full MDX (a format that mixes Markdown with JSX component syntax) shines at build time when you control every file, because it compiles JavaScript expressions (`{expr}`) and ESM imports directly into components. In the browser, though, evaluating arbitrary expressions via `new Function` breaks strict Content Security Policies, opens XSS risk on untrusted input, and adds substantial bundle weight (see the [Sizes & Parity panel](https://simoneast.github.io/TinyMarkdown/#stats) for TinyMarkdown's build sizes). Pairing allowlisted custom elements with `markdownInHtml` and `htmlWhitelist` gives you structured UI blocks without executing code from Markdown.

## Prerequisites

- **Node.js `>= 18`** or a bundler with `tinymkdown` installed (`npm install tinymkdown`).
- Familiarity with plugin composition and default escaping: [Core Engine & Modular Plugins](/learn/core-and-plugins) and [Security & Threat Models](/learn/security).

## 1. Pair `markdownInHtml` with `htmlWhitelist`

The two **Factory Plugins** cover complementary jobs:

- **`markdownInHtml()`** handles *container* elements that wrap inner Markdown (block or inline). An opening tag must carry `markdown="1"`, `markdown="block"`, or `markdown="span"` so regular HTML stays untouched.
- **`htmlWhitelist()`** handles *self-closing* or plain inline/block elements that don't parse inner Markdown, such as `<my-badge label="Beta" tone="info" />`.

Pass explicit tag and attribute allowlists to both plugins:

```ts
import { tinyMarkdown, markdownInHtml, htmlWhitelist, bold, lists } from 'tinymkdown';

const renderComponents = tinyMarkdown(
  markdownInHtml({
    allowedTags: ['my-callout', 'my-card'],
    allowedAttributes: ['type', 'title', 'open', 'data-*'],
  }),
  htmlWhitelist({
    tags: ['my-badge'],
    tagAttributes: { 'my-badge': ['label', 'tone'] },
  }),
  bold,
  lists,
);

const input = `<my-callout markdown="1" type="warn" onclick="alert(1)">
**Heads up:**

- Check your allowlist
- Keep attributes plain strings
</my-callout>

Inline status: <my-badge label="Beta" tone="info" onclick="alert(1)" />

Unlisted tag: <unknown-widget>raw</unknown-widget>`;

const html = renderComponents(input).html();
```

Exact HTML produced by `renderComponents(input).html()`:

```html
<my-callout type="warn">
<p><strong>Heads up:</strong></p>
<ul>
<li>Check your allowlist</li>
<li>Keep attributes plain strings</li>
</ul>
</my-callout>
<p>Inline status: <my-badge label="Beta" tone="info" /></p>
<p>Unlisted tag: &lt;unknown-widget&gt;raw&lt;/unknown-widget&gt;</p>
```

Both `onclick="alert(1)"` handlers disappear, the `markdown="1"` trigger attribute is stripped from the emitted HTML, and `<unknown-widget>` is escaped as literal text.

Try editing the allowlisted tags, attributes, or Markdown inside this live example — unlisted tags and `on*` handlers are neutralized immediately:

<LiveMarkdownExample
  title="Allowlisted custom elements (Safe Mode)"
  :modules="['markdownInHtml', 'htmlWhitelist', 'bold', 'lists']"
  :module-options="{
    markdownInHtml: {
      allowedTags: ['my-callout', 'my-card'],
      allowedAttributes: ['type', 'title', 'open', 'data-*'],
    },
    htmlWhitelist: {
      tags: ['my-badge'],
      tagAttributes: { 'my-badge': ['label', 'tone'] },
    },
  }"
  :markdown="`<my-callout markdown=&quot;1&quot; type=&quot;warn&quot; onclick=&quot;alert(1)&quot;>\n**Heads up:**\n\n- Check your allowlist\n- Keep attributes plain strings\n</my-callout>\n\nInline status: <my-badge label=&quot;Beta&quot; tone=&quot;info&quot; />\n\nUnlisted tag: <unknown-widget>raw</unknown-widget>`"
/>

## 2. Register a matching Web Component

Because emitted attributes are plain HTML strings, behavior and styling live entirely inside your pre-registered Custom Element class — compatible with strict `script-src 'self'` policies:

```ts
class MyCallout extends HTMLElement {
  connectedCallback() {
    const tone = this.getAttribute('type') ?? 'info';
    this.setAttribute('role', 'note');
    this.dataset.tone = tone;
  }
}

if (!customElements.get('my-callout')) {
  customElements.define('my-callout', MyCallout);
}
```

Any framework that supports Custom Elements (vanilla JS, Lit, Shoelace, Vue, React 19+) picks up the rendered markup without compiling Markdown into JavaScript.

## 3. Choose `markdown="1"` vs `markdown="span"`

Use `markdown="1"` (or its alias `markdown="block"`) for block containers that should wrap inner paragraphs, lists, or headings. Use `markdown="span"` when you want inline Markdown parsed without a `<p>` wrapper:

```ts
import { tinyMarkdown, markdownInHtml, bold } from 'tinymkdown';

const renderInline = tinyMarkdown(markdownInHtml(), bold);
renderInline('<span class="badge" markdown="span">**Beta**</span>').html();
// '<span class="badge"><strong>Beta</strong></span>'
```

## Edge cases & security gotchas

::: warning Default `id` and `class` differences
`markdownInHtml()` permits `id`, `class`, `title`, `dir`, `lang`, `role`, `open`, `aria-*`, and `data-*` by default so layout wrappers work out of the box. `htmlWhitelist()` excludes `id` and `class` by default to prevent DOM clobbering (where user-chosen `id` attributes overwrite built-in browser globals like `window.location`) and host-CSS collisions.
:::

- **Narrow `allowedAttributes` for untrusted input:** Pass an explicit list without `id` or `class` when rendering user-submitted Markdown:

  ```ts
  const strictDiv = tinyMarkdown(
    markdownInHtml({
      allowedTags: ['div'],
      allowedAttributes: ['data-tone'],
    }),
    bold,
  );

  strictDiv('<div id="hero" class="nav" data-tone="warn" markdown="1">\n**Note**\n</div>').html();
  // '<div data-tone="warn">\n<p><strong>Note</strong></p>\n</div>'
  ```

- **Hard-blocked tags and attributes stay blocked:** Even if you list them in `allowedTags` or `allowedAttributes`, `markdownInHtml()` always blocks dangerous tags (`script`, `iframe`, `object`, `embed`, `style`, `svg`, `math`, `frame`, `frameset`, `applet`, `base`, `link`, `meta`) and strips `on*` handlers, `style`, `srcdoc`, and `markdown`.
- **Opted-in URL attributes are validated:** If you add `<a>` and `href` (or `src`, `poster`, `cite`, `srcset`, `ping`) to `markdownInHtml`, TinyMarkdown decodes URL entities and validates every URL with `isSafeUrl()`, and enforces `rel="noopener"` on `target="_blank"` anchors:

  ```ts
  const linkContainer = tinyMarkdown(
    markdownInHtml({
      allowedTags: ['a'],
      allowedAttributes: ['href', 'target'],
    }),
    bold,
  );

  linkContainer('<a href="javascript:alert(1)" markdown="span">**Click**</a>').html();
  // '<a><strong>Click</strong></a>'

  linkContainer('<a href="https://example.com" target="_blank" markdown="span">**Docs**</a>').html();
  // '<a href="https://example.com" target="_blank" rel="noopener"><strong>Docs</strong></a>'
  ```

- **Formatting constraints:** `markdownInHtml()` ignores `markdown="0"`, self-closing tags (`<div markdown="1" />`), and opening tags split across multiple lines. Keep opening tags on a single line.

Next: if you need custom server-side HTML transforms after rendering, continue to [Node.js, SSR & Edge Workers (with `rehype`)](/guides/node-ssr-and-rehype).
