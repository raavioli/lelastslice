---
id: doc-2
title: 'Progress to 2026-11-10: what has landed'
type: other
created_date: '2026-11-10 05:09'
---

## Where things stand

43 pull requests merged between 2026-10-31 and 2026-11-07, measured with
`gh pr list --state merged` on 2026-11-10. Main is 5acd680. On that commit
every CI step passes locally: 468 Rust tests, 1325 web unit tests, 828
course format tests, 149 Playwright tests, typecheck, build, course
validation, the preview test and markdownlint. One pull request is open,
PR #44, the classroom redesign (LLS-1).

## What landed, by area

| Area | Pull requests |
| --- | --- |
| Plan and repo | #1 architecture, #2 courses live in this repo, #3 archive the cheatsheets docs, #5 TDD and negative controls in CLAUDE.md, #12 and #15 the ERD and its founder decisions |
| Campus and look | #4 slice 1 skeleton (campus map, catalogue server, compose, CI), #9 design tokens and layout, #10 isometric campus, #13 TA cubicle, #17 floating windows and desk folders, #18 SVG only renderer, #22 landmarks, #24 rotating tagline, #25 banner plane, #29 Meditation Room, #33 grass and room for schools |
| Course format | #7 format version 1 (schemas, validator, CLI), #11 format version 1 everywhere, #38 SVG checker follow ups |
| Server | #8 SeaORM, #16 accounts and sign in, #20 payments and access core (nothing gated yet), #23 knowledge graph in Postgres, #30 Canonical and Apollo practices with lints, #31 every public item documented |
| Learner progress | #26 synced progress, #27 a late address commit no longer reopens a closed window, #32 a sync stops once its owner has gone, #35 the web unit suite holds under load |
| Episodes in the app | #34 lecture, cheat sheet and flash cards, #36 episodes as floating windows, #37 figures, #39 lesson names |
| Course content | #14 Essential Maths outline and concepts, #21 episode 1.1, #28 episode 1.2, #40 story pipeline, #43 story bible, visual spec and roadmap |
| Brand and kit | #6 three illustrations, #41 illustration kit with a generator |
| Knowledge graph | #42 the OKF Graph Wiki gist end to end, with nomic embeddings |
| Tooling | #19 the Markdown commit gate reads folder configs |

## What is pending

Everything pending is a ticket on this board: run `backlog task list
--plain`. In the founder's order: merge PR #44 (LLS-1), then the episode
redraft (LLS-3), the repo restructure (LLS-4) and server sync of the desk
(LLS-2). The pass 1 review findings are LLS-5 and its subtasks. The
founder's open decisions are the tickets labelled `founder`.
