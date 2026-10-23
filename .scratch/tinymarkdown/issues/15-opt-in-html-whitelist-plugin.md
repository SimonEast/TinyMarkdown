# Opt-in htmlWhitelist Plugin

Type: task
Status: ready-for-review
Blocked by: 08

## What to build

Implement the optional `htmlWhitelist({ tags, attributes })` plugin. Runs an early hook before Phase 4 Base Escaping, matches allowed HTML tags and safe attributes, stashes them via sentinels, and lets Phase 4 automatically neutralize all disallowed tags (`<script>`, `<iframe>`) into escaped text.

## Acceptance criteria

- [x] Accepts configuration options: `tags: string[]` and `attributes: string[]`.
- [x] Safe defaults provided if no options passed: safe semantic tags (`b`, `i`, `kbd`, `details`, `summary`, `mark`, `sub`, `sup`, `del`, `ins`) and safe global attributes (`class`, `title`, `open`).
- [x] Strictly filters out dangerous attributes: `on*` event handlers, `style`, and `javascript:` URIs are rejected.
- [x] Stashes valid permitted tags as sentinels prior to Phase 4 base escaping.
- [x] Phase 4 base escaping neutralizes any non-whitelisted tags into `&lt;tag&gt;`.
- [x] Phase 6 render restores whitelisted HTML tags intact.
- [x] Unit tests verify that permitted tags render correctly while disallowed tags and script injection payloads are neutralized.

## Changes made

1. **`src/modules/htmlWhitelist.ts`**:
   - Implemented `htmlWhitelist(options)` plugin factory registering an inline hook at priority `15` (Phase 3 Sentinel Stashing, before Phase 4 Base Escaping).
   - Configurable via `HtmlWhitelistOptions` (`tags`, `attributes`) with safe defaults:
     - Tags: `['b', 'i', 'kbd', 'details', 'summary', 'mark', 'sub', 'sup', 'del', 'ins']`
     - Attributes: `['class', 'title', 'open']`
   - Scans HTML tags and validates attributes against allowlist, strictly stripping `on*` event handlers, `style`, and `javascript:` URIs (verified with `isSafeUrl`).
   - Stashes allowed tags and safe attributes as sentinels (`\u001A...`), enabling Phase 4 to automatically neutralize all disallowed tags into `&lt;tag&gt;` text without double-escaping.
2. **`src/index.ts`**:
   - Exported `htmlWhitelist` and type `HtmlWhitelistOptions`.
3. **`src/modules/tests/htmlWhitelist.test.ts`**:
   - Added 16 unit and integration tests covering default whitelisted tags, neutralizing disallowed tags (`<script>`, `<iframe>`, `<style>`, `<img>`), stripping event handlers/inline styles, custom configuration, URL scheme validation on `href`/`src`, and composition with markdown bold formatting.

## Steps to verify

1. Run unit test suite: `npm test` (all 200 tests pass).
2. Run TypeScript compilation check: `npm run typecheck`.
3. Run Vite production build: `npm run build`.

## Code improvement opportunities

- Self-closing void tags (e.g. `<wbr>`, `<col>`) could be added to default tag list if needed by users.
