# GitHub-Compatible HTML Whitelist & Tag-Specific Attribute Sanitization

Type: feature
Status: open
Blocked by: None

## What to build

Enhance `src/modules/htmlWhitelist.ts` to expand default allowed tags to match GitHub's markdown HTML subset, and introduce tag-specific attribute sanitization alongside global attributes:

- **Tag-Specific Attribute Filtering**:
  - Differentiate between **globally permitted attributes** (allowed on any whitelisted tag, e.g. `class`, `title`, `id`, `dir`, `lang`) and **tag-specific attributes** (allowed only on specific tags).
  - Examples of tag-specific permissions:
    - `<a>`: `href`, `target`, `title`
    - `<img>`: `src`, `alt`, `title`, `width`, `height`
    - `<details>`: `open`
    - `<ol>`: `start`, `reversed`, `type`
    - `<li>`: `value`
    - `<th>`, `<td>`: `align`, `colspan`, `rowspan`
    - `<video>`: `src`, `controls`, `poster`, `width`, `height`
    - `<source>`: `src`, `type`
  - Attributes not allowed on a given tag (e.g. `href` on `<div>` or `<kbd>`) are safely stripped while keeping the tag.
- **Strict URL Scheme Validation**:
  - For `href` and `src` attributes, enforce protocol validation via `isSafeUrl`: only safe schemes (`https:`, `http:`, `mailto:`, `tel:`) and relative destinations are allowed.
  - Dangerous schemes (`javascript:`, `vbscript:`, `data:`) are stripped.
- **Universal Rejection of Dangerous Attributes**:
  - Event handlers (`on*`, e.g. `onerror`, `onclick`, `onload`) and inline `style` attributes are strictly rejected across all tags without exception.
- **GitHub-Compatible Default Tag Allowlist**:
  - Update `DEFAULT_TAGS` to cover standard GitHub Markdown elements:
    - Text formatting: `b`, `i`, `strong`, `em`, `kbd`, `mark`, `sub`, `sup`, `del`, `ins`, `code`, `pre`, `br`, `hr`, `p`, `div`, `span`, `blockquote`
    - Headings: `h1`, `h2`, `h3`, `h4`, `h5`, `h6`
    - Lists: `ul`, `ol`, `li`
    - Tables: `table`, `thead`, `tbody`, `tfoot`, `tr`, `th`, `td`, `caption`, `colgroup`, `col`
    - Interactive & Media: `details`, `summary`, `a`, `img`, `video`, `source`
  - Disallowed tags (neutralized via Phase 4 base escaping): `script`, `style`, `iframe`, `object`, `embed`, `link`, `meta`, `svg`, `form`, `input`, `textarea`, etc.
- **Configurable Options API**:
  - Extend `HtmlWhitelistOptions` interface:
    ```typescript
    export interface HtmlWhitelistOptions {
      tags?: string[];
      globalAttributes?: string[];
      attributes?: string[]; // Backwards-compatible alias for globalAttributes
      tagAttributes?: Record<string, string[]>;
    }
    ```

## Acceptance criteria

- [ ] Global attributes (`class`, `title`, `id`, `dir`, `lang`) are preserved on any permitted tag.
- [ ] Tag-specific attributes are permitted only on designated tags (`href` on `<a>`, `src` and `alt` on `<img>`, `open` on `<details>`).
- [ ] Attributes outside a tag's allowed set are cleanly stripped (e.g. `<div href="...">` -> `<div>`).
- [ ] `href` and `src` attributes with dangerous protocols (`javascript:alert(1)`, `data:text/html,...`) are stripped.
- [ ] `href` and `src` attributes with safe protocols (`https:`, `http:`, `mailto:`, `tel:`) and relative paths are preserved.
- [ ] All `on*` event handler attributes (`onclick`, `onerror`, etc.) are stripped on all tags.
- [ ] Inline `style` attributes are stripped on all tags.
- [ ] Default tags allow standard GitHub formatting, heading, table, list, and semantic tags.
- [ ] Non-whitelisted tags (`<script>`, `<iframe>`, `<style>`, `<object>`) are neutralized into escaped text entities.
- [ ] Custom `HtmlWhitelistOptions` override defaults cleanly when specified.
- [ ] Zero core engine bloat (`src/engine.ts` remains untouched).
- [ ] Unit tests in `src/modules/tests/htmlWhitelist.test.ts` updated and passing 100%.

## Implementation Tasks

- [ ] **Task 1: Unit Test Suite**: Update `src/modules/tests/htmlWhitelist.test.ts`:
  - Test global attributes on arbitrary allowed tags (`<p class="..." id="...">`, `<span title="...">`).
  - Test tag-specific attribute validation (`<a href="https://...">` permitted, `<div href="...">` stripped).
  - Test dangerous URL stripping on `href` and `src` (`javascript:`, `data:`).
  - Test event handler and style attribute rejection (`<img src="x" onerror="alert(1)">` -> `<img src="x">` or sanitized).
  - Test GitHub tag allowlist defaults (`<video>`, `<source>`, `<table>`, `<div>`, `<span>`, `<h1>`–`<h6>`).
  - Test custom `tagAttributes` configuration.
- [ ] **Task 2: Implementation (`src/modules/htmlWhitelist.ts`)**:
  - Update `HtmlWhitelistOptions` with `globalAttributes` and `tagAttributes`.
  - Define `DEFAULT_GLOBAL_ATTRIBUTES` and `DEFAULT_TAG_ATTRIBUTES`.
  - Update attribute sanitization loop to check `(allowedGlobalAttrs.has(name) || allowedTagAttrs.has(name))`.
  - Enforce `isSafeUrl` on URL attributes (`href`, `src`).
- [ ] **Task 3: Verification**:
  - Run `npm test` across all 17 test suites.
  - Run `npm run test:ui`.
  - Run `npm run size` and `npm run typecheck`.
