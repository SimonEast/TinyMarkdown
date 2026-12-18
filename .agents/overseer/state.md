# TinyMarkdown — Overseer State

- **Budget mode**: `plenty`
- **Budget telemetry command**: `none`
- **Last updated**: 2026-12-18

## Current Strategic Focus
- **`main` (primary live dev branch — ready for `v1.1.0` release cut)**:
  - `v1.1` merged cleanly into `main`; Wave 1 (`#85`–`#88`), Wave 2 (`#83`, `#84`, `#89`), and Wave 3 (`#90`, `#91`, `#82`) all passed fresh `/verify-simon` audits and are merged via `--no-ff` onto `main`.
  - `#65`, `#66`, `#68`–`#79` marked `Status: resolved`; `#67` (`createMarkdownStream`) deferred to `Target: v1.2`.
  - `CHANGELOG.md` `## [Unreleased]` populated and ready for `v1.1.0` version bump + tag + local `npm publish --access public` (important to publish promptly so npm users receive the security fixes already live on GitHub!).
  - Created `skills/security-audit-simon/SKILL.md` in `SimonEast/.agents` (`7644eb6`) wrapping Cloudflare's `security-audit`.

## Active Queue (Multi-Request Checklist)
- `#1 [Task]` `[x]` Defer `#67` to `v1.2`, resolve verified `#65`/`#66`/`#68`–`#79`, merge `v1.1` into `main`, and record new branching policy in `AGENTS.md`.
- `#2 [Q]` `[x]` Confirm new `main`-branch policy and share red-team performance reflection + flags for future runs.
- `#3 [Task]` `[x]` Create `skills/security-audit-simon/SKILL.md` in `SimonEast/.agents` (`7644eb6`).
- `#4 [Task]` `[x]` Implement, verify (Pass 2 `c_2a7f2b592fb00f44` `PASS`), close out, and merge Ticket `#90` (security hardening `V11-01`–`V11-04`, CEO `rel` policy, `codeBlocks` `safeLang`, opt-in `safeOutput`).
- `#5 [Task]` `[x]` Implement, verify (`c_f7fac9babc9c91dc` `PASS`), close out, and merge Ticket `#91` (20 explicit CVE regression tests across 12 advisories).
- `#6 [Task]` `[x]` Implement, verify (`c_8ecbb52c4172e214` `PASS`), close out, and merge Ticket `#82` (lightweight timing-test check-over).
- `#7 [Task]` `[x]` Sync `demo/build-stats.json`, populate `CHANGELOG.md` `## [Unreleased]`, run full integrated checks (`typecheck`, `vitest run`, `size:check`, `build`, `build:site`), and push `main`.

## Queued Next (Post-Wave-3 / Release)
- **Cut `v1.1.0` release** (`package.json` + `package-lock.json` bump to `1.1.0`, move `CHANGELOG.md` `[Unreleased]` → `[1.1.0]`, tag `v1.1.0`, push, and local `npm publish --access public` — priority so security fixes ship to npm promptly).
- **Website (`index.html`) & `README.md` stats refresh**: Run `npm run docs:stats` and refresh `index.html` module counts/sizes and `README.md` table sort order for `safeOutput` (`1,478 bytes`).

## Pending CEO Decisions
- Green-light cutting `v1.1.0` on `main` (bump `package.json`/`CHANGELOG.md` and tag `v1.1.0` so you can run `npm publish --access public` locally).

## Deferred Cleanup Queue
- Delete merged remote branch `agent/t53-red-team-fixes` (and `v1.1` once confirmed), merged local `agent/*` branches, and old worktrees (`TinyMarkdown-t85-*`, `t86-*`, `t87-*`, `t88-*`, `t83-*`, `t84-*`, `t89-*`, `t90-*`, `t91-*`, `t82-*`) in one future batch cleanup.

## Rolling Handoff Note
- All Wave 3 tickets (`#90`, `#91`, `#82`) passed fresh `/verify-simon` audits, are closed out (`Status: resolved`), merged via `--no-ff` onto `main`, integrated-verified, and pushed. Ready for `v1.1.0` release cut!
