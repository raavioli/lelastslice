"""Text layout of the Surprise video: every drawn label stays in the frame and clear of every other (LLS-141).

fix-list-frames-1.md: for every scene at the still times, collect the box of every drawn text label and
check (a) each box lies inside the 1920 x 1080 frame with a 12 px margin, and (b) no two text boxes overlap.
fix-list-frames-2.md: a straight line or arrow shaft drawn by scenes.py must not cross a text label's box,
unless the line ends at that label as its pin. The engine records line boxes, not the segments, so this
file records each drawn polyline itself. Each rule has a negative control.
brief-cursor-build-4.md: an item icon (cookie, dip, salad and the other small pictures) must not overlap
a text box, unless the icon is that label's own inline marker placed beside the text, never on it.
"""
import math

import pytest

from frames import hit, record
from lls_video import engine, episode, paths
from test_sequences_scenes import info, stub, world  # noqa: F401

EP = paths.Episode("math-101", "surprise")
STILL_FRACS = (0.03, 0.2, 0.4, 0.6, 0.8, 0.97)
U = 1.6
FW, FH = 1920.0, 1080.0
MARGIN = 12.0
THR = 0.25
PIN_PAD = 10.0


@pytest.fixture(scope="module")
def sc():
    return episode.load_scenes(EP)


@pytest.fixture(scope="module")
def segs():
    return episode.load_script(EP).segments()


def still_times(seg):
    T = info(seg)["T"]
    return [T * f for f in STILL_FRACS]


def texts_of(shapes, thr=THR):
    """Every drawn text label: (words, box in 1920 x 1080 pixels)."""
    out = []
    for s in shapes:
        if s["kind"] != "text" or s["a"] < thr or not s["name"]:
            continue
        x0, y0, x1, y1 = s["box"]
        out.append((s["name"], (x0 * U, y0 * U, x1 * U, y1 * U)))
    return out


def layout_problems(shapes, thr=THR):
    """What is wrong with the drawn text: a box outside the 12 px margin, or two boxes that overlap."""
    bad = []
    texts = texts_of(shapes, thr)
    for name, box in texts:
        if box[0] < MARGIN or box[1] < MARGIN or box[2] > FW - MARGIN or box[3] > FH - MARGIN:
            bad.append(("edge", name, tuple(round(v, 1) for v in box)))
    for i, (na, ba) in enumerate(texts):
        for nb, bb in texts[i + 1:]:
            if hit(ba, bb):
                bad.append(("overlap", na, nb))
    return bad


def failing_scenes(sc, segs, thr=THR):
    """Scene ids whose still times have a layout problem."""
    bad = []
    for s in segs:
        for t in still_times(s):
            if layout_problems(record(sc, s, t), thr):
                bad.append(s["id"])
                break
    return bad


def test_every_drawn_text_stays_in_the_frame_with_a_12_px_margin(stub, sc, segs):
    bad = []
    for s in segs:
        for t in still_times(s):
            for p in layout_problems(record(sc, s, t)):
                if p[0] == "edge":
                    bad.append((s["id"], round(t, 2), p))
    assert bad == []


def test_no_two_drawn_text_boxes_overlap_at_the_still_times(stub, sc, segs):
    bad = []
    for s in segs:
        for t in still_times(s):
            for p in layout_problems(record(sc, s, t)):
                if p[0] == "overlap":
                    bad.append((s["id"], round(t, 2), p))
    assert bad == []


def test_the_layout_check_reads_real_labels(stub, sc, segs):
    seen = 0
    for s in segs:
        for t in still_times(s):
            seen += len(texts_of(record(sc, s, t)))
    assert seen > 80, "the check read real drawn text"


def test_the_layout_check_flags_a_label_off_the_frame_and_two_that_overlap(stub, sc, segs, monkeypatch):  # negative control
    real = sc.SCENES["s08"]
    t = info(next(s for s in segs if s["id"] == "s08"))["T"] * 0.8
    assert layout_problems(record(sc, next(s for s in segs if s["id"] == "s08"), t)) == []

    def off(k):
        real(k)
        k.text("off the frame", 8, 20, 28)

    monkeypatch.setitem(sc.SCENES, "s08", off)
    assert any(p[0] == "edge" and p[1] == "off the frame" for p in layout_problems(record(sc, next(s for s in segs if s["id"] == "s08"), t)))

    def stacked(k):
        real(k)
        k.text("first label", 400, 200, 28)
        k.text("second label", 410, 206, 28)

    monkeypatch.setitem(sc.SCENES, "s08", stacked)
    assert ("overlap", "first label", "second label") in layout_problems(record(sc, next(s for s in segs if s["id"] == "s08"), t))


