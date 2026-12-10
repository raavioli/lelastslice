"""A full rebuild of each episode: kit, narration, render. Slow; run with --runslow (LLS-97).

Needs node with Playwright (pnpm install at the repo root), ffmpeg, and the speech group
(Kokoro and its weights in the Hugging Face cache). The reviewed Matrices MP4 was 435.23 s and
Vectors 392.70 s (tests/episodes.py); its captions are the tracked captions.vtt, copied aside before the build overwrites them
and written back when the test ends, pass or fail.
"""
import json
import os
import subprocess
from pathlib import Path

import pytest

from episodes import EPISODES
from lls_video import paths

REVIEWED_SECONDS = 435.23      # Matrices; the default of within_a_frame
FRAME = 1 / 30


def within_a_frame(seconds, want=REVIEWED_SECONDS):
    return abs(seconds - want) <= FRAME


def test_the_duration_comparison_can_fail():  # fast; the negative control of the slow test
    assert within_a_frame(435.2333)
    assert within_a_frame(REVIEWED_SECONDS + FRAME / 2)
    assert not within_a_frame(REVIEWED_SECONDS + 2 * FRAME)
    assert not within_a_frame(374.1)      # the speech alone


def cue_text(vtt):
    return [b.split("\n", 2)[2] for b in vtt.split("\n\n")[1:] if b.strip()]


def run(*args):
    cmd = ["uv", "run", "--locked", "--project", str(paths.PACKAGE), *args]
    env = dict(os.environ, PYTORCH_ENABLE_MPS_FALLBACK="1")
    subprocess.run(cmd, check=True, cwd=paths.REPO, env=env)


@pytest.mark.slow
@pytest.mark.parametrize("name", sorted(EPISODES))
def test_rebuild_matches_the_reviewed_episode(name, tmp_path):
    EP = paths.Episode("math-101", name)
    reviewed = EP.captions.read_text()
    saved = tmp_path / "captions.vtt"
    saved.write_text(reviewed)      # the build overwrites the tracked file; it is put back in finally
    try:
        _rebuild_and_compare(EP, reviewed, EPISODES[name][1])
    finally:
        EP.captions.write_text(saved.read_text())


def _rebuild_and_compare(EP, reviewed, reviewed_seconds):
    run("python", "-m", "lls_video.build", "kit", EP.course, EP.episode)
    run("--group", "speech", "python", "-m", "lls_video.tts", EP.course, EP.episode)
    run("python", "-m", "lls_video.build", "render", EP.course, EP.episode)
    pr = json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_format", "-of", "json", str(EP.mp4)],
                                   check=True, capture_output=True, text=True).stdout)
    dur = float(pr["format"]["duration"])
    assert within_a_frame(dur, reviewed_seconds), (dur, reviewed_seconds)
    assert cue_text(EP.captions.read_text()) == cue_text(reviewed)     # the text; timings may differ
    # the control: a caption set with one word changed is not equal
    first = cue_text(reviewed)[0].split()[0]
    assert cue_text(reviewed.replace(first, first + "x", 1)) != cue_text(reviewed)
