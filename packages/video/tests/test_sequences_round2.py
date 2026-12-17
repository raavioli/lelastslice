"""The findings of the Gemini frame review of the second build (LLS-124, round 2) that a test can see, one test each
per rule, named for the scene. Each is measured on what the real scene draws (frames.record) at the three moments
build.final() pulls a frame, and each rule has a control: the same predicate refuses the drawing the review found.
"""
import pytest

import frames
from lls_video import episode
from test_sequences_layout import record as record_calls
from test_sequences_scenes import EP, info, stub, world      # noqa: F401  (fixtures)

SEGS = {s["id"]: s for s in episode.load_script(EP).segments()}


@pytest.fixture(scope="module")
def sc():
    return episode.load_scenes(EP)


def shots(sc, sid):
    return [frames.record(sc, SEGS[sid], t) for t in frames.check_times(SEGS[sid])]


def spots(shapes, name):
    return sorted((round(s["box"][0], 1), round(s["box"][1], 1)) for s in frames.shown(shapes) if s["kind"] == "spr" and s["name"] == name)


# ---- s11: the dashboard alone, then the analyst; the baskets stream in from the shop fronts and settle

def test_s11_the_analyst_is_hidden_until_the_meet_cue(stub, sc):
    seg = SEGS["s11"]
    for off in (0.15, 0.35):          # "is" begins, and its last moment before the cue (0.5 s after "is" ends)
        assert not [s for s in frames.shown(frames.record(sc, seg, frames.word_time(seg, "is", off=off))) if s["name"] == "head-office-analyst"], off


def test_s11_baskets_stream_in_through_the_scene_and_are_settled_by_the_last_frame(stub, sc):
    seg = SEGS["s11"]
    T = info(seg)["T"]
    a, b, c = (spots(sh, "basket-small-plain") for sh in shots(sc, "s11"))
    at = lambda t: spots(frames.record(sc, seg, t), "basket-small-plain")
    assert a != c, "the baskets sit still between the first and the last frame"
    assert at(T * 0.6) != at(T * 0.75), "the stream has stopped before three quarters of the scene"
    assert len(c) == 14 and c == at(frames.check_times(seg)[-1] + 0.2), "a basket is still moving at the last frame"


def moving_or_absent(a, c):          # the predicate under test: the first frame's baskets are not the last frame's
    return a != c


def test_the_stream_check_flags_baskets_that_sit_still():  # negative control
    still = [(1.0, 2.0), (3.0, 4.0)]
    assert not moving_or_absent(still, list(still)) and moving_or_absent(still, still[:1])


# ---- s11 and s17: the header text clears the squiggle drawn on the dashboard's header strip

def squiggle(shapes):
    d = [s for s in frames.shown(shapes) if s["name"] == "dashboard"][0]["box"]
    f = (d[2] - d[0]) / 760.0
    return (d[0] + 56 * f, d[1] + 54 * f, d[0] + 224 * f, d[1] + 66 * f)         # the kit's scribble: x 60 to 220, y 60, 4 wide


@pytest.mark.parametrize("sid,words", [("s11", "baskets counted"), ("s17", "bought together")])
def test_the_header_text_clears_the_squiggle(stub, sc, sid, words):
    for sh in shots(sc, sid):
        txt = [s for s in frames.shown(sh) if s["kind"] == "text" and s["name"] == words]
        assert len(txt) == 1, (sid, words)
        assert not frames.hit(txt[0]["box"], squiggle(sh)), (sid, txt[0]["box"], squiggle(sh))


def test_the_squiggle_check_flags_text_on_the_squiggle():  # negative control
    sq = (276.0, 144.0, 444.0, 156.0)
    assert frames.hit((352.0, 130.0, 560.0, 160.0), sq) and not frames.hit((460.0, 130.0, 660.0, 160.0), sq)


# ---- s25: every dropped basket lands clear below the outer box

