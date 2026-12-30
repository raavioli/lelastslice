# HyperFrames video pipeline on the Zephyrus (LLS-191)

Status: draft for the founder's plan gate, 2026-12-30. Written by Opus 5.5
(decision 57: Fable needs paid credits on this account).

## Goal

Rebuild every MATH 101 episode video with HyperFrames, as better films than
the current skia ones, built and rendered locally on the Zephyrus. Six
videos: vectors, matrices, rounding, sequences, softmax, surprise (the
current files are in `media/math-101/`). Logarithms has no video yet and is
out of scope.

Founder rulings of 2026-12-30 that frame this spec: HyperFrames replaces
decision 38 for these videos (decision 59); LLS-185 is withdrawn in favour
of this ticket; the platform layout stays as it is and Icograms are dropped
(decision 60), so nothing here touches `apps/`.

## Learnings every Cursor brief carries

The orchestrator copies this whole section, word for word, into the top of
every brief it gives a Cursor agent. Evidence for the Mac part is in
`scratch/content-session/lls-183-hyperframes/` (NOTE.md, SPEC.md, run3/),
copied to the Zephyrus with all 847 files checked by sha256; read NOTE.md
and run3/ before building.

From the Mac pilot (LLS-183, the Vectors cold open, 2026-12-26):

1. Run 3 is the approach to follow: HyperFrames stages the film its own way
   from the episode text plus our kit pieces. It put the cast on screen and
   told the story in 17 minutes of building, as 7 scene files of 729 lines
   plus an 88 line root. Read `run3/` as the worked example.
2. Do not port our skia engine into the browser (run 1 did: it matched the
   old picture and showed nothing new). Do not drop the cast and rooms (run
   2 did: a flat explainer with the characters as small text labels).
3. The cast is the kitchen world of the story bible
   (`courses/essential-maths/docs/story-bible.md`, sections "The cast" and
   "Rules every episode keeps"): the Head Chef robot, the Maitre D', the
   regular, and you, the new cook (`new-cook.svg`). Kit pieces are in
   `brand/illustrations/kit/` and `packages/video/kit/`.
4. Staging rules the pilot lacked and every film keeps: a character is met
   before it acts; a door is shown at every change of room; rooms are
   backdrops (the kitchen, the front desk, the dining room), drawn as SVG in
   the kit's style when the kit has none.
5. Text: our two fonts only, Patrick Hand and Lilita One, loaded by
   `@font-face` from `packages/video/fonts/` (never Google Fonts); nothing
   the learner must read is smaller than 36 px at 1080p.
6. Every number and fact on screen matches the episode's `lecture.json`;
   every event lands on the word it belongs to (run 1 passed the word
   checks; keep that bar).
7. The composition contract, from HyperFrames' docs (context7 library
   `/heygen-com/hyperframes`, configured for Cursor on the Zephyrus): one
   paused, finite GSAP timeline registered on `window.__timelines[<id>]`,
   no wall clock, no unseeded randomness.
8. `npx hyperframes check` and `npx hyperframes snapshot --review` caught
   three real bugs that `lint` missed: run all three on every build, and fix
   what they report before rendering.
9. Render with `npx hyperframes render -o <file> --fps 30 --quality high`,
   wrapped in `/usr/bin/time -p`, its output kept in `logs/render.log`. Run
   3 rendered at 43 frames/s on the Mac.
10. Never use HyperFrames' own voice or `transcribe`: run 2's voice said
    "Mater D" for "Maitre D'", and `transcribe` installs whisper.cpp,
    llama.cpp and ggml through Homebrew without asking. Use our reviewed
    narration.
11. `check` fetches fonts from Google Fonts when the composition does not
    carry its own; local `@font-face` stops it.
12. Never run `auth`, `cloud`, `cloudrun`, `share`, `publish`, `preview`,
    `open`, `present`, `play`, `catch-up`, `add`, `catalog`, `templates`,
    `capture`, `reverse`, `skills`, `update` or `transcribe`. Every
    `npx hyperframes` call runs with `HYPERFRAMES_NO_TELEMETRY=1
    DO_NOT_TRACK=1`.

