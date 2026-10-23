# Opt-in htmlWhitelist Plugin

Type: task
Status: ready-for-agent
Blocked by: 08

## What to build

Implement the optional `htmlWhitelist({ tags, attributes })` plugin. Runs an early hook before Phase 4 Base Escaping, matches allowed HTML tags and safe attributes, stashes them via sentinels, and lets Phase 4 automatically neutralize all disallowed tags (`<script>`, `<iframe>`) into escaped text.

## Acceptance criteria

- [ ] Accepts configuration options: `tags: string[]` and `attributes: string[]`.
- [ ] Safe defaults provided if no options passed: safe semantic tags (`b`, `i`, `kbd`, `details`, `summary`, `mark`, `sub`, `sup`, `del`, `ins`) and safe global attributes (`class`, `title`, `open`).
- [ ] Strictly filters out dangerous attributes: `on*` event handlers, `style`, and `javascript:` URIs are rejected.
- [ ] Stashes valid permitted tags as sentinels prior to Phase 4 base escaping.
- [ ] Phase 4 base escaping neutralizes any non-whitelisted tags into `&lt;tag&gt;`.
- [ ] Phase 6 render restores whitelisted HTML tags intact.
- [ ] Unit tests verify that permitted tags render correctly while disallowed tags and script injection payloads are neutralized.
