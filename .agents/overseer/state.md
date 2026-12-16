# TinyMarkdown — Overseer State

- **Budget mode**: `plenty`
- **Budget telemetry command**: `none`
- **Last updated**: 2026-12-16

## Current Strategic Focus
1. **Immediate Focus (a)**: Review and close out the 9 `ready-for-review` tickets (`#22`–`#30`) with CEO approval.
2. **Immediate Focus (c)**: Audit bundle size, demo UI, and test coverage (including XSS/security posture) before adding new modules.
3. **Nested Code Blocks Audit**: Audit nested fenced code blocks (e.g., 3-backtick inside 4-backtick, backticks inside tildes) and schedule/fix any bugs or quirks.
4. **Conformance Suite Research**: Research importing external test suites (CommonMark, GFM, `markdown-it`, `marked`) to measure and triage parity gaps.
5. **Deferred (`b`)**: Building the next batch of extra modules (classes, fences, attributes, tabs, code block titles/styles, plus potential autolink/typography/dash modules) comes *after* `(a)` and `(c)`.

## Active Queue (Multi-Request Checklist)
- `#1 [Task]` `[/]` Bootstrap `.agents/overseer/` (`goals.md`, `state.md`, `friction.md`) and document Git push policy in `AGENTS.md`
- `#2 [Q]` `[ ]` Answer: Do we have features for auto-hyperlinking URLs, smart quotes / typography improvements, or en-dash/em-dash conversion?
- `#3 [Task]` `[ ]` Immediate Focus (a): Review `ready-for-review` tickets `#22`–`#30` (security/XSS check, verification status, summary for CEO approval)
- `#4 [Task]` `[ ]` Immediate Focus (c): Audit bundle size, demo UI, and test coverage
- `#5 [Task]` `[ ]` Audit nested fenced code blocks (3-in-4 backticks, backticks-in-tildes, etc.) and create ticket(s) for any bugs/quirks
- `#6 [Task]` `[ ]` Research importing external unit test suites (CommonMark, GFM, `markdown-it`, `marked`) for gap triage
- `#7 [Task]` `[ ]` Adaptive retro (harvest friction & suggest any skill updates)

## Pending CEO Decisions / `ready-for-review`
- Tickets `#22`–`#30` in `.scratch/tinymarkdown/issues/` are currently `ready-for-review` (summary pending Subagent #1 audit).

## Deferred Cleanup Queue
- *(empty)*

## Rolling Handoff Note
- Bootstrapping Overseer files and dispatching initial parallel audit/research subagents for `#3`, `#4`, `#5`, and `#6`.
