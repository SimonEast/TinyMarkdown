# TinyMarkdown — Overseer State

- **Budget mode**: `plenty`
- **Budget telemetry command**: `none`
- **Last updated**: 2026-12-16

## Current Strategic Focus
- **Wave 3 (`#57`, `#58`, `#60`) VERIFIED (`PASS`) & MERGED SEPARATELY ON `main`**:
  - `#57` 5 new tree-shakable presets (`qaPreset`, `gfmSafePreset` for **GitHub Issues & Pull Requests**, `gfmPreset`, `commonmarkPreset`, `commonmarkWithFullEntitiesPreset`) + dedicated `docs/PRESETS.md` + concise `README.md` + `index.html` playground preset buttons: `ready-for-review` (merged).
  - `#58` Easy CommonMark 0.31.2 Parity Wins — Bundle 1 (`fullCommonMark` **`554/652 → 590/652 = 90.5%`**, `+36` examples, 15 sections at 100%, Core Engine unchanged at `847 B` gzip): `ready-for-review` (merged).
  - `#60` Test Coverage Audit, Gap-Fill & README Highlight (`@vitest/coverage-v8`, `npm run test:coverage`, +67 targeted tests, **33 files / 1,819 tests**, `src/` coverage **98.92% Stmts / 95.57% Branch / 100% Funcs / 99.38% Lines**, `+0 B` runtime): `ready-for-review` (merged).
  - Refreshed `demo/build-stats.json`, `tests/conformance/baseline.json`, and `README.md` on `main`.
- **Launching Next (`Status: ready`)**:
  - **`#59`**: CommonMark 0.31.2 Setext Headings & Blockquote Lazy Continuation (`+9–15` examples → targeting `~92–93%`).
- **Queued After `#59`**:
  - **Release Workflow doc** (version bumping, changelog, git tags, GitHub Releases, npm publish).
  - **`#53` Hardcore Pre-v1.0 Red Team Audit** (`Status: open`, `Review: gate` — once feature set stabilizes).

## Active Queue (Multi-Request Checklist)
- `#1`–`#40` `[x]` Waves 1–7, `#49`/`#54`/`#55`/`#56` merged & pushed (`268c32f`), MIT license, `docs/deploy-pages.yml` template saved, never-squash rule recorded in `AGENTS.md` (`1a7f70c`)
- `#41 [Task]` `[x]` `#57` New tree-shakable presets + `docs/PRESETS.md` + `gfmSafePreset` GitHub Issues/PRs callout — verified `PASS` (`c_ca76f2c509ae63d5`), merged separately
- `#42 [Task]` `[x]` `#58` CommonMark Easy Wins Bundle 1 (`90.5%`, `+36`) — verified `PASS` (`c_2f588774ddb7a5b8`), merged separately
- `#43 [Task]` `[x]` `#60` Test coverage audit, gap-fill & README highlight (`99.38%` lines / `95.57%` branch / `100%` funcs) — verified `PASS` (`c_76f257fa3196aa70`), merged separately
- `#44 [Task]` `[/]` `#59` CommonMark Setext Headings & Blockquote Lazy Continuation — launching next in isolated worktree after `main` push

## Pending CEO Decisions / `ready-for-review`
- `#49`, `#54`, `#55`, `#56`, `#57`, `#58`, `#60` are `ready-for-review` on `main`.

## Deferred Cleanup Queue
- Merged worktrees on disk safe to batch-prune later: `TinyMarkdown-t49-entities-082833`, `TinyMarkdown-t54-docsstats-082131`, `TinyMarkdown-t55-ghpages-082131`, `TinyMarkdown-t56-npmprep-082131`, `TinyMarkdown-t57-presets-085409`, `TinyMarkdown-t58-cmwins1-085409`, `TinyMarkdown-t60-coverage-085409` (plus their local `agent/*` branches).

## Rolling Handoff Note
- Merged `#57`, `#58`, and `#60` separately onto `main` (zero squashing), refreshed `demo/build-stats.json`, `tests/conformance/baseline.json` (`590/652 = 90.5%`), and `README.md` (`1,819` tests, `99.38%` line / `95.57%` branch / `100%` function coverage). Pushing `main` and launching `#59` next.
