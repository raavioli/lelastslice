# Series bible

One pizza world character keeps ONE meaning across the whole course. A
reader moving through a track sees each character keep its job, so the
kitchen becomes a vocabulary: when Gino shows up it is the model again,
and nothing needs relearning. Founder decision 2026-10-31, design in
`docs/series-bible-proposal.md` (cast table, conflicts, course, art list).

## The data

- `engine/world/series-bible.json`: 47 characters. Each has an id, a
  name, one meaning, required keywords, forbidden keywords and the tracks
  (T1 to T9) it is cast in. `isNew` marks characters that still need a
  world entry and a drawing.
- `engine/world/course.json`: 9 seasons, 92 episodes in the 100 days
  order. Each season has a premise line, a thread and an outcome line;
  each episode has a slug, a title, a logline and a recap.

Highlights of the cast, in one line each: gino is the model, inspector
the loss, nonna the optimizer, sal backpropagation, recipe-book the
parameters, wall-chart the gradients, ticket-rail the training data,
walk-in the held out data, customer new input at inference, oven the
compute hardware.

## Where it is enforced

- Tracks named `t<N>-*` are bound. `devtools` and `_backlog` are exempt.
- Preflight (`engine/tickets/preflight.mjs`, stage `bible`) reads the
  "Cast mapping" note. For each `id = meaning` pair the id must be in
  the bible and cast in this track, the meaning must hold a required
  keyword (whole word) and no forbidden one. Failure exits 4 naming the
  id, its meaning and the bible role.
- A bible character with no world entry or drawing fails preflight only
  when a ticket uses it, so a new character is one data change plus art.
- The story drafter prompt lists the track's roles; the story reviewer
  flags a cast line or caption that gives a character a different job.
- The drafter intro gets the season premise line, the previous episode
  recap and this episode logline from `course.json`.
- The closing slide of a thread ends with `Next episode: TITLE` (or
  `Next season: TITLE` after a finale), from `course.json`.

## How to propose a change

1. Open a ticket naming the character, the old and new meaning and the
   concepts it touches.
2. Edit `engine/world/series-bible.json` and this page together.
3. A new character also needs an entry in `engine/world/world.json` and
   a drawing in `engine/render/props.mjs`.
4. Re-run preflight on every committed `t<N>` ticket and redraft the
   ones that now clash. The founder approves the change.
