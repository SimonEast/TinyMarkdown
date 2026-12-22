# Multi-Pass / Sentinel-Marker Architecture for Zero-Core-Byte CommonMark Parity

- **Date**: 2026-12-22
- **Pinned commit**: `TinyMarkdown@036d25f` (`main`)
- **Question investigated**: Can full CommonMark 0.31.2 parity be achieved *without* rewriting `src/engine.ts` (`957 bytes` gzipped, `67 bytes` headroom) by running multiple passes at different priorities with sentinel markers — plus an explicit opt-in security relaxation API for the 6 security-gated failures?

## Executive Summary + Action Steps

- **Verdict**: **`PARTIALLY` → `YES` for zero core bytes (via Design B), with real trade-offs.**
  - You **do not** need to rewrite `src/engine.ts` to reach **`646 / 652` (99.1%)** with default XSS safety intact, or **`652 / 652` (100%)** with explicit opt-in security relaxation.
  - **Naive sentinel-patching (Design A) hits hard walls** for container-in-list nesting (20 failures): `unstash()` is single-pass non-recursive (`src/engine.ts:111-114`), `ParseContext` has no access to sibling plugins (`src/types.ts:55-85`), `lists` runs at `priority: 50` (after `codeBlocks`, `blockquotes`, `referenceLinks`, `headings`, `hr`), and recursive `tinyMarkdown()` calls isolate `context.data` so cross-container reference link definitions break.
  - **Opt-in Phase-2 standalone block parser on `context.raw` (Design B) works at `0` core bytes**: `src/engine.ts:121` **already passes `context.raw`** (normalized full input) to every Phase-2 hook. An opt-in `phase: 'block'` plugin at `priority: 1` (same pattern as `frontmatter.ts` at `5` and `markdownInHtml.ts` at `18`) can bypass the flat `/\n\s*\n/` split (line `126`), parse nested lists/blockquotes/tabs/lazy continuations properly, and emit flat `IRTuple[]` directly back into Phases 3–6 — preserving a single shared `context.data` `Map` for `referenceLinks`!
  - **Opt-in security relaxation (Cluster C, 6 failures)** requires changes in **two** places, not just `isSafeUrl()`: `autolink.ts:112-115` hardcodes `https?://` in `angleMatcher` (`#596, #598, #599, #601`), `isSafeUrl()` rejects `foo):` (`#500`), and `codeBlocks.ts:39` truncates info strings at `&` (`CVE-2025-66400`, `#34`).

### Action Steps
1. Land **M1 (`#97`)** and **M2 (`#98`)** first (`597 → 614 / 652`, `94.2%`, `0 bytes` core).
2. Optional next low-cost zero-core-byte wins:
   - **Cluster G (`#344`, `#346`)**: Phase-3 `priority: 5` left-to-right scanner stashing whichever of `` ` ``, `<tag>`, or `<autolink>` opens first (`~1–1.5 KB` gz opt-in).
   - **Cluster D (`#518`, `#519`, `#520`, `#533`)**: Innermost-bracket stack scanner in `src/internal/inlineLinkParser.ts`.
3. Only build **Design B** (`commonmarkSpec` opt-in block parser, est. `~3.5–6 KB` gz replacing `lists`, `blockquotes`, `codeBlocks`, `indentedCodeBlocks`, `htmlUnrestricted` Phase-2 passes) if `99%+` CommonMark parity becomes a strategic priority. Do **not** spend the remaining `67 bytes` of core headroom on a hook seam.
4. Keep every existing export secure-by-default; gate any Cluster C relaxation behind explicit opt-in flags with `@security **TRUSTED INPUT ONLY**` warnings.

---

## 1. Hook Lifecycle Constraints in `src/engine.ts`

- **Lines 70–87**: Flattens plugins, appends `BACKSLASH_ESCAPE_HOOK` (`inline`, priority `20`), sorts by priority into `blockHooks`, `preInlineHooks` (`inline < 50`), `postInlineHooks` (`inline >= 50`), `renderHooks` (`render`).
- **Lines 97–107 (Phase 1)**: Strips `\u001A`, normalizes `\r\n?` → `\n`, trims outer blank lines. Does **not** expand tabs.
- **Lines 110–122 (`ParseContext`)**: `unstash()` is a single non-recursive `.replace(/\u001A(\d+)\u001A/g, ...)`; `data` is a fresh `new Map()` per render; `raw` is already exposed to every Phase-2 hook.
- **Lines 125–127 (Phase 1b)**: Splits on `/\n\s*\n/` into `['p', chunk, undefined]`.
- **Lines 130–162 (Phases 2–6b)**: Block hooks → pre-inline → `escapeHtml` → post-inline → `unstash(serializeIR(blocks))` → render hooks.

---

## 2. Candidate Designs Compared

| Design | Core Size Impact | Max Parity (Secure Default) | Max Parity (Opt-In Relaxed) | Verdict |
| :--- | ---: | ---: | ---: | :--- |
| **A. Multi-pass sentinel patching** | `0 bytes` | Fragile on Cluster A (breaks cross-container `referenceLinks` & lazy continuations); works cleanly for G (+2) & D (+4) | — | **Use only for G (+2) & D (+4)** |
| **B. Opt-in Phase-2 parser on `context.raw`** | `0 bytes` | **646 / 652 (99.1%)** | **652 / 652 (100%)** | **Best path if 99%+ parity is ever wanted** |
| **C. Minimal `engine.ts` seam** | `+15–30 bytes` (out of `67 bytes` left) | Same as Design B | Same as Design B | **Unnecessary** — `context.raw` already exists |

---

## 3. Opt-In Security Relaxation API (Cluster C: 6 Failures)

All existing exports remain **100% secure by default**:

- **`autolink({ emails: true, bareUrls: false, allowAnyScheme?: boolean })`** (default `false`):
  - Extends `angleMatcher` to RFC 3986 `<[a-zA-Z][a-zA-Z0-9+.-]{1,31}:[^\s\x00-\x1F<>]*>` and bypasses the strict `isSafeUrl()` protocol allowlist for `#596, #598, #599, #601`.
  - Document loudly: **keep `javascript:`, `vbscript:`, `data:`, `file:` blocked unless explicitly requested** via a separate trusted-only flag (`allowDangerousSchemes: true`).
- **`#500` (`foo):`) & `#34` (`CVE-2025-66400` info-string truncation)**:
  - Keep `isSafeUrl()` and `codeBlocks.ts:39` (`split('&', 1)[0]`) unchanged by default.
  - Gate strict spec behavior inside an explicit trusted-only option or `commonmarkSpec({ allowUnsafeSchemes: false, allowEntityInfoString: false })` plugin with `@security **TRUSTED INPUT ONLY**` JSDoc matching `htmlUnrestricted.ts:372`.
- **Hard XSS boundary never disabled even in opt-in mode**: `escapeHtml()` (Phase 4), `escapeAttr()` / `escapeAndStashAttr()`, `\u001A` input stripping (`src/engine.ts:98`), and `isEscaped()` checks.
