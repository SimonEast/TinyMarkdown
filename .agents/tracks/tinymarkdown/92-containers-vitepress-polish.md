# Ticket #92: `containers` VitePress 2.0 Polish (`titles`, `{open}`, `{no-title}`, `::: raw`)

- **ID:** 92
- **Type:** feature
- **Status:** ready
- **Review:** auto
- **Target:** v1.2

## Goal
Bring `src/modules/containers.ts` to full VitePress 2.0 Custom Containers parity while keeping changes minimal, linear-time $O(N)$, and XSS-safe:
1. **`titles?: Readonly<Record<string, string>>`** option on `ContainersOptions` (mirroring `alerts()`): allows overriding default container titles globally (e.g. `{ tip: '提示', details: '详细信息', success: 'SUCCESS' }`), looked up case-insensitively with prototype-safe `Map` storage. Inline custom title on the opening fence still overrides the default.
2. **`{open}` attribute on `details` containers**: `::: details Click me {open}` (or `::: details {open}`) emits `<details class="custom-block details" open>` and strips `{open}` from the `<summary>` title (falling back to the default `details` title if no other title text remains).
3. **`{no-title}` attribute on non-`details` containers**: `::: tip {no-title}` omits the `<p class="custom-block-title">` element entirely (has no effect on `details`, which always requires `<summary>` per VitePress spec).
4. **`::: raw` container**: Supported as a built-in container type (in `DEFAULT_TYPES` or explicitly handled when `'raw'` is allowed) that wraps its body in `<div class="vp-raw">` with **no** title paragraph (and respects `classPrefix`? No — per VitePress spec `::: raw` emits `<div class="vp-raw">`).

## Acceptance Criteria
- [ ] `ContainersOptions` adds `titles?: Readonly<Record<string, string>>` (prototype-safe `Map`, case-insensitive keys).
- [ ] `::: details Click me {open}` emits `<details class="custom-block details" open>\n<summary>Click me</summary>...`; `::: details {open}` uses the default `Details` (or `titles.details`) summary.
- [ ] `::: tip {no-title}` omits `<p class="custom-block-title">`; `::: details {no-title}` still renders `<summary>`.
- [ ] `::: raw\n...\n:::` emits `<div class="vp-raw">\n...\n</div>` without a title `<p>`.
- [ ] Works cleanly with nested containers (`::::`), fenced code blocks inside containers, and blockquotes; zero XSS regressions (all titles escaped, strict allowlist on `types`/`classPrefix`, zero arbitrary attribute injection from `{...}`).
- [ ] Top-level JSDoc in `src/modules/containers.ts` updated with Supported / Not supported syntax per `AGENTS.md`.
- [ ] Comprehensive unit & security tests in `src/modules/tests/containers.test.ts`; `npm run typecheck`, `npx vitest run --no-color`, and `npm run size:check` all pass.

## Executive Summary + Action Steps
- **Scope:** Small, high-value VitePress 2.0 parity update to `src/modules/containers.ts` (~150–250 bytes gzipped).
- **Action Steps:** Implement in isolated worktree `agent/t92-containers-vp2`, verify via fresh `/verify-simon`, merge to `main` via `--no-ff`.

## Completion checklist (do not skip)
- [ ] Implementation complete and self-tested (`typecheck`, `vitest run`, `size:check`)
- [ ] Fresh `/verify-simon` subagent returned `PASS`
- [ ] Merged to `main` and pushed
