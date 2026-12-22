"""LLS-157 review fixes, round 2: the printed bars of the video are true to length (H6 to H9), the figures keep
every number readable, and the last scene names the right character.

Frame tests record what a scene draws (tests/frames.py) and measure it against the geometry the spec states;
each has a control that the same measurement refuses a wrong drawing.
"""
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


def cx(box):
    return (box[0] + box[2]) / 2


def named(shapes, kind, name, thr=frames.SHOWN):
    return [s for s in frames.shown(shapes, thr) if s["kind"] == kind and s["name"] == name]


def near(a, b, tol=1.0):
    return abs(a - b) <= tol


# ---- H6: the left end of the bar: a closed end at click 0, the crumb clicks as long as the smallest stretch

LEFT_W = 1180.0
# sprite x of every click of ink-bar-left: crumb 0..7 and the four stretches, 8 clicks each, each stretch twice as long
LEFT_CLICKS = ([120 + 7.5 * i for i in range(8)] + [180 + 7.5 * i for i in range(8)] + [240 + 15 * i for i in range(8)]
               + [360 + 30 * i for i in range(8)] + [600 + 60 * i for i in range(8)])


def sprite_x(shapes, name, needle="ink-needle"):
    bar = named(shapes, "spr", name)[0]["box"]
    nd = named(shapes, "spr", needle)[0]["box"]
    return (cx(nd) - bar[0]) / (bar[2] - bar[0]) * LEFT_W


def on_a_click(x, clicks, tol=1.5):
    return any(near(x, c, tol) for c in clicks)


def test_the_click_check_flags_a_needle_between_clicks():
    assert on_a_click(180.0, LEFT_CLICKS)
    assert not on_a_click(185.0, LEFT_CLICKS)
    assert not on_a_click(100.0, LEFT_CLICKS)           # left of the bar's end


def test_the_bar_of_the_last_scene_has_no_click_left_of_click_zero():
    svg = (paths.BUILD / "kit" / "ink-bar-left.svg").read_text()
    xs = [float(v) for v in re.findall(r"[ML]\s*(-?[\d.]+)[ ,]", svg)]
    assert xs, "no path read from ink-bar-left"
    assert min(xs) >= 120 - 3.0, min(xs)


def test_the_needle_of_the_last_scene_rests_on_a_click_at_every_stop_and_ends_on_click_zero(stub, sc):
    seg = SEGS["s30"]
    w = lambda word, off=0.0: frames.word_time(seg, word, off=off)
    stops = [w("multiplies", 0.5), w("each"), w("each", 0.7), w("crumb"), w("crumb", 0.5), w("zero", -0.2)]
    for t0 in stops:
        x = sprite_x(frames.record(sc, seg, t0 + 0.5), "ink-bar-left")
        assert on_a_click(x, LEFT_CLICKS), (t0, x)
    last = sprite_x(frames.record(sc, seg, frames.check_times(seg)[-1]), "ink-bar-left")
    assert near(last, 120.0, 1.5), last


# ---- H7: the end of the fp16 bar: half a gap of blank, tint and stop line at 65,520

def test_the_blank_before_the_plate_is_half_a_gap():
    mjs = (paths.PACKAGE / "kit" / "gen" / "ep3.mjs").read_text()
    body = mjs[mjs.index("function inkBarEnd"):]
    body = body[:body.index("\n}\n")]
    clicks = [float(v) for v in re.findall(r"seg\(\[(\d+), 50\], \[\1, 120\]\)", body)]
    plate = float(re.search(r"rr\((\d+), 38, 160, 94, 0\)", body).group(1))
    assert len(clicks) == 2, clicks
    gap = clicks[1] - clicks[0]
    assert near(plate - clicks[1], gap / 2), (clicks, plate)


def test_the_tint_of_the_end_scene_is_half_a_gap_wide_and_the_needle_stops_where_it_ends(stub, sc):
    seg = SEGS["s25"]
    t = frames.word_time(seg, "snaps", off=-0.15)
    sh = frames.record(sc, seg, t)
    tint = [s for s in frames.shown(sh, 0.2) if s["kind"] == "rect" and s["fill"] == sc.TOM and s["box"][3] - s["box"][1] < 100]
    assert len(tint) == 1, tint
    left = [s for s in frames.shown(sh) if s["kind"] == "line" and abs((s["box"][2] - s["box"][0]) - 200) < 8 and 200 < s["box"][1] < 240]
    assert left, "the bracket of the gap 32 is missing"
    gap_px = left[0]["box"][2] - left[0]["box"][0]
    width = tint[0]["box"][2] - tint[0]["box"][0]
    assert near(width, gap_px / 2, 6), (width, gap_px)
    nd = named(sh, "spr", "ink-needle")[0]["box"]
    assert near(cx(nd), tint[0]["box"][2], 6), (cx(nd), tint[0]["box"])


# ---- H8: bf16 beat: 257 sits half a gap after 256, on a bar that shows the gap of 2

