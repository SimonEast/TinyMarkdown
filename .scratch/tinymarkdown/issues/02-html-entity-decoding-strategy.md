# Universal HTML Entity Decoding Strategy

Type: research
Status: open

## Question

What is the optimal lightweight universal strategy for HTML entity decoding across browser and Node/SSR environments that adds less than 100-200 bytes to the bundle?

Specifically:
- In browser: Can DOMParser or `textarea.innerHTML` / `element.innerHTML` be safely and synchronously leveraged without security risks or performance penalties?
- In Node/SSR: What is the most compact regex/lookup dictionary for the most common entities (`&amp;`, `&lt;`, `&gt;`, `&quot;`, `&#39;`, `&nbsp;`), and should full named entities be an optional pluggable lookup table?
