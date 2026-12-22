---
id: LLS-85
title: Play the episode video on the classroom board, with picture in picture
status: To Do
assignee: []
created_date: '2026-12-07T12:07:39Z'
updated_date: '2026-12-21T09:09:40Z'
labels:
  - web
milestone: m-1
dependencies:
  - LLS-84
priority: medium
type: feature
ordinal: 98000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
decision-37, founder: use the classroom board as the player and open it as picture in picture.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The classroom board plays an episode's video
- [ ] #2 The video can pop out to picture in picture and keep playing while the learner moves around the classroom
- [ ] #3 A Playwright spec covers both; keyboard and screen reader can reach the controls
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [ ] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [ ] #3 Run the ci-local skill: it runs only the step groups that .claude/skills/ci-local/ci-scope.sh maps the changed paths to (LLS-22), and every step it runs must pass; nothing runs the full CI unless the map calls for it (founder 2026-12-01)
- [ ] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [ ] #5 Review by decision-32 in full: deterministic checks first, a Cursor pass on a model family other than the drafter's and the reviewer's beside the first pass, a settled points list for every pass, repeat until a pass finds no high or medium finding, fix the lows once each verified by a labelled check, and give a low fix that states a mechanism one more pass on that fix only; then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges when the board check passes (doc-1 rule 3)
- [ ] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [ ] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [ ] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Spec by Fable 5.2, 2026-12-21, under decision-46, read at origin/main 647e0c7. It replaces the Opus draft at scratch/LLS-85/plan.md in the main checkout. The builder has this text and the repo; paths are from the repo root, commands run from `apps/web` unless they say otherwise. Size M: one pull request carrying server, web and docs.

**Goal.** When today's lesson has a video, the classroom whiteboard offers "Play video" and plays it in a player laid over the board. "Pop out" moves it to the browser's picture in picture, where it keeps playing while the learner moves about the campus.

**Founder questions.** Build to the defaults.

1. Which board. Default until the founder rules: the whiteboard, which already names today's lesson, plays today's lesson only; any other episode's video plays on its lecture page. The lecture screen keeps the Roadmap (founder 2026-11-07).
2. How the player sits. Default until the founder rules: upright, as wide as the board's face on screen, 16 to 9, centred on the face, so it stands in front of the board like a screen pulled down over it. Measured: a player fitted inside the slanted face is 1.90 iso units wide, 168 px at 1280 by 800, too small to watch; the default is 586 px there and 251 px on a 390 px phone. The other answer, skewed onto the face, slants the captions and the controls.
3. Leaving the board while it plays there, not popped out. Default until the founder rules: it pauses, as the lecture page does, and does not start again by itself. Popped out, it plays on.
4. Windows over the board. Default until the founder rules: "Play video" minimises the Roadmap window, which opened by itself with the course and lies over the whiteboard; other windows are left where the learner put them.
5. Where "Play video" is painted. Default until the founder rules: a green plate on the wall beside the board, level with "Open lesson". On the board's face it would force every lesson name into two lines.

**Design, fixed here.** Where it departs from the draft, the reason is given.

