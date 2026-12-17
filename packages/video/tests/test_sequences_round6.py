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


# ---- s38: the flag on the last arrow's tip, standing on the pass line; labels clear of the lines (build 10)

def s38_png(tag):
    path = EP.build_dir / "check" / f"s38-{tag}.png"
    if not path.exists():
        pytest.skip(f"{path} is not rendered yet (build.py render, check)")
    return rgba(path)


def rgba(path):
    img = skia.Image.open(str(path))
    return np.array(img.convert(alphaType=skia.kUnpremul_AlphaType, colorType=skia.kRGBA_8888_ColorType)).astype(int)


def s38_flag_and_tip(a, tip_wanted=True):
    """(x of the flag's pole, y of its foot, x of the orange arrow's tip), in frame units (1200 wide), from the pixels."""
    s = a.shape[1] / 1200.0
    ink = a[:, :, :3].sum(axis=2) < 250                      # the pole is ink; the cloth, the arrows and the lines are not
    cx = []
    for y in range(int(200 * s), int(440 * s)):
        cols = np.where(ink[y, int(300 * s):int(560 * s)])[0] + int(300 * s)
        if 0 < len(cols) <= 4 and cols[-1] - cols[0] <= 3:
            cx.append((cols[0] + cols[-1]) / 2)
    assert cx, "no flag pole found"
    px = float(np.median(cx))
    if tip_wanted is False:
        return px / s
    col = ink[:int(440 * s), int(px) - 1:int(px) + 2].any(axis=1)
    foot = np.where(col)[0].max()
    org = (np.abs(a[:, :, 0] - 0xC9) < 30) & (np.abs(a[:, :, 1] - 0x8A) < 40) & (np.abs(a[:, :, 2] - 0x35) < 50)   # the third arrow
    row = org[int(380 * s) - 8:int(380 * s) + 8]
    tip = np.where(row.any(axis=0))[0].min()
    return px / s, foot / s, tip / s


def s38_label_hits(a):
    """Pixels of each label's own colour on a divider or on the counter edge (frame units)."""
    s = a.shape[1] / 1200.0
    def near(c, tol=28):
        return (np.abs(a[:, :, :3] - np.array(c)) < tol).all(axis=2)
    tom, basil = near((0xC4, 0x47, 0x2F)), near((0x3E, 0x7C, 0x4F))
    edge = int(468 * s), int(474 * s)
    on_edge = int(tom[edge[0] - 2:edge[1] + 2].sum())
    rows = slice(int(335 * s), int(369 * s))                 # the label line, above the pass line and the arrows
    on_div = sum(int((tom | basil)[rows, int(d * s) - 2:int(d * s) + 3].sum()) for d in (340, 490, 640, 790, 940))
    return on_edge, on_div


@pytest.mark.parametrize("tag", ["b", "c"])
def test_s38_the_flag_pole_stands_at_the_last_arrow_tip_on_the_pass_line(tag):
    px, foot, tip = s38_flag_and_tip(s38_png(tag))
    assert abs(px - tip) <= 2.5, ("pole at", px, "arrow tip at", tip)
    assert abs(foot - 370) <= 4, ("pole foot at", foot, "pass line at 370")


@pytest.mark.parametrize("tag", ["b", "c"])
def test_s38_no_label_sits_on_the_counter_edge_or_a_divider(tag):
    assert s38_label_hits(s38_png(tag)) == (0, 0)


def s38_fake(tmp_path, pole_dx=0, foot=370, label_y=470, label_x=640):
    surf = skia.Surface(960, 540)
    c = surf.getCanvas()
    c.clear(skia.ColorWHITE)
    ink = skia.Paint(Color=skia.ColorBLACK)
    c.drawRect(skia.Rect.MakeXYWH((440 + pole_dx) * 0.8 - 1, 262 * 0.8, 2, (foot - 262) * 0.8), ink)
    c.drawRect(skia.Rect.MakeXYWH(440 * 0.8, 380 * 0.8 - 2, 20, 4), skia.Paint(Color=skia.Color(0xC9, 0x8A, 0x35)))
    c.drawRect(skia.Rect.MakeXYWH(label_x * 0.8 - 20, label_y * 0.8 - 8, 40, 8), skia.Paint(Color=skia.Color(0xC4, 0x47, 0x2F)))
    p = tmp_path / "fake.png"
    surf.makeImageSnapshot().save(str(p), skia.kPNG)
    return rgba(p)


def test_the_s38_flag_check_refuses_a_pole_16_px_left_and_a_foot_below_the_line(tmp_path):    # negative control
    px, foot, tip = s38_flag_and_tip(s38_fake(tmp_path))
    assert abs(px - tip) <= 2.5 and abs(foot - 370) <= 4, (px, foot, tip)         # the control frame is right
    px, foot, tip = s38_flag_and_tip(s38_fake(tmp_path, pole_dx=-16, foot=431))
    assert abs(px - tip) > 2.5 and abs(foot - 370) > 4, (px, foot, tip)


