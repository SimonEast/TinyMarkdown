# TinyMarkdown — Overseer State

- **Budget mode**: `plenty`
- **Budget telemetry command**: `none`
- **Last updated**: 2026-12-18

## Current Strategic Focus
- **`v1.1.0` published to npm (`tinymkdown@1.1.0`) & pushed to `main` (`12d5975`)**:
  - All `docs/RELEASE.md` verification gates passed (`53/53` files, `3,596/3,596` tests, `99.06%` line / `95.96%` branch / `99.39%` function coverage, `912 bytes` core gzipped, `603/652` CommonMark).
  - Step 4.2 (`npm publish --access public`) completed by Simon (npm async processing queue active); Step 4.3 smoke check queued to re-verify once npm finishes indexing `1.1.0`.
  - Step 5 GitHub Release (`v1.1.0`) ready via GitHub Web UI (`gh` CLI unauthenticated in VM).
  - `#67` (`createMarkdownStream`) remains deferred to `Target: v1.2`.

## Active Queue (Multi-Request Checklist)
- `#1 [Task]` `[x]` Cut `v1.1.0` release on `main` (stats sync, pre-release gates, `CHANGELOG.md`, `npm version minor`, tarball verification, push `main` + tag, published to npm).
- `#2 [Q]` `[x]` Clarify security audit reporting process so unfixed vulnerability reports stay private until fixes ship.
- `#3 [Q]` `[x]` Clarify how to flag discovered vulnerabilities to npm (GitHub Security Advisories → GHSA/CVE → `npm audit`, plus `npm deprecate`) so downstream users are prompted to update.

## Queued Next
- Re-run `docs/RELEASE.md` Step 4.3 (`tinymkdown@1.1.0` ESM/CJS smoke check) once npm finishes processing `1.1.0`.
- Codify the private security-audit reporting workflow into `skills/security-audit-simon/SKILL.md` (and `docs/RELEASE.md` / `docs/SECURITY.md`) once Simon picks his preferred private storage option.

## Pending CEO Decisions
- Pick preferred private location for unfixed security audit reports (e.g., private GitHub Security Advisory draft vs. private `SimonEast/.agents` repo / Google Drive / private repo) so we can codify it in `security-audit-simon`.
- Optional: decide whether to publish a GitHub Security Advisory (GHSA) or `npm deprecate` on `tinymkdown@<=1.0.1` for the `v1.1.0` link `rel` / `data-id` fixes.

## Deferred Cleanup Queue
- Delete merged remote branch `agent/t53-red-team-fixes` (and `v1.1` once confirmed), merged local `agent/*` branches, old worktrees (`TinyMarkdown-t85-*`..`t82-*`), and `$HOME/work/tmd-smoke-v110-*` folders in one future batch cleanup.

## Rolling Handoff Note
- `tinymkdown@1.1.0` published to npm and pushed to `main` (`12d5975`, tag `v1.1.0`). Ready to codify private security-audit workflow + npm advisory/deprecation guidance once Simon chooses his preferred approach.
