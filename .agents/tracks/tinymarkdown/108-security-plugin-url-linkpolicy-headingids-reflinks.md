# Ticket #108 — Security Fix: Plugin URL Validation, Link Policy, Heading IDs, Reference Links & Strikethrough (`VULN-005`–`VULN-008`, `C-05`, `D-05`)

- **Status:** resolved
- **Type:** bugfix
- **Priority:** high
- **Review:** auto
- **Created:** 2026-12-30

## Executive Summary & Action Steps
Patch 4 confirmed opt-in/plugin security findings and 2 defense-in-depth items from the 2026-12-30 full security audit across `src/modules/attrs.ts`, `src/internal/linkPolicy.ts`, `src/modules/headingIds.ts`, `src/modules/referenceLinks.ts`, `src/modules/safeOutput.ts`, and `src/modules/strikethrough.ts`.

### Action Steps
1. **`VULN-005` (`src/modules/attrs.ts`):**
   - Validate all 21 single-URL attributes (`href`, `src`, `action`, `formaction`, `poster`, `data`, `cite`, `background`, `longdesc`, `lowsrc`, `dynsrc`, `codebase`, `classid`, `profile`, `manifest`, `icon`, `itemid`, `itemtype`, `usemap`, `archive`, `xlink:href`) with entity decoding + `isSafeUrl()`, validate list-URL attributes (`srcset`, `imagesrcset`, `ping`) against unsafe URLs (matching `htmlWhitelist.ts`), and unconditionally block `srcdoc` even if listed in `allowed`.
2. **`VULN-006` (`src/internal/linkPolicy.ts`):**
   - Update `isExternalHref(href)` to decode HTML entities (decimal, hex, named like `&colon;`, with/without semicolons) and strip leading ASCII whitespace/control characters (`\x00-\x20`) before checking `/^https?:\/\//i`, so entity-encoded or whitespace-padded `href` values (`&#104;ttps://evil.example`, `https&colon;//evil.example`, ` https://evil.example`) cannot bypass `targetBlank`, `noopener`, `nofollow`, or `ugc` in `safeOutput()` and `attrs()`.
3. **`VULN-007` (`src/modules/headingIds.ts:104`):**
   - Replace `attrs.replace(/(^|\s)id="[^"]*"/i, \`$1id="${escapeAttr(id)}"\`)` with a replacer callback `(_, ws: string) => \`${ws}id="${escapeAttr(id)}"\`` so `$&` / `` $` `` / `$'` / `$1` in an existing `id` cannot break out of the attribute.
4. **`VULN-008` (`src/modules/referenceLinks.ts:295-304,338-347`):**
   - Pass `context` into `updateAnchorDepth(tag, anchorDepth, context)` and handle `\u001A\d+\u001A` sentinels in Step 1 (`anchorDepth`) and Step 3 (`containsAnchor` after `context.unstash(...)`), preventing nested `<a>` tags when chained with `htmlWhitelist()` or `autolink()`.
5. **`C-05` (`src/modules/safeOutput.ts:224-237`):**
   - Stop unquoted attribute value scanning on `/` when immediately followed by `>` so `<div id=foo/>` yields `<div id="p-foo"/>` instead of `<div id="p-foo/">`.
6. **`D-05` (`src/modules/strikethrough.ts:22-23`):**
   - Include `<[^<>]+>` inside the inner strikethrough regex group (matching `mark.ts` and `ins.ts`) so strikethrough never matches across HTML tag boundaries.
7. **Regression Tests:** Create `src/tests/security-audit-2026-12-30.test.ts` with targeted regression tests for `VULN-005`, `VULN-006`, `VULN-007`, `VULN-008`, `C-05`, and `D-05`.
8. **Full Verification:** Run `npm run typecheck`, `npm run build`, `npm run size:check`, and `npx vitest run --no-color`.

## Acceptance Criteria
- [ ] `attrs({ allowed: ['poster', 'data', 'srcset', 'ping', 'srcdoc', 'xlink:href'] })` blocks `javascript:`/`data:` URLs on all 24 URL-bearing attributes and unconditionally strips `srcdoc`.
- [ ] `safeOutput({ targetBlank: true, nofollow: true, ugc: true })` and `attrs({ allowed: ['target', 'rel'], nofollow: true })` enforce external link policies on `&#104;ttps://evil.example`, `https&colon;//evil.example`, and ` https://evil.example`.
- [ ] `headingIds({ prefix: 'doc-', prefixExistingIds: true })` renders `<h1 id="$&">Hi</h1>` cleanly as `<h1 id="doc-$&">Hi</h1>` with no attribute breakout.
- [ ] `referenceLinks` + `htmlWhitelist()` / `autolink()` never emits nested `<a ...><a ...>` tags.
- [ ] `safeOutput({ idPrefix: 'p-' })` preserves self-closing `/` on `<div id=foo/>`.
- [ ] `strikethrough` does not match across `<[^<>]+>` tag boundaries.
- [ ] `npm run typecheck`, `npm run build`, `npm run size:check`, and `npx vitest run --no-color` all pass (`Core <= 1,024 bytes` gz).

