---
title: "CommonMark Parity: Modular vs. Spec Mode"
description: Compare TinyMarkdown's modular commonmark preset with the composable commonmarkSpec() plugin across the CommonMark 0.31.2 conformance ladder.
---

# CommonMark Parity: Modular vs. Spec Mode

Most chat apps and blogs don't need every rare edge case of the **CommonMark 0.31.2** specification (the standard rulebook for how Markdown should behave) — like tabs that expand mid-list or 17 levels of nested emphasis. Paying for those rules on a simple comment box adds extra download size for little gain.

When you *do* import Markdown written by other tools (or want predictable results on tricky nested lists and links), TinyMarkdown gives you a clear step-by-step ladder from lightweight defaults up to **100.0% CommonMark 0.31.2 parity**.

::: tip Which should I pick: `commonmark` preset vs. `commonmarkSpec()`?
- **Pick `commonmark` (preset)** when you want tree-shakable, modular rules on **trusted** content and don't need every rare spec edge case. *(Note: it includes `htmlUnrestricted`, so don't use it on untrusted user input.)*
- **Pick `commonmarkSpec()`** when you want near-100% spec compatibility, **Safe Mode** by default, or the ability to compose strict CommonMark parsing with extensions like `tables`, `taskLists`, or `safeOutput()`.
:::

## The CommonMark 0.31.2 parity ladder

Every profile below is measured against all **652 official CommonMark 0.31.2 spec examples**:

| Configuration | Pass rate | Safe for untrusted input? | What changes |
| :--- | :--- | :--- | :--- |
| `standard` | **455 / 652** (`69.8%`) | Yes | Everyday formatting without HTML blocks, indented code, or exact tab-width expansion |
| `commonmark` *(preset)* | **610 / 652** (`93.6%`) | No (`htmlUnrestricted`) | Modular CommonMark rules without the HTML5 entity table |
| `commonmark` + `htmlEntities` | **622 / 652** (`95.4%`) | No (`htmlUnrestricted`) | Modular tree-shakable rules plus full HTML5 named and numeric entities |
| `commonmarkSpec()` + `htmlEntities` *(default safe)* | **646 / 652** (`99.1%`) | **Yes** | Full CommonMark structure, with raw HTML escaped and unsafe URL / fence-language gates active |
| `commonmarkSpec({ allowRawHtml: true, allowAnyScheme: true, allowEntityInfoString: true })` + `htmlEntities` | **652 / 652** (`100.0%`) | **No** (trusted input only) | Enables the remaining 6 spec tests that require raw HTML, unrestricted URL protocols (such as `javascript:` or `irc://`), or decoded HTML entities in the language label after ```` ``` ```` ("info strings") |

Notice why the **646 / 652 (`99.1%`)** step exists: the 6 tests that don't pass in safe mode aren't parser bugs. They are intentional XSS gates blocking raw HTML blocks, unrestricted URL schemes (`javascript:`, `irc://`), and HTML entities inside fenced code language labels (info strings).

## Composing `commonmarkSpec()` with extensions

Unlike monolithic spec parsers that return a locked HTML string, `commonmarkSpec()` (a compact opt-in module — see the [live showcase Sizes & Parity panel](https://simoneast.github.io/TinyMarkdown/#stats)) emits real **IR Tuples**. That means you can stack TinyMarkdown extensions (`tables`, `taskLists`, `frontmatter`, `headingIds`, `alerts`, `math`, and `safeOutput`) right on top of it:

```ts
import { tinyMarkdown, commonmarkSpec, htmlEntities, tables } from 'tinymkdown';

const render = tinyMarkdown(commonmarkSpec(), htmlEntities, tables);

render('[outer [inner](https://b.example)](https://a.example)').html();
// <p>[outer <a href="https://b.example">inner</a>](https://a.example)</p>

render('| A | B |\n| - | - |\n| 1 | 2 |').html();
// <table>
// <thead>
// <tr>
// <th>A</th>
// <th>B</th>
// </tr>
// </thead>
// <tbody>
// <tr>
// <td>1</td>
// <td>2</td>
// </tr>
// </tbody>
// </table>
```

And if you compare safe default `commonmarkSpec()` with `allowRawHtml: true` on the same raw HTML block:

```ts
import { tinyMarkdown, commonmarkSpec, htmlEntities } from 'tinymkdown';

const safeParser = tinyMarkdown(commonmarkSpec(), htmlEntities);
const trustedParser = tinyMarkdown(commonmarkSpec({ allowRawHtml: true }), htmlEntities);

safeParser('<div>hi</div>').html();
// <p>&lt;div&gt;hi&lt;/div&gt;</p>

trustedParser('<div>hi</div>').html();
// <div>hi</div>
```

::: warning Don't pair `commonmarkSpec()` with redundant core syntax plugins
`commonmarkSpec()` already handles headings, lists, blockquotes, code blocks, links, images, emphasis, horizontal rules, line breaks, autolinks, and raw HTML gating. If you pass it alongside core plugins like `bold`, `links`, `headings`, or presets that contain them (`standard`, `gfm`), TinyMarkdown logs a one-time `console.warn` so you catch the duplicate work immediately.

Stick to extensions (`tables`, `taskLists`, `frontmatter`, `headingIds`, `toc`, `footnotes`, `safeOutput`) and entity decoding (`htmlEntities` or `htmlEntitiesLite`).
:::

## Try `commonmarkSpec()` live

Edit the Markdown below to test nested links (where CommonMark keeps only the inner link active), raw HTML escaping, and compact ("tight") vs. spaced ("loose") lists under safe default `commonmarkSpec()`:

<LiveMarkdownExample
  title="commonmarkSpec() safe default"
  :modules="['commonmarkSpec']"
  :markdown="'[outer [inner](https://b.example)](https://a.example)\n\n<div>raw HTML is escaped</div>\n\n- one\n- two\n\n  continuation paragraph'"
/>

::: details Why isn't `htmlEntities` bundled inside `commonmarkSpec()`?
Full HTML5 named entity decoding adds several KB gzipped by itself. Keeping `htmlEntities` separate lets you skip that table when you don't need it, or swap in `htmlEntitiesLite` (around 1 KB gzipped) for numeric references and 80 common entities. See the [live showcase Sizes & Parity panel](https://simoneast.github.io/TinyMarkdown/#stats) for exact build-time measurements.
:::

Next: see when you need `htmlEntities` vs. `htmlEntitiesLite`, and how escaping and bundle size behave, in [HTML Entities: When You Need Them & Trade-Offs](/learn/html-entities).
