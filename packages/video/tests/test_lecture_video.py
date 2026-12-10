"""Each built episode's lecture.json carries the video entry the builder's paths imply (LLS-82, LLS-97)."""
import json

import pytest

from episodes import EPISODES
from lls_video import paths

FRAME = 1 / 30


def entry(ep):
    return json.loads((ep.lecture_dir / "lecture.json").read_text()).get("video")


def matches(got, want, seconds):
    """True when a lecture.json video entry is the one the builder's paths imply."""
    same = {k: v for k, v in got.items() if k != "durationSeconds"} == {k: v for k, v in want.items() if k != "durationSeconds"}
    return same and set(got) == {"file", "captions", "poster", "durationSeconds"} and abs(got["durationSeconds"] - seconds) <= FRAME


def test_the_entry_matches_what_the_builder_emits(ep):
    seconds = EPISODES[ep.episode][1]
    got = entry(ep)
    assert got is not None, "lecture.json has no video entry"
    assert matches(got, ep.video_entry(seconds), seconds)


def test_the_tracked_files_the_entry_names_exist(ep):
    got = entry(ep)
    assert (ep.lecture_dir / got["captions"]).is_file()
    assert (ep.lecture_dir / got["poster"]).is_file()
    assert got["file"] == f"{ep.course}/{ep.episode}.mp4"       # a media key, not checked on disk (not in git)


def test_matches_refuses_a_wrong_entry(ep):  # negative control
    seconds = EPISODES[ep.episode][1]
    want = ep.video_entry(seconds)
    assert matches(dict(want), want, seconds)
    assert not matches(dict(want, file="math-101/other.mp4"), want, seconds)
    assert not matches(dict(want, captions="video/other.vtt"), want, seconds)
    assert not matches(dict(want, durationSeconds=seconds + 0.5), want, seconds)
    assert not matches({**want, "extra": 1}, want, seconds)
    assert not matches({k: v for k, v in want.items() if k != "poster"}, want, seconds)
    with pytest.raises(ValueError):
        paths.Episode("math-101", "Vectors").video_entry(1)
