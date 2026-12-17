# TinyMarkdown Recipes

Practical patterns for extending TinyMarkdown with zero extra library weight (`+0 bytes` to TinyMarkdown itself).

---

## 1. Using `rehype` / `hast` Plugins via `RenderHook`

TinyMarkdown does not ship an AST adapter for `remark`, `markdown-it`, or `marked` — keeping the core at `912 bytes` relies on a flat block stream and string-based inline transforms rather than a nested inline AST.

If you already use `unified`/`rehype` (for example in Node, Astro, or Next.js) and want to run synchronous `rehype` HTML transforms over TinyMarkdown's output, attach a Phase-6b `RenderHook`:

```ts
import { tinyMarkdown, gfmSafePreset, type RenderHook } from 'tinymarkdown';
import { rehype } from 'rehype';
import rehypeExternalLinks from 'rehype-external-links';

const rehypeHook: RenderHook = {
  phase: 'render',
  priority: 100,
  transform: (html) =>
    String(
      rehype()
        .data('settings', { fragment: true })
        .use(rehypeExternalLinks, { rel: ['noopener', 'noreferrer'] })
        .processSync(html)
    ),
};

const md = tinyMarkdown(gfmSafePreset, rehypeHook);
const html = md('Visit [example](https://example.com).').html();
```

### Caveats & Security Notes
- **Synchronous plugins only:** TinyMarkdown's `.html()` render pipeline is synchronous, so async `rehype` plugins (such as `rehype-shiki` or `rehype-mermaid`) must be run in an async post-processing step *after* `md(input).html()` returns.
- **Post-sanitization boundary:** `RenderHook` runs *after* TinyMarkdown's Phase-4 HTML escaping and `unstash()`. Only wire trusted `rehype` plugins, or follow them with `rehype-sanitize` if a plugin injects raw HTML or modifies URLs.

---

## 2. Custom Components / Web Components (Safe Alternative to Client-Side MDX)

Full MDX compiles executable JavaScript expressions (`{expr}`) and ESM `import`/`export` statements — a great build-time tool, but heavy (`~129 KB` gzipped) and risky on the client (`new Function` breaks strict Content Security Policies and creates XSS exposure on untrusted input).

For interactive or styled components in the browser, pair TinyMarkdown's `markdownInHtml` and `htmlWhitelist` modules with native **Web Components** (Custom Elements like Lit, Shoelace, or vanilla `customElements.define()`):

```ts
import { tinyMarkdown, markdownInHtml, htmlWhitelist, bold, lists } from 'tinymarkdown';

const md = tinyMarkdown(
  // Allow Markdown-bearing custom element containers (requires `markdown="1"`)
  markdownInHtml({
    allowedTags: ['my-callout', 'my-card'],
    allowedAttributes: ['type', 'title', 'open', 'data-*'],
  }),
  // Allow self-closing inline custom elements
  htmlWhitelist({
    tags: ['my-badge'],
    tagAttributes: { 'my-badge': ['label', 'tone'] },
  }),
  bold,
  lists
);

const html = md(`
<my-callout markdown="1" type="warn">
**Heads up:**

- Item 1
- Item 2
</my-callout>

Inline status: <my-badge label="New" tone="info" />
`).html();
```

### Caveats & Security Notes
- **Explicit allowlists:** Both `markdownInHtml` and `htmlWhitelist` strip unlisted tags, unlisted attributes, event handlers (`on*`), and unsafe URL protocols (`javascript:`, `data:`, etc.) — unregistered tags are safely escaped as literal text.
- **Zero `eval` / strict CSP safe:** Because attributes are plain HTML strings and component behavior lives in your pre-registered Custom Element class, this pattern works under strict `script-src 'self'` Content Security Policies.
- **Container opt-in:** `markdownInHtml` requires the `markdown="1"` (or `markdown="block"` / `markdown="span"`) attribute on opening container tags so regular HTML tags remain unaffected.
