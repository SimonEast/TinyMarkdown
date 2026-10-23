# Secure Links and Images

Type: task
Status: ready-for-review
Blocked by: 08

## What to build

Implement the `links` and `images` modules with strict security enforcement. Parses markdown links `[text](url)` and images `![alt](url)`, checks protocol allowlists, escapes attribute quotes, and unwraps dangerous protocols to plain text.

## Acceptance criteria

- [x] `links` transforms `[text](url)` into `<a href="url">text</a>`.
- [x] `images` transforms `![alt](url)` into `<img src="url" alt="alt" />`.
- [x] Safe protocols allowed: `http:`, `https:`, `mailto:`, `tel:`, `#anchor`, and relative paths (`/`, `./`, `../`).
- [x] Dangerous protocols (`javascript:`, `vbscript:`, `data:text/html`, etc.) are stripped: the link wrapper `<a href="...">` is omitted, rendering only the inner link text as plain text.
- [x] URL destinations and title attributes are strictly attribute-escaped (`"` -> `&quot;`, `&` -> `&amp;`), preventing attribute breakout attacks.
- [x] Comprehensive unit tests verify link rendering, image attributes, and XSS attack payload neutralization.

## Changes made

1. **`src/utils.ts`**:
   - Added `escapeAttr(str: string): string` to escape double quotes (`" -> &quot;`) in HTML attributes.
   - Added `isSafeUrl(url: string): boolean` which strips whitespace/control characters and validates protocol schemes against `SAFE_PROTOCOLS` (`http:`, `https:`, `mailto:`, `tel:`), while allowing relative paths (`/`, `./`, `../`, `path/file`), hashes (`#`), and query params.
2. **`src/engine.ts`**:
   - Updated `serializeIR` to use `escapeAttr` for attribute values.
3. **`src/modules/images.ts`**:
   - Implemented `images` plugin hook with priority `65`.
   - Parses `![alt](url "title")` or `![alt](url 'title')` supporting balanced parentheses in URLs.
   - Escapes quotes in `src`, `alt`, and `title` attributes.
   - Unwraps dangerous schemes (`javascript:`, `data:`, etc.) into plain text `alt`.
4. **`src/modules/links.ts`**:
   - Implemented `links` plugin hook with priority `68`.
   - Uses negative lookbehind `(?<!\!)` to avoid matching image tags `![...]`.
   - Parses `[text](url "title")` or `[text](url 'title')` supporting balanced parens.
   - Escapes quotes in `href` and `title` attributes.
   - Neutralizes unsafe schemes by unwrapping to inner plain text.
5. **`src/index.ts`**:
   - Exported `links`, `images`, `escapeAttr`, and `isSafeUrl`.
6. **`src/modules/tests/linksImages.test.ts`**:
   - Added 58 unit and integration tests covering safe links, titles, balanced parens, image nesting inside links, bold/code inside links, and XSS vector neutralization.

## Steps to verify

1. Run unit tests: `npm test`
2. Run typecheck: `npm run typecheck`
3. Run bundle build: `npm run build`

## Code improvement opportunities

- Could support reference-style links (`[text][ref]`) in a future optional extension module if requested by users.

## Standards Cleanups Applied
- **Regex Subpattern Documentation**: Documented subpattern breakdowns for `SAFE_PROTOCOLS` in `src/utils.ts`.
- **Attribute Formatting Deduplication**: Extracted `formatTitleAttr(rawTitle: string | undefined): string` into `src/utils.ts` and reused it across `src/modules/links.ts` and `src/modules/images.ts`, reducing code duplication and standardizing title quote unescaping.