def _map_pt(c, x, y):
    """A point in the canvas's current units, in 1920 x 1080 pixels."""
    m = c.getTotalMatrix()
    if hasattr(m, "mapXY"):
        p = m.mapXY(x, y)
        px_, py_ = (p.x(), p.y()) if hasattr(p, "x") else (p[0], p[1])
    else:
        import skia
        r = m.mapRect(skia.Rect.MakeXYWH(x, y, 0.01, 0.01))
        px_, py_ = r.left(), r.top()
    return (px_ / 0.2 * U, py_ / 0.2 * U)


def _clip_poly(pts, p):
    """The drawn part of a polyline, up to fraction p of its length."""
    if p >= 0.999 or len(pts) < 2:
        return list(pts)
    segs, total = [], 0.0
    for a, b in zip(pts, pts[1:]):
        length = math.hypot(b[0] - a[0], b[1] - a[1])
        segs.append((a, b, length))
        total += length
    remain, out = total * p, [pts[0]]
    for a, b, length in segs:
        if remain <= 0:
            break
        if remain >= length or length == 0:
            out.append(b)
            remain -= length
        else:
            t = remain / length
            out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
            break
    return out


def record_with_lines(sc, seg, t):
    """Shapes from frames.record, plus every polyline scenes.py drew, in 1920 x 1080 pixels."""
    lines = []
    K = engine.K
    orig = K.line

    def wrap(self, pts, color=engine.INK, sw=3.0, a=1.0, dash=None, p=1.0):
        if a > 0.003 and p > 0 and pts:
            drawn = _clip_poly(pts, p)
            mapped = [_map_pt(self.c, q[0], q[1]) for q in drawn]
            lines.append({"pts": mapped, "a": a * p, "sw": sw, "dash": dash})
        return orig(self, pts, color, sw, a, dash, p)

    K.line = wrap
    try:
        shapes = record(sc, seg, t)
    finally:
        K.line = orig
    return shapes, lines


def _near_box(pt, box, pad):
    return box[0] - pad <= pt[0] <= box[2] + pad and box[1] - pad <= pt[1] <= box[3] + pad


def _seg_hits_box(a, b, box, pad=1.0):
    """True when the open segment enters the interior of the box (Liang-Barsky)."""
    x0, y0, x1, y1 = box[0] - pad, box[1] - pad, box[2] + pad, box[3] + pad
    dx, dy = b[0] - a[0], b[1] - a[1]
    t0, t1 = 0.0, 1.0
    for p, q in ((-dx, a[0] - x0), (dx, x1 - a[0]), (-dy, a[1] - y0), (dy, y1 - a[1])):
        if p == 0:
            if q < 0:
                return False
            continue
        r = q / p
        if p < 0:
            if r > t1:
                return False
            if r > t0:
                t0 = r
        else:
            if r < t0:
                return False
            if r < t1:
                t1 = r
    return t0 < t1


def line_problems(shapes, lines, thr=THR):
    """A drawn shaft that crosses a text box, unless it ends at that label as its pin."""
    bad = []
    texts = texts_of(shapes, thr)
    for ln in lines:
        if ln["a"] < thr:
            continue
        pts = ln["pts"]
        for a, b in zip(pts, pts[1:]):
            if math.hypot(b[0] - a[0], b[1] - a[1]) < 1.0:
                continue
            for name, box in texts:
                if not _seg_hits_box(a, b, box):
                    continue
                if _near_box(a, box, PIN_PAD) or _near_box(b, box, PIN_PAD):
                    continue
                bad.append(("cross", name, tuple(round(v, 1) for v in a), tuple(round(v, 1) for v in b)))
    return bad


def failing_line_scenes(sc, segs, thr=THR):
    bad = []
    for s in segs:
        for t in still_times(s):
            shapes, lines = record_with_lines(sc, s, t)
            if line_problems(shapes, lines, thr):
                bad.append(s["id"])
                break
    return bad


def test_no_straight_line_or_arrow_shaft_crosses_a_text_label(stub, sc, segs):
    bad = []
    for s in segs:
        for t in still_times(s):
            shapes, lines = record_with_lines(sc, s, t)
            for p in line_problems(shapes, lines):
                bad.append((s["id"], round(t, 2), p))
    assert bad == []


