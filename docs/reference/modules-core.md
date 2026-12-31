---
title: Core Syntax & Security Modules
description: Hand-written reference for standard block, inline, HTML, entity, and output-hardening plugins exported from tinymkdown.
outline: [2, 3]
---

# Core Syntax & Security Modules

Standard block, inline, HTML, and security **Plugins** exported from `tinymkdown`. For exact build-time sizes, see the [live showcase Sizes & Parity panel](https://simoneast.github.io/TinyMarkdown/#stats).

## Block Modules

### `headings`

Parses ATX (`#`–`######`) and Setext (`===` / `---`) headings into `<h1>`–`<h6>`.

- **Signature:** `const headings: Plugin`
- **Options:** None.
- **Presets:** All 7 presets.
- **Supported syntax:** 0–3 leading spaces, optional closing `#` sequence, empty ATX headings (`##`), and multi-line Setext headings.
- **Not supported:** Automatic `id` slugs and `#` permalink anchors (use [`headingIds`](/reference/modules-extensions#headingids)); standalone `---` rules (use [`hr`](#hr)); manual `{#custom-id}` attributes (use [`attrs`](/reference/modules-extensions#attrs)).
- **Learn more:** [Core Engine & Modular Plugins](/learn/core-and-plugins).

### `codeBlocks`

Parses fenced code blocks (```` ``` ```` and `~~~`, 3+ fence characters) into `<pre><code>...</code></pre>` with optional `class="language-*"`.

- **Signature:** `const codeBlocks: Plugin`
- **Options:** None.
- **Presets:** `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `vitepress`.
- **Supported syntax:** Backtick and tilde fences, longer closing fences, unclosed fences to EOF, fences nested in blockquotes, and HTML-escaped code bodies. Info-string language tokens truncate at `&` and strip disallowed characters.
- **Not supported:** 4-space indented code blocks (use [`indentedCodeBlocks`](#indentedcodeblocks)); inline backtick spans (use [`inlineCode`](#inlinecode)); line highlights and titles (use [`codeAnnotations`](/reference/modules-extensions#codeannotations)); syntax highlighting (use [`codeHighlight`](/reference/modules-extensions#codehighlight)).
- **Learn more:** [Syntax Highlighting & Math](/guides/syntax-highlighting-and-math), [Security & Threat Models](/learn/security).

### `indentedCodeBlocks`

Parses 4-space or tab-indented code blocks (CommonMark §4.4) into `<pre><code>...</code></pre>`.

- **Signature:** `const indentedCodeBlocks: Plugin`
- **Options:** None.
- **Presets:** `qa`, `gfmSafe`, `gfm`, `commonmark`, `vitepress`.
- **Supported syntax:** Leading 4-space or tab-indented blocks separated from paragraphs.
- **Not supported:** Fenced code blocks with language classes (use [`codeBlocks`](#codeblocks)). Runs after [`lists`](#lists) so indented list continuations are never treated as code blocks.
- **Learn more:** [CommonMark Parity](/learn/commonmark-parity).

### `blockquotes`

Parses `>`-prefixed lines into `<blockquote>...</blockquote>` with nesting and CommonMark §5.1 lazy continuation lines (continuation lines omitting the leading `>`).

- **Signature:** `const blockquotes: Plugin`
- **Options:** None.
- **Presets:** `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `vitepress`.
- **Supported syntax:** Arbitrarily nested `>` quotes and inner blocks (headings, lists, tables, fenced code blocks) parsed iteratively without recursion limits.
- **Not supported:** GitHub/Obsidian `> [!NOTE]` callout styling (pair with [`alerts`](/reference/modules-extensions#alerts)).
- **Learn more:** [Core Engine & Modular Plugins](/learn/core-and-plugins).

### `lists`

Parses unordered (`-`, `*`, `+`) and ordered (`1.`, `1)`) lists into `<ul>`, `<ol>`, and `<li>`.

- **Signature:** `const lists: Plugin`
- **Options:** None.
- **Presets:** `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `vitepress`.
- **Supported syntax:** Nested lists, custom `start="N"`, marker-change splitting, and tight vs. loose `<p>` wrapping (CommonMark §5.2–5.3).
- **Not supported:** Task-list checkboxes (`- [x]`; pair with [`taskLists`](/reference/modules-extensions#tasklists)); definition lists (`Term\n: Def`; use [`definitionLists`](/reference/modules-extensions#definitionlists)).
- **Learn more:** [CommonMark Parity](/learn/commonmark-parity).

### `hr`

Parses thematic breaks (`---`, `***`, `___`, with optional spaces or tabs) into `<hr>`.

- **Signature:** `const hr: Plugin`
- **Options:** None.
- **Presets:** `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `vitepress`.
- **Supported syntax:** 3 or more matching `-`, `*`, or `_` characters with 0–3 leading spaces.
- **Not supported:** Setext `<h2>` underlines (`Title\n---`; handled by [`headings`](#headings) at higher priority).
- **Learn more:** [Core Engine & Modular Plugins](/learn/core-and-plugins).

## Inline Modules

### `bold`

Lightweight regex parser converting `**text**` / `__text__` into `<strong>` and `***text***` / `___text___` into `<strong><em>`.

- **Signature:** `const bold: Plugin`
- **Options:** None.
- **Presets:** `basic`, `standard`, `qa`.
- **Supported syntax:** Space-flanked double and triple `*` / `_` delimiters, with intraword underscore suppression (`foo__bar__baz` stays literal).
- **Not supported:** Nested or Rule-of-3 CommonMark emphasis (use [`emphasis`](#emphasis) instead).
- **Learn more:** [Core Engine & Modular Plugins](/learn/core-and-plugins).

### `italics`

Lightweight regex parser converting `*text*` and `_text_` into `<em>text</em>`.

- **Signature:** `const italics: Plugin`
- **Options:** None.
- **Presets:** `basic`, `standard`, `qa`.
- **Supported syntax:** Space-flanked single `*` / `_` delimiters, with intraword underscore suppression (`foo_bar_baz` stays literal).
- **Not supported:** Nested or Rule-of-3 CommonMark emphasis (use [`emphasis`](#emphasis) instead).
- **Learn more:** [Core Engine & Modular Plugins](/learn/core-and-plugins).

### `emphasis`

Full CommonMark §6.2 linear-time delimiter-stack parser for `<em>` and `<strong>`. Drop-in replacement for [`bold`](#bold) + [`italics`](#italics).

- **Signature:** `const emphasis: Plugin`
- **Options:** None.
- **Presets:** `gfmSafe`, `gfm`, `commonmark`, `vitepress`.
- **Supported syntax:** Arbitrary nesting, CommonMark Rule of 3 (delimiter run-length matching rule for `*` and `_`), Unicode punctuation flanking, intraword `_` suppression, and HTML/link scope isolation.
- **Not supported:** Strikethrough `~~text~~` (use [`strikethrough`](/reference/modules-extensions#strikethrough)); highlight `==text==` (use [`mark`](/reference/modules-extensions#mark)). Do not combine with `bold` or `italics`.
- **Learn more:** [CommonMark Parity](/learn/commonmark-parity).

### `inlineCode`

Parses single- and multi-backtick code spans (`` `code` ``, ``` ``code with `tick` `` ```) into `<code>...</code>`.

- **Signature:** `const inlineCode: Plugin`
- **Options:** None.
- **Presets:** All 7 presets.
- **Supported syntax:** CommonMark §6.1 backtick matching, newline-to-space normalization, symmetric single-space stripping, and Phase-3 **Sentinel Stash** shielding.
- **Not supported:** Multi-line fenced or indented code blocks (use [`codeBlocks`](#codeblocks) or [`indentedCodeBlocks`](#indentedcodeblocks)).
- **Learn more:** [6-Phase Pipeline & IR](/learn/pipeline-and-ir).

### `links`

Parses inline links (`[text](url)` and `[text](url "title")`) into `<a href="...">text</a>` validated through [`isSafeUrl`](/reference/core#issafeurl).

- **Signature:** `const links: Plugin`
- **Options:** None.
- **Presets:** All 7 presets.
- **Supported syntax:** Angle-bracket destinations (`<url with spaces>`), balanced nested parentheses, and optional `"title"` / `'title'` / `(title)`.
- **Not supported:** Dangerous schemes (`javascript:`, `vbscript:`, `data:`, `file:`, protocol-relative `//`), which degrade to plain label text. Reference-style `[text][id]` links require [`referenceLinks`](#referencelinks); bare URLs require [`autolink`](#autolink).
- **Learn more:** [Security & Threat Models](/learn/security).

### `referenceLinks`

Parses CommonMark §4.7 / §6.5 reference links and images (`[text][id]`, `[id][]`, `[id]`, `![alt][id]`, `![id][]`, `![id]`).

- **Signature:** `const referenceLinks: Plugin`
- **Options:** None.
- **Presets:** `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `vitepress`.
- **Supported syntax:** `[id]: url "title"` definitions, case-insensitive whitespace-collapsed labels, first-definition-wins precedence, and [`isSafeUrl`](/reference/core#issafeurl) validation.
- **Not supported:** Inline `[text](url)` links (use [`links`](#links)); footnotes `[^id]` (use [`footnotes`](/reference/modules-extensions#footnotes)).
- **Learn more:** [CommonMark Parity](/learn/commonmark-parity).

### `autolink`

Converts angle-bracket autolinks (`<https://...>`) and optional bare URLs, email addresses, and common-TLD bare domains into `<a>` links. Dual-callable **Factory Plugin**.

```ts
function autolink(options?: AutolinkOptions): Plugin
```

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `bareUrls` | `boolean` | `true` | Links bare `http://` and `https://` URLs with trailing punctuation trimming. |
| `emails` | `boolean` | `false` | Links `<user@example.com>`, `mailto:` links, and (when `bareUrls: true`) bare emails. |
| `bareDomains` | `boolean` | `false` | Links bare domains with common TLDs (such as `www.example.com`). |

- **Presets:** `qa`, `gfmSafe`, `gfm`, `vitepress` (default options); `commonmark` (`{ emails: true, bareUrls: false }`).
- **Supported syntax:** Angle-bracket `http:`/`https:` autolinks (always on), plus options above.
- **Not supported:** Non-allowlisted schemes (`javascript:`, `data:`, `file:`, `irc:`), which are rejected for XSS safety.
- **Learn more:** [Presets & Overriding Options](/learn/presets-and-options), [Security & Threat Models](/learn/security).

### `images`

Parses inline images (`![alt](src)` and `![alt](src "title")`) into `<img src="..." alt="..." />`.

- **Signature:** `const images: Plugin`
- **Options:** None.
- **Presets:** `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `vitepress`.
- **Supported syntax:** Relative and allowlisted image URLs, plain-text `alt` extraction, and optional `"title"`.
- **Not supported:** Unsafe `src` schemes (degrade to plain alt text); reference-style `![alt][id]` images (use [`referenceLinks`](#referencelinks)); automatic `loading="lazy"` (pair with [`safeOutput`](#safeoutput)).
- **Learn more:** [Security & Threat Models](/learn/security).

### `brs`

Converts two trailing spaces or a trailing backslash before a newline into `<br>\n` (CommonMark §6.7–6.8). Dual-callable **Factory Plugin**.

```ts
function brs(options?: BrsOptions): Plugin
```

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `breaks` | `boolean` | `false` | Converts soft line breaks (single `\n`) into `<br>\n` without duplicating `<br>` on hard breaks. |

- **Presets:** `standard`, `qa`, `gfmSafe`, `gfm`, `commonmark`, `vitepress` (`breaks: false`).
- **Supported syntax:** Two+ trailing ASCII spaces, trailing `\`, leading/trailing paragraph space trimming, and optional soft-break conversion.
- **Not supported:** Raw `<br>` HTML tags (require [`htmlWhitelist`](#htmlwhitelist) or [`htmlUnrestricted`](#htmlunrestricted)).
- **Learn more:** [Presets & Overriding Options](/learn/presets-and-options), [User Comments, Chat & Q&A](/guides/user-comments-and-chat).

## HTML & Security Modules

### `htmlWhitelist`

Allowlist-based raw HTML filter safe for untrusted user input. Dual-callable **Factory Plugin**.

```ts
function htmlWhitelist(options?: HtmlWhitelistOptions): Plugin
```

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `tags` | `string[]` | 43 safe formatting, structural, table, link, and media tags | Permitted tag names. Passing `tags` replaces the default list. |
| `globalAttributes` | `string[]` | `['title', 'dir', 'lang']` | Attributes allowed on any permitted tag (`id` and `class` are opt-in). |
| `tagAttributes` | `Record<string, string[]>` | Safe maps for `a`, `img`, `details`, `ol`, `li`, `th`, `td`, `video`, `source`, `col`, `colgroup` | Tag-specific permitted attributes. Passing `tagAttributes` replaces the default map. |
| `allowOpener` | `boolean` | `false` | *(Inherited from `LinkRelPolicyOptions`.)* Allows `rel="opener"` and skips automatic `noopener` enforcement on `a[target="_blank"]`. |
| `noreferrer` | `boolean` | `false` | *(Inherited from `LinkRelPolicyOptions`.)* Adds `noreferrer` to `<a>` links. |
| `nofollow` | `boolean` | `false` | *(Inherited from `LinkRelPolicyOptions`.)* Adds `nofollow` to external `http(s):` `<a>` links. |

::: details Default 43 `tags` and `tagAttributes` map
**Default `tags` (43):** `b`, `i`, `strong`, `em`, `kbd`, `br`, `details`, `summary`, `mark`, `sub`, `sup`, `del`, `ins`, `p`, `div`, `span`, `blockquote`, `hr`, `pre`, `code`, `h1`, `h2`, `h3`, `h4`, `h5`, `h6`, `ul`, `ol`, `li`, `table`, `thead`, `tbody`, `tfoot`, `tr`, `th`, `td`, `caption`, `colgroup`, `col`, `a`, `img`, `video`, `source`.

**Default `tagAttributes`:**
- `a`: `['href', 'target', 'title', 'rel']`
- `img`: `['src', 'alt', 'title', 'width', 'height']`
- `details`: `['open']`
- `ol`: `['start', 'reversed', 'type']`
- `li`: `['value']`
- `th`: `['align', 'colspan', 'rowspan', 'scope']`
- `td`: `['align', 'colspan', 'rowspan']`
- `video`: `['src', 'controls', 'poster', 'width', 'height', 'loop', 'muted']`
- `source`: `['src', 'type']`
- `col`: `['span', 'width']`
- `colgroup`: `['span', 'width']`
:::

- **Presets:** `qa`, `gfmSafe`.
- **Security behavior:** Escapes unlisted tags (`<script>`, `<iframe>`, `<svg>`, `<style>`), unconditionally strips `on*`, `style`, and `srcdoc`, validates URL attributes (`href`, `src`, `poster`, `srcset`, `ping`) through [`isSafeUrl`](/reference/core#issafeurl), and enforces `rel="noopener"` on `target="_blank"` anchors (unless `allowOpener: true`).
- **Not supported:** Arbitrary raw HTML or scripts (use [`htmlUnrestricted`](#htmlunrestricted) only on trusted input); parsing Markdown inside HTML wrappers (use [`markdownInHtml`](#markdowninhtml)).
- **Learn more:** [Security & Threat Models](/learn/security), [Custom Components Without MDX](/guides/custom-components-without-mdx).

### `htmlUnrestricted`

Passes CommonMark §4.6 HTML blocks (Types 1–7) and §6.6 inline raw HTML through verbatim without sanitization.

::: warning Trusted input only
`htmlUnrestricted` allows `<script>`, `<iframe>`, `<style>`, and event handlers verbatim. Never use it on untrusted user input; use [`htmlWhitelist`](#htmlwhitelist) instead.
:::

- **Signature:** `const htmlUnrestricted: Plugin`
- **Options:** None.
- **Presets:** `gfm`, `commonmark`, `vitepress`.
- **Supported syntax:** CommonMark HTML blocks and inline HTML tags. Backslash-escaped `<` (`\<script>`) remains escaped.
- **Not supported:** Sanitization or allowlisting (use [`htmlWhitelist`](#htmlwhitelist)); Markdown inside HTML blocks (use [`markdownInHtml`](#markdowninhtml)).
- **Learn more:** [Security & Threat Models](/learn/security), [CommonMark Parity](/learn/commonmark-parity).

### `markdownInHtml`

Parses Markdown inside allowlisted HTML wrapper tags carrying `markdown="1"`, `markdown="block"`, or `markdown="span"`. Dual-callable **Factory Plugin**.

```ts
function markdownInHtml(options?: MarkdownInHtmlOptions): Plugin
```

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `allowedTags` | `string[]` | 15 semantic containers (`div`, `section`, `article`, `aside`, `details`, `summary`, `figure`, `figcaption`, `header`, `footer`, `main`, `nav`, `blockquote`, `span`, `p`) | Tags permitted to activate `markdown="..."` parsing. Dangerous tags (`script`, `iframe`, `svg`, `style`, `object`, `embed`) are always hard-blocked. |
| `allowedAttributes` | `string[]` | `['id', 'class', 'title', 'dir', 'lang', 'role', 'open', 'aria-*', 'data-*']` | Preserved container attributes (supports trailing `*` wildcards). `on*`, `style`, `srcdoc`, and `markdown` are always stripped. |

- **Presets:** None *(opt-in)*.
- **Supported syntax:** Block (`markdown="1"` / `markdown="block"`) and inline (`markdown="span"`) wrappers, including custom Web Components when allowlisted.
- **Not supported:** JavaScript/JSX evaluation or MDX component imports.
- **Learn more:** [Custom Components Without MDX](/guides/custom-components-without-mdx).

### `safeOutput`

Render-phase hardening plugin that runs after Phase 6 HTML serialization and `unstash()` to enforce uniform link `rel`, external `target="_blank"`, `referrerpolicy`, lazy images, and global `id` prefixing across all plugins. Dual-callable **Factory Plugin**.

```ts
function safeOutput(options?: SafeOutputOptions): Plugin
```

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `noopener` | `boolean` | `true` | Enforces `rel="noopener"` on `a[target="_blank"]` links (ignored when `allowOpener: true`). |
| `allowOpener` | `boolean` | `false` | Preserves `rel="opener"` and skips automatic `noopener`. |
| `noreferrer` | `boolean` | `false` | Adds `noreferrer` to `<a>` links. |
| `nofollow` | `boolean` | `false` | Adds `nofollow` to external `http(s):` `<a>` links. |
| `ugc` | `boolean` | `false` | Adds `ugc` to external `http(s):` `<a>` links. |
| `targetBlank` | `boolean` | `false` | Adds `target="_blank"` (and `noopener`) to external `http(s):` links. |
| `referrerPolicy` | `string` | `undefined` | Validated lowercase WHATWG `referrerpolicy` token applied to `<a>` and `<img>`. Valid tokens: `no-referrer`, `no-referrer-when-downgrade`, `origin`, `origin-when-cross-origin`, `same-origin`, `strict-origin`, `strict-origin-when-cross-origin`, `unsafe-url`. Invalid values are ignored. |
| `lazyImages` | `boolean` | `false` | Adds `loading="lazy"` to `<img>` tags without an existing `loading` attribute. |
| `idPrefix` | `string` | `undefined` | Safe `[a-zA-Z0-9_-]` prefix prepended to every non-empty `id="..."` attribute to prevent DOM clobbering (where HTML `id` attributes overwrite browser globals). Skips attributes that already start with the sanitized prefix, so pairing with `headingIds({ prefix })` does not double-prefix IDs. |

- **Presets:** `vitepress` (`{ targetBlank: true, noreferrer: true }`).
- **Not supported:** Raw HTML tag/attribute allowlisting (use [`htmlWhitelist`](#htmlwhitelist)); updating TOC/permalink `href="#..."` targets (use [`headingIds`](/reference/modules-extensions#headingids) with `prefixExistingIds: true`).
- **Learn more:** [Security & Threat Models](/learn/security), [User Comments, Chat & Q&A](/guides/user-comments-and-chat).

### `htmlEntitiesLite`

Compact opt-in **HTML Entity Decoder** covering all numeric decimal/hex references plus 80 curated security and publishing named entities.

- **Signature:** `const htmlEntitiesLite: Plugin`
- **Options:** None.
- **Presets:** None *(opt-in)*.
- **Supported syntax:** All decimal (`&#35;`) and hex (`&#x1F600;`) references, 37 security-critical named entities (`&colon;`, `&Tab;`, `&sol;`, `&amp;`, `&quot;`, etc.), and 43 common publishing entities (`&copy;`, `&mdash;`, `&nbsp;`, `&trade;`, arrows, fractions). Other valid-syntax named entities (`&eacute;`) pass through stashed for browser rendering.
- **Not supported:** Decoding all 2,125 HTML5 named entities server-side (use [`htmlEntities`](/reference/modules-extensions#htmlentities)).
- **Learn more:** [HTML Entities](/learn/html-entities), [CommonMark Parity](/learn/commonmark-parity).
