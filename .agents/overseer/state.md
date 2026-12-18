# TinyMarkdown — Overseer State

- **Budget mode**: `plenty`
- **Budget telemetry command**: `none`
- **Last updated**: 2026-12-18

## Current Strategic Focus
- **`main` (`v1.0.1` at `486caaa`, tag `v1.0.1`)**: `tinymkdown@1.0.0` live on npm; `v1.0.1` README/docs patch ready for local publish. Once Wave 2 + Ticket `#89` complete, Simon wants to merge `v1.1` into `main` and keep live dev on `main` going forward.
- **`v1.1` Wave 1 (`#85`–`#88`)**: All 4 verified (`PASS`) and merged onto `v1.1` (`52/52` test files, `3,528/3,528` tests, Core `912 bytes` gzipped).
- **`v1.1` Wave 2 (`#83`, `#84`, `#89`)**: In flight in parallel worktrees.

## Active Queue (Multi-Request Checklist)
- `#1 [Audit + Fix]` `[x]` `markdown-it` demo parity audit + fixes (`#85` & `#86` verified `PASS` and merged to `v1.1`)
- `#2 [Research + Fix]` `[x]` Streaming trailing-character glitches audit + `stripTrailing`/`mark`/`math` fixes (`#87` verified `PASS` and merged to `v1.1`)
- `#3 [Task]` `[/]` Expand default web demo examples (`demo/app.ts`) → Ticket `#83` (`c_14f776866083f0c8`)
- `#4 [Task]` `[/]` Write comprehensive user docs (`docs/MODULES.md` + linked `docs/PRESETS.md` + LLM partial-Markdown cleanup mention in `README.md` & `index.html`) → Ticket `#84` (`c_ad8eae24be495e4a`)
- `#5 [Audit + Fix]` `[x]` V8 branch coverage audit + P0/P1 tests & 4 dead-branch prunes (`#88` verified `PASS` and merged to `v1.1`)
- `#6 [Task]` `[/]` Auto-update website version from `package.json` + add GitHub Security Policy header to `docs/SECURITY.md` (with private reporting via `https://github.com/SimonEast/TinyMarkdown/security/advisories`) + dedup `htmlEntities` key → Ticket `#89` (`c_dfe48665d8f6b7b5` done, `/verify-simon` `c_d15378ece72a112b` active)
- `#7 [Audit + Fix]` `[ ]` **Post-Wave-2 Defensive Security & Hardening Audit**:
  - Cross-module XSS breakout analysis (including new `v1.1` modules & risky module combinations) + mitigations
  - LLM Markdown syntax slip-up analysis (misnested code blocks, quotes, indents) — vulnerability check & mitigations
  - Major/critical CVEs in other Markdown libraries — verify TinyMarkdown protection + unit test coverage
  - Optional HTML output hardening features (e.g. optional `rel="nofollow"`, etc.)
- `#8 [Q]` `[ ]` Audit all open tickets (`list-issues`) to flag any needing CEO clarification before actioning
- `#9 [Q/Task]` `[ ]` `v1.1` release readiness gap check
- `#10 [Task]` `[ ]` Merge `v1.1` into `main` (keeping live dev on `main` going forward) + push

## Deferred Cleanup Queue
- Delete merged remote branch `agent/t53-red-team-fixes` (`git push origin --delete agent/t53-red-team-fixes`), merged local `agent/*` branches, and prune old worktrees in one future batch cleanup.

## Rolling Handoff Note
- Wave 1 (`#85`–`#88`) is merged and green on `v1.1`. Wave 2 (`#83`, `#84`, `#89`) is finishing in parallel. Right after Wave 2 merges to `v1.1`, run `#7` (defensive security audit + CVE/LLM slip-up/optional hardening check), `#8` (open tickets needing clarification), `#9` (`v1.1` release readiness gap check), and `#10` (merge `v1.1` into `main`).