- The roadmap says which stops have a video, in this ticket and not a later one: a published stop gains `videoSeconds` (the entry's `durationSeconds`) and a stop with no video keeps today's shape exactly. Reason: the draft had the campus fetch every course's whole episode to find out; the server already holds the entry, and with the field the web needs no fetch and no loading state.
- The player is HTML in `.stage`, a sibling of the SVG and of the tooltip, never inside the scene, so the zoom band cannot unmount it. `IsoCampus` already renders on every camera frame, so the layer takes its rectangle from `cam` and `size` in that render and nothing else follows the camera. The draft's "framed clear of windows" is dropped: `targetView` frames in the whole map by design.
- Picture in picture is the browser's own (`HTMLVideoElement.requestPictureInPicture`). MDN, read through context7 on 2026-12-21: it needs transient user activation (`NotAllowedError` without) and a `readyState` above `HAVE_NOTHING` (`InvalidStateError`); `enterpictureinpicture` and `leavepictureinpicture` fire on the video and do not bubble; `document.exitPictureInPicture()` brings it back. Support is detected (`document.pictureInPictureEnabled === true`), never assumed by browser name.
- Measured 2026-12-21 in the repo's Playwright Chromium (156, headless) with `e2e/media/clip.mp4`: a real click on a button that calls `requestPictureInPicture` resolves, `document.pictureInPictureElement` is the video, it keeps playing after the video is hidden, and the same call with no click rejects with `NotAllowedError`. So the browser spec uses the real thing, with no stub.

**Steps.** Each starts with its failing tests, run and seen to fail for the stated reason. Each rule line carries `// rule: <name>` and its control runs with `node ../../.github/scripts/rule-control.mjs FILE RULE [--with TEXT] -- COMMAND`, which must exit 0. A builder that fails a step on these instructions stops and records the failure on the ticket; only then does the step move up one tier.

1. The roadmap answer carries the video's length. Builder: Claude Sonnet 5.5, medium effort, through the `lls-implementer` agent with the model named `sonnet`; enough because it is one optional field through one function, under the workspace lints a cheaper model tends to trip.
   - Files: `server/src/content.rs`, `server/tests/roadmap.rs`.
   - Tests first, in `roadmap.rs`: "a_published_stop_with_a_video_carries_its_length" (`small_campus`, then write `episodes/e1/lecture.json` with a `video` entry of `durationSeconds` 433; the stop equals `{"number": 1, "title": "E1", "lesson": "L1", "episode": "e1", "videoSeconds": 433}`), the same with a `roadmap.json` present, and "the_real_math_101_roadmap_marks_its_videos" (the stop of episode `vectors` has a `videoSeconds` above 0). The existing exact answers and the golden file must pass unchanged: no video, no key.
   - Change: `VideoEntry` reads `durationSeconds` as an optional number (fix the comment that says it is left unread); `roadmap()` takes the course's held videos and `published` adds `videoSeconds` only for an entry with a length above 0.
   - Control: `roadmap-stop-carries-video-length` deleted; the first test fails on the missing key.
   - Proof, from the repo root: `cargo test -p lelastslice-server --test roadmap --test video && cargo clippy -p lelastslice-server --all-targets`.
2. The web reads the field. Builder: Cursor `composer-2.5` (no effort setting); enough because it is a type, a guard and a fixture, each with its test named.
   - Files: `apps/web/src/roadmap.ts`, `roadmap.test.ts`, `apps/web/src/episode/fixture.ts`, `fixture.test.ts`.
   - Tests first: `roadmap.test.ts` "keeps a stop's videoSeconds" and "is null for a videoSeconds that is not a number above 0"; `fixture.test.ts` "composeRoadmap gives a published stop its video's length, with and without a roadmap.json".
   - Change: `RoadmapStop` gains `videoSeconds?: number`; `isStop` accepts it absent or a finite number above 0; `composeRoadmap` sets it from `f.episode(course, slug).lecture.video?.durationSeconds` on both of its routes, as the server does.
   - Control: `roadmap-video-length-is-a-number` deleted; the second test fails.
   - Proof: `pnpm exec vitest run src/roadmap.test.ts src/episode/fixture.test.ts && pnpm typecheck`.
3. The plate and its target. Builder: Cursor `composer-2.5`; enough because every number and name is given. Move up to Cursor `grok-4.7` at medium only on a recorded failure.
   - Files: `apps/web/src/iso/interior.ts`, `world.ts`, `world.test.ts`.
   - Tests first, in `world.test.ts`, on a world built with an empty `done` set and one course's roadmap (`roadmapOf(course)`) whose first stop has `videoSeconds: 433`: "paints Play video beside the whiteboard only when today's lesson has a video" (that course has one primary item whose hit is `<course id>/room/whiteboard/video`, with exactly two shapes, a `poly` and the text "Play video"; a world without the field has none; a world where that stop is done and the next has no video has none); "the Play video target plays today's episode" (level `item`, parent the whiteboard target, `frame` equal to the whiteboard item's `box`, name `Play video: 1.1, <stop title>, <course title>`, `plays` equal to `{ course: <course slug>, episode: <slug>, title: <stop title>, seconds: 433 }`, no `visit` and no `opens`). The existing tests "has no interpenetrating boxes among what stands", "paints every screen overlapping pair of what stands in order" and "holds each phrase painted on a named button in its name" must pass with that world added to their lists.
   - Change: `interior.ts` exports `PLAY_PLATE = box(0, 9.6, 1.07, 0.06, 1.15, 0.38)`, on the free stretch of the x = 0 wall past the board's high y end (it is not classroom furniture, since it comes and goes with the video). `Target` gains `plays?: { course: string; episode: string; title: string; seconds: number }`. In `channelOnGround`, when `today?.stop.episode && today.stop.videoSeconds`, add the target above and one item, id `<b.id>/whiteboard/play`, box `world(PLAY_PLATE)`, shapes `faceRect('x', x + w, y, y + d, z, z + h, C.basil, ink(0.8))` then `faceText('x', x + w, y + d - 0.07, z + 0.12, 'Play video', 0.16, C.paperLight, 'display')`, with `AMP.furniture` and `{ hit, primary: true, channel: index }`. The whiteboard item, its name and "Open lesson" do not change.
   - Controls: `board-plate-only-with-video` with `--with` the same condition without the `videoSeconds` half (the "only when" test fails); `board-plate-name-holds-play-video` with `--with` a name that starts "Video: " (the painted phrase test fails).
   - Proof: `pnpm exec vitest run src/iso && pnpm typecheck`.
