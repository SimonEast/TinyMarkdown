# Ticket #92: `containers` VitePress 2.0 Polish (`titles`, `{open}`, `{no-title}`, `::: raw`)

- **ID:** 92
- **Type:** feature
- **Status:** resolved
- **Review:** auto
- **Target:** v1.2

## Goal
Bring `src/modules/containers.ts` to full VitePress 2.0 Custom Containers parity while keeping changes minimal, linear-time $O(N)$, and XSS-safe:
1. **`titles?: Readonly<Record<string, string>>`** option on `ContainersOptions` (mirroring `alerts()`): allows overriding default container titles globally (e.g. `{ tip: '提示', details: '详细信息', success: 'SUCCESS' }`), looked up case-insensitively with prototype-safe `Map` storage. Inline custom title on the opening fence still overrides the default.
2. **`{open}` attribute on `details` containers**: `::: details Click me {open}` (or `::: details {open}`) emits `<details class="custom-block details" open>` and strips `{open}` from the `<summary>` title (falling back to the default `details` title if no other title text remains).
3. **`{no-title}` attribute on non-`details` containers**: `::: tip {no-title}` omits the `<p class="custom-block-title">` element entirely (has no effect on `details`, which always requires `<summary>` per VitePress spec).
4. **`::: raw` container**: Supported as a built-in container type (in `DEFAULT_TYPES` or explicitly handled when `'raw'` is allowed) that wraps its body in `<div class="vp-raw">` with **no** title paragraph (and respects `classPrefix`? No — per VitePress spec `::: raw` emits `<div class="vp-raw">`).

## Acceptance Criteria
- [x] `ContainersOptions` adds `titles?: Readonly<Record<string, string>>` (prototype-safe `Map`, case-insensitive keys).
- [x] `::: details Click me {open}` emits `<details class="custom-block details" open>\n<summary>Click me</summary>...`; `::: details {open}` uses the default `Details` (or `titles.details`) summary.
- [x] `::: tip {no-title}` omits `<p class="custom-block-title">`; `::: details {no-title}` still renders `<summary>`.
- [x] `::: raw\n...\n:::` emits `<div class="vp-raw">\n...\n</div>` without a title `<p>`.
- [x] Works cleanly with nested containers (`::::`), fenced code blocks inside containers, and blockquotes; zero XSS regressions (all titles escaped, strict allowlist on `types`/`classPrefix`, zero arbitrary attribute injection from `{...}`).
- [x] Top-level JSDoc in `src/modules/containers.ts` updated with Supported / Not supported syntax per `AGENTS.md`.
- [x] Comprehensive unit & security tests in `src/modules/tests/containers.test.ts`; `npm run typecheck`, `npx vitest run --no-color`, and `npm run size:check` all pass.

## Executive Summary + Action Steps
- **Scope:** Small, high-value VitePress 2.0 parity update to `src/modules/containers.ts` (~150–250 bytes gzipped).
- **Action Steps:** Implement in isolated worktree `agent/t92-containers-vp2`, verify via fresh `/verify-simon`, merge to `main` via `--no-ff`.

## Completion checklist (do not skip)
- [x] Implementation complete and self-tested (`typecheck`, `vitest run`, `size:check`)
- [x] Fresh `/verify-simon` subagent returned `PASS`
- [x] Merged to `main` (queued for end-of-round batch push)

## Changes made 2026-12-22
- **Why:** Bring `src/modules/containers.ts` to full VitePress 2.0 custom containers parity (`titles`, `{open}`, `{no-title}`, `::: raw`) while preserving $O(N)$ linear-time parsing, strict allowlists, and XSS safety.
- **Special things to note:**
  - `src/engine.ts` (`serializeIR`) gained a 1-line change (`v === true ? k : ...`) so boolean `true` IR attributes render as standard HTML boolean attributes (`<details class="custom-block details" open>`) instead of `open="true"`, adding only +6 bytes gzipped to Core Engine (`912 B` → `918 B`, well under `1,024 B`).
  - `options.titles` stores case-insensitive keys validated against `SAFE_TYPE_REGEX` in a prototype-safe `Map`; title values flow through the normal Phase 3–5 inline/escaping pipeline so raw HTML is escaped while safe inline Markdown remains supported.
  - `{open}` is matched only as a standalone literal token on `details` containers, and `{no-title}` only on non-`details` containers (`details` always keeps `<summary>`). Arbitrary `{...}` tokens are never parsed into attributes and are rendered as escaped text.
  - `::: raw` is in `DEFAULT_TYPES` and always emits `<div class="vp-raw">` with no title paragraph, ignoring `classPrefix` and `titles` per VitePress spec (still gated by `options.types` if a caller overrides `types`).
