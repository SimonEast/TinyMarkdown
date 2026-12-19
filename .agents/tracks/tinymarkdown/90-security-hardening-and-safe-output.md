# 90 — Security Hardening (`V11-01`–`V11-04`), `rel` Policy & Opt-In `safeOutput` Plugin (`v1.1`)

- **Type:** security
- **Status:** resolved
- **Target:** v1.1
- **Review:** auto

## Executive Summary + Action Steps

**Goal:** Fix all cross-module security findings from `.scratch/tinymarkdown/research/v1.1-security-and-hardening-audit.md` (`V11-01`–`V11-04`), implement the CEO's link `rel` policy (`noopener` enforced by default on `target="_blank"` with override blocked unless explicitly opted in; `noreferrer` and `nofollow` opt-in), tighten `codeBlocks` `safeLang`, add the lightweight opt-in `safeOutput(options)` Phase-6b plugin, and update `docs/SECURITY.md` + `docs/MODULES.md` + `README.md`.

**Action Steps:**
1. **`V11-01` (`src/modules/attrs.ts`)**: When `attrs` applies `target="_blank"` or `rel` on an `<a>` tag, enforce `noopener` by default and strip `opener` unless the caller explicitly opts in via `allowOpener: true` (also support optional `noreferrer?: boolean` / `nofollow?: boolean` if configured, and never let `{rel="opener"}` strip an existing `noopener` from `htmlWhitelist` unless `allowOpener: true`).
2. **`V11-02` (`src/modules/markdownInHtml.ts`)**: When `markdownInHtml` allows `<a>` with `target`, restrict `target` to `_blank` (or enforce `noopener` on `target="_blank"`), strip `opener` unless `allowOpener: true`, and support opt-in `noreferrer` / `nofollow`.
3. **Align `htmlWhitelist` (`src/modules/htmlWhitelist.ts`) with the CEO's `rel` policy**:
   - Enforce `noopener` by default on `a[target="_blank"]` (blocking `rel="opener"` unless caller explicitly passes `allowOpener: true`).
   - Support opt-in `noreferrer?: boolean` (default `false`) and `nofollow?: boolean` (default `false`) on `htmlWhitelist(options)`.
   - Update affected `htmlWhitelist` / `security` tests that expected `noopener noreferrer` by default to assert `noopener` by default + `noreferrer`/`nofollow` when opted in!
4. **`V11-03` (`src/modules/headingIds.ts`)**: Add `prefixExistingIds?: boolean` (default `false`, or when `prefix` is set, ensure `{#__proto__}` / `{#location}` / DOM-clobbering IDs can be safely prefixed) and document `attrs()`/`markdownInHtml()` `id`/`class` opt-in security posture clearly.
5. **`V11-04` (`src/modules/abbreviations.ts`)**: Skip `isRaw` `p` tuples (`block[3] === true`) and preserve `block[2]` (`attrs`) when rewriting `p` blocks so `alerts` titles keep `class="markdown-alert-title"` and `isRaw: true`.
6. **`src/modules/codeBlocks.ts` (`CVE-2025-66400` cleanliness)**: Tighten `safeLang` to drop `#` and `;` (or stop before `&`) so `` ```js&#x20;xss `` yields `language-js` instead of `language-js#x20;xss`.
7. **Opt-in `safeOutput(options)` plugin (`src/modules/safeOutput.ts`, exported in `src/index.ts`, registered in `demo/modules-registry.ts`, documented in `docs/MODULES.md` & `README.md`)**:
   - Lightweight Phase-6b render plugin (`0 bytes` when unused; linear-time $O(N)$ tokenizer) supporting:
     - `noopener?: boolean` (default `true` on `target="_blank"`, stripping `opener` unless `allowOpener: true`)
     - `allowOpener?: boolean` (default `false`)
     - `noreferrer?: boolean` (default `false` — adds `noreferrer` to links)
     - `nofollow?: boolean` (default `false` — adds `nofollow` to external `http(s):` links)
     - `ugc?: boolean` (default `false` — adds `ugc` to external links)
     - `targetBlank?: boolean` (default `false` — sets `target="_blank"` on external `http(s):` links, automatically pairing `noopener`)
     - `referrerPolicy?: string` (optional, e.g. `'no-referrer'` / `'strict-origin-when-cross-origin'`, strictly validated token)
     - `lazyImages?: boolean` (default `false` — adds `loading="lazy"` to `<img>`)
     - `idPrefix?: string` (optional safe prefix applied to all `id="..."` attributes to prevent DOM clobbering)
   - Must include mandatory Module Syntax JSDoc (`Supported syntax` + `Not supported`), strict linear $O(N)$ scanning, and comprehensive unit + XSS tests in `src/modules/tests/safeOutput.test.ts`.