4. Board face to screen, pure maths. Builder: Cursor `composer-2.5`; enough because it is four pure functions with exact expected numbers.
   - Files: new `apps/web/src/iso/boardPlayer.ts`, `boardPlayer.test.ts`; `world.ts` (`whiteboardShapes` takes its face from `boardFace`, with no change to what it paints).
   - Functions: `boardFace(b: Box3)` gives `{ x: b.x + 0.1, u0: b.y + 0.1, u1: b.y + b.d - 0.1, z0: b.z + 0.2, z1: b.z + b.h - 0.1 }`. `playerIso(face)` projects the four corners with `project`, takes their bounding rectangle, and gives `{ x: its left, y: its centre y less h / 2, w: its width, h: w * 9 / 16 }`. `playerPx(r, cam, vw, vh)` gives `{ left: (r.x - cam.cx) * cam.s + vw / 2, top: (r.y - cam.cy) * cam.s + vh / 2, width: r.w * cam.s, height: r.h * cam.s }`. `boardShown(px, vw, vh)` is true when `px.width >= 160` and the centre of `px` lies inside the 0 to `vw` by 0 to `vh` view.
   - Tests first, with `WHITEBOARD` from `interior.ts`, to 3 decimals: "the face of the whiteboard" is `{ x: 0.1, u0: 3.5, u1: 9.3, z0: 0.95, z1: 2.6 }`; "the face's corners on screen" are (-9.2, 1.516), (-3.4, -1.384), (-3.4, 0.636), (-9.2, 3.536); "the player is as wide as the face, 16 to 9, centred on it" is `{ x: -9.2, y: -0.555, w: 5.8, h: 3.2625 }`; "the player in pixels at the camera that frames the board" uses `frameIn(WHITEBOARD, vw, vh, whole view, 0.7)`: at 1280 by 800 the camera is `{ cx: -6.25, cy: 1.162, s: 101.115 }` and the player `{ left: 341.71, top: 226.34, width: 586.47, height: 329.89 }` (2 decimals); at 390 by 700, `s` 43.333 and the player `{ left: 67.17, top: 275.58, width: 251.33, height: 141.38 }`; "the board is not shown when the player is under 160 px wide, or its centre is off the view" (at `s` 20 the width is 116: false; at 1280 by 800 above: true; the same with `cam.cx` moved by 20: false); "the real whiteboard's face is where the board paints it" (in a built world, `boardFace` of the whiteboard item's box has `u1 - u0` 5.8 and `z1 - z0` 1.65).
   - Controls: `board-player-16-to-9` with `--with` a height of `w / 2`; `board-player-centred-on-face` with `--with` `y` at the bounding top; `board-shown-min-width` deleted. Each fails its own test above.
   - Proof: `pnpm exec vitest run src/iso/boardPlayer.test.ts src/iso/world.test.ts && pnpm typecheck`.
5. Pop out on the video component. Builder: Claude Sonnet 5.5, medium effort, through the `lls-ui-builder` agent with the model named `sonnet` (decision-46; if that agent's frontmatter still pins `model: fable`, this pull request removes the pin); enough because the wording, the events and the states are fixed here.
   - Files: `apps/web/src/episode/EpisodeVideo.tsx`, `EpisodeVideo.test.tsx`.
   - Change: two optional props, `popOut?: boolean` and `onFloat?: (floating: boolean) => void`. With `popOut`, and only where `document.pictureInPictureEnabled === true` and the video has not failed, a `button` sits under the length: "Pop out", disabled until the video's `loadedmetadata`; pressing it calls `requestPictureInPicture()` on the video inside the click. `enterpictureinpicture` and `leavepictureinpicture`, added to the video with `addEventListener` in an effect, set the state: floating, the button reads "Bring it back" and calls `document.exitPictureInPicture()`. A rejected request leaves the button as it was and writes "Picture in picture is not available right now." into the existing status line. Unmounting still pauses. The lecture page does not pass `popOut`, so it does not change.
   - Tests first (jsdom has none of this API: define `document.pictureInPictureEnabled` and stub `HTMLVideoElement.prototype.requestPictureInPicture` to dispatch `enterpictureinpicture` on the video, and restore both after each test): "offers no Pop out unless asked, and none where the browser has no picture in picture"; "Pop out waits for the video's metadata"; "Pop out asks for picture in picture, then reads Bring it back, and tells its caller"; "Bring it back leaves picture in picture and reads Pop out again"; "a refused Pop out says so and stays Pop out".
   - Controls: `pop-out-only-where-enabled` deleted (first test fails); `pop-out-needs-metadata` deleted (second fails).
   - Proof: `pnpm exec vitest run src/episode && pnpm typecheck`.
6. The board player layer. Builder: Claude Sonnet 5.5, high effort, through `lls-ui-builder` with the model named `sonnet`; this is the one step with layout and focus judgement, bounded by the rules below. Anything not fixed here comes back to Fable as a question, not a guess. Invoke the `lls-iso-canvas` skill first.
   - Files: new `apps/web/src/iso/BoardPlayer.tsx`, `BoardPlayer.test.tsx`; `apps/web/src/iso/IsoCampus.tsx`, `IsoCampus.test.tsx`, `iso.css`; `apps/web/src/CampusPage.tsx`, `CampusPage.test.tsx`.
   - `BoardPlayer` props: `playing` (the target's `plays`), `px` (from `playerPx`), `shown`, `onClose`. It renders a `section` named "Board video: " and the title, absolutely placed at `px.left`, `px.top` with width `px.width` (`z-index: 1`, under the tooltip and the windows), holding `EpisodeVideo` (`title`, `videoUrls({ course, episode })`, `durationSeconds`, `popOut`, `onFloat`) and a "Close" button. The video fills the width at 16 to 9; the length and the buttons sit under it on `--paper-light` with the ink stroke, at the campus body font. `.episode-video` styles live in the episode chunk, so the board's rules go in `iso.css`.
   - Rules. (a) The layer never unmounts while `playing` is set: with `shown` false it gets `data-shown="false"` and `visibility: hidden`, nothing else (`board-player-stays-mounted`). (b) Whenever `shown` is false and the video is not floating, a playing video is paused; this runs when `shown` changes and when floating ends (`board-inline-pauses-out-of-view`). It never calls `play()`. (c) Opening moves focus to the video; "Close" leaves picture in picture if floating, calls `onClose`, and `IsoCampus` then focuses the "Play video" button (`board-close-returns-focus`). (d) The layer is `no-print`.
   - `IsoCampus`: state `board: Target['plays'] & { hit: string } | null`. In `onPick`, a target with `plays` sets it after `flyTo` and calls the new optional prop `onBoardPlay`. Each render with `board` set finds the whiteboard item of that course in `world.items`, and passes `playerPx(playerIso(boardFace(item.box)), cam, size.vw, size.vh)` and `boardShown(...)`. A world rebuild (progress, season) keeps `board`; if the course's whiteboard item is gone, `shown` is false. `LiveBody` passes `onBoardPlay={() => windows.minimise('course')}`; `DemoCampus` passes nothing.
   - Tests first. `BoardPlayer.test.tsx` (stub `paused` and spy on `pause` of `HTMLMediaElement.prototype`): "stays mounted and hidden when the board leaves the view"; "pauses a playing video when the board leaves the view"; "does not pause a floating video when the board leaves the view"; "pauses when floating ends out of view"; "never starts the video by itself"; "is named Board video and the title, with Close after the video's own controls". `IsoCampus.test.tsx`: "Play video opens the board player on the whiteboard and asks to make room" (the section exists, its `left` and `width` match `playerPx` for the test's size, `onBoardPlay` called once); "Close removes the player and gives focus back to Play video"; "the player follows the camera" (after a wheel zoom its width changes in step with `cam.s`). `CampusPage.test.tsx`: "Play video minimises the Roadmap window".
   - Controls: each rule named above deleted or broken with `--with` (unmount on `!shown`; drop the pause; focus `document.body`), each failing its own test.
   - Proof: `pnpm exec vitest run src/iso src/CampusPage.test.tsx src/episode/bundle.test.ts && pnpm typecheck` (the bundle test shows KaTeX still stays out of what the campus loads).
7. The browser spec. Builder: Claude Sonnet 5.5, medium effort, through `lls-ui-builder` with the model named `sonnet`; enough because the flow and every assertion are listed.
   - Files: new `apps/web/e2e/board-video.spec.ts`; `apps/web/e2e/fixtures.ts` (`serveVideoEpisode` takes an optional episode slug; the board spec gives the video to the sample course's first episode in `course.json` order, so it is today's lesson with nothing done).
   - Tests, Desktop Chrome, real picture in picture, written before step 6 is called done and seen failing on a build without it: "plays today's video on the board" (visit the sample course, focus "Play video: ..." and press Enter, wait `settled`; the Roadmap window is minimised; the section "Board video: ..." is visible inside the map's box, its video has the poster, the captions track showing and `paused` true; play it from the keyboard and see `currentTime` rise); "Pop out keeps playing while the learner moves" (click "Pop out"; `document.pictureInPictureElement` is the board's video; open the desk's Notes window, then the Roadmap from the lecture screen, then "Whole campus"; after each, the picture in picture element is still that video and it is playing or has ended, since the clip is 3 seconds; the section is hidden and still in the DOM); "on the board it pauses when the learner leaves" (playing, not popped out, "Whole campus": `paused` true, `currentTime` kept); "Bring it back and Close" (back at the board, "Bring it back" clears `document.pictureInPictureElement`; "Close" removes the section and focus is on "Play video"); "keyboard and names" (Tab order from the video: its own controls, "Pop out", "Close"; each has its name); "no Pop out where the browser has none" (`addInitScript` defines `document.pictureInPictureEnabled` false; no such button); "axe finds nothing serious with the player open" at 1280 by 800 and 390 by 844, with nothing to scroll sideways. With `SHOTS_DIR` set, save the map with the plate, and with the player open, at both sizes.
   - `e2e/render-budget.spec.ts` must still pass (the plate adds one item on a board with a video; `/demo` has none).
   - Proof: `pnpm exec playwright test e2e/board-video.spec.ts e2e/video.spec.ts e2e/episodes.spec.ts e2e/overlay.spec.ts e2e/render-budget.spec.ts e2e/accessibility.spec.ts`.
8. Docs. Builder: Claude Haiku 5.5 (the Agent model `haiku`); enough because each sentence to write is listed. Fable reads every line.
   - `docs/specs/classroom.md`: the Whiteboard row gains the plate; a new section "The board player" states the defaults of questions 1 to 5, rules (a) to (d), Pop out and the test files; "Data" gains `videoSeconds`.
   - `docs/specs/episode-pages.md`, "Video first lecture": the rule "Leaving the page pauses a playing video" stays for the lecture page and gains one sentence: the board player is the exception, since a video popped out from the board plays on while the learner moves, and on the board it pauses when the board leaves the view (`classroom.md`, "The board player"). The component paragraph names `popOut` and `onFloat`.
   - `docs/specs/episode-video.md`: the roadmap answer carries `videoSeconds`.
   - `.claude/skills/lls-iso-canvas/SKILL.md`: "What it is" says the scene is SVG only and the board player is the one HTML layer over it, in `.stage`, placed by `boardPlayer.ts`; the test table gains `boardPlayer.test.ts` and `BoardPlayer.test.tsx`.
   - `.claude/agents/lls-ui-builder.md`: the frontmatter change of step 5, if still needed.
   - Proof, from the repo root: `markdownlint-cli2` on the four files, with a count of files above 0.

**Done when.**

- Every proof above passes, then from `apps/web`: `pnpm test`, `pnpm typecheck`, `pnpm build` and `pnpm test:e2e` in full; from the repo root `cargo test -p lelastslice-server`; `node .github/scripts/rule-control.mjs lint`; then the `ci-local` skill, which must run the web and server groups.
- The `lls-iso-canvas` screenshot check: `bash .claude/skills/lls-iso-canvas/shot.sh` against a preview of `/demo` gives the same far frame as `main` (the demo has no video); the four `SHOTS_DIR` pictures of step 7 are read, and the plate sits beside the board level with "Open lesson", the player covers the board's middle upright, and nothing is clipped at 390 px.
- By hand, in a preview with a real episode (MATH 101, Vectors, with its MP4 in the media folder), since CI has Chromium only: Chrome, Safari and Firefox on the desktop, Safari on an iPhone and Chrome on Android. In each: play on the board, pop out, open the desk and the Roadmap, zoom out, bring it back, close; sound stops when the board is left without Pop out. Where a browser offers no picture in picture, no "Pop out" shows. Record each browser and what was seen on the ticket.
- Review: Fable 5.2 reviews all the work against this spec before the founder reads it, by decision-32, with the settled points list; beside the first pass, a cross family pass on Cursor `grok-4.7` at high (the builders are Claude and Composer, the reviewer Claude).
- Follow up tickets, not built here: picture in picture inside the Tauri shells, once `apps/shell` exists (measured: `apps/` holds only `web`); playing any episode on the board from the Roadmap.

**Acceptance criteria out of date.** Proposed wording; the list above is not edited until the founder agrees.

- #1, today "The classroom board plays an episode's video". Proposed: "When today's lesson has a video, the whiteboard offers Play video and plays it in a player laid over the board; any other episode's video plays on its lecture page."
- #2, today it promises play "while the learner moves around the classroom". Proposed: "Pop out moves the video to the browser's picture in picture, where it keeps playing while the learner opens windows, zooms out or leaves the classroom. On the board, not popped out, it pauses when the board leaves the view. Where the browser has no picture in picture, Pop out is not offered."
- #3, proposed: "A Playwright spec covers both with real picture in picture in headless Chromium. The keyboard reaches Play video, the player's controls, Pop out and Close, each with a name, and axe finds nothing serious at 1280 and 390 px. Other browsers are checked by hand and recorded."
- Also out of date, for the founder: decision-37 says "Whether video enters M1 is open", while `docs/m1-plan.md` lists LLS-85 as row 8f of M1 at 2 to 4 hours; this spec sizes it M.
<!-- SECTION:PLAN:END -->
