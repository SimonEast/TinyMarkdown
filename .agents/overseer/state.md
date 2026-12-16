# TinyMarkdown — Overseer State

- **Budget mode**: `plenty`
- **Budget telemetry command**: `none`
- **Last updated**: 2026-12-16

## Current Strategic Focus
- **Waves 1–4 (Complete, Fresh `/verify-simon` `PASS`, Merged to `main` & Pushed)**:
  - Wave 1: `#31` (Security Hardening), `#33` (Focus c: Chrome auto-discovery, demo tests, `verify-size.mjs --check`, module XSS tests), `#34` (CommonMark 0.31.2 conformance runner).
  - Wave 2: `#32` (Nested Code Blocks fixes), `#35` (`autolink` module with opt-in `emails` & common-TLD `bareDomains`), `#36` (`typography` module).
  - Wave 3: `#37` (341-test persistent HTML obfuscation suite + fixed `SEC-08` & `SEC-09`).
  - Wave 4: `#38` (Fenced code blocks inside blockquotes via minimal post-blockquote pass, +27 B Full gzip / +0 B Core).
- **Completed Audit (`#13`)**: Audited `GDrive/Dev2/MY LIBS/baseline/regexExceptWhen.js` (+ tests). Verdict: **Skip** incorporating `regexExceptWhen.js`; keep TinyMarkdown's sentinel stashing + precompiled `.split()`, and defer a tiny shared `mapOutside` / `TAG_OR_SENTINEL_SPLIT` helper until a 3rd Phase-5 module needs it (e.g., if hardening `bold`/`italics`/`footnotes` against matching inside `<a>`/`<img>` attributes).

## Active Queue (Multi-Request Checklist)
- `#1 [Task]` `[x]` Bootstrap `.agents/overseer/` and `AGENTS.md` push policy (`8fbcf3b`)
- `#2 [Q]` `[x]` Answer autolink/typography/dash feature status
- `#3 [Task]` `[x]` Focus (a): Review `#22`–`#30`
- `#4 [Task]` `[x]` Focus (c): Audit bundle, demo UI, coverage
- `#5 [Task]` `[x]` Audit nested fenced code blocks
- `#6 [Task]` `[x]` Research external conformance suites
- `#7 [Task]` `[x]` Wave 1: `#31`, `#33`, `#34` implemented, fresh `/verify-simon` `PASS`, merged to `main` (`902719e`)
- `#8 [Task]` `[x]` Create `docs/SECURITY.md` living audit reference and link from `AGENTS.md` (`5a309cd`)
- `#9 [Task]` `[x]` Wave 2: `#32`, `#35`, `#36` implemented, fresh `/verify-simon` `PASS`, merged to `main` (`5a8a1dc`)
- `#10 [Task]` `[x]` Wave 3: `#37` (Unusual/obfuscated HTML tags persistent suite + `SEC-08`/`SEC-09` fixes) merged to `main` (`01092b3`)
- `#11 [Task]` `[x]` Wave 4: `#38` (Fenced code blocks inside blockquotes, `#29` Point E) merged to `main` (`1f0e9d5`)
- `#12 [Q]` `[x]` Multi-subagent Git workflow retro & friction analysis
- `#13 [Task]` `[x]` Audit `GDrive/Dev2/MY LIBS/baseline/regexExceptWhen.js` (+ tests) for minimal reuse in TinyMarkdown
- `#14 [Task]` `[x]` Adaptive retro & final sign-off

## Pending CEO Decisions / `ready-for-review`
- `#22`–`#38` are all `ready-for-review` on `main` (all security issues from `#24`, `#26`, `#27`, `#28` fixed by `#31` & `#37`; `#31`–`#38` all verified with fresh `/verify-simon` `PASS`, 896/896 tests passing).

## Deferred Cleanup Queue
- `git worktree remove /home/spark/work/TinyMarkdown-t31-041551 && git branch -d agent/t31-security`
- `git worktree remove /home/spark/work/TinyMarkdown-t33-041551 && git branch -d agent/t33-audit-fixes`
- `git worktree remove /home/spark/work/TinyMarkdown-t34-041551 && git branch -d agent/t34-conformance`
- `git worktree remove /home/spark/work/TinyMarkdown-t32-042840 && git branch -d agent/t32-codeblocks`
- `git worktree remove /home/spark/work/TinyMarkdown-t35-042840 && git branch -d agent/t35-autolink`
- `git worktree remove /home/spark/work/TinyMarkdown-t36-042840 && git branch -d agent/t36-typography`
- `git worktree remove /home/spark/work/TinyMarkdown-t37-044151 && git branch -d agent/t37-html-obfuscation`
- `git worktree remove /home/spark/work/TinyMarkdown-t38-044652 && git branch -d agent/t38-quoted-codeblocks`

## Rolling Handoff Note
- All 14 queued items are complete and pushed to `main`. Awaiting CEO `"Approved"` on `#22`–`#38` and direction on next wave (v1.0 README + GitHub Pages + release workflow, or hardening `bold`/`italics`/`footnotes` against matching inside `<a>`/`<img>` attributes using a tiny shared `mapOutside` helper).
