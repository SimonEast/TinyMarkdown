# TinyMarkdown — Overseer State

- **Budget mode**: `plenty`
- **Budget telemetry command**: `none`
- **Last updated**: 2026-12-16

## Current Strategic Focus
- **Waves 1–6 (`#31`–`#43`)**: All 13 Overseer tickets complete, verified with fresh `/verify-simon` `PASS`, merged to `main`, and pushed (`a6c263b`).
  - **Tests**: 25/25 files, **1,148 / 1,148 tests passing** (0 failed, 0 skipped; includes 67 `security.test.ts`, 341 `html-obfuscation.test.ts`, 7 headless Chrome `ui.test.ts`).
  - **CommonMark 0.31.2**: `standard` **316/652 (48.5%, +102)**, `fullSafe` **319/652 (48.9%, +98)**, `fullCommonMark` **326/652 (50.0%, +96)**.
  - **GFM Extensions**: **5 of 5** covered (`tables`, `autolink`, `htmlWhitelist` stricter than tagfilter, opt-in `strikethrough` 174 B gzip, opt-in `taskLists` 247 B gzip).
  - **Bundle Sizes**: Core **847 B** gzip (`<= 1,024 B`, PASS); Presets **4,158 B** gzip (flexible/tracked pre-1.0); Full Library (21 modules) **7,480 B** gzip (flexible/tracked pre-1.0).
- **Active Now**: Backslash escapes audit across all 21 modules (`c_f3512d12dcbf067e` running) → Ticket `#44` (fixes + unit tests), then **v1.0 Release Track**.

## Active Queue (Multi-Request Checklist)
- `#1`–`#21` `[x]` Waves 1–6 (`#31`–`#43`), `docs/SECURITY.md`, Git retro, `regexExceptWhen` audit + Drive upload, GFM parity breakdown
- `#22 [Task]` `[ ]` v1.0 Release Track (README + GitHub Pages + npm prep + release workflow) — queued after `#23`
- `#23 [Task]` `[/]` Backslash escapes audit across all 21 modules (`c_f3512d12dcbf067e` running) + unit tests + fix obvious gaps + answer CommonMark vs manual audit question
- `#24 [Q]` `[x]` Code fence language identifiers check (`src/modules/codeBlocks.ts`: sanitized `class="language-..."` on `<code>`, not `<div>`)
- `#25 [Task]` `[x]` Loosen Presets & Full Library size budgets in `scripts/verify-size.mjs` and `goals.md` for pre-1.0 build phase (Core `<= 1,024 B` kept as guardrail)
- `#26 [Task]` `[ ]` Adaptive retro (end-of-cycle skill check)

## Pending CEO Decisions / `ready-for-review`
- `#22`–`#38` and `#40`–`#43` are `ready-for-review` on `main` (`#39` is `resolved`).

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
- Loosened Presets/Full budgets to flexible/informational in `scripts/verify-size.mjs` and `goals.md`. `c_f3512d12dcbf067e` (Backslash Escape Auditor) is currently auditing all 21 modules; once it completes, create & run Ticket `#44` (fixes + unit tests), then move to v1.0 Release Track (`#22`).
