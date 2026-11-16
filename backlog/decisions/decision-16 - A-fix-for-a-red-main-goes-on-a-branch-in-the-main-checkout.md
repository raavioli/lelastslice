---
id: decision-16
title: A fix for a red main goes on a branch in the main checkout
date: '2026-11-16 14:47'
status: accepted
---
## Context

Session cfc2534c, 2026-11-15. Main 46a69cc failed 2 of 13 cases of .github/scripts/board-check.test.sh, because its fixtures edited LLS-2 assuming the status To Do; LLS-2 had moved to In Progress. All four worktree slots were in use (cap 4). Choices put to the founder: branch the primary checkout, which does not count toward the cap; a one time fifth worktree; fold the fix into the LLS-43 pull request; land lanes with the step red.

## Decision

Decided by the founder on 2026-11-15, by AskUserQuestion: branch the primary checkout, with its own ticket (LLS-48) and pull request.

## Consequences

The primary checkout stays off main until LLS-48 lands. Lane CI reports the board check by name and keeps its two known cases out of each lane's fix loop until then.
