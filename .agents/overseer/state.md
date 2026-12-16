# TinyMarkdown — Overseer State

- **Budget mode**: `plenty`
- **Budget telemetry command**: `none`
- **Last updated**: 2026-12-16

## Current Strategic Focus
- **Wave 1 (Complete & Merged to `main`)**: `#31` (Security Hardening), `#33` (Focus c: Chrome auto-discovery, demo tests, `verify-size.mjs --check`, module XSS tests), `#34` (CommonMark 0.31.2 conformance runner).
- **Wave 2 (In Flight)**: `#32` (Nested Code Blocks fixes), `#35` (`autolink` module with opt-in `emails` & common-TLD `bareDomains`), `#36` (`typography` module).
- **Wave 3 (Queued)**: `#37` (Unusual/obfuscated HTML tags security test matrix — spaces, tabs, entities, control chars, line returns).

## Active Queue (Multi-Request Checklist)
- `#1 [Task]` `[x]` Bootstrap `.agents/overseer/` and `AGENTS.md` push policy (`8fbcf3b`)
- `#2 [Q]` `[x]` Answer autolink/typography/dash feature status
- `#3 [Task]` `[x]` Focus (a): Review `#22`–`#30`
- `#4 [Task]` `[x]` Focus (c): Audit bundle, demo UI, coverage
- `#5 [Task]` `[x]` Audit nested fenced code blocks
- `#6 [Task]` `[x]` Research external conformance suites
- `#7 [Task]` `[x]` Wave 1: `#31`, `#33`, `#34` implemented, fresh `/verify-simon` `PASS`, merged to `main`
- `#8 [Task]` `[/]` Wave 2: `#32` (Nested Code Blocks), `#35` (`autolink`), `#36` (`typography`) + fresh `/verify-simon`
- `#9 [Task]` `[ ]` Wave 3: `#37` (Unusual/obfuscated HTML tags security test matrix) + fresh `/verify-simon`
- `#10 [Task]` `[ ]` Adaptive retro & final batch review of `#22`–`#37`

## Pending CEO Decisions / `ready-for-review`
- `#22`–`#30` and `#31`, `#33`, `#34` are `ready-for-review` on `main` (all security issues from `#24`, `#26`, `#27`, `#28` are now fixed by `#31`).

## Deferred Cleanup Queue
- `git worktree remove /home/spark/work/TinyMarkdown-t31-041551 && git branch -d agent/t31-security`
- `git worktree remove /home/spark/work/TinyMarkdown-t33-041551 && git branch -d agent/t33-audit-fixes`
- `git worktree remove /home/spark/work/TinyMarkdown-t34-041551 && git branch -d agent/t34-conformance`

## Rolling Handoff Note
- Wave 1 (`#31`, `#33`, `#34`) passed fresh `/verify-simon` verification and merged cleanly to `main`. Ticket `#37` created for unusual/obfuscated HTML tags. Dispatching Wave 2 (`#32`, `#35`, `#36`) next.
