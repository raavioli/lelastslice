---
id: decision-56
title: >-
  LLS-186.1 is moot now that sessions run on the laptop, and LLS-186.10 and
  LLS-186.11 need reslicing
date: '2026-12-30T04:33:21Z'
status: proposed
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
LLS-186 (the laptop move) was written on 2026-12-26 for a move driven from the Mac over Tailscale, with the Mac kept as the rollback. Two founder rulings since then changed both facts. On 2026-12-29 the laptop became the primary machine for this repo, with sessions running on it, and the Mac pilot is never restarted. On 2026-12-30 the founder approved a plan that asks for this record.

What that does to three tickets, read on main 5d0091c:

- LLS-186.1 builds `.claude/bin/laptop.sh`, a control channel and job runner that starts jobs on the laptop from the Mac. No session drives the laptop from the Mac now, so nothing would call it.
- LLS-186.10 (the demo link cutover) is titled "run from this Mac". Its criterion 1 runs the smoke test through a tunnel from the Mac, its steps call `laptop.sh`, and its criterion 4 drills a rollback to the Mac pilot, which is never restarted.
- LLS-186.11 (the final sweep) runs on the Mac and stops a Mac pilot that is already stopped. It depends on LLS-186.10 and on the Mac still holding work the laptop lacks.

LLS-186.5 and LLS-186.6 also name LLS-186.1 as a dependency. Both are built without it.
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
Proposed, founder to decide. Recommendation: (a).

1. Close LLS-186.1 as not needed, and remove it from the dependencies of LLS-186.5 and LLS-186.6.
2. Reslice LLS-186.10 to run on the laptop: the private check over the tailnet, then the demo link. Drop the Mac tunnel and the drilled rollback to the Mac. The rollback is the previous good sha on the laptop, which `deploy/deploy-local.sh` already keeps.
3. Reslice LLS-186.11 to one Mac cleanup: a sweep that proves the laptop or origin holds everything the Mac holds, then the deletions the founder approves by name.

No ticket is changed by this record. The edits follow the founder's answer.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
With (a), one ticket closes unbuilt and two become smaller. What (a) gives up: there is no second machine to serve the demo if the laptop fails, and a session on another machine has no tool to start a long job on the laptop. It is the wrong choice if the founder expects to work from the Mac again.
<!-- SECTION:CONSEQUENCES:END -->

## Alternatives

<!-- SECTION:ALTERNATIVES:BEGIN -->
(a) Close LLS-186.1 and reslice the other two (recommended).
(b) Park LLS-186.1 instead of closing it, in case work returns to a second machine: keeps the spec visible, and keeps two tickets waiting on it unless the dependency is removed anyway.
(c) Build all three as written: keeps the Mac as a rollback, against the ruling that its pilot is never restarted.
<!-- SECTION:ALTERNATIVES:END -->
