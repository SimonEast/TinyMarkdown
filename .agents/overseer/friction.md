# TinyMarkdown — Friction & Efficiency Backlog

Track recurring subagent hurdles, `/verify-simon` failure patterns, missing docs/tooling, and workflow or refactor proposals.

## Tooling / Scripts / MCPs
- **[Fixed in `#33`]** `demo/tests/ui.test.ts` hardcoded macOS Chrome path; now cross-platform auto-discovered with `[::1]` fallback for Linux VM Chromium policy (`ERR_BLOCKED_BY_ADMINISTRATOR` on `localhost`).
- **[Fixed in `#33`]** `npm run size` mutated `demo/build-stats.json` on every run; added read-only `npm run size:check` + numeric gzip budgets. (Still remember: run `npm run size` + `npm run conformance -- --write-baseline` once on `main` after merging a parallel wave, rather than inside each parallel worktree, to prevent merge conflicts on generated snapshot JSONs.)
- **GitHub REST API unauthenticated rate limit (60 req/hr)** hit during conformance research; use npm packages or `raw.githubusercontent.com` pinned to commit SHAs for fixture sync scripts.
- **Hardcoded module-count assertions collide across parallel module tickets**: Both `#35` (`autolink`) and `#36` (`typography`) incremented `demo/tests/app-check.test.ts` from `17` → `18` in parallel worktrees, causing a post-merge failure (`18` vs `19`). Replace hardcoded counts with dynamic assertions derived from `src/index.ts` / `demo/modules.ts` so parallel module branches never conflict on a magic number.
- **Accumulated merged worktrees in `Deferred Cleanup Queue`**: Running 8 isolated worktrees (`#31`–`#38`) kept parallel waves conflict-free, but deferring `git worktree remove` leaves 8 folders under `$HOME/work/`. A single safe cleanup helper script (or batch command for the CEO) would clear merged worktrees in one shot.

## Skills / Docs / `AGENTS.md`
- **Pre-Overseer tickets (`#22`–`#30`) lacked `Review:` tiers and `## Verification brake` sections**; all `#31`–`#38` tickets now enforce fresh `/verify-simon` brakes.
- **Issue tracker path**: Lives under `.scratch/tinymarkdown/issues/` (via `docs/agents/issue-tracker.md`) rather than `.agents/tracks/` — always pass the explicit `.scratch/tinymarkdown/issues/` path to subagents.
- **Depth-1 subagent verification handoff works smoothly**: Cloud subagents cannot spawn nested subagents, so the Overseer Verification Handoff Rule (implementer stops after Step 7, Overseer spawns fresh `/verify-simon` against the worktree) worked cleanly across all 8 tickets with zero self-verification shortcuts.

## Codebase Refactors
- **[Fixed in `#32`]** `engine.ts` Phase 1 blank-line split collapsed blank lines inside fenced code blocks (now preserved via `context.raw`).
- **[Fixed in `#33`]** Demo test drift (`modules-registry.test.ts` and `app-check.test.ts`).
- **Audited `regexExceptWhen.js` (skipped)**: Only `autolink.ts` and `typography.ts` currently skip protected spans via precompiled `.split()`. However, the audit noted that `bold.ts`, `italics.ts`, and `footnotes.ts` do not yet skip Phase-5 `<a>`/`<img>` tags (so `*`/`_`/`[^id]` inside an `href`/`alt` attribute can be matched). If we harden those modules, extract a tiny 4-line `TAG_OR_SENTINEL_SPLIT` / `mapOutside` helper in `src/utils.ts` (Rule of Three, ~0 B Core / -10 to +15 B Full).

## Proactive Initiative Calibration (`plenty` mode)
- *(log CEO keep/discard feedback on proactive bonus work here)*
