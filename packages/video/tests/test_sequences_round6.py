"""The findings of the Grok frame review of the eighth build (LLS-124, round 6, the last), each measured on what the
real scene draws (frames.record) at the moments build.final() pulls a frame, except s40, which is measured on the
rendered PNG the review looked at. Each rule has a control.

- s07: a thin line runs from each basket to its row, long enough to see, clear of every tile.
- s30: the red outline takes exactly the 4 baskets of the bread group (not the 5th of the row), and both new tiles are
  their share of the width of the same drawn grid.
- s40: each "given" is centred under its upright bar, on the pixels of s40-b.png and s40-c.png.
- s48: the table runs off the top and the bottom of the screen; the pile of counted baskets is 20 whole baskets, all
  in view above the floor line, and the same at every moment.
"""
import numpy as np
import pytest
import skia

import frames
from lls_video import engine, episode
from test_sequences_scenes import EP, info, stub, world      # noqa: F401  (fixtures)

SEGS = {s["id"]: s for s in episode.load_script(EP).segments()}
FW, FH = frames.FW, frames.FH


@pytest.fixture(scope="module")
def sc():
    return episode.load_scenes(EP)


def last(sc, sid):
    seg = SEGS[sid]
    return frames.record(sc, seg, frames.check_times(seg)[-1])


# ---- s07: a line from each basket to its row

def basket_to_row_lines(sh, sc):
    """For each kiosk of s07, the shown lines that start in its basket area and end at its row's band: their boxes."""
    out = []
    for x in (330, 870):
        (bx, by, bw, bh), (rx, ry, rw, rh) = sc.kscreen(x, sc.FLOOR, 0.78)
        hits = [s["box"] for s in frames.shown(sh) if s["kind"] == "line"
                and s["box"][1] <= by + bh and s["box"][3] >= ry + rh / 2 and s["box"][3] - s["box"][1] >= 40]
        out.append(hits)
    return out


def test_s07_a_visible_line_runs_from_each_basket_to_its_row_clear_of_the_tiles(stub, sc):
    sh = last(sc, "s07")
    tiles = [s["box"] for s in frames.shown(sh) if s["kind"] == "spr" and s["name"].startswith("tile-")]
    assert tiles
    got = basket_to_row_lines(sh, sc)
    for x, lines in zip((330, 870), got):
        assert lines, f"no line of 40 px or more joins the basket of the kiosk at {x} to its row"
        for b in lines:
            assert not any(frames.hit(b, t, 0.5) for t in tiles), (x, b)


def test_the_s07_line_check_refuses_a_stub_of_a_line(stub, sc):  # negative control: the old 12 px tick, as the recorder would list it
    ticks = [dict(kind="line", name="line", box=(x - 1, 330, x + 1, 342), a=1.0, label=None, fill=None, lid=None) for x in (330, 870)]
    assert not all(basket_to_row_lines(ticks, sc))


# ---- s30: four baskets outlined, tiles as shares of the drawn grid

def s30_parts(sh):
    bk = [s for s in sh if s["kind"] == "spr" and s["name"].startswith("basket-small")]
    bk.sort(key=lambda s: (round(s["box"][1]), s["box"][0]))
    rings = [s for s in sh if s["kind"] == "rect" and s["name"] == "stroke" and 100 < s["box"][2] - s["box"][0] < 500
             and s["box"][3] - s["box"][1] < 200 and any(frames.inside(b["box"], s["box"], 14) for b in bk[:5])]
    rings.sort(key=lambda s: (s["box"][2] - s["box"][0]) * (s["box"][3] - s["box"][1]))
    return bk, rings


def ring_baskets(bk, ring, pad=0.0):
    """(the baskets wholly inside the ring, the baskets the ring's box touches without holding)."""
    held = [b for b in bk if frames.inside(b["box"], ring["box"], -pad)]
    grazed = [b for b in bk if frames.hit(b["box"], ring["box"]) and b not in held]
    return held, grazed


def test_s30_the_red_outline_holds_the_four_bread_baskets_and_touches_no_other(stub, sc):
    bk, rings = s30_parts(last(sc, "s30"))
    assert len(bk) == 20 and rings
    held, grazed = ring_baskets(bk, rings[0], pad=2.0)        # held with 2 px to spare
    assert held == bk[:4], [b["box"] for b in held]
    assert not [b for b in bk if b not in held and frames.hit(b["box"], rings[0]["box"], -1.0)], "the outline comes within 1 px of another basket"