From the Zephyrus (2026-12-29 and 2026-12-30):

1. Pin PATH from the interactive shell (`bash -ic 'printf %s "$PATH"'`): a
    plain or background shell misses rustup, gemini and linuxbrew tools.
2. Never wrap a test or render that handles signals in `nohup` or a
    background `&`: the signals arrive ignored and the tests fail falsely.
    Run long jobs in a `screen` window.
3. Run grep and sed with `LC_ALL=C` (and grep with `-a`) on terminal or
    binary output.
4. One heavy job at a time: no render while `ci-local.sh` runs, the load
    average under 16, and every render under
    `powerprofilesctl launch -p performance --`.
5. Write nothing outside the episode folder, `/data/lls-video/` and
    `~/.cache/hyperframes`; no git commands; never write into `media/`.

## Architecture

| Part | Choice |
| --- | --- |
| Workspace | `scratch/video-hf/` in the main checkout on the Zephyrus, outside git while setup and the pilot run; one folder per episode, `scratch/video-hf/<episode>/` |
| Toolchain | `hyperframes` 0.10.75 and `gsap` 3.15.1, exact pins, installed with `npm ci` from the LLS-183 lockfile into `scratch/video-hf/node_modules` |
| Composition | HyperFrames' contract, read through context7 (`/heygen-com/hyperframes`): a root `index.html` and one HTML file per scene, one paused finite GSAP timeline on `window.__timelines[<id>]`, no wall clock, no unseeded randomness |
| Pictures | kit SVG pieces from `brand/illustrations/kit/` and `packages/video/kit/`, copied into the episode folder; new room backdrops drawn as SVG in the kit's style and added to the kit |
| Fonts | Patrick Hand and Lilita One from `packages/video/fonts/`, loaded by `@font-face` from local files, so nothing is fetched |
| Narration | the reviewed audio of each current video, extracted with ffmpeg (`-vn`, 24000 Hz mono), and its captions from `courses/math-101/episodes/<episode>/video/captions.vtt` as the timing source; no TTS and no `transcribe` |
| Output | `npx hyperframes render --fps 30 --quality high`, 1920x1080, into `/data/lls-video/renders/<episode>.mp4`; `media/math-101/` is replaced only after the founder approves each film |

Why reuse the narration: its words and numbers are already reviewed, its
timing is fixed, and it needs no voice setup on Linux (LLS-186.8). The cost:
the films keep today's pacing. A new voice is a later, separate choice.

## Environment rules (every command)

- `HYPERFRAMES_NO_TELEMETRY=1 DO_NOT_TRACK=1`, and PATH pinned from the
  interactive shell (`bash -ic 'printf %s "$PATH"'`), because a plain or
  background shell on the Zephyrus misses rustup, gemini and linuxbrew.
- Never run `auth`, `cloud`, `cloudrun`, `share`, `publish`, `preview`,
  `open`, `present`, `play`, `catch-up`, `add`, `catalog`, `templates`,
  `capture`, `reverse`, `skills`, `update` or `transcribe`. The one allowed
  download is the chrome-headless-shell that `render` fetches once.
- One render at a time (`pgrep -fl "hyperframes|chrome-headless"` empty),
  none while `ci-local.sh` runs, the load average under 16, and every render
  under `powerprofilesctl launch -p performance --`.
- No `nohup` or `&` around tests or renders that must handle signals; run
  long jobs in a `screen` window.

## Phases

### Phase 0: set up the Zephyrus

1. Create `scratch/video-hf/`, copy the LLS-183 `package.json` and lockfile,
   `npm ci`; `npx hyperframes --version` prints 0.10.75.
