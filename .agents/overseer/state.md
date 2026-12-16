# TinyMarkdown — Overseer State

- **Budget mode**: `plenty`
- **Budget telemetry command**: `none`
- **Last updated**: 2026-12-16

## Current Strategic Focus
- **Waves 1–6 (`#31`–`#43`)**: All 13 Overseer tickets complete, verified with fresh `/verify-simon` `PASS`, merged to `main`, and pushed.
  - **Tests**: 25/25 files, **1,148 / 1,148 tests passing** (0 failed, 0 skipped; includes 67 `security.test.ts`, 341 `html-obfuscation.test.ts`, 7 headless Chrome `ui.test.ts`).
  - **CommonMark 0.31.2**: `standard` **316/652 (48.5%, +102)**, `fullSafe` **319/652 (48.9%, +98)**, `fullCommonMark` **326/652 (50.0%, +96)**.
  - **GFM Extensions**: **5 of 5** covered (`tables`, `autolink`, `htmlWhitelist` stricter than tagfilter, opt-in `strikethrough` 174 B gzip, opt-in `taskLists` 247 B gzip).
  - **Bundle Sizes**: Core **847 B** gzip (`<= 1,024 B`, PASS); Presets **4,158 B** gzip (`+62 B` over initial `4,096 B` budget); Full Library (21 modules) **7,480 B** gzip (`+312 B` over initial `7,168 B` 17-module budget). Flagged for CEO decision (adjust budgets vs. trim 62 B from Presets).
- **Next Up**: **v1.0 Release Track** (README with honest comparison vs. `markdown-it`/`marked`, GitHub Pages one-pager + demo, npm package prep, release workflow).

## Active Queue (Multi-Request Checklist)
- `#1`–`#16` `[x]` Waves 1–4 (`#31`–`#38`), `docs/SECURITY.md`, Git retro, `regexExceptWhen` audit + Drive upload, GFM parity breakdown
- `#17 [Task]` `[x]` Ticket `#39`: Replace hardcoded module counts in `demo/tests/` (`resolved`, `7648fbd`)
- `#18 [Task]` `[x]` Triage highest-priority CommonMark real-world user gaps → created `#40` & `#41`
- `#19 [Task]` `[x]` Implement & verify `#40` (inline + `SEC-10` XSS fix) & `#41` (blocks + ReDoS fix) (`ready-for-review`)
- `#20 [Task]` `[x]` Ticket `#42`: Opt-in `strikethrough` module (174 B gzip, `ready-for-review`)
- `#21 [Task]` `[x]` Ticket `#43`: Opt-in `taskLists` module (247 B gzip, `ready-for-review`)
- `#22 [Task]` `[ ]` v1.0 Release Track (README + GitHub Pages + npm prep + release workflow) — ready to start on CEO green-light

## Pending CEO Decisions / `ready-for-review`
- `#22`–`#38` and `#40`–`#43` are `ready-for-review` on `main` (`#39` is `resolved`).
- **Bundle budget decision**: Presets is `4,158 B` (62 B over `4,096 B`) and Full 21-module library is `7,480 B` (312 B over `7,168 B` set at 17 modules) — confirm whether to raise budgets (e.g., `4.5 KB` Presets / `8.0 KB` Full) or trim 62 B off Presets first.

## Deferred Cleanup Queue
- `git worktree remove /home/spark/work/TinyMarkdown-t31-041551 && git branch -d agent/t31-security`
- `git worktree remove /home/spark/work/TinyMarkdown-t33-041551 && git branch -d agent/t33-audit-fixes`
- `git worktree remove /home/spark/work/TinyMarkdown-t34-041551 && git branch -d agent/t34-conformance`
- `git worktree remove /home/spark/work/TinyMarkdown-t32-042840 && git branch -d agent/t32-codeblocks`
- `git worktree remove /home/spark/work/TinyMarkdown-t35-042840 && git branch -d agent/t35-autolink`
- `git worktree remove /home/spark/work/TinyMarkdown-t36-042840 && git branch -d agent/t36-typography`
- `git worktree remove /home/spark/work/TinyMarkdown-t37-044151 && git branch -d agent/t37-html-obfuscation`
- `git worktree remove /home/spark/work/TinyMarkdown-t38-044652 && git branch -d agent/t38-quoted-codeblocks`
- `git worktree remove /home/spark/work/TinyMarkdown-t39-051324 && git branch -d agent/t39-dynamic-counts`
- `git worktree remove /home/spark/work/TinyMarkdown-t40-cm-inline && git branch -d agent/t40-cm-inline`
- `git worktree remove /home/spark/work/TinyMarkdown-t41-cm-blocks && git branch -d agent/t41-cm-blocks`
- `git worktree remove /home/spark/work/TinyMarkdown-t42-strikethrough && git branch -d agent/t42-strikethrough`
- `git worktree remove /home/spark/work/TinyMarkdown-t43-tasklists && git branch -d agent/t43-tasklists`

## Rolling Handoff Note
- All 5 Wave 5–6 tickets (`#39`–`#43`) verified, merged to `main`, and pushed. Ready for CEO decision on bundle budgets and kickoff of the v1.0 Release Track (`#22`).