def test_s30_the_tiles_are_the_shares_of_the_width_of_the_drawn_grid(stub, sc):
    seg = SEGS["s30"]
    sh = frames.record(sc, seg, info(seg)["T"] - 0.02)        # both tiles are drawn: "first" is the last cue, and the tile follows it by 0.7 s
    bk, _ = s30_parts(sh)
    span = max(b["box"][2] for b in bk) - min(b["box"][0] for b in bk)
    tiles = sorted([s for s in frames.shown(sh) if s["kind"] == "spr" and s["name"] == "tile-item"], key=lambda s: s["box"][1])
    small, big = (t["box"][2] - t["box"][0] for t in tiles[:2])
    assert abs(small - 4 / 20 * span) <= 0.5, (small, 4 / 20 * span)
    assert abs(big - 10 / 20 * span) <= 0.5, (big, 10 / 20 * span)
    assert abs(small / big - 0.4) <= 0.005


def test_the_s30_outline_check_refuses_a_ring_that_reaches_the_fifth_basket(stub, sc, monkeypatch):  # negative control
    real = sc.ring
    monkeypatch.setattr(sc, "ring", lambda k, x, y, w, h, a, color=sc.TOM: real(k, x, y, w + 60, h, a, color))
    bk, rings = s30_parts(last(sc, "s30"))
    held, grazed = ring_baskets(bk, rings[0], pad=2.0)
    assert held != bk[:4] or grazed


# ---- s40: each "given" under its bar, on the rendered PNG

def png_gaps(path):
    """(centre of the bar, centre of the given) for each of the two upright bars, read from the pixels of a rendered frame."""
    img = skia.Image.open(str(path))
    a = np.array(img.convert(alphaType=skia.kUnpremul_AlphaType, colorType=skia.kRGBA_8888_ColorType)).astype(int)
    s = a.shape[1] / 1200.0
    dark = a[:, :, :3].sum(axis=2) < 400
    def runs(y0, y1, gap=8):
        cols = np.where(dark[int(y0 * s):int(y1 * s)].any(axis=0))[0]
        out, st, p = [], cols[0], cols[0]
        for c in cols[1:]:
            if c - p > gap:
                out.append((st / s, p / s))
                st = c
            p = c
        return out + [(st / s, p / s)]
    formula = runs(360, 412)
    bars = [(l + r) / 2 for l, r in formula if r - l <= 4]          # an upright bar is a stroke 2 to 3 px wide; every letter group is wider
    givens = [(l + r) / 2 for l, r in runs(430, 456)]
    return bars, givens


@pytest.mark.parametrize("tag", ["b", "c"])
def test_s40_each_given_is_centred_under_its_bar_on_the_rendered_png(tag):
    path = EP.build_dir / "check" / f"s40-{tag}.png"
    if not path.exists():
        pytest.skip(f"{path} is not rendered yet (build.py render, check)")
    bars, givens = png_gaps(path)
    assert len(bars) == 2 and len(givens) == 2, (bars, givens)
    for b, g in zip(bars, givens):
        assert abs(g - b) <= 3.0, ("bar at", b, "given at", g)


def test_the_s40_png_check_refuses_a_given_shifted_right(tmp_path):  # negative control: a frame with each "given" 22 px right of its bar
    surf = skia.Surface(960, 540)
    c = surf.getCanvas()
    c.clear(skia.ColorWHITE)
    paint = skia.Paint(Color=skia.ColorBLACK)
    for bx in (675, 897):
        c.drawRect(skia.Rect.MakeXYWH(bx * 0.8 - 1, 365 * 0.8 - 8, 2, 40), paint)        # the bar, 2 px wide in frame units
        c.drawRect(skia.Rect.MakeXYWH((bx + 22) * 0.8 - 15, 440 * 0.8 - 6, 30, 8), paint)     # the word under it, 22 px off
    p = tmp_path / "shifted.png"
    surf.makeImageSnapshot().save(str(p), skia.kPNG)
    bars, givens = png_gaps(p)
    assert len(bars) == 2 and len(givens) == 2, (bars, givens)
    assert all(abs(g - b) > 3.0 for b, g in zip(bars, givens)), (bars, givens)


