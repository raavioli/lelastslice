"""LLS-157 review fixes, round 3: three things the round 2 fixes got wrong (the s17 half bracket below the frame,
the s26 bar doubling in height, the pencilled numbers offset by 1.5 values), the last figure's left end, and the
hatch on the slate.  Frame tests use the recorder of tests/frames.py; each has a control."""
import re
from pathlib import Path

import pytest

import frames
from lls_video import episode, paths
from test_sequences_scenes import stub, world      # noqa: F401  (fixtures)

EP = paths.Episode("math-101", "rounding")
ROOT = Path(__file__).resolve().parents[3]
LESSON = ROOT / "courses" / "math-101" / "episodes" / "rounding"
SEGS = {s["id"]: s for s in episode.load_script(EP).segments()}


@pytest.fixture(scope="module")
def sc():
    return episode.load_scenes(EP)


def cx(b):
    return (b[0] + b[2]) / 2


def spr(sh, name):
    return [s for s in frames.shown(sh) if s["kind"] == "spr" and s["name"] == name]


def sprite_x(sh, cx_):
    bar = spr(sh, "chalk-bar")[0]["box"]
    return (cx_ - bar[0]) / (bar[2] - bar[0]) * 1180.0


# ---- M2: both brackets of s17 are inside the frame

def below_frame(sh):
    return [s for s in frames.shown(sh) if s["kind"] in ("text", "line") and s["box"][3] > frames.FH
            and (s["kind"] == "line" or s["name"] in ("1", "2")) and s["box"][2] - s["box"][0] < 400]


def test_the_frame_check_flags_a_shape_below_the_frame():
    assert below_frame([dict(kind="line", name="line", box=(10, 650, 60, 680), a=1.0, label=None)])
    assert not below_frame([dict(kind="line", name="line", box=(10, 600, 60, 640), a=1.0, label=None)])


def test_both_brackets_of_s17_are_inside_the_frame(stub, sc):
    seg = SEGS["s17"]
    for t in (frames.word_time(seg, "2", off=0.6), frames.word_time(seg, "1", 2, off=0.6), frames.check_times(seg)[-1]):
        sh = frames.record(sc, seg, t)
        assert not below_frame(sh), (t, below_frame(sh))
        assert [s for s in frames.shown(sh) if s["kind"] == "text" and s["name"] in ("1", "2")], t


# ---- M3: the bf16 bar keeps one height past 65,536

def test_the_second_stretch_of_the_bf16_bar_is_no_taller_than_the_first(stub, sc):
    seg = SEGS["s26"]
    sh = frames.record(sc, seg, frames.word_time(seg, "long", off=0.9))
    runs = spr(sh, "ink-bar-run-lines")
    assert runs, "no printed run drawn"
    h = max(s["box"][3] - s["box"][1] for s in runs)
    first = min(runs, key=lambda s: s["box"][0])
    assert all(s["box"][3] - s["box"][1] <= (first["box"][3] - first["box"][1]) * 1.05 for s in runs), [s["box"] for s in runs]
    bar_h = (first["box"][3] - first["box"][1]) * 70 / 130
    ticks = [s for s in frames.shown(sh) if s["kind"] == "line" and s["box"][0] > first["box"][2] - 40 and 0.5 * bar_h < s["box"][3] - s["box"][1] < 1.2 * bar_h]
    assert len(ticks) > 20, len(ticks)
    assert max(s["box"][3] - s["box"][1] for s in ticks) <= bar_h * 1.1, (h, bar_h)


# ---- M4: a pencilled number stands on its own value, or beside the needle that points at it

def test_17_in_s10_stands_on_its_value_or_beside_the_needle(stub, sc):
    seg = SEGS["s10"]
    for t in (frames.word_time(seg, "17", 2, off=0.3), frames.word_time(seg, "hangs", off=0.2)):
        sh = frames.record(sc, seg, t)
        n17 = sorted([s for s in frames.shown(sh) if s["kind"] == "text" and s["name"] == "17"], key=lambda s: -s["box"][1])
        assert n17 and n17[0]["box"][1] > 150, t                      # the pencilled 17 is the low one; the cell is up on the wall
        x = sprite_x(sh, cx(n17[0]["box"]))
        nd = spr(sh, "chalk-needle")
        beside = nd and abs(sprite_x(sh, cx(nd[0]["box"])) - 360) < 6 and x > 360
        assert abs(x - 360) <= 8 or beside, (t, x)


