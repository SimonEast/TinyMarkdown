# 90 — Security Hardening (`V11-01`–`V11-04`), `rel` Policy & Opt-In `safeOutput` Plugin (`v1.1`)

- **Type:** security
- **Status:** ready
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
   - Lightweight Phase-6b render plugin (`<= 700 bytes` gzipped, `0 bytes` when unused) supporting:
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
- [ ] `V11-01`, `V11-02`, `V11-03`, `V11-04`, and `codeBlocks.ts` `safeLang` fixed with regression tests.
- [ ] `noopener` enforced by default on `a[target="_blank"]` (preventing `opener` override unless `allowOpener: true`), with opt-in `noreferrer` and `nofollow` across `htmlWhitelist`, `attrs`, `markdownInHtml`, and `safeOutput`.
- [ ] `safeOutput` exported in `src/index.ts`, registered in `demo/modules-registry.ts`, and documented in `docs/MODULES.md` + `README.md`.
- [ ] `npm run typecheck`, `npx vitest run --no-color`, `npm run build`, and `npm run size:check` pass (Core Engine `<= 1,024 bytes` gzip).

## Verification brake
- [ ] Fresh `/verify-simon` subagent returns `PASS`

## Completion checklist (do not skip)
- [ ] Implementation complete and tested
- [ ] `/verify-simon` PASS recorded
- [ ] Merged to `main`