8. **Update `docs/SECURITY.md`**: Log `SEC-23` (`V11-01`/`V11-02`), `SEC-24` (`V11-03`/`V11-04`), and `safeOutput` in the audit log.

## Acceptance Criteria
- [x] `V11-01`, `V11-02`, `V11-03`, `V11-04`, and `codeBlocks.ts` `safeLang` fixed with regression tests.
- [x] `noopener` enforced by default on `a[target="_blank"]` (preventing `opener` override unless `allowOpener: true`), with opt-in `noreferrer` and `nofollow` across `htmlWhitelist`, `attrs`, `markdownInHtml`, and `safeOutput`.
- [x] `safeOutput` exported in `src/index.ts`, registered in `demo/modules-registry.ts`, and documented in `docs/MODULES.md` + `README.md`.
- [x] `npm run typecheck`, `npx vitest run --no-color`, `npm run build`, and `npm run size:check` pass (Core Engine `<= 1,024 bytes` gzip).


## Changes made 2026-12-18
- Added shared `src/internal/linkPolicy.ts` (`LinkRelPolicyOptions`, `isExternalHref`, `enforceAnchorRel`) implementing the CEO link `rel` policy consistently across `htmlWhitelist`, `attrs`, `markdownInHtml`, and `safeOutput`: `noopener` enforced by default on `a[target="_blank"]`, `rel="opener"` stripped unless `allowOpener: true`, plus opt-in `noreferrer` and external `nofollow`.
- Fixed **V11-01** (`src/modules/attrs.ts`): restricted `a[target]` to `_blank`, enforced `noopener` on `target="_blank"`, prevented `{rel="opener"}` from stripping an existing `noopener` (e.g. from `htmlWhitelist`) unless `allowOpener: true`, and documented `id`/`class` opt-in security posture in JSDoc.
- Fixed **V11-02** (`src/modules/markdownInHtml.ts`): enforced `a[target]` `_blank` restriction, `noopener` default, `opener` stripping unless `allowOpener: true`, opt-in `noreferrer`/`nofollow`, and documented `id`/`class` opt-in posture in JSDoc.
- Aligned `src/modules/htmlWhitelist.ts` with the CEO link `rel` policy (`noopener` by default on `target="_blank"`, opt-in `allowOpener`, `noreferrer`, `nofollow`) and updated affected tests in `htmlWhitelist.test.ts` and `url-and-whitelist-audit.test.ts`.
- Fixed **V11-03** (`src/modules/headingIds.ts`): added `prefixExistingIds?: boolean` (default `false`) so callers setting `prefix` can safely prefix explicit `{#__proto__}` / `{#location}` heading IDs without double-prefixing.
- Fixed **V11-04** (`src/modules/abbreviations.ts`): skipped `isRaw` `p` tuples (`block[3] === true`) and preserved `block[2]` (`attrs`) when rewriting `p` tuples so `alerts` titles retain `class="markdown-alert-title"` and `isRaw: true`.
- Tightened `src/modules/codeBlocks.ts` `safeLang` (`CVE-2025-66400` cleanliness) by truncating at `&` before character filtering so `` ```js&#x20;xss `` yields clean `language-js` while preserving CommonMark `#144` (```` ````; ````).
- Created opt-in Phase-6b `safeOutput(options)` plugin (`src/modules/safeOutput.ts`, exported in `src/index.ts`, registered in `demo/modules-registry.ts`, documented in `docs/MODULES.md` & `README.md`, with comprehensive unit/XSS/O(N) tests in `src/modules/tests/safeOutput.test.ts`).
- Updated `docs/SECURITY.md` with `SEC-23`, `SEC-24`, `attrs`/`markdownInHtml` opt-in `id`/`class` guidance, and `safeOutput`.
- **Pass 1 `/verify-simon` (`c_8bbdc35b3b1e03cf`) remediation (2026-12-18):**
  - Replaced ad-hoc attribute regexes in `src/modules/safeOutput.ts` with a strict linear-time $O(N)$ opening-tag + sequential attribute tokenizer (`priority: 95` so raw HTML blocks restored by `htmlUnrestricted` at `priority: 90` are also hardened). Respects `"..."`/`'...'` quoted attribute values (no truncation on `>` inside quotes), matches `id`/`href`/`target`/`rel`/`loading`/`referrerpolicy` only at real attribute boundaries (never inside `title`/`alt` or `data-id`), prefixes `id` regardless of quote style, and escapes `nextRel` + prefixed `id` values via `escapeAttr(...).replace(/</g, '&lt;').replace(/>/g, '&gt;')` before emitting inside double quotes.
  - Fixed `V11-03` `data-id` boundary matching in `src/internal/headingSlug.ts` (`EXISTING_ID_REGEX` → `/(?:^|\s)id="([^"]*)"/i`) and `src/modules/headingIds.ts` (`attrs.replace(/(^|\s)id="[^"]*"/i, ...)`).
  - Added regression tests covering all 6 repros + 20,000 unclosed `<a ` O(N) test in `src/modules/tests/safeOutput.test.ts` and `src/modules/tests/headingIds.test.ts`.
  - Updated `safeOutput` standalone gzip measurement in `docs/MODULES.md` and `README.md` (`1,478 bytes` standalone; `0 bytes` when unused).

