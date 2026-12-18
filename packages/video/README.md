# Video builder

Builds an episode video: the pictures from kit pieces drawn with skia, the
narration from Kokoro, joined by ffmpeg. One Python package with a locked
environment (uv), one shared engine, and the scene code of each episode in
its own folder. Ticket LLS-97; the founder ruling is decision 38, option c.

## Layout

| Path | What it holds |
| --- | --- |
| `lls_video/engine.py` | the drawing engine every episode shares |
| `lls_video/build.py` | the commands: kit, render, sweep, stills, at, final, check, poster |
| `lls_video/tts.py` | narration with Kokoro and the word timings (speech group) |
| `lls_video/raster.mjs` | kit SVGs to sprites in Chromium; takes Playwright from `apps/web` |
| `lls_video/paths.py` | every input and output path, and the LLS-82 segment rule |
| `kit/gen/` | the generator of the kit's SVG pieces (the cast, props, toppings, pizzas) |
| `fonts/` | Patrick Hand and Lilita One, both SIL OFL 1.1 (licence beside each) |
| `episodes/<course>/<episode>/` | that episode's `script.py` (segments, narration, silence) and `scenes.py` (one picture per segment) |
| `tests/` | the fast tests; the full rebuild is marked slow |

The lecture is read from `courses/<course>/episodes/<episode>/lecture.json`.
A course folder stays content only. No input is read from `scratch/`.

## Two environments, one lock

`pyproject.toml` and `uv.lock` pin Python 3.12 and every package.

| Group | Holds | Used by |
| --- | --- | --- |
| default | numpy, skia-python, and `dev` (pytest) | render, checks, tests |
| `speech` | Kokoro, misaki, torch, soundfile, spacy | narration only (about 1 GB) |

The render and the tests never need `speech`; ask for it with `--group speech`.
You need uv, ffmpeg and node; on Linux the skia-python wheel also needs the
system's libGL, libEGL and libexpat (Debian and Ubuntu: `libgl1 libegl1
libexpat1`). The kit step also needs `pnpm install` at the
repo root, which provides the Playwright package of `apps/web`, and Playwright's
Chromium, installed the way the root README and CI do it:
`pnpm --filter @lelastslice/web exec playwright install chromium`. Kokoro
downloads its weights to the Hugging Face cache on first use.

## Build an episode

From the repo root; Matrices is the worked example. Vectors, Rounding,
Sequences and Softmax, episodes 1, 3, 5 and 6 of MATH 101, build the same
way with `vectors`, `rounding`, `sequences` or `softmax` in place of
`matrices` (the kit step is shared, so run it once).

```sh
uv run --project packages/video python -m lls_video.build kit math-101 matrices
PYTORCH_ENABLE_MPS_FALLBACK=1 uv run --project packages/video --group speech \
  python -m lls_video.tts math-101 matrices
uv run --project packages/video python -m lls_video.build sweep math-101 matrices
uv run --project packages/video python -m lls_video.build render math-101 matrices
uv run --project packages/video python -m lls_video.build check math-101 matrices
uv run --project packages/video python -m lls_video.build poster math-101 matrices
```

`kit` draws the SVG pieces and rasterises them once for every episode.
`tts` takes segment names after the episode to narrate only those again
(`... matrices s15 s20`) and `--speed X` to override the script's speed.
`stills math-101 matrices s07` and `at math-101 matrices s07 3.2` write
check frames; `final` pulls one frame per segment from the finished MP4.

## Outputs

| Output | Where | In git |
| --- | --- | --- |
| the MP4 | `<MEDIA_DIR>/<course>/<episode>.mp4`; `MEDIA_DIR` defaults to `media/` at the repo root | no |
| captions | `courses/<course>/episodes/<episode>/video/captions.vtt` | yes |
| poster | `courses/<course>/episodes/<episode>/video/poster.png` | yes |
| intermediates | `packages/video/build/` (kit, sprites, narration, segment clips, check frames) | no |

Every path segment of an output matches `[a-z0-9][a-z0-9._-]*` (LLS-82); a
course or episode name that does not is refused. The build does not write
the `video` entry of `lecture.json` (docs/specs/episode-video.md); an author
adds it, with `durationSeconds` from ffprobe of the MP4, and
`tests/test_lecture_video.py` checks it against `Episode.video_entry()`. The
poster is drawn at the script's `POSTER_T` (default 3 s), while the title card
is fully shown; `test_posters.py` checks that against the scene's card timing.

## Add an episode

Make `episodes/<course>/<episode>/` with a `script.py` (`segments()`,
`story()`, `SPEED`, `UNTOLD` and the silence rules, as in Matrices) and a
`scenes.py` with `draw(k)`, and keep the plan it was built from beside them as
`flow-plan.md` (the script's docstring names it). Shared defaults (`SPEED`,
`END_CARD`, `SECTIONS`, `staged_silence`) come from `lls_video/defaults.py`;
assign your own in `script.py` to override. Add the episode to
`tests/episodes.py` (its story panels and reviewed seconds); `test_episodes.py`
fails when that list and the folders disagree. New kit pieces go in `kit/gen/`.

Spoken forms: a `script.py` may define `spoken_edits(text)`, which returns the
text a voice should say (a working in brackets, a fraction such as 9/27, a
comma before a "times") and where it differs from the written text.
`lls_video/tts.py` gives only that spoken text to Kokoro and maps the timed
words back onto the written text, so captions and cues keep the written words
(`tests/test_tts_input.py`); a script without `spoken_edits` is voiced as
written, which is every episode before Sequences. `UNTOLD_LEAD` (panel
number to the words left out at a panel's start) is read by the caption check
as `UNTOLD` is for the end.

Words a video leaves out: the caption check (`lls_video/checks.py`,
`told_in_full`) holds each panel's narration to the lecture's text, word for
word, less only what the script declares. `UNTOLD` maps a panel number to
the words left out at its end, `UNTOLD_LEAD` to the words left out at its
start, and `UNTOLD_INSIDE` to a list of runs of words left out from inside
it, each of which must occur in the panel exactly once (Softmax leaves a
question out of the middle of panel 17). Only where a lead is cut may the
first letter told differ in case from the lecture's, since the cut makes a
new sentence start. `tests/test_captions.py` holds the controls.

## Tests

```sh
uv run --locked --project packages/video pytest packages/video            # the fast tests; CI runs these
uv run --locked --project packages/video --group speech pytest packages/video --runslow   # also the full rebuild of every episode
```

The fast tests check that no input path leaves the repo, that output paths obey
the segment rule, that the tracked captions rejoin to the lecture's story and
every caption timestamp parses (no `60` seconds, cues in order), and a smoke
test that the engine, the build module and the episode's scenes import and
load. The slow test rebuilds each episode end to end and compares its duration
(Matrices 435.23 s, Vectors 392.70 s, Rounding 657.07 s, each within one
frame) and caption text with the reviewed episode; it takes about five to
seven minutes per episode and is skipped unless `--runslow` is given.
