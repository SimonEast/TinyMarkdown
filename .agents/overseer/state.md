# TinyMarkdown — Overseer State

- **Budget mode**: `plenty`
- **Budget telemetry command**: `none`
- **Last updated**: 2026-12-16

## Current Strategic Focus
- **Wave 4 COMPLETE & MERGED (`#61`, `#63`, `#62` → `#64`, `#59`)**:
  - **`#61`**: Website polish (`index.html`), `bytes`/`KB (> 1.5 KB)` sizing, and 7-preset `scripts/dump-docs-stats.mjs` (`PASS`, `ready-for-review`).
  - **`#63`**: Release Workflow runbook (`docs/RELEASE.md` + starter `CHANGELOG.md`) (`PASS`, `ready-for-review`).
  - **`#62` → `#64`**: TypeScript & IDE DX audit + zero-dependency rolled-up `.d.ts`/`.d.cts` bundler (`scripts/bundle-dts.ts`), dual ESM/CJS `package.json` `exports`, `PluginInput` / `readonly Plugin[]` types, and JSDoc polish (`PASS`, `ready-for-review`).
  - **`#59`**: CommonMark 0.31.2 Setext Headings (`27/27`, 100%) & Blockquote Lazy Continuation (`25/25`, 100%) — lifting `fullCommonMark` from `90.5%` to **`92.5%` (`603/652`)** (`PASS`, `ready-for-review`).
  - **README & Website**: Added `https://simoneast.github.io/TinyMarkdown/` + live interactive demo link to `README.md`, updated `ui.test.ts` to compute formatted bundle sizes dynamically, and refreshed `demo/build-stats.json`, `tests/conformance/baseline.json`, `README.md`, and `index.html`.
- **Shelved / Future Ideas**:
  - `htmlBasic` (~800 B pragmatic 80/20 trusted-HTML option splitting out Type 1–7 CommonMark edge cases) — shelved for later pre-v1.0 bundle optimization consideration.
- **Website Freshness Queue**:
  - Up to date (`index.html` refreshed post-`#59` with `92.5%` / `603 / 652` / `1,873` tests). Standing rule in `AGENTS.md`: code change → `README.md` update → queue website (`index.html`) stats update here.
- **Next Recommended Move**:
  - **`#53` Hardcore Pre-v1.0 Red Team Audit** (`Status: open`, `Review: gate` — XSS, ReDoS, sentinel isolation, and edge-case fuzzing before v1.0 launch).

## Active Queue (Multi-Request Checklist)
- `#1`–`#46` `[x]` Waves 1–7, Wave 3, `htmlUnrestricted` explanation, worktree cleanup, and `AGENTS.md` freshness/sizing rules
- `#47` `[x]` `#61` Website polish (`index.html`) + `bytes`/`KB (> 1.5 KB)` formatting + `scripts/dump-docs-stats.mjs` 7-preset update
- `#48` `[x]` `#62` TypeScript & IDE integration audit + `#64` fix ticket (`.d.ts`/`.d.cts` rollup, dual ESM/CJS `exports`, `PluginInput`, JSDoc)
- `#49` `[x]` `#59` CommonMark 0.31.2 Setext Headings & Blockquote Lazy Continuation (`92.5%` parity)
- `#50` `[x]` `#63` Release Workflow guide (`docs/RELEASE.md` + starter `CHANGELOG.md`)
- `#51` `[x]` Added `https://simoneast.github.io/TinyMarkdown/` + live interactive demo link to `README.md`

## Pending CEO Decisions / `ready-for-review`
- `#49`, `#54`, `#55`, `#56`, `#57`, `#58`, `#59`, `#60`, `#61`, `#63`, `#64` are `ready-for-review` on `main`.

## Deferred Cleanup Queue
- Empty (all Wave 4 merged worktrees archived to `$HOME/work/.old-wt-merged/` and pruned).

## Rolling Handoff Note
- Wave 4 (`#61`, `#63`, `#64`, `#59`) verified `PASS`, merged separately onto `main`, stats/README/website refreshed (`1,873/1,873` tests, `99.43%` line / `95.38%` branch / `100%` func coverage, Core Engine `847 B` gzip, CommonMark `603/652 = 92.5%`), and pushed. Ready for `#53` Red Team Audit next.