def test_257_is_half_a_gap_from_256_on_the_drawn_bar(stub, sc):
    seg = SEGS["s21"]
    t = frames.word_time(seg, "snaps", off=-0.2)
    sh = frames.record(sc, seg, t)
    t256 = [s for s in frames.shown(sh) if s["kind"] == "text" and s["name"] == "256"]
    t257 = [s for s in frames.shown(sh) if s["kind"] == "text" and s["name"] == "257"]
    assert t256 and t257, (len(t256), len(t257))
    d = cx(t257[0]["box"]) - cx(t256[0]["box"])
    two = [s for s in frames.shown(sh) if s["kind"] == "line" and s["box"][3] - s["box"][1] < 8 and 150 < s["box"][2] - s["box"][0] < 800]
    assert two, "no bracket drawn for the gap of 2"
    ws = sorted(s["box"][2] - s["box"][0] for s in two)
    assert len(ws) >= 2, ws
    assert near(2 * d, ws[-1], 12), (d, ws)                       # 257 is half a gap of 2 after 256
    assert near(ws[-1] - 3, 2 * (ws[0] - 3), 8), ws               # and the gap of 2 is twice the gap of 1 beside it


# ---- H9: bf16 close view at 65,536: gaps 256 then 512 drawn in that ratio, 65,520 a sixteenth of a gap short

def test_the_close_view_of_65536_draws_the_gaps_in_ratio_and_65520_at_its_place(stub, sc):
    seg = SEGS["s26"]
    t = frames.word_time(seg, "snaps", off=-0.1)
    sh = frames.record(sc, seg, t)
    x280 = [s for s in frames.shown(sh) if s["kind"] == "text" and s["name"] == "65,280"]
    x536 = [s for s in frames.shown(sh) if s["kind"] == "text" and s["name"] == "65,536"]
    assert x280 and x536
    gap256 = cx(x536[0]["box"]) - cx(x280[0]["box"])
    nd = named(sh, "spr", "ink-needle")[0]["box"]
    assert near(cx(nd), cx(x536[0]["box"]) - gap256 / 16, 2.5), (cx(nd), cx(x536[0]["box"]), gap256)
    late = frames.record(sc, seg, frames.word_time(seg, "512", off=0.5))
    widths = sorted(s["box"][2] - s["box"][0] for s in frames.shown(late)
                    if s["kind"] == "line" and s["box"][3] - s["box"][1] < 8 and 100 < s["box"][2] - s["box"][0] < 700)
    assert len(widths) >= 2 and near(widths[-1] - 3, 2 * (widths[0] - 3), 8), widths


# ---- figures

FIG = sorted((LESSON / "figures").glob("*.svg"))


def small_text(svg):
    vb = float(re.search(r'viewBox="0 0 ([\d.]+)', svg).group(1))
    stack, out = [], []
    for m in re.finditer(r"<(/?)(g|text)\b([^>]*)>", svg):
        close, tag, a = m.groups()
        if tag == "g":
            if close:
                stack and stack.pop()
            else:
                sc_ = re.search(r"scale\(([\d.]+)", a)
                stack.append(float(sc_.group(1)) if sc_ else 1.0)
        elif tag == "text" and not close:
            fs = float(re.search(r'font-size="([\d.]+)"', a).group(1))
            k = 1.0
            for x in stack:
                k *= x
            if fs * k * 900 / vb < 10:
                out.append(svg[m.end():m.end() + 16])
    return out


def test_the_small_text_check_flags_a_label_under_ten_pixels():
    bad = '<svg viewBox="0 0 1200 800"><g transform="scale(0.36)"><text x="1" y="1" font-size="30">16</text></g></svg>'
    good = '<svg viewBox="0 0 1200 800"><g transform="scale(0.64)"><text x="1" y="1" font-size="32">16</text></g></svg>'
    assert small_text(bad) and not small_text(good)


@pytest.mark.parametrize("f", FIG, ids=lambda p: p.name)
def test_no_figure_text_renders_under_ten_pixels_at_900_wide(f):
    assert small_text(f.read_text()) == []


def test_no_leaked_close_label_in_any_figure_or_text():
    for f in list(FIG) + [LESSON / "lecture.json", LESSON / "deck.json", LESSON / "handout.json"]:
        txt = f.read_text()
        assert not re.search(r"(?<![A-Za-z])CLOSE(?![A-Za-z])", txt), f.name


def test_the_tie_to_even_click_numbers_sit_clear_of_every_ruled_line():
    for name in ("tie-to-even.svg", "tie-to-even-deck.svg"):
        s = (LESSON / "figures" / name).read_text()
        lines = [(float(a), float(b), float(c)) for a, b, c in re.findall(r'<line x1="([\d.]+)" y1="(400)" x2="\1" y2="([\d.]+)"', s)]
        digits = re.findall(r'<text x="([\d.]+)" y="(45\d(?:\.0)?)"[^>]*>([0-7])</text>', s)
        assert len(digits) == 8, name
        for x, y, _ in digits:
            for lx, _, ly2 in lines:
                assert not (abs(float(x) - lx) < 8 and float(y) - 10 < ly2), (name, x, lx)


# ---- the Order Taker, not the Head Chef, multiplies

def test_the_teaser_names_the_order_taker():
    lec = (LESSON / "lecture.json").read_text()
    assert "Next: the Order Taker, the chain's phone ordering AI, multiplies" in lec
    assert "Next: the Head Chef" not in lec


def test_the_last_scene_shows_the_order_taker(stub, sc):
    sh = frames.record(sc, SEGS["s30"], frames.check_times(SEGS["s30"])[1])
    assert named(sh, "spr", "order-taker"), [s["name"] for s in sh if s["kind"] == "spr"]
    assert not named(sh, "spr", "head-chef")