def test_s25_the_dropped_baskets_lie_below_the_outer_box(stub, sc, monkeypatch):
    seg = SEGS["s25"]
    outer = record_calls(sc, SEGS, monkeypatch, "s25", 0.97)["boxes"][0][0]
    bottom = outer[1] + outer[3]
    for sh in shots(sc, "s25")[1:]:
        dropped = [s for s in frames.shown(sh, 0.25) if s["kind"] == "spr" and s["name"] == "basket-small-plain" and s["a"] < 0.6]
        assert len(dropped) == 6, len(dropped)
        assert all(s["box"][1] >= bottom for s in dropped), [s["box"] for s in dropped]


def test_the_drop_check_flags_a_basket_on_the_dashed_edge():  # negative control
    bottom = 222.0
    assert not all(b[1] >= bottom for b in [(10, 205.0, 40, 240.0), (10, 230.0, 40, 260.0)])


# ---- s15 and s16: the bracket's count sits below the baskets' rims, over no basket

@pytest.mark.parametrize("sid,num", [("s15", "4"), ("s16", "1")])
def test_the_bracket_count_touches_no_basket(stub, sc, sid, num):
    for sh in shots(sc, sid)[1:]:
        n = [s for s in frames.shown(sh) if s["kind"] == "text" and s["name"] == num]
        assert n, (sid, num)
        for b in frames.shown(sh, 0.25):
            if b["kind"] == "spr" and b["name"].startswith("basket-small"):
                assert not frames.hit(n[0]["box"], b["box"]), (sid, n[0]["box"], b["name"], b["box"])


def test_the_count_check_flags_a_count_on_a_rim():  # negative control
    assert frames.hit((100.0, 120.0, 112.0, 142.0), (80.0, 80.0, 140.0, 130.0))
    assert not frames.hit((100.0, 140.0, 112.0, 162.0), (80.0, 80.0, 140.0, 130.0))


# ---- s17: every cell has its dot by the last frame

def test_s17_all_sixteen_dots_have_landed_by_the_last_frame(stub, sc):
    dots = lambda sh: [s for s in frames.shown(sh) if s["kind"] == "rect" and s["name"] == "fill" and abs((s["box"][2] - s["box"][0]) - 10) < 0.5]
    assert len(dots(shots(sc, "s17")[-1])) == 16
    assert len(dots(shots(sc, "s17")[0])) < 16          # control: the dots do come in over the scene


# ---- s18: the table's divider starts at the table's top, never in the header strip

def test_s18_the_divider_does_not_reach_into_the_header_strip(stub, sc):
    for sh in shots(sc, "s18"):
        d = [s for s in frames.shown(sh) if s["name"] == "dashboard"][0]["box"]
        strip_bottom = d[1] + 84 * (d[2] - d[0]) / 760.0
        divs = [s for s in frames.shown(sh) if s["kind"] == "line" and s["box"][2] - s["box"][0] < 6 and s["box"][3] - s["box"][1] > 100]
        assert divs
        assert all(s["box"][1] >= strip_bottom - 1.5 for s in divs), ([s["box"] for s in divs], strip_bottom)


def test_the_divider_check_flags_a_divider_in_the_strip():  # negative control
    assert not (160.0 - 1 >= 174.0 - 1.5) and (174.0 - 1 >= 174.0 - 1.5)


# ---- s28: the highlighted baskets hold fries, as in scenes 26 and 27

def test_s28_each_highlighted_basket_holds_fries(stub, sc):
    for sh in shots(sc, "s28")[1:]:
        lit = [s["box"] for s in frames.shown(sh) if s["kind"] == "spr" and s["name"] == "basket-small-lit"]
        fries = [s["box"] for s in frames.shown(sh) if s["kind"] == "spr" and s["name"] == "item-side"]
        assert len(lit) == 4
        for b in lit:
            assert any(frames.inside(f, b, 2.0) for f in fries), b


def test_the_fries_check_flags_an_empty_basket():  # negative control
    assert not any(frames.inside(f, (0, 0, 40, 30), 2.0) for f in [(100, 100, 120, 120)])
