# Universal HTML Entity Decoding Strategy

Type: research
Status: resolved

## Question

What is the optimal lightweight universal strategy for HTML entity decoding across browser and Node/SSR environments that adds less than 100-200 bytes to the bundle?

Specifically:
- In browser: Can DOMParser or `textarea.innerHTML` / `element.innerHTML` be safely and synchronously leveraged without security risks or performance penalties?
- In Node/SSR: What is the most compact regex/lookup dictionary for the most common entities (`&amp;`, `&lt;`, `&gt;`, `&quot;`, `&#39;`, `&nbsp;`), and should full named entities be an optional pluggable lookup table?

## Answer

Do **not** use browser DOM APIs (`textarea.innerHTML`, `element.innerHTML`, or `DOMParser`). They introduce severe mutation XSS (mXSS) vectors, truncate data on `</textarea>`, break under SSR, cause hydration mismatches between client and server, and carry significant performance penalties.

Instead, use a **deterministic, pure JS regex + lookup dictionary** across all environments:
1. Core decodes the 6 essential named entities (`&amp;`, `&lt;`, `&gt;`, `&quot;`, `&apos;`, `&nbsp;`) plus full numeric decimal/hex code points with Unicode replacement fallback (`\uFFFD`) in ~180 bytes gzipped.
2. Full named entities (2,125 entities from WHATWG `entities.json`) are supported via an optional pluggable dictionary plugin (`@tinymarkdown/plugin-entities`), keeping the core under budget.
3. Full research and security analysis documented in [.scratch/tinymarkdown/research/html-entity-decoding.md](file:///Users/simon/Library/CloudStorage/Dropbox/Dev/TinyMarkdown/.scratch/tinymarkdown/research/html-entity-decoding.md).