## Changes made [2026-12-30]
- **Model:** unknown
- **Why:** Remediated 4 confirmed opt-in/plugin security findings (`VULN-005`–`VULN-008`) and 2 defense-in-depth items (`C-05`, `D-05`) from the 2026-12-30 security audit.
- **Special things to note:**
  - Extracted `WS_HTML5`, `URL_ATTRIBUTES`, `decodeUrlEntities`, and `isSafeUrlList` from `src/modules/htmlWhitelist.ts` into `src/internal/linkPolicy.ts` so `attrs.ts`, `htmlWhitelist.ts`, and `isExternalHref()` share one implementation with zero Core Engine size impact (`Core Engine`: `957 bytes` gz).
  - `attrs.ts` keeps `href`, `src`, `action`, `formaction`, `xlink:href`, and `srcdoc` in `HARD_BLOCKED_ATTRS` (preserving existing `attrs.test.ts` behavior) and validates all 21 single-URL attributes plus `srcset`/`imagesrcset`/`ping`, unescaping Phase-4 `&amp;` before entity decoding so inline `{attr="&#106;avascript:..."}` is dropped too.
  - `demo/tests/ui.test.ts` has 2 pre-existing worktree symlink failures (`403 Forbidden` on KaTeX fonts under `/home/spark/work/TinyMarkdown/node_modules`, outside Vite's fs allow list for this worktree).
- **Change outline:**
  - `src/internal/linkPolicy.ts` — shared URL helpers + `isExternalHref()` entity decoding and leading `[\x00-\x20]+` stripping (`VULN-006`).
  - `src/modules/htmlWhitelist.ts` — reuses shared URL helpers from `src/internal/linkPolicy.ts`.
  - `src/modules/attrs.ts` — validates single-URL and list-URL attributes after `&amp;` unescaping and entity decoding (`VULN-005`).
  - `src/modules/headingIds.ts` — uses replacer callback `(_, ws: string) => \`${ws}id="${escapeAttr(id)}"\`` for `prefixExistingIds` (`VULN-007`).
  - `src/modules/referenceLinks.ts` — passes `context` to `updateAnchorDepth` and handles `\u001A\d+\u001A` sentinels in Step 1 (`anchorDepth`) and Step 3 (`containsAnchor`) (`VULN-008`).
  - `src/modules/safeOutput.ts` — stops unquoted attribute value scanning on `/` immediately followed by `>` (`C-05`).
  - `src/modules/strikethrough.ts` — includes `<[^<>]+>` inside inner strikethrough group matching `mark.ts` / `ins.ts` (`D-05`).
  - `src/tests/security-audit-2026-12-30.test.ts` — 47 targeted regression tests covering all 6 items.

## Steps to verify
1. Run `npm run typecheck && npm run build && npm run size:check` and confirm `Core Engine <= 1024 B` gz (`957 B`).
2. Run `npx vitest run --no-color src/tests/security-audit-2026-12-30.test.ts src/modules/tests/attrs.test.ts src/modules/tests/htmlWhitelist.test.ts src/modules/tests/headingIds.test.ts src/modules/tests/referenceLinks.test.ts src/modules/tests/safeOutput.test.ts src/modules/tests/strikethrough.test.ts` (381/381 pass).
3. Confirm `attrs({ allowed: ['poster', 'data', 'srcset', 'ping', 'srcdoc', 'xlink:href'] })` drops unsafe schemes on all URL attributes and unconditionally blocks `srcdoc`, `href`, `src`, `action`, `formaction`, and `xlink:href`.
4. Confirm `safeOutput({ targetBlank: true, nofollow: true, ugc: true })` and `attrs({ allowed: ['target', 'rel'], nofollow: true })` treat `&#104;ttps://...`, `https&colon;//...`, and leading-space/control `https://...` as external.
5. Confirm `headingIds({ prefix: 'doc-', prefixExistingIds: true })` preserves literal `$&`, `` $` ``, `$'`, `$1` in existing IDs.
6. Confirm `referenceLinks` chained with `htmlWhitelist()` or `autolink()` never emits nested `<a>` tags.
7. Confirm `safeOutput({ idPrefix: 'p-' })` turns `<div id=foo/>` into `<div id="p-foo"/>`.
8. Confirm `strikethrough` does not corrupt `~~` inside HTML tag attributes.

## Verification brake
- 2026-12-30: Fresh `/verify-simon` subagent returned **PASS** on `afbbad0..a1b1c43` (`npm run typecheck`, `npm run build`, `npm run size:check`: Core `957 B` gz / Streaming `1,010 B` gz, `npx vitest run`: `61/61` files, `3,925/3,925` tests, including `47/47` new regression tests and `17/17` UI tests).

## Code improvement opportunities
*(To be filled during verification)*

## Completion checklist (do not skip)
- [x] Changes implemented and verified
- [x] Fresh `/verify-simon` subagent returned `PASS`
- [x] Merged to `main` (pending end-of-round push)