2. `npx hyperframes lint` and `check` pass on LLS-183's run 3 copy.
3. Render run 3 on the Zephyrus. It must have 1920 frames at 30 fps,
   1920x1080, and match the Mac's `run3/renders/cold-open-text-kit.mp4` by
   duration exactly and by ffmpeg SSIM of at least 0.95 on one frame a
   second; a control render with one scene shifted 40 px must fall below
   it. Record the render time.
4. Prove the build is offline: a second render with the network denied to
   it (`systemd-run --user -p IPAddressDeny=any`, or a fallback that is
   shown to block a test `curl`) succeeds.
5. Add the install to `scratch/content-session/laptop-move/rebuild/
   laptop-setup.sh` and run its check.

Gate: the founder sees the Zephyrus render beside the Mac's.

### Phase 1: the pilot, the Vectors cold open done better

Segments s07 to s12, the same 80.8 s the Mac pilot used, cut from the
current narration at 46.900 s. Run 3's approach plus the three missing
inputs: the room backdrops, our fonts, and a smallest text size of 36 px at
1080p for anything the learner must read. Follow the story guide's staging
rules (a character is met before it acts, a door shows every change of
room).

Checks: `check` and `snapshot --review` clean; a script lists every on
screen text with its time, and every caption cue's words land within one
frame of the narration; no text below 36 px; the facts pass is clean.

Gate: the founder watches it beside the current cold open. The approved
look becomes the template for every episode.

### Phase 2: the six episodes, one batch at a time

One episode per batch, in this order: vectors, matrices, rounding,
sequences, softmax, surprise. A batch ends at the founder's review of its
film. The next batch starts only when the founder approves that film and
says go; nothing of the next episode is built in the meantime. What the
founder's review teaches is added to "Learnings every Cursor brief carries"
before the next batch starts.

For each episode:

1. Extract the narration and captions; list its scenes from
   `courses/math-101/episodes/<episode>/lecture.json`, the current video's
   flow plan and script (`packages/video/episodes/math-101/<episode>/`
   `flow-plan.md` and `script.py`) and the story bible.
2. Build from the template, then render.
3. Deterministic checks: duration equals the narration within one frame,
   1920x1080 at 30 fps, audio 24000 Hz mono, `check` and `snapshot
   --review` clean, the 36 px rule, caption sync.
4. Facts: Opus compares the on screen text list with `lecture.json`.
5. The founder watches it; on approval its MP4 replaces the one in
   `media/math-101/` and the pilot demo shows it.

Where the HyperFrames source lands in git (a new package or under
`packages/video/`) is settled at the Phase 1 gate, by the ci-local and
lockfile cost it adds.

## Roles: the automated job

| Role | Who | How |
| --- | --- | --- |
| Orchestrator | the Claude Code session `lls-video` on the Zephyrus, Sonnet | reads this spec, writes one brief per step, runs the checks, never writes composition code |
| Builder | Cursor, `composer-2.5` | `cursor-agent -p --force --model composer-2.5 --output-format text` in the episode folder, with the brief; a second failure moves to `cursor-grok-4.5-high` |
| Reviewer | Cursor, `cursor-grok-4.5-high` | a read only brief on the diff and the snapshots, a different family from the builder |
| Facts | Claude Opus, one subagent pass per episode | on the extracted text list, not the video |
| Founder | at the gates above | watches each film on the Zephyrus |

Claude usage: the weekly cap is 90%; the orchestrator reads it before each
episode and stops at a clean point at 86%. Cursor carries the builds.

## Acceptance criteria

1. Phase 0: version, lint, check, the run 3 match with its control, and the
   offline render all pass and are logged; the rebuild kit records the
   install.
2. Phase 1: the pilot passes every check, and the founder approves its look.
3. Phase 2: one episode per batch, in order; each film passes every check
   and the facts pass, and the founder approves it before it replaces the
   current file and before the next batch starts.
4. Nothing is installed outside the workspace, `~/.cache/hyperframes` and
   the one Chrome download; no forbidden command appears in any log.
