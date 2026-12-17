"""The frame rules the Gemini review of the first build found (LLS-124, round 1), measured on what each scene draws
at the three moments build.final() pulls a frame (half way, the end of the narration, the end less 0.45 s).

Every scene: no word runs outside the frame; nothing sits on a screen's bezel or crosses it; no label (keyword,
tag, part card, name card, bubble) lies over another label, a word or a screen. Each rule has a control: the same
predicate refuses a drawing that breaks it. Per scene checks for the findings that are not general are in
test_sequences_findings.py.
"""
import pytest

import frames
from lls_video import episode
from test_sequences_scenes import EP, stub, world      # noqa: F401  (fixtures)


@pytest.fixture(scope="module")
def sc():
    return episode.load_scenes(EP)


SEGS = {s["id"]: s for s in episode.load_script(EP).segments()}
IDS = sorted(i for i in SEGS if i != "s01")      # s01 is the title card, a full page that lifts away over the shop (its own test is in test_sequences_findings.py)


def shots(sc, sid):
    return [frames.record(sc, SEGS[sid], t) for t in frames.check_times(SEGS[sid])]


def words_outside(shapes, margin=4):
    return [(s["name"]) for s in frames.shown(shapes) if s["kind"] == "text" and not frames.inside(s["box"], (margin, margin, frames.FW - margin, frames.FH - margin))]


@pytest.mark.parametrize("sid", IDS)
def test_no_word_runs_outside_the_frame(stub, sc, sid):
    for sh in shots(sc, sid):
        assert not words_outside(sh), (sid, words_outside(sh))


@pytest.mark.parametrize("sid", IDS)
def test_nothing_sits_on_a_bezel(stub, sc, sid):
    for sh in shots(sc, sid):
        bad = frames.on_bezel(sh)
        if sid == "s48":          # flow-plan row 48: the table runs off the top and bottom of the screen, so its panel, rows and pictures cross the bezel; the pile and the label still may not
            bad = [b for b in bad if not (b[1] == "fill" or b[1].startswith("item-") or b[0] == "line")]
            assert not [s for s in frames.shown(sh) if s["kind"] == "spr" and s["name"].startswith("basket-small") and any(frames.hit(s["box"], o) for _, o, _ in frames.screens(sh))], "the pile touches the dashboard"
        assert not bad, (sid, bad)


@pytest.mark.parametrize("sid", IDS)
def test_no_label_lies_over_another_label_a_word_or_a_screen(stub, sc, sid):
    for sh in shots(sc, sid):
        assert not frames.labels_clear(sh), (sid, frames.labels_clear(sh))


# ---- controls: the same predicates refuse a drawing that breaks the rule

def _shape(kind, name, box, label=None, a=1.0):
    return dict(kind=kind, name=name, box=box, a=a, label=label)


DASH = _shape("spr", "dashboard", (0, 0, 760, 470))


def test_the_word_check_flags_a_word_off_the_frame():  # negative control
    assert words_outside([_shape("text", "x", (1190, 100, 1260, 130))]) == ["x"]
    assert not words_outside([_shape("text", "x", (100, 100, 160, 130))])


def test_the_bezel_check_flags_a_tile_on_the_bezel_and_one_astride_it():  # negative control
    inner = _shape("spr", "basket", (100, 100, 160, 160))
    assert not frames.on_bezel([DASH, inner])
    assert frames.on_bezel([DASH, _shape("spr", "tile-item", (0, 200, 60, 260))])              # on the bezel
    assert frames.on_bezel([DASH, _shape("text", "t", (700, 100, 780, 130))])                   # astride the glass edge
    assert not frames.on_bezel([DASH, _shape("spr", "tile-item", (800, 200, 860, 260))])      # beside the screen


def test_the_label_check_flags_a_label_over_a_word_and_over_a_screen():  # negative control
    band = _shape("rect", "fill", (300, 50, 900, 140), "partcard")
    assert not frames.labels_clear([band, _shape("text", "ok", (300, 300, 400, 330))])
    assert frames.labels_clear([band, _shape("text", "under", (500, 80, 600, 110))])
    assert frames.labels_clear([band, DASH])