def test_the_s38_label_check_refuses_a_label_on_the_edge_and_one_on_a_divider(tmp_path):      # negative control
    assert s38_label_hits(s38_fake(tmp_path, label_y=300)) == (0, 0)
    assert s38_label_hits(s38_fake(tmp_path, label_y=470))[0] > 0
    assert s38_label_hits(s38_fake(tmp_path, label_y=362, label_x=640))[1] > 0


# ---- s39: the log note hangs from the flag (build 10)

def s39_note(a):
    """(note box in frame units, whether ink joins it to the flag's pole, the pole's x), from the pixels of a rendered s39 frame."""
    from collections import deque
    s = a.shape[1] / 1200.0
    ink = a[:, :, :3].sum(axis=2) < 250                      # the pole, read just above the pass line, below the note and the cloth
    cols = np.where(ink[int(358 * s):int(366 * s), int(400 * s):int(480 * s)].any(axis=0))[0] + int(400 * s)
    assert len(cols), "no pole found"
    px = float((cols.max() - 0.5) / s)           # the rightmost ink there: a bad frame may hang the note low
    white = (a[:, :, :3] > 250).all(axis=2)
    y0, y1, x0, x1 = int(180 * s), int(455 * s), int(300 * s), int(480 * s)
    ys, xs = np.where(white[y0:y1, x0:x1])
    assert len(ys), "no note found"
    box = ((xs.min() + x0) / s, (ys.min() + y0) / s, (xs.max() + x0) / s, (ys.max() + y0) / s)
    dark = a[:, :, :3].sum(axis=2) < 450
    near = np.zeros_like(dark)
    near[max(0, int(box[1] * s) - 3):int(box[3] * s) + 4, max(0, int(box[0] * s) - 3):int(box[2] * s) + 4] = True
    row = np.where(dark[int(300 * s), int(px * s) - 3:int(px * s) + 4])[0]
    assert len(row), "no pole at the seed"
    seed = (int(300 * s), int(px * s) - 3 + int(row[0]))
    seen, q, joined = {seed}, deque([seed]), False
    while q:
        y, x = q.popleft()
        if near[y, x]:
            joined = True
            break
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                n = (y + dy, x + dx)
                if n not in seen and 0 <= n[0] < a.shape[0] and 0 <= n[1] < a.shape[1] and dark[n]:
                    seen.add(n)
                    q.append(n)
    return box, joined, px


def s39_note_clear(box, px):
    """True when the note's box crosses no divider, the pass line, the arrows' row or the pole, and sits left of the '0.05'."""
    dividers = (340, 490, 640, 790, 940)
    return (box[3] < 368 and not any(box[0] - 2 <= d <= box[2] + 2 for d in dividers) and box[2] < px)


@pytest.mark.parametrize("tag", ["b", "c"])
def test_s39_the_log_note_hangs_from_the_flag_and_crosses_no_line(tag):
    path = EP.build_dir / "check" / f"s39-{tag}.png"
    if not path.exists():
        pytest.skip(f"{path} is not rendered yet (build.py render, check)")
    box, joined, px = s39_note(rgba(path))
    assert joined, ("the note is not joined to the pole", box, px)
    assert s39_note_clear(box, px), ("the note touches a line", box, px)


def test_the_s39_note_check_refuses_a_loose_note_over_the_pass_line(tmp_path):    # negative control
    def frame(top, string):
        surf = skia.Surface(960, 540)
        c = surf.getCanvas()
        c.clear(skia.Color(0xF7, 0xEF, 0xDD))
        ink = skia.Paint(Color=skia.ColorBLACK, StrokeWidth=2, Style=skia.Paint.kStroke_Style)
        c.drawRect(skia.Rect.MakeLTRB(352, 262 * 0.8, 354, 373 * 0.8), skia.Paint(Color=skia.ColorBLACK))
        c.drawRect(skia.Rect.MakeXYWH(344 * 0.8, top * 0.8, 88 * 0.8, 66 * 0.8), skia.Paint(Color=skia.ColorWHITE))
        c.drawRect(skia.Rect.MakeXYWH(344 * 0.8, top * 0.8, 88 * 0.8, 66 * 0.8), ink)
        if string:
            c.drawLine(441 * 0.8, 268 * 0.8, 392 * 0.8, top * 0.8, ink)
        p = tmp_path / "n.png"
        surf.makeImageSnapshot().save(str(p), skia.kPNG)
        return rgba(p)
    box, joined, px = s39_note(frame(293, True))
    assert joined and s39_note_clear(box, px), (box, joined)
    box, joined, px = s39_note(frame(293, False))
    assert not joined
    box, joined, px = s39_note(frame(330, True))
    assert not s39_note_clear(box, px), box


# ---- s38 and s39: each arrow carries its item's small icon (build 10)

