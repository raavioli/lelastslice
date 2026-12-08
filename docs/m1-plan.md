# M1 plan: MATH 101 complete and a pilot launch

Written 2026-12-07 on main c545c34. The milestone order is decision-33;
this file is the engineering plan for its first milestone. The platform
(BUILD) session executes it; the curriculum session drafts the episodes.

## The goal

M1 is done when a learner can take MATH 101 from start to finish on the
web, with its tests, Essential Maths has left the campus (decision-24),
and the pilot group and friends can sign in on a hosted address and send
feedback (decision-33, ruling 2).

## The milestones after it (decision-33)

| Milestone | Outcome |
| --- | --- |
| M1 | MATH 101 complete, course card, practice tests, figure kinds, pilot launch |
| M2 | The founder's 12 course path: programs and paths, memory features |
| M3 | The whole 67 course catalogue on the campus, and the drafting studio |
| M4 | The app on every device (Tauri shells), alongside M2 and M3 |
| M5 | Public launch |
| M6 | Shared classes, payments and video |

## How every piece is built

Each ticket is one pull request and one demo, in this order:

1. Ready: the ticket is on the board with its acceptance criteria and
   its dependencies landed (the `ready-done` skill).
2. Plan: the failing tests, the files and the spec sections that change,
   approved by the founder before code (the `lls-ticket` skill, step 4).
3. Build, test first, in its own worktree: UI through `lls-ui-builder`
   (Fable), other code through `lls-implementer` or Cursor.
4. Review by decision-32: deterministic checks, an Opus pass and a
   Cursor pass on another model family, repeated until no high or medium
   finding.
5. CI by the `ci-local` scope map, then the full browser suite where the
   map calls for it.
6. Demo: a running stack with its own database, and the exact steps the
   founder follows, checked by Claude first.
7. The founder reviews the change uncommitted, then the PR, then says
   "merge and push".

## The pieces

Active hours are the measured working time a ticket will take, review
loops included; how they were measured is below. Calendar time is longer:
it adds founder review and decision waits.

| # | Ticket | Piece | Depends on | Active hours | Demo the founder runs |
| --- | --- | --- | --- | --- | --- |
| 1 | LLS-66 | Docs and board land on main by direct push | none | 1 to 3 | A docs push lands on main; a code push is refused |
| 2 | LLS-63 | A content PR adds only its own course to campus.json | none | 2 to 4 | A content PR adding another course is refused, naming the change |
| 3a | LLS-67 | Course card fields in the format and the catalogue | none | 3 to 5 | /api/catalogue shows code, summary and picture |
| 3b | LLS-68 | Course card in the course window | LLS-67 | 4 to 6 | Open a course, read its card, follow a Requires link |
| 4a | LLS-69 | Serve practice tests from the server | none | 3 to 5 | The season test loads from the API |
| 4b | LLS-70 | Practice test page, untimed | LLS-69 | 6 to 10 | Take a season test, see the score and the misses linked to lectures |
| 4c | LLS-71 | Timed tests and score history | LLS-70 | 3 to 5 | A timed test submits itself; past scores survive a reload |
| 5a | LLS-72 | Function plot figure kind | none | 5 to 8 | A lecture shows a function plot; the handout prints it |
| 5b | LLS-73 | Bar plot figure kind | none | 2 to 4 | A lecture shows a bar chart |
| 6a | LLS-74 | Pilot staging deploy | decision-34 | 4 to 8 | Open the staging address on a phone and a laptop |
| 6b | LLS-75 | Real mail for the pilot | LLS-74 | 2 to 4 | A magic link reaches a real inbox and signs in on staging |
| 6c | LLS-76 | Pilot invite list | none | 2 to 4 | An invited email signs in; another does not |
| 6d | LLS-77 | Backups, restore drill, feedback link | LLS-74 | 2 to 4 | The footer's feedback link works; a restore is shown |
| 7 | LLS-78 | Essential Maths leaves the campus | decision-35, first MATH 101 episode | 1 to 2 | The campus shows MATH 101 and no Essential Maths |

Total: 40 to 72 active hours for the platform side of M1.

## How the hours were measured

From the Claude Code session transcripts (873 files, 160,854 events,
2026-11-13 to 2026-12-07), summing the gaps under 15 minutes between
events that touch a ticket's branch or worktree, so idle days and waits
do not count. Script:
scratch/platform-session/hours/measure.py (local, not tracked). A made up
branch measured zero.

| Past ticket | PR size, lines | Active hours |
| --- | --- | --- |
| LLS-60 content label | +105/-38 | 1.2 |
| CI pins | +497/-21 | 1.0 |
| LLS-62 planned courses | +1521/-142 | 4.0 |
| LLS-61 run agent | +1260/-1 | 6.0 |
| LLS-27 axe | +1262/-8 | 6.5 |
| LLS-2 slice 1 notes sync | +4125/-141 | 5.8 |
| guard hardening | +5045/-55 | 9.5 |
| LLS-65 context7 gate | +2499/-127 | 9.9 |
| LLS-45 campus | +12720/-2413 | 17.5 |

Five of these are upper bounds (the measuring session's own commands
named their branches). Each M1 estimate above is an inference from the
nearest past ticket in size and kind, not a measurement.

## Order and calendar

Two lanes run at once: a Claude lane and a Cursor lane (worktree cap:
lelastslice allows 4 Claude and 2 Cursor lanes).

| Week | Claude lane | Cursor lane | Demo at the end |
| --- | --- | --- | --- |
| 1 (Dec 7 to 13) | LLS-66, LLS-63, LLS-67, LLS-68 | LLS-69, LLS-76; LLS-74 once decision-34 is made | Course card live; tests served; invite list |
| 2 (Dec 14 to 20) | LLS-70, LLS-71 | LLS-74, LLS-75, LLS-77 | Take a test; sign in on staging by real mail |
| 3 (Dec 21 to 27) | LLS-72, LLS-73, LLS-78 | Hardening from pilot rehearsal | Full pilot rehearsal on staging |

The calendar is an inference: about 6 to 8 active hours a day across the
two lanes, and founder review on the same day. Each day the founder does
not review or decide moves the week by a day.

## What M1 waits on that the platform does not control

- MATH 101's episodes: decision-36 opens the course with Vectors and
  rebuilds the order from the foundations. No date is set for the content
  until one episode is measured end to end (decision-33).
- decision-34, pilot hosting: host, domain, mail provider, pilot size,
  budget. Accounts and DNS have lead time, so this decision is needed in
  week 1.
- decision-35, how Essential Maths leaves the campus.
- LLS-66 scope, recommended default: a direct push may touch only
  `docs/`, `backlog/` and root Markdown, never `.claude/` or `.githooks/`.

## Risks

- The test page must render every question kind in the bank; a kind with
  no renderer is the largest unknown in LLS-70.
- The function plot needs a safe expression grammar (no `eval`).
- Hosting and mail are calendar bound (DNS, mail verification), not
  bound by code.
- decision-19: the false Notes subtitle text is still live on main; fix
  it before the pilot sees it.
- The merge consent gate in ~/.claude/settings.json is wired, while the
  global CLAUDE.md says it is disabled; a merge may stop at it.

## The pilot demo at the end of M1

On the staging address, from an invited email: sign in by magic link,
open MATH 101 on the campus, read its course card, take the first episode
(lecture, handout, flash cards), take the season test and see the score,
send feedback from the footer. Every step runs on the hosted stack, not
a laptop.
