"""Every output path segment obeys the LLS-82 rule [a-z0-9][a-z0-9._-]* (LLS-97)."""
import re

import pytest

from lls_video import paths

RULE = re.compile(r"[a-z0-9][a-z0-9._-]*")


def test_the_outputs_of_an_episode(ep):
    e = ep.episode
    ep = paths.Episode("math-101", e, media=paths.REPO / "media")
    assert ep.mp4 == paths.REPO / f"media/math-101/{e}.mp4"
    assert ep.captions == paths.REPO / f"courses/math-101/episodes/{e}/video/captions.vtt"
    assert ep.poster == paths.REPO / f"courses/math-101/episodes/{e}/video/poster.png"
    assert ep.build_dir == paths.PACKAGE / f"build/math-101/{e}"


def test_every_output_segment_matches_the_rule(ep):
    for out in (ep.mp4, ep.captions, ep.poster):
        for part in out.relative_to(ep.output_root(out)).parts:
            assert RULE.fullmatch(part), (out, part)


@pytest.mark.parametrize("name", ["Matrices", "MATH-101", "math 101", "-matrices", ".hidden", "..", "", "a/b", "café"])
def test_a_bad_name_is_refused(name):  # negative control: an uppercase name fails
    with pytest.raises(ValueError):
        paths.Episode("math-101", name)
    with pytest.raises(ValueError):
        paths.Episode(name, "matrices")


@pytest.mark.parametrize("name", ["matrices", "math-101", "a", "0x", "v1.2_b"])
def test_a_good_name_passes(name):
    assert paths.check_segment(name) == name


def test_the_media_folder_is_a_setting(monkeypatch, tmp_path):
    monkeypatch.delenv("MEDIA_DIR", raising=False)
    assert paths.media_dir() == paths.REPO / "media"
    monkeypatch.setenv("MEDIA_DIR", "films")
    assert paths.media_dir() == paths.REPO / "films"
    monkeypatch.setenv("MEDIA_DIR", str(tmp_path))
    assert paths.media_dir() == tmp_path
    assert paths.Episode("math-101", "matrices").mp4 == tmp_path / "math-101/matrices.mp4"