def test_the_line_check_reads_real_shafts(stub, sc, segs):
    seen = 0
    for s in segs:
        for t in still_times(s):
            _, lines = record_with_lines(sc, s, t)
            seen += sum(1 for ln in lines if ln["a"] >= THR and len(ln["pts"]) >= 2)
    assert seen > 40, "the check read real drawn lines"


def test_the_line_check_flags_a_shaft_through_a_label_and_allows_a_pin(stub, sc, segs, monkeypatch):  # negative control
    real = sc.SCENES["s08"]
    seg = next(s for s in segs if s["id"] == "s08")
    t = info(seg)["T"] * 0.8
    shapes, lines = record_with_lines(sc, seg, t)
    assert line_problems(shapes, lines) == []

    def through(k):
        real(k)
        k.line([(780, 270), (1190, 290)], engine.INK, 3)

    monkeypatch.setitem(sc.SCENES, "s08", through)
    shapes, lines = record_with_lines(sc, seg, t)
    assert any(p[0] == "cross" and p[1] == "cookie share: about 0.665" for p in line_problems(shapes, lines))

    box = next(b for n, b in texts_of(shapes) if n == "cookie share: about 0.665")
    cx, cy = (box[0] + box[2]) / 2 / U, (box[1] + box[3]) / 2 / U

    def pin(k):
        real(k)
        k.line([(cx, cy + 40), (cx, cy)], engine.SOFT, 2)

    monkeypatch.setitem(sc.SCENES, "s08", pin)
    shapes, lines = record_with_lines(sc, seg, t)
    assert not any(p[0] == "cross" and p[1] == "cookie share: about 0.665" for p in line_problems(shapes, lines))


ITEM_PREFIX = "item-"
INLINE_GAP = 28.0


def icons_of(shapes, thr=THR):
    """Every drawn item icon: (sprite name, box in 1920 x 1080 pixels)."""
    out = []
    for s in shapes:
        if s["kind"] != "spr" or s["a"] < thr or not str(s["name"]).startswith(ITEM_PREFIX):
            continue
        x0, y0, x1, y1 = s["box"]
        out.append((s["name"], (x0 * U, y0 * U, x1 * U, y1 * U)))
    return out


def beside_not_on(icon, text):
    """True when the icon sits beside the text as its inline marker, with no overlap."""
    if hit(icon, text):
        return False
    icy = (icon[1] + icon[3]) / 2
    tcy = (text[1] + text[3]) / 2
    if abs(icy - tcy) > max(icon[3] - icon[1], text[3] - text[1]):
        return False
    gap = text[0] - icon[2] if icon[2] <= text[0] else icon[0] - text[2]
    return 0 <= gap <= INLINE_GAP


def icon_problems(shapes, thr=THR):
    """An item icon whose box overlaps a text box, unless it is that label's inline marker beside the text."""
    bad = []
    icons = icons_of(shapes, thr)
    texts = texts_of(shapes, thr)
    for iname, ibox in icons:
        for tname, tbox in texts:
            if not hit(ibox, tbox):
                continue
            if beside_not_on(ibox, tbox):
                continue
            bad.append(("icon", iname, tname, tuple(round(v, 1) for v in ibox), tuple(round(v, 1) for v in tbox)))
    return bad


def failing_icon_scenes(sc, segs, thr=THR):
    bad = []
    for s in segs:
        for t in still_times(s):
            if icon_problems(record(sc, s, t), thr):
                bad.append(s["id"])
                break
    return bad


def test_no_item_icon_overlaps_a_text_label_at_the_still_times(stub, sc, segs):
    bad = []
    for s in segs:
        for t in still_times(s):
            for p in icon_problems(record(sc, s, t)):
                bad.append((s["id"], round(t, 2), p))
    assert bad == []


def test_the_icon_check_reads_real_icons(stub, sc, segs):
    seen = 0
    for s in segs:
        for t in still_times(s):
            seen += len(icons_of(record(sc, s, t)))
    assert seen > 40, "the check read real item icons"