## Steps to verify
1. Run `npm run typecheck`, `npx vitest run --no-color`, `npm run build`, and `npm run size:check` (confirm `Core Engine <= 1,024 B` gzip and all 53 test files / 3,576 tests pass).
2. Verify `V11-01` & `V11-02`: test `attrs({ allowed: ['target', 'rel'] })` and `markdownInHtml({ allowedTags: ['a'], allowedAttributes: ['href', 'target', 'rel'] })` with `target="_blank"`, `target="_top"`, `rel="opener"`, `allowOpener: true`, `noreferrer: true`, and `nofollow: true`.
3. Verify `V11-03`: render `# Title {#__proto__}` with `attrs()` + `headingIds({ prefix: 'doc-', prefixExistingIds: true, anchor: true })` and confirm `<h1 id="doc-__proto__">` and `href="#doc-__proto__"`.
4. Verify `V11-04`: render `> [!NOTE] HTML Alert
> Body HTML

*[HTML]: Hyper Text Markup Language` with `blockquotes`, `alerts()`, `abbreviations` and confirm `<p class="markdown-alert-title">HTML Alert</p>` is preserved.
5. Verify `codeBlocks` cleanliness: render `` ```js&#x20;xss
const x = 1;
``` `` and confirm `class="language-js"`.
6. Verify `safeOutput(options)` in code or demo playground (`Safe Output (Hardening)` toggle): check `targetBlank`, `noopener`/`allowOpener`, `noreferrer`, `nofollow`, `ugc`, `referrerPolicy` (valid + XSS-rejected), `lazyImages`, and `idPrefix`.

## Code improvement opportunities
- Standalone `safeOutput.ts` measures `1,478 bytes` gzipped (with full $O(N)$ HTML tag+attribute tokenizer) (`0 bytes` when unused; incremental delta when bundled alongside `htmlWhitelist`/`attrs`/`markdownInHtml` is smaller because `linkPolicy.ts` is shared).
- Add an explicit test row for unquoted `id=location` and tighten `<img id=foo/>` unquoted-value stop condition in `safeOutput.ts` in a future polish pass if desired.
- Re-sort `safeOutput` (`1,478 bytes`) in `README.md`'s size table during the next `npm run docs:stats` refresh.

## Verification brake
- Pass 1 (`c_8bbdc35b3b1e03cf`): **FAIL** — caught 4 real edge cases (unescaped single-quoted `rel` XSS, attribute-value substring regex leaks, quoted `>` truncation in `safeOutput.ts`, and `data-id` boundary bypass in `headingSlug.ts`/`headingIds.ts`). Fixed in `8b5f1de`.
- [x] Pass 2 (`c_2a7f2b592fb00f44`): **PASS** — fresh `/verify-simon` verified all 4 Pass 1 remediations, all 5 audit axes, 53/53 test files (3,576/3,576 tests), `typecheck`, `build`, and `size:check` (`Core Engine: 912 B` gzip).

## Completion checklist (do not skip)
- [x] Implementation complete and tested
- [x] `/verify-simon` PASS recorded
- [x] Merged to `main`
