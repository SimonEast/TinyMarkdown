# TinyMarkdown — Overseer State

- **Budget mode**: `plenty`
- **Budget telemetry command**: `none`
- **Last updated**: 2026-12-16

## Current Strategic Focus
- **Wave 1 (Complete & Merged to `main`)**: `#31` (Security Hardening), `#33` (Focus c: Chrome auto-discovery, demo tests, `verify-size.mjs --check`, module XSS tests), `#34` (CommonMark 0.31.2 conformance runner).
- **Wave 2 (Complete & Merged to `main`)**: `#32` (Nested Code Blocks fixes), `#35` (`autolink` module with opt-in `emails` & common-TLD `bareDomains`), `#36` (`typography` module).
- **Wave 3 (In Flight)**: `#37` (Unusual/obfuscated HTML tags persistent security test matrix — spaces, tabs, entities, control chars, line returns).

## Active Queue (Multi-Request Checklist)
- `#1 [Task]` `[x]` Bootstrap `.agents/overseer/` and `AGENTS.md` push policy (`8fbcf3b`)
- `#2 [Q]` `[x]` Answer autolink/typography/dash feature status
- `#3 [Task]` `[x]` Focus (a): Review `#22`–`#30`
- `#4 [Task]` `[x]` Focus (c): Audit bundle, demo UI, coverage
- `#5 [Task]` `[x]` Audit nested fenced code blocks
- `#6 [Task]` `[x]` Research external conformance suites
- `#7 [Task]` `[x]` Wave 1: `#31`, `#33`, `#34` implemented, fresh `/verify-simon` `PASS`, merged to `main` (`902719e`)
- `#8 [Task]` `[x]` Create `docs/SECURITY.md` living audit reference and link from `AGENTS.md` (`5a309cd`)
- `#9 [Task]` `[x]` Wave 2: `#32`, `#35`, `#36` implemented, fresh `/verify-simon` `PASS`, merged to `main` (532/532 tests passing)
- `#10 [Task]` `[/]` Wave 3: `#37` (Unusual/obfuscated HTML tags persistent security test suite) + fresh `/verify-simon`
- `#11 [Task]` `[ ]` Adaptive retro & final executive report

## Pending CEO Decisions / `ready-for-review`
- `#22`–`#36` are all `ready-for-review` on `main` (all security issues from `#24`, `#26`, `#27`, `#28` fixed by `#31`, and `#31`–`#36` all verified with fresh `/verify-simon` `PASS`).

## Deferred Cleanup Queue
- `git worktree remove /home/spark/work/TinyMarkdown-t31-041551 && git branch -d agent/t31-security`
- `git worktree remove /home/spark/work/TinyMarkdown-t33-041551 && git branch -d agent/t33-audit-fixes`
- `git worktree remove /home/spark/work/TinyMarkdown-t34-041551 && git branch -d agent/t34-conformance`
- `git worktree remove /home/spark/work/TinyMarkdown-t32-042840 && git branch -d agent/t32-codeblocks`
- `git worktree remove /home/spark/work/TinyMarkdown-t35-042840 && git branch -d agent/t35-autolink`
- `git worktree remove /home/spark/work/TinyMarkdown-t36-042840 && git branch -d agent/t36-typography`

## Rolling Handoff Note
- Wave 2 (`#32`, `#35`, `#36`) merged cleanly to `main` with 532/532 tests passing and `demo/build-stats.json` refreshed for all 19 modules. Dispatching Wave 3 (`#37`) in an isolated worktree now.
