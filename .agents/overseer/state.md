# TinyMarkdown — Overseer State

- **Budget mode**: `plenty`
- **Budget telemetry command**: `none`
- **Last updated**: 2026-12-16

## Current Strategic Focus
- **Waves 1–7 (`#31`–`#44`)**: All 14 Overseer tickets complete, verified with fresh `/verify-simon` `PASS`, merged to `main`, and pushed.
  - **Tests**: 26/26 files, **1,235 / 1,235 tests passing** (0 failed, 0 skipped; includes 77 `backslash-escapes.test.ts`, 77 `security.test.ts`, 341 `html-obfuscation.test.ts`, 7 headless Chrome `ui.test.ts`).
  - **Bundle Sizes**: Core **847 B** gzip (`<= 1,024 B`, PASS); Presets **4,287 B** gzip (flexible pre-1.0); Full Library (21 modules) **7,879 B** gzip (flexible pre-1.0).
- **Active Now**: **CommonMark Wave 2 — Batch 1** (`#45` Reference-style Links & Images, `#46` Lists & List Items Polish, `#47` Unified O(N) Emphasis & Strong Delimiter Stack), followed by Batch 2 (`#48` Autolinks + `indentedCodeBlocks` fixes, plus `#50` HTML Blocks/Raw HTML if green-lit), then **v1.0 Release Track**.

## Active Queue (Multi-Request Checklist)
- `#1`–`#21` `[x]` Waves 1–6 (`#31`–`#43`), `docs/SECURITY.md`, Git retro, `regexExceptWhen` audit + Drive upload, GFM parity breakdown
- `#22 [Task]` `[ ]` v1.0 Release Track (README + GitHub Pages + npm prep + release workflow) — queued after CommonMark Wave 2
- `#23 [Task]` `[x]` Ticket `#44`: Backslash escapes fixes across 6 modules (`SEC-11`) & 21-module unit/security tests (`ready-for-review`, merged & pushed)
- `#24 [Q]` `[x]` Code fence language identifiers check (`codeBlocks.ts` sanitized `class="language-..."` on `<code>`)
- `#25 [Task]` `[x]` Loosen Presets & Full Library size budgets in `scripts/verify-size.mjs` and `goals.md` for pre-1.0 (`6149d70`)
- `#26 [Task]` `[ ]` Adaptive retro (end-of-cycle skill check)
- `#27 [Task]` `[/]` CommonMark Wave 2 (Items 1–4: `#45` Reference Links/Images, `#46` Lists/List Items, `#47` Emphasis/Strong Delimiter Stack, `#48` Autolinks + Indented Code) — Batch 1 (`#45`–`#47`) launching now
- `#28 [Q]` `[x]` Nested emphasis/strong parsing design (unified O(N) CommonMark delimiter stack)
- `#29 [Task]` `[x]` Logged low-priority `Status: open` Ticket `#49` for optional opt-in `htmlEntities` module
- `#30 [Q]` `[x]` Raw HTML + HTML blocks gaps (`fullCommonMark`: `3/44` & `9/20`) and Tabs (`2/11`) assessment

## Pending CEO Decisions / `ready-for-review`
- `#22`–`#38`, `#40`–`#44` are `ready-for-review` on `main` (`#39` is `resolved`, `#49` is `open`).
- Confirm whether to include **HTML Blocks & Strict Raw HTML (`#50`)** in Wave 2 Batch 2 alongside `#48`.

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
- `git worktree remove /home/spark/work/TinyMarkdown-t44-062110 && git branch -d agent/t44-backslash-escapes`

## Rolling Handoff Note
- Ticket `#44` verified (`PASS`), merged to `main`, and pushed (1,235/1,235 tests, Core `847 B` gzip). Launching CommonMark Wave 2 Batch 1 (`#45`, `#46`, `#47`) in parallel isolated worktrees.
