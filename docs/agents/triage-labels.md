# Triage Labels

The skills speak in terms of five canonical triage roles. This file maps those roles to the actual label strings used in this repo's issue tracker.

## Canonical Triage Roles

| Label in mattpocock/skills | Label in our tracker | Meaning                                  |
| -------------------------- | -------------------- | ---------------------------------------- |
| `needs-triage`             | `needs-triage`       | Maintainer needs to evaluate this issue  |
| `needs-info`               | `needs-info`         | Waiting on reporter for more information |
| `ready-for-agent`          | `ready-for-agent`    | Fully specified, ready for an AFK agent  |
| `ready-for-human`          | `ready-for-human`    | Requires human implementation            |
| `wontfix`                  | `wontfix`            | Will not be actioned                     |

## Ticket / Workflow Statuses

| Label / Status     | Meaning                                                                  |
| ------------------ | ------------------------------------------------------------------------ |
| `open`             | Issue created, but may potentially need scoping before work begins        |
| `claimed`          | Issue claimed, developer/agent is working on it                          |
| `ready-for-review` | Dev complete, requires human review and approval                         |
| `resolved`         | Issue has been addressed/resolved                                        |
| `on-hold`          | Issue is temporarily paused or awaiting further action                   |

When a skill mentions a role (e.g. "apply the AFK-ready triage label"), use the corresponding label string from this table.

Edit the "Label in our tracker" column to match whatever vocabulary you actually use.