def test_the_icon_check_flags_an_icon_on_a_label_and_allows_one_beside_it(stub, sc, segs, monkeypatch):  # negative control
    real = sc.SCENES["s08"]
    seg = next(s for s in segs if s["id"] == "s08")
    t = info(seg)["T"] * 0.8
    shapes = record(sc, seg, t)
    assert icon_problems(shapes) == []

    box = next(b for n, b in texts_of(shapes) if n == "cookie share: about 0.665")
    cx, cy = (box[0] + box[2]) / 2 / U, (box[1] + box[3]) / 2 / U

    def on_label(k):
        real(k)
        k.spr("item-cookie", cx, cy, 0.22, anchor="c")

    monkeypatch.setitem(sc.SCENES, "s08", on_label)
    assert any(p[0] == "icon" and p[2] == "cookie share: about 0.665" for p in icon_problems(record(sc, seg, t)))

    def beside(k):
        real(k)
        k.spr("item-cookie", box[0] / U - 16, cy, 0.16, anchor="c")

    monkeypatch.setitem(sc.SCENES, "s08", beside)
    placed = record(sc, seg, t)
    want_x = (box[0] / U - 16) * U
    cookie = min((b for n, b in icons_of(placed) if n == "item-cookie"),
                 key=lambda b: abs((b[0] + b[2]) / 2 - want_x))
    assert beside_not_on(cookie, box)
    assert icon_problems(placed) == []


# ---- the wheel and its gauge: wedges come with their spokes, the gauge with its stand (decision 47)

def wheel_log(sc, seg, t, monkeypatch):
    """The wheel helpers one frame calls, as (name, alpha) in call order."""
    log = []
    for n in ("draw_wedge", "draw_spoke", "draw_gauge", "draw_stand"):
        real = getattr(sc, n)

        def wrap(*a, _real=real, _n=n, **kw):
            alpha = kw.get("a", 1.0)
            log.append((_n, alpha))
            return _real(*a, **kw)

        monkeypatch.setattr(sc, n, wrap)
    record(sc, seg, t)
    return log


def wheel_problems(log, thr=THR):
    """A shown wedge needs one spoke on its seam each; a shown gauge needs the stand it is fixed on."""
    shown = lambda name: sum(1 for n, a in log if n == name and a >= thr)
    bad = []
    if shown("draw_wedge") and shown("draw_spoke") < shown("draw_wedge"):
        bad.append(("spokes", shown("draw_wedge"), shown("draw_spoke")))
    if shown("draw_gauge") and not shown("draw_stand"):
        bad.append(("stand",))
    return bad


def test_every_wedge_has_its_spoke_and_every_gauge_its_stand(stub, sc, segs, monkeypatch):
    bad, wedges, gauges = [], 0, 0
    for s in segs:
        for t in still_times(s):
            log = wheel_log(sc, s, t, monkeypatch)
            wedges += sum(1 for n, a in log if n == "draw_wedge")
            gauges += sum(1 for n, a in log if n == "draw_gauge")
            if wheel_problems(log):
                bad.append((s["id"], round(t, 2), wheel_problems(log)))
    assert bad == []
    assert wedges > 30 and gauges > 5, "the check read real wedges and gauges"


def test_the_wheel_check_flags_a_missing_spoke_and_a_missing_stand(stub, sc, segs, monkeypatch):  # negative control
    seg8 = next(s for s in segs if s["id"] == "s08")
    seg11 = next(s for s in segs if s["id"] == "s11")
    t8, t11 = info(seg8)["T"] * 0.8, info(seg11)["T"] - 0.3
    with monkeypatch.context() as m:
        assert wheel_problems(wheel_log(sc, seg8, t8, m)) == []
        assert wheel_problems(wheel_log(sc, seg11, t11, m)) == []
    real = sc.wheel

    def no_spokes(k, cx, cy, r, shares, names=None, **kw):
        for a0, a1 in sc.seams(shares):
            sc.draw_wedge(k, cx, cy, r, a0, a1, "#CCCCCC", a=kw.get("a", 1.0))

    def no_stand(k, cx, cy, r, shares, names=None, **kw):
        sc.draw_gauge(k, cx, cy, r, a=kw.get("a", 1.0), upto=6)

    with monkeypatch.context() as m:
        m.setattr(sc, "wheel", no_spokes)
        assert any(p[0] == "spokes" for p in wheel_problems(wheel_log(sc, seg8, t8, m)))
    with monkeypatch.context() as m:
        m.setattr(sc, "wheel", no_stand)
        assert any(p[0] == "stand" for p in wheel_problems(wheel_log(sc, seg11, t11, m)))
    assert sc.wheel is real