- **Change outline:**
  - `src/engine.ts`: serialize `v === true` attributes as bare boolean attribute names in `serializeIR`.
  - `src/modules/containers.ts`: added `titles` option to `ContainersOptions`, added `'raw'` to `DEFAULT_TYPES`, added linear-time `OPEN_FLAG_REGEX` & `NO_TITLE_FLAG_REGEX`, updated `parseContainers` and `containers()` factory, and updated top-level JSDoc (Supported / Not supported).
  - `src/modules/tests/containers.test.ts`: added 24 tests covering `titles`, `{open}`, `{no-title}`, `::: raw`, prototype-key/XSS rejection, nesting/code-blocks/blockquotes, and ReDoS timing.

## Steps to verify
1. Run `npm run typecheck`, `npm run size:check`, and `npx vitest run --no-color src/modules/tests/containers.test.ts`.
2. In the demo or a node snippet using `tinyMarkdown(containers({ titles: { tip: '提示', details: '详细信息' } }))`:
   - Verify `::: tip\nBody\n:::` emits `<p class="custom-block-title">提示</p>`, and `::: tip Custom\nBody\n:::` overrides it with `Custom`.
   - Verify `::: details Click me {open}\nBody\n:::` emits `<details class="custom-block details" open>` with `<summary>Click me</summary>`.
   - Verify `::: details {open}\nBody\n:::` emits `<details class="custom-block details" open>` with `<summary>详细信息</summary>`.
   - Verify `::: tip {no-title}\nBody\n:::` omits `<p class="custom-block-title">`, while `::: details {no-title}\nBody\n:::` still renders `<summary>`.
   - Verify `::: raw\nBody\n:::` emits `<div class="vp-raw">` with no title paragraph even when `classPrefix` or `titles.raw` is set.
   - Verify security edge cases: `::: details Click {open onmouseover=alert(1)}`, `::: details Click {class="evil"}`, and `titles: { info: '<script>alert(1)</script>', __proto__: 'POLLUTED' }` emit no injected attributes or scripts.

## Verification brake
- **2026-12-22 — Fresh `/verify-simon` Subagent (`c_5225b92f135bd10a`): PASS**
  - `npm run typecheck`: exit 0
  - `npx vitest run --no-color`: 52/53 files passed (3,619/3,621; 78/78 `containers.test.ts`, 15/15 `demo/tests/ui.test.ts`); 2 parallel-load 5s timeouts in `src/tests/package-exports.test.ts` passed cleanly standalone (`26/26`, exit 0).
  - `npm run size:check`: Core Engine `918 B` gzipped (`<= 1,024 B` PASS), Full Library `36.27 KB`, Presets `20.46 KB`.
  - Confirmed prototype-safe `Map`, HTML escaping, strict allowlists, zero arbitrary `{...}` attribute injection, linear-time ReDoS safety, boolean attribute serialization, and JSDoc compliance.

## Code improvement opportunities
- `src/tests/package-exports.test.ts`: raise explicit timeout on the 3 `consumer tsc --noEmit` tests (e.g. `15_000`) to eliminate parallel-load flakiness (tracked for Wave 2 / #96).
- Optional: align `NO_TITLE_FLAG_REGEX` comment style with `OPEN_FLAG_REGEX` subpattern breakdown.
- Update `README.md` / `docs` for the new `containers` VitePress 2.0 options in Wave 2 (#96).