def test_62_in_s25_does_not_sit_on_the_mark_for_64(stub, sc):
    seg = SEGS["s25"]
    sh = frames.record(sc, seg, frames.word_time(seg, "does", off=0.1))
    n62 = [s for s in frames.shown(sh) if s["kind"] == "text" and s["name"] == "62"]
    assert n62
    x = sprite_x(sh, cx(n62[0]["box"]))
    assert abs(x - (88 + 16 * 64)) >= 28, x          # the dashed mark for 64 is at 1112; 62 must be well clear of it
    assert x <= 88 + 16 * 62 + 8, x


def test_19_in_s24_rides_beside_the_needle_not_past_click_20(stub, sc):
    seg = SEGS["s24"]
    sh = frames.record(sc, seg, frames.word_time(seg, "up", off=0.1))
    n19 = [s for s in frames.shown(sh) if s["kind"] == "text" and s["name"] == "19"]
    nd = spr(sh, "chalk-needle")
    assert n19 and nd
    assert sprite_x(sh, n19[0]["box"][0]) >= sprite_x(sh, cx(nd[0]["box"])) + 4      # its left edge is right of the needle
    assert sprite_x(sh, n19[0]["box"][0]) <= sprite_x(sh, cx(nd[0]["box"])) + 40


# ---- M5: the plate says over, and the needle goes onto it

def test_the_plate_of_the_fp16_end_says_over_and_the_needle_stands_on_it(stub, sc):
    seg = SEGS["s25"]
    sh = frames.record(sc, seg, frames.word_time(seg, "over", 2, off=1.2))
    plate = spr(sh, "ink-bar-end")[0]["box"]
    sx = lambda x: (x - plate[0]) / (plate[2] - plate[0]) * 1080.0
    over = [s for s in frames.shown(sh) if s["kind"] == "text" and s["name"] == "over"]
    assert over and 800 <= sx(cx(over[0]["box"])) <= 960
    nd = spr(sh, "ink-needle")[0]["box"]
    assert 820 < sx(cx(nd)) < 940, sx(cx(nd))
    inf = [s for s in frames.shown(sh) if s["kind"] == "line" and s["box"][0] > plate[2] - 5 and s["box"][2] - s["box"][0] < 120]
    assert inf, "the infinity sign is not clear of the plate"


# ---- M6: s09 does not tie the 17 to the needle on 3

def test_s09_draws_no_line_from_the_rich_cell_to_the_needle(stub, sc):
    seg = SEGS["s09"]
    sh = frames.record(sc, seg, frames.check_times(seg)[-1])
    sprites = [s["name"] for s in frames.shown(sh) if s["kind"] == "spr"]
    long_lines = [s for s in frames.shown(sh) if s["kind"] == "line" and s["box"][2] - s["box"][0] > 200 and s["box"][3] - s["box"][1] < 6
                  and s["box"][2] - s["box"][0] < 900]
    assert not long_lines, (sprites, [s["box"] for s in long_lines])


# ---- M1: the hatch on the slate is chalk

def test_the_hatch_on_the_slate_is_chalk(sc):
    import inspect
    src = inspect.getsource(sc.hatch)
    assert "CHALK" in src


# ---- H1: next-down-the-bar has a left end

def test_next_down_the_bar_has_a_closed_left_end_and_no_click_left_of_it():
    s = (LESSON / "figures" / "next-down-the-bar.svg").read_text()
    body = s[s.index("<g filter"):]
    rails = [float(v) for v in re.findall(r'<line x1="([\d.]+)" y1="(?:300|360)(?:\.0)?" x2="[\d.]+" y2="(?:300|360)', body)]
    clicks = [float(v) for v in re.findall(r'<line x1="([\d.]+)" y1="(?:300|308)(?:\.0)?" x2="\1" y2="(?:360|352)', body)]
    assert rails and min(rails) >= 119.9, rails
    assert clicks and min(clicks) >= 119.9, sorted(clicks)[:6]
    q = body.index(">?<")
    qx = float(re.findall(r'x="([\d.]+)"', body[body.rfind("<text", 0, q):q])[0])
    assert 120 <= qx <= 180, qx


# ---- round 4 M1: the infinity cells of s25 wait for "Nothing stops the work" (the second "nothing" of the panel)

def test_the_infinity_cells_of_s25_do_not_show_before_the_second_nothing(stub, sc):
    seg = SEGS["s25"]
    early = frames.record(sc, seg, frames.word_time(seg, "fp16", off=0.6))
    assert not spr(early, "paper-cell"), "the cells show before 'Nothing stops the work by default'"
    late = frames.record(sc, seg, frames.word_time(seg, "nothing", 2, off=1.0))
    assert spr(late, "paper-cell"), "the cells never show"
