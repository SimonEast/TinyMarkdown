# TinyMarkdown — Friction & Efficiency Backlog

Track recurring subagent hurdles, `/verify-simon` failure patterns, missing docs/tooling, and workflow or refactor proposals.

## Tooling / Scripts / MCPs
- **`demo/tests/ui.test.ts:25` hardcodes macOS Chrome path** (`/Applications/Google Chrome.app/...`), causing `npm run test:ui` and `npx vitest run` to fail on Linux VMs even though `/usr/bin/chromium` and `/usr/bin/google-chrome` are installed. (Ticketed in `#33`.)
- **`npm run size` (`scripts/verify-size.mjs`) mutates `demo/build-stats.json`** on every run (updating timestamp and Linux vs. macOS zlib gzip bytes) and enforces no numeric size budget. Add `--check` mode + budget assertions. (Ticketed in `#33`.)
- **GitHub REST API unauthenticated rate limit (60 req/hr)** hit during conformance research; use npm packages or `raw.githubusercontent.com` pinned to commit SHAs for fixture sync scripts.

## Skills / Docs / `AGENTS.md`
- **Pre-Overseer tickets (`#22`–`#30`) lacked `Review:` tiers and `## Verification brake` sections**, and `#28` had checked-off acceptance criteria that drifted from actual code (`'pre'` hardcoding, `fixListNesting`, `TABLES_ACTIVE` array property still present). Going forward, enforce fresh `/verify-simon` brakes on every ticket.
- Issue tracker lives under `.scratch/tinymarkdown/issues/` (via `docs/agents/issue-tracker.md`) rather than `.agents/tracks/` — always pass the explicit `.scratch/tinymarkdown/issues/` path to subagents.

## Codebase Refactors
- **`engine.ts` Phase 1 blank-line split (`/\n\s*\n/`)** before block hooks causes multiple/whitespace blank lines inside fenced code blocks to collapse (`#32`).
- **Demo test drift**: `modules-registry.test.ts` and `app-check.test.ts` fell behind new modules (`#22`–`#27`), checking only 13/17 modules. (Ticketed in `#33`.)

## Proactive Initiative Calibration (`plenty` mode)
- *(log CEO keep/discard feedback on proactive bonus work here)*
