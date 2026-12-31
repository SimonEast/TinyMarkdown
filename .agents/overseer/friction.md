# TinyMarkdown — Friction & Efficiency Backlog

Track recurring subagent hurdles, `/verify-simon` failure patterns, missing docs/tooling, and workflow or refactor proposals.

## Tooling / Scripts / MCPs
- **[Fixed in `#33`]** `demo/tests/ui.test.ts` hardcoded macOS Chrome path; now cross-platform auto-discovered with `[::1]` fallback for Linux VM Chromium policy (`ERR_BLOCKED_BY_ADMINISTRATOR` on `localhost`).
- **[Fixed in `#33`]** `npm run size` mutated `demo/build-stats.json` on every run; added read-only `npm run size:check` + numeric gzip budgets. (Still remember: run `npm run size` + `npm run conformance -- --write-baseline` once on `main` after merging a parallel wave, rather than inside each parallel worktree, to prevent merge conflicts on generated snapshot JSONs.)
- **GitHub REST API unauthenticated rate limit (60 req/hr)** hit during conformance research; use npm packages or `raw.githubusercontent.com` pinned to commit SHAs for fixture sync scripts.
- **Hardcoded module-count assertions collide across parallel module tickets**: Both `#35` (`autolink`) and `#36` (`typography`) incremented `demo/tests/app-check.test.ts` from `17` → `18` in parallel worktrees, causing a post-merge failure (`18` vs `19`). Replace hardcoded counts with dynamic assertions derived from `src/index.ts` / `demo/modules.ts` so parallel module branches never conflict on a magic number.
- **Accumulated merged worktrees in `Deferred Cleanup Queue`**: 20 clean merged worktrees (`#67`, `#97`–`#116`) have accumulated under `$HOME/work/`. Ready for a single `/codebase-cleanup` pass when convenient.
- **[2026-12-31, `#116`] `scripts/dump-docs-stats.mjs` drift traps**: (1) `parsePresetMemberships()` previously split `autolink({ emails: true, bareUrls: false })` on the inner comma, silently dropping `commonmark` from `autolink` (fixed in `#116` for flat parens; nested parens remain an edge case); (2) `countTestFiles()` scans `src/`, `demo/`, and `scripts/` (`60` files) and misses `tests/conformance/tests/normalize-html.test.ts` (Vitest runs `61`); (3) `docs/MODULES.md` individual module sizes aren't auto-checked against `demo/build-stats.json`, causing gradual drift.
- **[2026-12-31, `#116`] Sandbox uVM transient `STOPPED` / `shell.sock` reset during long subagent turns**: The `#116` implementer completed all atomic `edit-file` writes cleanly, then hit `uVM is in STOPPED state` right before final verification/commit. The shell daemon auto-recovered on the next parent call — good validation that atomic `edit-file` writes survive uVM restarts cleanly.

## Skills / Docs / `AGENTS.md`
- **Depth-1 subagent verification handoff works reliably**: Across all 6 tickets (`#111`–`#116`), the implementer → parent Overseer → fresh `/verify-simon` loop ran cleanly, and caught 2 real Major doc regressions on `#116` Pass 1 (`autolink` preset omission and bulk-replace corruption of `docs/PRESETS.md`'s `## Deprecated v1.1 Aliases` row).
- **[2026-12-31, `#116`] Blanket "zero matches for `<old-symbol>`" acceptance criteria cause over-deletion in deprecation tables**: Writing *"zero `standardPreset`"* in Ticket `#116` caused the implementer to overwrite the intentional `## Deprecated v1.1 Aliases` mapping row in `docs/PRESETS.md`. Future deprecation/cleanup tickets should explicitly exempt deprecation/migration tables (`CHANGELOG.md`, `## Deprecated ...`).

## Codebase Refactors
- **[Fixed in `#32`]** `engine.ts` Phase 1 blank-line split collapsed blank lines inside fenced code blocks (now preserved via `context.raw`).
- **[Fixed in `#33`]** Demo test drift (`modules-registry.test.ts` and `app-check.test.ts`).
- **Audited `regexExceptWhen.js` (skipped)**: Only `autolink.ts` and `typography.ts` currently skip protected spans via precompiled `.split()`. However, the audit noted that `bold.ts`, `italics.ts`, and `footnotes.ts` do not yet skip Phase-5 `<a>`/`<img>` tags (so `*`/`_`/`[^id]` inside an `href`/`alt` attribute can be matched). If we harden those modules, extract a tiny 4-line `TAG_OR_SENTINEL_SPLIT` / `mapOutside` helper in `src/utils.ts` (Rule of Three, ~0 B Core / -10 to +15 B Full).
- **[2026-12-31, `#115` cleanup candidates]**: (1) Remove unused legacy `renderHtml` export in `src/internal/commonmark/render.ts` (~300 lines dead code now that `commonmarkSpec` uses `renderToIR`, which will also trim `commonmarkSpec` + Full Library bundle sizes); (2) consider tracking backslash-escaped extension triggers (`\$x^2$`) when composing `math()`/`strikethrough()` on `commonmarkSpec()`.
- **[2026-12-31, `#114` hardening candidate]**: Pre-existing same-line `while (true)` list-marker nesting loop in `src/modules/lists.ts` (`"- ".repeat(n)`) scales super-linearly (`n=6000: 220ms`) — add a nesting depth cap in a future hardening pass.

## Proactive Initiative Calibration (`plenty` mode)
- *(log CEO keep/discard feedback on proactive bonus work here)*
