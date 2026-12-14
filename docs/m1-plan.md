# M1 plan: MATH 101 complete and a pilot launch

Written 2026-12-07 on main c545c34; replanned 2026-12-10 on main 573d73b
after its first five pieces landed (founder ruling: an order by priority
and size, with no weeks or dates). The milestone order is decision-33; this
file is the engineering plan for its first milestone, which the board
holds as milestone m-1. The platform (BUILD) session executes it; the
curriculum session drafts the episodes.

## The goal

M1 is done when a learner can take MATH 101 from start to finish on the
web, with its tests, Essential Maths has left the campus (decision-24),
and the pilot group and friends can sign in on a hosted address and send
feedback (decision-33, ruling 2).

## The milestones after it (decision-33)

| Milestone | Outcome |
| --- | --- |
| M1 | MATH 101 complete, course card, practice tests, figure kinds, episode video, pilot launch |
| M2 | The founder's 12 course path: programs and paths, memory features |
| M3 | The whole 67 course catalogue on the campus, and the drafting studio |
| M4 | The app on every device (Tauri shells), alongside M2 and M3 |
| M5 | Public launch |
| M6 | Shared classes and payments (video moved into M1, founder ruling 2026-12-10) |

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
5. CI: `ci-local` once, before the branch's first push (decision-41).
6. Demo: a running stack with its own database, and the exact steps the
   founder follows, checked by Claude first.
7. The founder reviews the change uncommitted, then the PR, then says
   "merge and push"; the merge waits for a green hosted run on the exact
   pull request head, the merge gate of decision-41.

## The pieces

Active hours are the measured working time a ticket will take, review
loops included; how they were measured is below. They set each piece's
size in the order further down.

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
| 8a | LLS-99 | MEDIA_DIR reaches the server in the preview and in compose | none | 1 to 2 | The preview plays an episode video from the media folder |
| 8b | LLS-86 | Captions from the storyboard text | none | 2 to 3 | An episode's captions match its narration |
| 8c | LLS-84 | Video first lecture page, cheat sheet and flash cards as separate pages | LLS-86 | 4 to 6 | Watch episode 1 with captions and a transcript, open the cheat sheet |
| 8d | LLS-100 | Practice page per episode | LLS-84 | 2 to 4 | Open the practice page from the lecture; progress is unchanged |
| 8e | LLS-101 | Formulas and Takeaways pages | LLS-84, curriculum text | 3 to 5 | Open both pages for Vectors and Matrices |
| 8f | LLS-85 | Episode video on the classroom board, picture in picture | LLS-84 | 2 to 4 | Play the video on the board and keep it in a corner |

Total: 54 to 96 active hours for the platform side of M1 (40 to 72 as
written on 2026-12-07, plus 14 to 24 for the video pieces of row 8, which
decision-37 added after the plan was written). Remaining on 2026-12-10:
43 to 75, as rows 1, 2, 3a, 4a and 6c have landed.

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

### The first pieces measured against the plan

Measured 2026-12-10 with the same script and a made up control branch
that measured zero (scratch/platform-session/hours/measure-wk1.py).

| Ticket | Plan, active hours | Measured, active hours |
| --- | --- | --- |
| LLS-63 campus guard | 2 to 4 | 1.1 |
| LLS-67 course card fields | 3 to 5 | 1.1 |
| LLS-76 invite list | 2 to 4 | 1.8 |

The three M1 tickets measured came in under their estimates. Work the
plan did not hold, the episode video track and CI tooling (LLS-82,
LLS-83, LLS-90, LLS-91, LLS-92, LLS-95, LLS-96), took 12.4 measured
active hours alongside them, and LLS-89 is still open. The estimates
above are kept as written; three samples are too few to rescale them.

## Order

Founder ruling 2026-12-10: no weeks and no dates. Priority and size set
the order, and each session takes from the top:

1. A session takes the highest row whose dependencies have landed. A
   blocked row is skipped, not moved; it is taken as soon as it unblocks.
2. At its start the session states its own estimate for the rows it
   takes; at its end it measures their active hours with the script above
   and records them against the estimate. Estimates come only from that
   session's own work.
3. Size comes from the top of a piece's active hours range: S up to 4,
   M 5 to 6, L 7 or more.
4. Priority is the board's priority, raised for a piece another high
   piece waits on (LLS-86 is medium, but LLS-84 needs it).

In flight, not an M1 piece: LLS-89, the test database flake, which every
test run depends on.

| Order | Ticket | Piece | Priority | Size | Waits on |
| --- | --- | --- | --- | --- | --- |
| 1 | LLS-99 | MEDIA_DIR in the preview and compose | high | S | none |
| 2 | LLS-68 | Course card in the course window | high | M | none |
| 3 | LLS-86 | Captions from the storyboard text | medium, raised | S | none |
| 4 | LLS-84 | Video first lecture page | high | M | LLS-86 |
| 5 | LLS-70 | Practice test page, untimed | high | L | none |
| 6 | LLS-74 | Pilot staging deploy | high | L | decision-34 |
| 7 | LLS-75 | Real mail for the pilot | high | S | LLS-74 |
| 8 | LLS-100 | Practice page per episode | medium | S | LLS-84 |
| 9 | LLS-77 | Backups, restore drill, feedback link | medium | S | LLS-74 |
| 10 | LLS-101 | Formulas and Takeaways pages | medium | M | LLS-84, curriculum text |
| 11 | LLS-85 | Episode video on the classroom board | medium | S | LLS-84 |
| 12 | LLS-71 | Timed tests and score history | medium | M | LLS-70 |
| 13 | LLS-72 | Function plot figure kind | medium | L | none |
| 14 | LLS-73 | Bar plot figure kind | medium | S | none |
| 15 | LLS-78 | Essential Maths leaves the campus | medium | S | decision-35, episode 1 published |

After row 15: a full pilot rehearsal on staging, then hardening from what
it finds, then the pilot demo below.

Two lanes can run at once, a Claude lane and a Cursor lane (worktree cap:
lelastslice allows 4 Claude and 2 Cursor lanes); each takes the next row
the other has not.

## What M1 waits on that the platform does not control

- MATH 101's episodes: decision-36 opens the course with Vectors and
  rebuilds the order from the foundations. No date is set for the content
  until one episode is measured end to end (decision-33).
- decision-34, pilot hosting: the founder ruled on 2026-12-08 that
  hosting is local first; the domain, mail provider, pilot size, budget
  and whether Ollama runs are still open. LLS-74, LLS-75 and LLS-77 wait
  on them, and accounts and DNS add their own lead time.
- decision-35, how Essential Maths leaves the campus.
- LLS-66 scope, recommended default: a direct push may touch only
  `docs/`, `backlog/` and root Markdown, never `.claude/` or `.githooks/`.

## Risks

- The test page must render every question kind in the bank; a kind with
  no renderer is the largest unknown in LLS-70.
- The function plot needs a safe expression grammar (no `eval`).
- Hosting and mail wait on outside steps (DNS, mail verification), not
  on code.
- decision-19: the false Notes subtitle text is still live on main; fix
  it before the pilot sees it.
- The merge consent gate in ~/.claude/settings.json is wired, while the
  global CLAUDE.md says it is disabled; a merge may stop at it.

## The pilot demo at the end of M1

On the staging address, from an invited email: sign in by magic link,
open MATH 101 on the campus, read its course card, take the first episode
(the lecture video with captions, then the cheat sheet, flash cards,
practice, formulas and takeaways pages), take the season test and see the score,
send feedback from the footer. Every step runs on the hosted stack, not
a laptop.