# ---- s48: the table off the screen, the pile of 20

def test_s48_the_table_runs_off_the_top_and_the_bottom_of_the_screen(stub, sc):
    sh = last(sc, "s48")
    rows = [s["box"] for s in frames.shown(sh) if s["kind"] == "line" and s["box"][2] - s["box"][0] > 400]
    assert rows
    assert min(b[1] for b in rows) < 0 and max(b[3] for b in rows) > FH, (min(b[1] for b in rows), max(b[3] for b in rows))


def pile_boxes(sh):
    return [s["box"] for s in frames.shown(sh) if s["kind"] == "spr" and s["name"].startswith("basket-small")]


def test_s48_the_pile_is_20_whole_baskets_in_view_clear_of_the_floor_and_the_same_at_every_moment(stub, sc):
    seg = SEGS["s48"]
    shots = [pile_boxes(frames.record(sc, seg, t)) for t in frames.check_times(seg)]
    for boxes in shots:
        assert len(boxes) == 20, len(boxes)
        assert all(frames.inside(b, (0, 0, FW, FH)) for b in boxes)
        assert max(b[3] for b in boxes) <= 496, max(b[3] for b in boxes)        # the office floor line is at y 496
    assert shots[0] == shots[1] == shots[2]


def test_the_s48_pile_check_refuses_a_pile_of_16(stub, sc, monkeypatch):  # negative control
    real = sc.pile
    monkeypatch.setattr(sc, "pile", lambda k, x, y, states, cols=5, s=0.8, a=1.0: real(k, x, y, states[:16], cols, s, a))
    assert len(pile_boxes(last(sc, "s48"))) == 16


def rgba(path):
    img = skia.Image.open(str(path))
    return np.array(img.convert(alphaType=skia.kUnpremul_AlphaType, colorType=skia.kRGBA_8888_ColorType)).astype(int)


# ---- s38 and s39: no label overlaps a tick or a bracket

def ticks_and_brackets(sh):
    """Short upright ticks and the wide brackets under the pile row, from the recorded lines."""
    out = []
    for s in frames.shown(sh):
        if s["kind"] != "line":
            continue
        w, h = s["box"][2] - s["box"][0], s["box"][3] - s["box"][1]
        tick = w < 10 and 16 <= h <= 36
        bracket = w > 20 and 8 <= h <= 22
        if tick or bracket:
            out.append(s)
    return out


def labels_clear_of_ticks_and_brackets(sh):
    labs = [s for s in frames.shown(sh) if s["label"] and s["kind"] == "rect" and s["name"] == "fill"]
    marks = ticks_and_brackets(sh)
    return not any(frames.hit(L["box"], m["box"], 1.0) for L in labs for m in marks)


@pytest.mark.parametrize("sid", ["s38", "s39"])
def test_s38_and_s39_no_label_overlaps_a_tick_or_a_bracket(stub, sc, sid):
    sh = last(sc, sid)
    assert ticks_and_brackets(sh), f"{sid} draws no tick or bracket on its last frame"
    assert labels_clear_of_ticks_and_brackets(sh), sid


def test_the_label_overlap_check_refuses_a_tag_on_a_tick_and_a_tag_on_a_bracket():  # negative control
    tick = dict(kind="line", name="line", box=(200, 180, 204, 204), a=1.0, label=None, fill=None, lid=None)
    bracket = dict(kind="line", name="line", box=(80, 350, 420, 364), a=1.0, label=None, fill=None, lid=None)
    clear = dict(kind="rect", name="fill", box=(500, 80, 620, 110), a=1.0, label="tag", fill=None, lid=1)
    on_tick = dict(kind="rect", name="fill", box=(190, 175, 230, 210), a=1.0, label="tag", fill=None, lid=2)
    on_bracket = dict(kind="rect", name="fill", box=(200, 345, 280, 375), a=1.0, label="tag", fill=None, lid=3)
    assert labels_clear_of_ticks_and_brackets([tick, bracket, clear])
    assert not labels_clear_of_ticks_and_brackets([tick, bracket, on_tick])
    assert not labels_clear_of_ticks_and_brackets([tick, bracket, on_bracket])
