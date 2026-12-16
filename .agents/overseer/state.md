# TinyMarkdown — Overseer State

- **Budget mode**: `plenty`
- **Budget telemetry command**: `none`
- **Last updated**: 2026-12-17

## Current Strategic Focus
- **Pre-v1.0 Optimization, `micromark` Benchmarking & Release Prep Complete**:
  - Applied full 4-batch bundle-size optimization pass (`115b8c5`): Full Library `25.38 KB` → **`21.24 KB` gzip** (`-16.3%`), Presets Bundle `24.07 KB` → **`20.18 KB` gzip** (`-16.2%`), Core Engine `926 B` → **`912 B` gzip**, `fullSafe` CommonMark `487` → **`490 / 652` (75.2%)**, `2,263 / 2,263` tests passing (`99.58%` line / `100%` func coverage).
  - Added `micromark` to comparison tables in `README.md` and `index.html`, updated `docs/RELEASE.md` (90% Agent / 10% CEO split + active GitHub Pages workflow), and recorded research in `.scratch/tinymarkdown/research/bundle-optimization-and-micromark.md`.
- **Shelved / Future Ideas**:
  - `htmlBasic` (~800 bytes pragmatic 80/20 trusted-HTML option) — shelved for later consideration.
  - 6 optional split-out candidates from optimization audit (`htmlEntitiesLite`, `autolink` split, `blockquotesSimple`, `headingsAtx`, `referenceImages`, `htmlUnrestrictedInline`) — awaiting CEO direction if desired before or after `v1.0.0`.
- **Website Freshness Queue**:
  - Up to date (`index.html` refreshed with `912 bytes` core, `2,263` tests, `99.58%` line / `100%` func coverage, and `micromark` comparison column).

## Active Queue (Multi-Request Checklist)
- `#1 [Research/Q]` `[x]` Researched `micromark` + assessed state-machine parser applicability across TinyMarkdown (`.scratch/tinymarkdown/research/bundle-optimization-and-micromark.md`)
- `#2 [Task]` `[x]` Added `micromark` to comparison tables in `README.md` and `index.html`
- `#3 [Task]` `[x]` Completed 4-batch module bundle-size optimization pass (`115b8c5`, verified `/verify-simon` `PASS`) + identified 6 split-out candidates
- `#4 [Task]` `[x]` Updated `docs/RELEASE.md` (90% Agent / 10% CEO split + active GitHub Pages workflow)
- `#5 [Q]` `[x]` Audited `list-issues`, `goals.md`, `state.md`, and `friction.md` for remaining pre-v1.0 items

## Pending CEO Decisions / `ready-for-review`
- Ready to cut `v1.0.0` per `docs/RELEASE.md` (or apply any chosen split-out candidates / refresh `docs/PRESETS.md` tree-shaken numbers first).

## Deferred Cleanup Queue
- Delete merged remote branch `agent/t53-red-team-fixes` (`git push origin --delete agent/t53-red-team-fixes`) and local branches (`agent/t53-red-team-fixes`, `agent/bundle-optimization`) in a future batch cleanup.

## Rolling Handoff Note
- Pre-v1.0 bundle optimization, `micromark` comparison updates, and `docs/RELEASE.md` updates are committed and pushed to `main`. Ready for CEO go-ahead to either run `v1.0.0` release prep (Agent Steps 1–4.1) or split out any of the 6 optional micro-modules first.