ICON_S = 0.26                                              # the scale the scenes lay the item art at: 130 units -> 34
ARROW_ITEMS = ["pepperoni-large", "garlic-bread", "cola"]  # red 1 bay, green about 1.32, orange 2
SPANS = [(940, 1090), (742, 940), (442, 742)]              # where each arrow runs: 1 bay, then 1.32 more, then 2 more, from the mark at 1090 (frame units)
DIVIDERS = (340, 490, 640, 790, 940)


def icon_template(name, s):
    """The item art as the scene draws it at ICON_S, rendered at the PNG's scale s: (rgb, solid mask)."""
    from lls_video import engine
    size = int(round(130 * ICON_S * s))
    surf = skia.Surface(size, size)
    c = surf.getCanvas()
    c.clear(skia.ColorWHITE)
    c.save()
    c.scale(size / 130.0, size / 130.0)
    c.drawImageRect(engine.image(f"item-{name}"), skia.Rect.MakeWH(130, 130), engine.SAMPLING, skia.Paint())
    c.restore()
    t = np.array(surf.makeImageSnapshot().convert(alphaType=skia.kUnpremul_AlphaType, colorType=skia.kRGBA_8888_ColorType)).astype(int)
    solid = (t[:, :, :3].sum(axis=2) < 600)                # the art's own pixels, not the white left bare
    return t[:, :, :3], solid


def find_icon(a, name, span, rows=(325, 372)):
    """(mean pixel difference, x0, y0, x1, y1 in frame units) of the best place for the item's icon in the arrow's span."""
    s = a.shape[1] / 1200.0
    tpl, solid = icon_template(name, s)
    th, tw = solid.shape
    best = (1e9, 0, 0)
    for y in range(int(rows[0] * s), int(rows[1] * s) - th):
        for x in range(int(span[0] * s), int(span[1] * s) - tw):
            win = a[y:y + th, x:x + tw, :3]
            d = np.abs(win - tpl)[solid].mean()
            if d < best[0]:
                best = (d, x, y)
    d, x, y = best
    return d, x / s, y / s, (x + tw) / s, (y + th) / s


ICON_ROWS = {"s38": (325, 372), "s39": (398, 452)}    # s38: beside the number above the arrow; s39: beside the LOSS tag under it


def icon_on_arrow_ok(a, name, span, rows=(325, 372)):
    d, x0, y0, x1, y1 = find_icon(a, name, span, rows)
    off = not any(x0 - 2 <= v <= x1 + 2 for v in DIVIDERS) if rows[1] <= 372 else True      # above the pass line an icon straddles no divider
    return d < 45 and off and x0 >= span[0] + 4 and x1 <= span[1] - 4 and y1 <= rows[1] - 3, (round(d, 1), x0, y0, x1, y1)


@pytest.mark.parametrize("scene", ["s38", "s39"])
@pytest.mark.parametrize("tag", ["b", "c"])
def test_each_arrow_carries_its_items_icon_inside_its_own_span(scene, tag):
    path = EP.build_dir / "check" / f"{scene}-{tag}.png"
    if not path.exists():
        pytest.skip(f"{path} is not rendered yet (build.py render, check)")
    a = rgba(path)
    for name, span in zip(ARROW_ITEMS, SPANS):
        ok, why = icon_on_arrow_ok(a, name, span, ICON_ROWS[scene])
        assert ok, (scene, tag, name, span, why)


def test_the_icon_check_refuses_an_icon_on_the_wrong_arrow(tmp_path):         # negative control: the cola icon on the pizza's arrow
    from lls_video import engine
    sprite = engine.SPR / "item-cola.png"
    if not sprite.exists():
        pytest.skip(f"{sprite} is not rendered yet (build.py render)")
    surf = skia.Surface(960, 540)
    c = surf.getCanvas()
    c.clear(skia.Color(0xF7, 0xEF, 0xDD))
    def put(name, cx):
        c.save()
        c.translate((cx - 65 * ICON_S) * 0.8, (350 - 65 * ICON_S) * 0.8)
        c.scale(ICON_S * 0.8, ICON_S * 0.8)
        c.drawImageRect(engine.image(f"item-{name}"), skia.Rect.MakeWH(130, 130), engine.SAMPLING, skia.Paint())
        c.restore()
    put("cola", 1000)                                      # on the span 940 to 1090, where the pizza belongs
    put("garlic-bread", 865)
    put("cola", 600)
    p = tmp_path / "w.png"
    surf.makeImageSnapshot().save(str(p), skia.kPNG)
    a = rgba(p)
    assert icon_on_arrow_ok(a, "garlic-bread", SPANS[1])[0]                   # the right one is accepted
    assert icon_on_arrow_ok(a, "cola", SPANS[2])[0]
    assert not icon_on_arrow_ok(a, "pepperoni-large", SPANS[0])[0]            # the pizza is not there: refused
