# Local Issue Tracker

Read the central cross-repo issue tracker conventions at [`../.agents/issue-tracker.md`](../../.agents/issue-tracker.md).

- **Tracker root for this repo**: `.scratch/tinymarkdown/` *(legacy layout: `.scratch/<feature-slug>/issues/<NN>-<slug>.md`, `map.md`, `spec.md`; follow this existing structure until migrated to `.agents/tracks/`)*.
- **Triage labels**: See [`triage-labels.md`](triage-labels.md).
- **List issues**: `list-issues --format md` (or `--feature <slug>`, `--resolved`)
- **Next unique ticket ID**: `list-issues --next-id`
