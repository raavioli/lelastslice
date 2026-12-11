---
id: decision-33
title: >-
  The product roadmap: MATH 101 first with a pilot launch, the catalogue
  designed alongside, two sessions
date: '2026-12-02T10:41:41Z'
status: accepted
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
The approved plan (docs/architecture.md, Slices and Later) and decision-18 (67 courses, 8 schools, a first student path of 12 courses) had no ordered product roadmap. Measured on main 703d134 (2026-12-02): campus, server, course format, lecture, handout and deck pages, accounts and planned courses are built; practice tests have a question bank but no test page; the classroom has desk and notes with sync in progress; no drafting studio and no app shells; MATH 101 is designed with 0 episodes. The roadmap is scratch/content-session/product-roadmap-2026-12-02.md.
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
Founder ruling 2026-12-02:

1. Milestones in order: M1 MATH 101 complete (11 episodes, course card, practice test page, figure kinds, content PRs add their course to the campus); M2 the founder's 12 course path (programs and paths, memory features); M3 the whole catalogue on the campus (and the drafting studio); M4 the app on every device, alongside M2 and M3; M5 public launch; M6 shared classes, payments and video.
2. M1 ends with a pilot launch to the pilot group and friends for feedback, before the public launch of M5.
3. Course designs for the remaining 55 courses start now, in parallel with M1, because the founder is the first student and learns as the courses are built.
4. Two sessions run side by side: a build session (product and platform, code on Cursor) and a curriculum session (course and curriculum development, Fable for stories, for the founder to learn from).
5. Docs and board only changes land on main by a direct push after the founder approves them, with no pull request; code keeps its pull request. Until the pre-push hook allows it (LLS-66, the build session's first ticket), docs and board changes still go by pull request.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
The curriculum session designs courses beyond MATH 101 now; a course joins the campus only once its design is approved (decision-25). M1 gains a pilot hosting step (a staging or small hosted deploy and a way to invite the pilot group), which needs tickets in the build session. No milestone is dated until LLS-64 measures one episode end to end; the 12 course path holds 72 to 144 episodes (curriculum-design.md). decision-33 was taken by the content session on 2026-12-02 while the platform session was not running.

Founder ruling 2026-12-10: video leaves M6, which is now "Shared classes and payments". decision-37 made a short animated video the lecture itself, so episode video is M1 work (LLS-82 to LLS-86, LLS-97, LLS-99 to LLS-101). The milestones live in backlog/milestones as m-1 to m-6.
<!-- SECTION:CONSEQUENCES:END -->

## Alternatives

<!-- SECTION:ALTERNATIVES:BEGIN -->
Launch publicly right after M1 (earlier feedback, hardening first). Apps (M4) before the path (M2). One session doing both build and curriculum (less parallel, fewer handoffs).
<!-- SECTION:ALTERNATIVES:END -->
