---
id: LLS-84
title: >-
  Video first lecture page, with cheat sheet, formulas, takeaways and tests as
  separate pages
status: Done
assignee:
  - '@claude'
created_date: '2026-12-07T12:07:36Z'
updated_date: '2026-12-14T12:24:05Z'
labels:
  - web
milestone: m-1
dependencies:
  - LLS-83
  - LLS-97
  - LLS-86
priority: high
type: feature
ordinal: 97000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
decision-37: the lecture is the video; the other material sits on its own pages.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The lecture page plays the episode video with captions on by default and a transcript below
- [ ] #2 Demo: the founder watches episode 1 and opens the cheat sheet
- [x] #3 Cheat sheet and Flash cards are reachable from the lecture as separate pages (Practice is LLS-100; Formulas and Takeaways are LLS-101)
- [x] #4 A Playwright spec plays a fixture video, shows captions and the transcript, and opens the Cheat sheet; the axe scan is clean
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [x] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [x] #3 Run the ci-local skill: it runs only the step groups that .claude/skills/ci-local/ci-scope.sh maps the changed paths to (LLS-22), and every step it runs must pass; nothing runs the full CI unless the map calls for it (founder 2026-12-01)
- [x] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [x] #5 Review by decision-32 in full: deterministic checks first, a Cursor pass on a model family other than the drafter's and the reviewer's beside the first pass, a settled points list for every pass, repeat until a pass finds no high or medium finding, fix the lows once each verified by a labelled check, and give a low fix that states a mechanism one more pass on that fix only; then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges when the board check passes (doc-1 rule 3)
- [x] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [x] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [x] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Drafted 2026-12-09 overnight by an Opus planner (read at origin/main 30d96f9); awaiting the founder's approval before any code.

Findings that set the plan: no format field exists for formulas or takeaways (only `notes.formulaBesideCode` and `handout.formulaAndCode`); "tests" today is the 3 question practice check inside the lecture, the season test page is LLS-70; the page list is the progress list (`PARTS` in apps/web/src/progress/parts.ts); the e2e suite mocks the API and the CI e2e job has no Rust or Postgres; LLS-97 encodes H.264 and AAC, which Playwright's bundled Chromium cannot decode.

1. What the learner sees. On an episode whose lecture has a `video` entry, the lecture page starts with a native `<video controls preload="metadata" playsinline>` with the poster, never autoplaying; captions from a `<track kind="captions" srclang="en" label="English" default>`; the length in text (for example "Video, 7 min 13 s"); a "Transcript" section with the caption cues as text with their times, parsed from the same .vtt; then "Before this one", the notes and "Mark lecture finished". If the MP4 is missing or cannot play, a status line says so and the transcript and notes stay. An episode without a video is unchanged. Keyboard: Tab reaches the video controls then the transcript; the browser's own keys play, pause and seek; no global shortcuts; Escape as today. Screen reader: the video is named by a figure caption, the transcript is a labelled region. Leaving the page pauses the video.

2. Reslicing recommended. LLS-84 (this slice): the video first lecture, the transcript, the fallback, and a reusable `EpisodeVideo` component for LLS-85; reword AC 2 to "Cheat sheet and Flash cards reachable" (both exist). New ticket A: separate the page list from `PARTS` and add a Practice page holding the practice check (links to the season test once LLS-70 lands). New ticket B: Formulas and Takeaways pages, after a course format ticket adds the fields and the curriculum session writes them. Prerequisite: LLS-99 (MEDIA_DIR in the preview) before the real server spec.

3. Files: apps/web/src/episode/EpisodeVideo.tsx (new), vtt.ts and vtt.test.ts (new), LecturePage.tsx, api.ts, episode.css, fixture.ts, pages.test.tsx, apps/web/e2e/video.spec.ts, e2e/fixtures.ts, e2e/media/ (a 2 to 3 s AV1 or VP9 MP4 without audio under 100 KB, a .vtt, a poster, and the ffmpeg command), a real server Playwright config, docs/specs/episode-pages.md. Tests first: vtt parser cases (BOM, NOTE blocks, multi line cues, times); page tests (attributes, `default` track, no autoplay, transcript heading, unchanged page without video, error notice); mocked e2e (assert canPlayType first, keyboard play and seek, captions showing, a cue active, Cheat sheet reachable, no sideways scroll at 390 and 1280, axe); negative controls (drop `default`, drop the track); one real server spec through deploy/preview.sh with MEDIA_DIR, ci-local only. Demo before LLS-99: run the lane's deploy/preview.sh from the main checkout, whose gitignored media/ holds the LLS-97 MP4s; the founder watches in Chrome or Safari.

4. Questions for the founder, with the recommended answer:
Q1 Formulas and takeaways have no content field: defer to ticket B (recommended).
Q2 A Practice page per episode holding the practice check, season tests left to LLS-70: yes, as ticket A (recommended).
Q3 With a video, hide the Story track and the Read switch and show the notes under the transcript: yes (recommended).
Q4 Finishing the video marks the lecture done: no, keep the button (recommended).
Q5 Allow the browser's own picture in picture before LLS-85: yes (recommended).

5. Risks: real episodes cannot play in the e2e suite (H.264; no branded Chrome on Linux arm64); media through route.fulfill can be flaky with Range (serve the fixture whole); captions on Safari may follow the OS setting; Escape in fullscreen must not close the Episode window (check by hand); iOS needs playsinline; Tauri: WebKitGTK needs the GStreamer libav plugin and the app and API origins differ (captions need crossorigin and CORS).
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-12-10 board cleanup: depends on LLS-86 too, since AC1 needs captions on by default and LLS-86 makes them.

Founder 2026-12-14, on the builder question: with a video, each beat's story figures stay with its notes (19 in Vectors including 2 vector plots, 19 in Matrices); print keeps them.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
created: 2026-12-10T07:00:12Z

---

Founder 2026-12-10: plan approved as recommended and split in 3 (this slice, LLS-100, LLS-101). Answers: Q1 defer formulas and takeaways (LLS-101); Q2 Practice page as its own ticket (LLS-100); Q3 hide the Story track and Read switch when a video exists, notes under the transcript; Q4 finishing the video does not mark the lecture done; Q5 allow the browser's own picture in picture.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
PR #151 (merge 221f207, 2026-12-14). Hosted run 49279306448 on head 3b12b23: completed, success, 7 of 7 jobs. Built by Fable through lls-ui-builder, test first: unit 1683 passed; typecheck and build exit 0; mocked video and accessibility e2e 82 passed; a local only real server suite (e2e-preview) 4 passed on the real H.264 video; ci-local 15 of 15. Review: Opus passes 1 to 3 and Grok 4.7 xhigh; the last pass found no high or medium. AC2 left unticked: the founder watched the Vectors lecture in a local preview and approved it; opening the cheat sheet from it was not separately confirmed. The founder then asked for formatted notes (bullets, quotes, colour highlights): LLS-122.
<!-- SECTION:FINAL_SUMMARY:END -->
