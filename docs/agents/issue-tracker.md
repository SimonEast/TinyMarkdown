# Issue tracker: Local Markdown

For an overview of open issues, run the terminal command `list-issues --format md` from any folder in this repo.
- `list-issues --format md --feature <feature-slug>` lists only issues for a single feature
- `list-issues --format md --resolved` includes `resolved` and `wontfix` issues
- `list-issues --next-id` returns the next available issue number
- `npm run list-issues` is the same command, but defaults to console table output (for humans, not agents)

Issues and specs for this repo live as markdown files in `.scratch/`.

## Conventions

- Most issues belong in a `general` folder. New feature folders should only be created for major new projects or milestones that require a lengthy spec and multiple tickets, not for bugfixes and small enhancements.
- Keep ticket numbers unique across the entire issue tracker.
- One feature per directory: `.scratch/<feature-slug>/`
- The spec is `.scratch/<feature-slug>/spec.md`
- Implementation issues are one file per ticket at `.scratch/<feature-slug>/issues/<NN>-<slug>.md`, numbered from `01`, never a single combined tickets file
- Triage state is recorded as a `Status:` line near the top of each issue file (see `triage-labels.md` for the role strings)
- Comments and conversation history append to the bottom of the file under a `## Comments` heading

## When a skill says "publish to the issue tracker"

Create a new file under `.scratch/<feature-slug>/` (creating the directory if needed).

## When a skill says "fetch the relevant ticket"

Read the file at the referenced path. The user will normally pass the path or the issue number directly.

## Wayfinding operations

Used by `/wayfinder`. The **map** is a file with one **child** file per ticket.

- **Map**: `.scratch/<effort>/map.md` (the Notes / Decisions-so-far / Fog body).
- **Child ticket**: `.scratch/<effort>/issues/NN-<slug>.md`, numbered from `01`, with the question in the body. A `Type:` line records the ticket type (`research`/`prototype`/`grilling`/`task`); a `Status:` line records `claimed`/`resolved`.
- **Blocking**: a `Blocked by: NN, NN` line near the top. A ticket is unblocked when every file it lists is `resolved`.
- **Frontier**: scan `.scratch/<effort>/issues/` for files that are open, unblocked, and unclaimed; first by number wins.
- **Claim**: set `Status: claimed` and save before any work.
- **Resolve**: append the answer under an `## Answer` heading, set `Status: resolved`, then append a context pointer (gist + link) to the map's Decisions-so-far in `map.md`.
