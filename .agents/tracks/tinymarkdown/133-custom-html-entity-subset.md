# Ticket #133: Configurable Small Custom Subset for HTML Entity Decoding

- **Track:** `tinymarkdown`
- **Status:** `open`
- **Priority:** `low`
- **Type:** `feature`
- **Review:** `auto`

## Executive Summary + Action Steps
- **Goal:** Allow bundle-conscious users who only need a handful of named HTML entities (e.g., `&copy;`, `&mdash;`, `&nbsp;`, `&trade;`) to opt into a tiny user-defined subset without shipping even the 80-entity `htmlEntitiesLite` table (~1 KB gzipped) — while preserving TinyMarkdown's strict XSS/URL-obfuscation safety guarantees.
- **Proposed API Options (to finalize during planning):**
  - **Option A:** Make `htmlEntitiesLite` dual-callable (`htmlEntitiesLite` or `htmlEntitiesLite({ extra?: Record<string, string>, entities?: Record<string, string>, numeric?: boolean })`) with a tiny safe core that always decodes/blocks security-critical URL/HTML entities (`<`, `>`, `"`, `&`, `:`, `/`, `\`, whitespace) in URLs.
  - **Option B:** Export a dedicated ultra-tiny `htmlEntitiesCustom(map: Record<string, string>, options?)` plugin (~250–350 bytes gzipped) that decodes only the caller's map + optional numeric references, re-escaping `<`, `>`, `"`, `&` and stashing output cleanly.
- **Security Constraint (Mandatory):** Any custom subset must never allow unvalidated entity-obfuscated URLs (`javascript&colon;`, `&#106;avascript:`) or unescaped `<`/`>`/`"` injection; follow `docs/SECURITY.md` (`SEC-02`, `SEC-22`).
- **Action Steps (when prioritized):**
  1. Finalize API shape (`htmlEntitiesLite(options)` vs `htmlEntitiesCustom(map)`).
  2. Implement with full security + URL obfuscation regression tests.
  3. Document in `docs/learn/html-entities.md` and `docs/reference/modules-html-security.md`.
