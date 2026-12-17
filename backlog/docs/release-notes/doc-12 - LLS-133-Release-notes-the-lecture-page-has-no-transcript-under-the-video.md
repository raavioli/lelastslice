---
id: doc-12
title: 'LLS-133 Release notes: the lecture page has no transcript under the video'
type: other
created_date: '2026-12-17 13:52'
---

## Who it is for

Learners who watch a video lecture, and the founder, who reviews the page.

## What changed

A video lecture page no longer shows a transcript under the video. The video
sits first, then the notes follow directly, starting with "Before this one"
when the lecture has one. The captions are still in the player, on by default,
so the words are available as subtitles. The page prints without the video
or its length line, and the notes print as before.

## How to see it

1. Open a lecture that has a video, for example MATH 101 "Same Cut, Next
   Pizza Along", at /course/mathematics/math-101/rounding/lecture.
2. Look under the video: there is no Transcript heading and no cue text, and
   no empty box; the notes start 20 px below the video.
3. Turn captions on in the player: the cues show over the picture.
4. Press Tab from the page links: after the video's own controls, focus goes
   to the first link in the notes.
5. Print preview: the video is gone and the notes remain.

## What did NOT change

- Lectures without a video keep the Read switch and the story track.
- A video that cannot play still says "This video cannot play right now. The
  notes are below."
- The captions files, the video length shown, and the practice check.

## Claude's call, founder to review

- Claude's call, founder to review: the reader rule for captions stays in
  docs/specs/episode-pages.md, not the README.
- Claude's call, founder to review: no new test for a video lecture without
  "Before this one"; the existing case covers one that has it.

## Known gaps

- A cue written with `&#42;&#42;` passes the plain prose check and the
  player shows `**`. Closing it changes both readers and needs its own
  ticket.
- The hosted CI run on the pull request head is still to come; ci-local
  passed all 58 steps on this working tree, the web build and the Playwright
  suite included.
- The exercise used a 3 s stand in clip and route mocks, not the real MP4 or
  the Rust server.

Ticket: LLS-133.
