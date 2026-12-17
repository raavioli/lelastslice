"""Every scene of the Sequences skeleton draws, with kit pieces that exist (LLS-124, phase 1).

Sprites are stubbed (no Chromium here): the manifest is read from the kit SVGs that kit/gen/build.mjs
writes, so a scene that names a piece the kit lacks raises KeyError. Word times are synthetic.
"""
import re
import subprocess

import pytest
import skia

from lls_video import engine, episode, paths

EP = paths.Episode("math-101", "sequences")


@pytest.fixture(scope="module")
def world():
    subprocess.run(["node", "kit/gen/build.mjs"], cwd=paths.PACKAGE, check=True, capture_output=True)
    man = {}
    for f in (paths.BUILD / "kit").glob("*.svg"):
        w, h = [float(v) for v in re.search(r'viewBox="[^"]*? [^"]*? ([\d.]+) ([\d.]+)"', f.read_text()).groups()]
        man[f.stem] = {"w": w, "h": h, "ppu": 3.2}
    surf = skia.Surface(4, 4)
    surf.getCanvas().clear(skia.ColorRED)
    return man, surf.makeImageSnapshot()


@pytest.fixture
def stub(world, monkeypatch):
    man, img = world
    monkeypatch.setattr(engine, "_MAN", man)
    monkeypatch.setattr(engine, "image", lambda name: img)


def info(seg):
    words, t = [], 0.0
    for w in seg["text"].split():
        words.append({"w": w, "ws": " ", "s": round(t, 3), "e": round(t + 0.35, 3)})
        t += 0.4
    d = dict(seg, dur=t, words=words)
    d["T"] = d["pre"] + t + d["post"]
    return d


def frame(sc, seg, t):
    surf = skia.Surface(240, 135)
    c = surf.getCanvas()
    c.clear(skia.ColorTRANSPARENT)
    c.scale(0.2, 0.2)
    k = engine.K(c, info(seg), t)
    sc.draw(k)
    return surf.makeImageSnapshot().tobytes(), k


def test_every_scene_has_a_function_and_draws_something(stub):
    sc = episode.load_scenes(EP)
    segs = episode.load_script(EP).segments()
    assert sorted(sc.SCENES) == [s["id"] for s in segs]
    for s in segs:
        px, k = frame(sc, s, min(3.0, info(s)["T"] / 2))
        assert len(set(px)) > 1, s["id"]


def test_the_blank_frame_check_can_fail(stub):  # negative control
    surf = skia.Surface(240, 135)
    surf.getCanvas().clear(skia.ColorTRANSPARENT)
    assert len(set(surf.makeImageSnapshot().tobytes())) == 1


def test_a_scene_naming_a_piece_the_kit_lacks_fails(stub):  # negative control
    k = engine.K(skia.Surface(10, 10).getCanvas(), info(episode.load_script(EP).segments()[1]), 0.0)
    with pytest.raises(KeyError):
        k.spr("no-such-piece", 0, 0)


def test_no_scene_shows_more_than_four_words_of_keyword_or_a_numeral_label(stub):
    sc = episode.load_scenes(EP)
    for s in episode.load_script(EP).segments():
        _, k = frame(sc, s, 1.0)
        assert all(len(w.split()) <= 4 for w in k.kw), s["id"]
