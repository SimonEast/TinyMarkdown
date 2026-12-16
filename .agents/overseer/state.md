# TinyMarkdown — Overseer State

- **Budget mode**: `plenty`
- **Budget telemetry command**: `none`
- **Last updated**: 2026-12-16

## Current Strategic Focus
1. **Urgent Security Hardening (`#31`)**: Fix 3 confirmed live XSS bugs (`#24` footnotes fallback, `#26` htmlWhitelist entity-encoded protocol bypass & `<video poster>`, `#28` engine `\u001A` sentinel spoofing) + 1 ReDoS (`links.ts`/`images.ts`) + `#27` priority collision before closing `#24`, `#26`, `#27`, `#28`.
2. **Immediate Focus (a)**: Close out clean `ready-for-review` tickets (`#22`, `#23`, `#25`, `#29`, `#30`) once CEO replies `"Approved"`; hold `#24`, `#26`, `#27`, `#28` until `#31` passes `/verify-simon`.
3. **Nested Code Blocks Fixes (`#32`)**: Fix inline triple-backtick hijack, tab-indented fence bug, and blank-line preservation.
4. **Immediate Focus (c) Cleanup (`#33`)**: Fix Linux Chrome path in `ui.test.ts`, update demo registry tests to all 17 modules, add `--check` + size budgets to `verify-size.mjs`, and close module XSS test gaps.
5. **New CEO-Requested Modules (`#35`, `#36`)**: Implement `autolink` (safe protocols only) and `typography` (smart quotes, en/em-dashes, ellipsis).
6. **Conformance Test Harness (`#34`)**: Ready to promote to `ready` once CEO confirms priority.
7. **Deferred (`b`)**: Remaining extra modules (classes, fences, attributes, tabs, code block titles/styles) + v1 README/GitHub Pages/release workflow.

## Active Queue (Multi-Request Checklist)
- `#1 [Task]` `[x]` Bootstrap `.agents/overseer/` (`goals.md`, `state.md`, `friction.md`) and document Git push policy in `AGENTS.md` (`8fbcf3b`)
- `#2 [Q]` `[x]` Answer: Do we have features for auto-hyperlinking URLs, smart quotes / typography, or en/em-dashes? (Answered: none yet; confirmed absent from `src/modules/`, `#29`, `spec.md`)
- `#3 [Task]` `[x]` Immediate Focus (a): Review `ready-for-review` tickets `#22`–`#30` (completed — 3 XSS + 1 ReDoS + priority collision logged in `#31`)
- `#4 [Task]` `[x]` Immediate Focus (c): Audit bundle size, demo UI, and test coverage (completed — logged in `#33`)
- `#5 [Task]` `[x]` Audit nested fenced code blocks (completed — logged in `#32`)
- `#6 [Task]` `[x]` Research importing external unit test suites (CommonMark, GFM, `markdown-it`, `marked`, MultiMD, XSS) (completed — logged in `#34`)
- `#7 [Task]` `[ ]` Execute `#31` (Urgent XSS/ReDoS security hardening) + fresh `/verify-simon`
- `#8 [Task]` `[ ]` Execute `#32` (Nested code blocks fixes) & `#33` (Focus c demo/UI/size fixes)
- `#9 [Task]` `[ ]` Execute `#35` (`autolink` module) & `#36` (`typography` module)
- `#10 [Task]` `[x]` Adaptive retro (friction harvested to `friction.md`)

## Pending CEO Decisions / `ready-for-review`
- **Ready for `"Approved"` now (security-clean):** `#22`, `#23`, `#25`, `#29`, `#30` (note: pre-Overseer tickets lack a recorded `/verify-simon` brake).
- **Hold until `#31` lands:** `#24`, `#26`, `#27`, `#28`.
- **Ready to dispatch immediately on CEO go-ahead:** `#31` (Security), `#32` (Nested Code Blocks), `#33` (Focus c / Linux UI tests), `#35` (`autolink`), `#36` (`typography`), plus optional `#34` (Conformance runner).

## Deferred Cleanup Queue
- *(empty)*

## Rolling Handoff Note
- All bootstrap and audit/research work is complete and ticketed (`#31`–`#36`). Awaiting CEO approval on `#22`/`#23`/`#25`/`#29`/`#30` and go-ahead to dispatch implementation subagents starting with `#31` (Security), `#32` (Code Blocks), `#35` (`autolink`), and `#36` (`typography`).
