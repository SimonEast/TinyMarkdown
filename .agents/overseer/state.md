# TinyMarkdown — Overseer State

- **Budget mode**: `plenty`
- **Budget telemetry command**: `none`
- **Last updated**: 2026-12-16

## Current Strategic Focus
- **Waves 1–4 (`#31`–`#38`)**: Complete, fresh `/verify-simon` `PASS`, merged to `main`, pushed (`d4b1ea6`).
- **Wave 5 (In Flight)**:
  - `#39` (Dynamic module counts in `demo/tests/`) — Fresh `/verify-simon` verifier running.
  - `#40` (CommonMark high-priority inline formatting & escapes) — Implementer running in isolated worktree.
  - `#41` (CommonMark high-priority block-level polish) — Implementer running in isolated worktree.
- **Wave 6 (Queued / Starting)**:
  - `#42` (Opt-in `strikethrough` module `~~text~~`) — Ready to launch in isolated worktree.
  - `#43` (Opt-in `taskLists` module `- [ ]` / `- [x]`) — Queued right after `#41` merges so it builds cleanly on updated `lists.ts`.
- **Next Up**: **v1.0 Release Track** (README with honest comparison table, GitHub Pages one-pager + demo, npm package prep, release workflow).

## Active Queue (Multi-Request Checklist)
- `#1`–`#16` `[x]` Waves 1–4 (`#31`–`#38`), `docs/SECURITY.md`, Git retro, `regexExceptWhen` audit + Drive upload, GFM parity breakdown
- `#17 [Task]` `[/]` Ticket `#39`: Replace hardcoded module counts in `demo/tests/` (verifying)
- `#18 [Task]` `[x]` Triage highest-priority CommonMark real-world user gaps → created `#40` & `#41`
- `#19 [Task]` `[/]` Implement `#40` (inline) & `#41` (blocks)
- `#20 [Task]` `[/]` Ticket `#42`: Opt-in `strikethrough` module (`~~text~~`)
- `#21 [Task]` `[ ]` Ticket `#43`: Opt-in `taskLists` module (`- [ ]` / `- [x]`, after `#41` merges)
- `#22 [Task]` `[ ]` v1.0 Release Track (README + GitHub Pages + npm prep + release workflow)

## Pending CEO Decisions / `ready-for-review`
- `#22`–`#38` are all `ready-for-review` on `main`.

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
- Created `#42` (`strikethrough`) and `#43` (`taskLists`) per CEO direction while Wave 5 (`#39` verify, `#40` inline, `#41` blocks) is in flight.
