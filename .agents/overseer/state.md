# TinyMarkdown — Overseer State

- **Budget mode**: `plenty`
- **Budget telemetry command**: `none`
- **Last updated**: 2026-12-18

## Current Strategic Focus
- **`v1.1.0` tagged & pushed on `main` — awaiting maintainer local `npm publish --access public`**:
  - Synced `README.md` and `index.html` stats (`40` modules, `912 bytes` core, `20.46 KB` presets, `36.15 KB` full, `3,596` tests, `99.06%` line / `95.96%` branch / `99.39%` function coverage).
  - Passed all `docs/RELEASE.md` Step 2 verification gates + Step 4.1 `npm pack` tarball inspection (`tinymkdown-1.1.0.tgz`).
  - Tagged `v1.1.0` and pushed `main` + tag (GitHub Pages auto-deploys `v1.1.0` via `.github/workflows/deploy-pages.yml`).
  - `#67` (`createMarkdownStream`) remains deferred to `Target: v1.2`.

## Active Queue (Multi-Request Checklist)
- `#1 [Task]` `[x]` Cut `v1.1.0` release on `main` (sync `README.md`/`index.html` stats, run all pre-release gates, update `CHANGELOG.md`, run `npm version minor`, inspect `tinymkdown-1.1.0.tgz`, push `main` + tag, hand off Step 4.2 `npm publish --access public`).
- `#2 [Q/Task]` `[ ]` *(Queued for later)* Clarify security audit reporting process so unfixed vulnerability reports do not land on public GitHub before fixes ship (evaluate private storage/reporting options).
- `#3 [Q]` `[ ]` *(Queued for later)* Clarify how to flag discovered vulnerabilities to npm (GitHub Security Advisories → GHSA/CVE → `npm audit`, plus `npm deprecate`) so downstream users are prompted to update.

## Queued Next (Post-Publish)
- Run `docs/RELEASE.md` Step 4.3 (post-publish smoke check against `tinymkdown@latest`) & Step 5 (GitHub Release for `v1.1.0`) once Simon publishes to npm.
- Address `#2` and `#3` above (private security audit storage + npm vulnerability advisory/deprecation workflow).

## Pending CEO Decisions
- Run Step 4.2 locally (`git pull`, `npm whoami`, `npm publish --access public` with 2FA) to ship `tinymkdown@1.1.0` to npm.

## Deferred Cleanup Queue
- Delete merged remote branch `agent/t53-red-team-fixes` (and `v1.1` once confirmed), merged local `agent/*` branches, and old worktrees (`TinyMarkdown-t85-*`, `t86-*`, `t87-*`, `t88-*`, `t83-*`, `t84-*`, `t89-*`, `t90-*`, `t91-*`, `t82-*`) in one future batch cleanup.

## Rolling Handoff Note
- `v1.1.0` is fully verified, tagged, and pushed to GitHub. Awaiting Simon's local `npm publish --access public`; after publish, run Step 4.3 smoke check + Step 5 GitHub Release, then tackle queued security-process questions `#2` and `#3`.
