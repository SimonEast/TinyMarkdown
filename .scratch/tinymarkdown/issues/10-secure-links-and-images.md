# Secure Links and Images

Type: task
Status: ready-for-agent
Blocked by: 08

## What to build

Implement the `links` and `images` modules with strict security enforcement. Parses markdown links `[text](url)` and images `![alt](url)`, checks protocol allowlists, escapes attribute quotes, and unwraps dangerous protocols to plain text.

## Acceptance criteria

- [ ] `links` transforms `[text](url)` into `<a href="url">text</a>`.
- [ ] `images` transforms `![alt](url)` into `<img src="url" alt="alt" />`.
- [ ] Safe protocols allowed: `http:`, `https:`, `mailto:`, `tel:`, `#anchor`, and relative paths (`/`, `./`, `../`).
- [ ] Dangerous protocols (`javascript:`, `vbscript:`, `data:text/html`, etc.) are stripped: the link wrapper `<a href="...">` is omitted, rendering only the inner link text as plain text.
- [ ] URL destinations and title attributes are strictly attribute-escaped (`"` -> `&quot;`, `&` -> `&amp;`), preventing attribute breakout attacks.
- [ ] Comprehensive unit tests verify link rendering, image attributes, and XSS attack payload neutralization.
