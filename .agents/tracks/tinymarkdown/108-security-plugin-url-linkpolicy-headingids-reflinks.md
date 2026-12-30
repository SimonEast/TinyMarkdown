# Ticket #108 — Security Fix: Plugin URL Validation, Link Policy, Heading IDs, Reference Links & Strikethrough (`VULN-005`–`VULN-008`, `C-05`, `D-05`)

- **Status:** ready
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

## Changes made
*(To be filled by implementer)*

## Steps to verify
*(To be filled by implementer)*

## Verification brake
*(To be filled by fresh `/verify-simon` subagent)*

## Code improvement opportunities
*(To be filled during verification)*

## Completion checklist (do not skip)
- [ ] Changes implemented and verified
- [ ] Fresh `/verify-simon` subagent returned `PASS`
- [ ] Merged to `main` and pushed
