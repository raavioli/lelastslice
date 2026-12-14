"""The 30 segments of the Rounding video, staged from flow-plan.md (in this folder) "Sequence".

One function per row of the plan, s01 to s30. Each draws a whole frame for the
time k.t inside its segment. Kit pieces only; this file adds layout, labels and
motion. The strip rule: a cut on the practice strip is a bare chalk line until
its number is spoken; the number is chalked in on the word that says it and
stays for the rest of the episode (CHALKED). A pencilled number that is not a
cut is written on its word and cleared at the end of its row.
"""
import math
from contextlib import contextmanager

import skia

from lls_video.engine import (BASIL, CHALK, CHEESE, CRUST, DOUGH, INK, PAPER, PAPERL, SOFT, TOM, WHITE, WOOD,
                             SW, SH, back, clamp, eio, eo, lerp, walk)

GREY = "#B4AEA2"       # a pencilled number on the slate
FLOOR = 606            # where feet stand, in the kitchen


def pulse(k, t0, dur=0.5):
    q = k.p(t0, dur)
    return math.sin(math.pi * q) if 0 < q < 1 else 0.0


def sn(k):
    return int(k.id[1:])


def camlerp(c0, c1, p):
    return tuple(lerp(a, b, p) for a, b in zip(c0, c1))


def camtrack(k, keys):
    """The camera at k.t from [(t, cam, seconds of move)]: it moves to each cam from t."""
    cam = keys[0][1]
    for t0, c, dur in keys[1:]:
        cam = camlerp(cam, c, eio(k.p(t0, dur)))
    return cam


def scr(cam, x, y):
    cx, cy, z = cam
    return (x - cx) * z + SW / 2, (y - cy) * z + SH / 2


@contextmanager
def sub(k, x, y, s):
    """Draw a whole picture small: its world's origin at (x, y), at scale s."""
    k.c.save()
    k.c.translate(x, y)
    k.c.scale(s, s)
    try:
        yield
    finally:
        k.c.restore()


def polar(cx, cy, r, deg):
    a = math.radians(deg)
    return cx + math.sin(a) * r, cy - math.cos(a) * r


def sector(cx, cy, r0, r1, a0, a1):
    """A piece of a ring, degrees clockwise from twelve, as a path."""
    n = max(2, int(abs(a1 - a0) / 4) + 1)
    pts = [polar(cx, cy, r1, a0 + (a1 - a0) * j / n) for j in range(n + 1)]
    pts += [polar(cx, cy, r0, a1 - (a1 - a0) * j / n) for j in range(n + 1)]
    path = skia.Path()
    path.addPoly([skia.Point(*q) for q in pts], True)
    return path


@contextmanager
def clipped(k, path):
    k.c.save()
    k.c.clipPath(path, skia.ClipOp.kIntersect, True)
    try:
        yield
    finally:
        k.c.restore()


def arrow(k, pts, color=INK, sw=4.0, p=1.0, a=1.0, head=12):
    if p <= 0 or a <= 0.003:
        return
    k.line(pts, color, sw, a, p=p)
    if p > 0.97 and head:
        (x0, y0), (x1, y1) = pts[-2], pts[-1]
        ang = math.atan2(y1 - y0, x1 - x0)
        for da in (2.6, -2.6):
            k.line([(x1, y1), (x1 + head * math.cos(ang + da), y1 + head * math.sin(ang + da))], color, sw, a)


def tick(k, x, y, s, t0, color=BASIL, sw=6):
    k.line([(x, y), (x + 0.35 * s, y + 0.4 * s), (x + s, y - 0.5 * s)], color, sw, p=eo(k.p(t0, 0.3)))


def infinity(k, x, y, s, color=INK, a=1.0, p=1.0, sw=4.0):
    """The infinity sign as one pencil stroke, centred at (x, y), s wide."""
    pts = []
    for j in range(41):
        u = 2 * math.pi * j / 40
        d = 1 + math.sin(u) ** 2
        pts.append((x + s / 2 * math.cos(u) / d, y + s / 2 * math.sin(u) * math.cos(u) / d))
    k.line(pts, color, sw, a, p=p)


def ctext(k, s, x, y, size, t0, t1=None, color=CHALK, align="c", kind="hand"):
    """Chalk writing that pops in on its word."""
    k.num(s, x, y, size, t0, color, t1, align, kind)


def hatch_lines(k, x, y, w, h, a=1.0):
    """Hatching over a small straight bar: what is lost."""
    with clipped(k, skia.Path().addRect(skia.Rect.MakeXYWH(x, y, w, h))):
        d = 0.0
        while d < w + h:
            k.line([(x + d, y), (x + d - h, y + h)], INK, 1.8, 0.5 * a)
            d += 9


# ------------------------------------------------------------------ the kitchen

GM, GL, GCW, GCH, GH = 14, 84, 104, 60, 46      # kit/gen/ep2.mjs, G
TOPPINGS = ["tomato", "mozzarella", "basil", "mushroom"]
FROWS = ["sweet", "salty", "fresh"]


class Chart:
    """The flavour chart of episode 2 at (x, y), scale s. No digit is ever drawn in it here."""

    def __init__(self, x, y, s):
        self.x, self.y, self.s = x, y, s
        self.gx, self.gy = x + (GM + GL) * s, y + (GM + GH) * s
        self.right, self.bottom = self.gx + 4 * GCW * s, self.gy + 3 * GCH * s
        self.w, self.h = (2 * GM + GL + 4 * GCW) * s, (2 * GM + GH + 3 * GCH) * s

    def cx(self, c):
        return self.gx + (c + 0.5) * GCW * self.s

    def cy(self, r):
        return self.gy + (r + 0.5) * GCH * self.s

    def cell(self, r, c):
        """Top left of the paper cell that lies on cell (r, c)."""
        return self.gx + c * GCW * self.s - 8 * self.s, self.gy + r * GCH * self.s - 8 * self.s

    def draw(self, k, a=1.0, hl_rows=None, labels=1.0):
        s = self.s
        k.spr("chart-3x4", self.x, self.y, s, a, anchor="tl")
        for r, v in (hl_rows or {}).items():
            k.rect(self.gx, self.gy + r * GCH * s, self.right - self.gx, GCH * s, BASIL, a=0.25 * v * a)
        for c in range(4):
            k.spr(TOPPINGS[c], self.cx(c), self.y + (GM + GH / 2) * s, 0.36 * s, a * labels, anchor="c")
        for r in range(3):
            k.text(FROWS[r], self.x + (GM + GL / 2) * s, self.cy(r) + 8 * s, 26 * s, INK, "hand", a=a * labels)
        for px in (self.x + (GM + 9) * s, self.x + self.w - (GM + 9) * s):
            k.spr("pin", px, self.y + (GM + 8) * s, 1.1 * s, a, anchor="c")


KCH = Chart(250, 96, 0.5)            # the chart on the kitchen wall
SCALE_X, COUNTER = 640, 334          # where a scale stands on the counter
CUP = (790, 52, 0.75)                # the cupboard on the wall: top left and scale
KCAM = (640, 340, 1.4)


def room(k):
    k.rect(-600, -400, 2600, 960, "#F3E6CC")
    k.rect(-600, 430, 2600, 130, "#EBDBBB")
    for x in range(-600, 2000, 65):
        k.line([(x, 430), (x, 560)], "#DBC8A2", 1.5)
    k.line([(-600, 430), (2000, 430)], "#CDB88F", 2)
    k.line([(-600, 495), (2000, 495)], "#DBC8A2", 1.5)
    k.rect(-600, 560, 2600, 500, "#DCC6A0")
    k.line([(-600, 560), (2000, 560)], INK, 3)


def kitchen(k, scale="scale-fine", cup="shut", chart=True, slate=False):
    """The oven wall, the counter, the chart pinned up, the cupboard, and the scale that is out."""
    k.spr("oven", 150, 562, 0.74)
    if chart:
        KCH.draw(k)
    k.spr(f"cupboard-{cup}", CUP[0], CUP[1], CUP[2], anchor="tl")
    if slate:
        k.spr("slate", 1020, 437, 0.5, anchor="tl")
    k.spr("prep-table", 720, 590, 0.95)
    if scale:
        k.spr(scale, SCALE_X, COUNTER, 0.6)


def backdrop(k, a=0.86):
    """The kitchen, washed out, behind a close up on paper."""
    with k.cam(700, 300, 1.5):
        room(k)
        kitchen(k, scale=None)
    k.wash(a)


CORNER_L, CORNER_R, CORNER_Y = 120, 1090, 668


def corner(k, name, side, s=None, lean=0.0, dx=0.0, a=1.0, walk_=0.0, flip=False):
    """A character at a bottom corner of a close up."""
    s = s or (0.58 if name.startswith("head-chef") else 0.64)
    x = (CORNER_L if side == "l" else CORNER_R) + dx
    k.who(name, x, CORNER_Y, s, a, lean=lean, walk=walk_, flip=flip)


def slide_in(k, t0, side, dur=0.5):
    """Offset for a corner character walking in from its edge; returns (dx, moving)."""
    p = k.p(t0, dur)
    off = (1 - eo(p)) * (-280 if side == "l" else 280)
    return off, (1.0 if 0 < p < 1 else 0.0)


def slide_out(k, t0, side, dur=0.5):
    p = k.p(t0, dur)
    off = eio(p) * (-280 if side == "l" else 280)
    return off, (1.0 if 0 < p < 1 else 0.0)


def band(k, s, p):
    if p <= 0:
        return
    wd = k.tw(s, 50, "head")
    y = 20 - (1 - p) * 120
    k.rect(600 - wd / 2 - 40, y, wd + 80, 84, TOM, r=18, stroke=INK, sw=4)
    k.text(s, 600, y + 60, 50, WHITE, "head")


# ------------------------------------------------------------------ the chalk strip

# The slate is the world of every strip shot: 3600 by 2028 in strip units (the units of kit/gen/ep3.mjs,
# SIZES), ruled into equal width bays, STRIP_BAY wide: one bay per doubling, each holding one pizza twice the
# size of the one in the bay to its left, every pizza cut alike. The strip has half a bay at each end, its
# pizza cut off at its centre by the strip's end: the same pizza at half size on the left, at twice the size
# of the third on the right. No tray and no last pizza: the chalk strip has no end.
STRIP_BAY = 800
SLATE_S = 6.0                      # the 600 by 338 slate sprite, at scale 6
PZ = {0: (-1250, 365, 25, "h"), 1: (-450, 365, 50, "1"), 2: (350, 365, 100, "2"), 3: (1150, 365, 200, "4"),
      4: (1950, 365, 400, "rim")}
BASE = {0: 4, 1: 8, 2: 16, 3: 32}
SEAMF = 1 / 30                     # the open seam just before twelve, as a part of the crust
CHALKED = {8: 7, 9: 7, 10: 7, 15: 7, 16: 10, 18: 10, 20: 10, 32: 12, 40: 15, 36: 15}   # cut -> the row that chalks it
NUM_DR = {1: (25, 23), 2: (29, 28), 3: (33, 32)}       # how far outside the crust a number sits, and its size

ALL = (350, 365, 1 / 3)            # the whole slate
P1 = (-450, 362, 2.8)
P1W = (-450, 350, 2.4)
P12 = (40, 345, 1.0)             # the first two bays, a pizza in each
P2 = (350, 340, 1.9)
P3 = (1150, 330, 1.25)
W23 = (750, 335, 0.95)             # the second and third bays

PASS_BAY = 160                     # a printed pass: bays this wide at scale 1 (kit/gen/ep3.mjs, PASS)
PASS_TOP = 64                      # the biggest pizza of a run; each one to its left is half that
TRAY_MARKS, TRAY_PAD, TRAY_STEP = 8, 10, 20       # the crumb tray (kit/gen/ep3.mjs, PASS)


def strip_ends():
    """The two ends of the chalk strip: the centres of its half bays."""
    return PZ[0][0], PZ[max(PZ)][0]


def strip_dividers():
    """The x of every divider between two bays of the chalk strip."""
    xs = [PZ[i][0] for i in sorted(PZ)]
    return [x + STRIP_BAY / 2 for x in xs[:-1]]


def pass_bays(x_left, n, s=1.0, top=PASS_TOP):
    """The n bays of a printed pass from x_left, at scale s: (centre, radius), the biggest pizza last."""
    return [(x_left + (j + 0.5) * PASS_BAY * s, top * s / 2 ** (n - 1 - j)) for j in range(n)]


def tray_span(x_small, s=1.0):
    """The crumb tray's x0, x1: the bay left of the bay whose centre is x_small."""
    x1 = x_small - PASS_BAY * s / 2
    return x1 - PASS_BAY * s, x1


def tray_mark(x_small, j, s=1.0):
    """The x of mark j of the tray; mark 0 is the leftmost, the 0 of the pass."""
    return tray_span(x_small, s)[0] + (TRAY_PAD + TRAY_STEP * j) * s


def cpt(i, f, dr=0.0):
    """The point of pizza i's crust a part f of the way round, clockwise from twelve."""
    cx, cy, r, _ = PZ[i]
    return polar(cx, cy, r + dr, 360 * f)


def vloc(v):
    """Where a value sits on the strip: (pizza, part of the way round)."""
    i = 1 if v < 16 else 2 if v < 32 else 3
    return i, v / BASE[i] - 1


def fr(i, v):
    return v / BASE[i] - 1


HOP = 90                           # how high the needle lifts to cross a divider into the next bay


def vpose(v):
    """The needle's tip and turn at a value; through the seam it crosses to the next pizza."""
    i, f = vloc(v)
    if f > 1 - SEAMF and i < 3:
        q = (f - (1 - SEAMF)) / SEAMF
        (x0, y0), (x1, y1) = cpt(i, 1 - SEAMF), cpt(i + 1, 0)
        return lerp(x0, x1, q), lerp(y0, y1, q) - HOP * math.sin(math.pi * q), lerp(-360 * SEAMF, 0, q)
    return (*cpt(i, f), 360 * f)


def track(k, keys):
    """A value at k.t from [(t, v), ...]: it holds each v until the next t, easing between pairs
    whose times differ; write (t0, a), (t1, b) for a move from a to b between t0 and t1."""
    v = keys[0][1]
    for (t0, v0), (t1, v1) in zip(keys, keys[1:]):
        if k.t >= t0:
            v = lerp(v0, v1, eio(clamp((k.t - t0) / max(t1 - t0, 1e-6))))
    return v


def needle(k, v, a=1.0, s=0.7, jit=0.0):
    x, y, rot = vpose(v)
    k.spr("chalk-needle", x, y, s, a, rot=rot + jit, anchor=(20, 96))


def pizza(k, i, a=1.0, crust=1.0, cuts=8.0):
    """Pizza i of the strip; crust 0..1 and cuts 0..8 draw it part by part."""
    cx, cy, r, key = PZ[i]
    if a <= 0.003 or (crust <= 0 and cuts <= 0):
        return
    if crust >= 1 and cuts >= 8:
        k.spr(f"chalk-pizza-{key}", cx, cy, 1.0, a, anchor="c")
        return
    path = skia.Path()
    if crust > 0:
        path.addPath(sector(cx, cy, r - 2.5, r + 10, 0, 360 * crust))
    for j in range(8):
        q = clamp(cuts - j)
        if q > 0:
            path.addPath(sector(cx, cy, 0, (r - 2.5) * q, 45 * j - 6, 45 * j + 6))
    with clipped(k, path):
        k.spr(f"chalk-pizza-{key}", cx, cy, 1.0, a, anchor="c")


def rims(k, left=1.0, right=1.0):
    """The half bays at the strip's ends: the same pizza at half and at twice the size, each cut off at its centre."""
    cx, cy, _, _ = PZ[0]
    k.spr("chalk-pizza-h", cx, cy, 1.0, left, anchor="c", clip=(35, 0, 70, 70))
    cx, cy, _, _ = PZ[max(PZ)]
    k.spr("chalk-pizza-8-rim", cx, cy, 1.0, right, anchor=(410, 410), clip=(0, 0, 410, 820))


def numbers(k, now=None, pulses=None, a=1.0, big=1.0):
    """The numbers chalked so far. now: {cut: t0} for the ones this row chalks; pulses: {cut: [t, ...]}."""
    here = sn(k)
    for v, row in CHALKED.items():
        if row > here:
            continue
        t0 = now[v] if row == here else -9.0
        va = k.p(t0, 0.2) * a
        if va <= 0:
            continue
        i, f = vloc(v)
        dr, size = NUM_DR[i]
        dr, size = dr + size * (big - 1) * 0.5, size * big
        x, y = cpt(i, f, dr)
        ang = 2 * math.pi * f               # a little clockwise of its cut, so the needle never covers it
        x, y = x + math.cos(ang) * size * 0.85, y + math.sin(ang) * size * 0.85
        bump = max([pulse(k, t, 0.5) for t in (pulses or {}).get(v, [])] + [pulse(k, t0, 0.4)])
        k.text(str(v), x, y + size * 0.36, size, CHEESE if bump > 0.05 else CHALK, "hand", a=va, scale=1 + 0.35 * bump)


def pencil(k, s, v, t0, t1=None, dr=None, size=None, color=GREY):
    """A pencilled number that is not a cut, written outside the crust at value v."""
    i, f = vloc(v)
    dr0, size0 = NUM_DR[i]
    x, y = cpt(i, f, dr if dr is not None else dr0 - 2)
    k.num(s, x, y + (size or size0 - 4) * 0.36, size or size0 - 4, t0, color, t1)


def ruling(k, a=1.0):
    """The strip itself, chalked on the slate: its two ends and a dashed divider between every two bays."""
    x0, x1 = strip_ends()
    y = PZ[1][1]
    h = 485
    k.rect(x0, y - h, x1 - x0, 2 * h, None, r=12, a=0.8 * a, stroke=CHALK, sw=7)
    for d in strip_dividers():
        k.line([(d, y - h), (d, y + h)], CHALK, 6, 0.65 * a, dash=(27, 24))


def strip(k, now=None, pulses=None, nums=True, a=1.0, rim=(1.0, 1.0), big=1.0):
    """The whole strip on the slate, in the slate's world."""
    ruling(k, a)
    for i in (1, 2, 3):
        pizza(k, i, a)
    rims(k, rim[0] * a, rim[1] * a)
    if nums:
        numbers(k, now, pulses, a, big)


def slate(k):
    k.spr("slate", PZ[2][0] - 1800, PZ[2][1] - 1014, SLATE_S, anchor="tl")


def hatch(k, i, v0, v1, a=1.0):
    """The crust of pizza i from v0 to v1, hatched: what is lost."""
    cx, cy, r, _ = PZ[i]
    if a <= 0.003 or v1 <= v0:
        return
    with clipped(k, sector(cx, cy, r * 0.8, r * 1.2, 360 * fr(i, v0), 360 * fr(i, v1))):
        k.spr("chalk-hatch-ring", cx, cy, r / 100, a, anchor="c")


def tint(k, i, j, a=1.0):
    """Slice j of pizza i, tinted in place."""
    cx, cy, r, _ = PZ[i]
    k.spr("chalk-tint", cx, cy, r / 100, a, rot=45 * j, anchor="c")


def arc_pts(i, v0, v1, dr):
    n = max(3, int(abs(fr(i, v1) - fr(i, v0)) * 90))
    return [cpt(i, lerp(fr(i, v0), fr(i, v1), j / n), dr) for j in range(n + 1)]


def arc(k, i, v0, v1, dr, color=TOM, sw=4.0, p=1.0, a=1.0, head=0):
    """A line along pizza i's crust from v0 to v1, dr outside it."""
    arrow(k, arc_pts(i, v0, v1, dr), color, sw, p, a, head)


def curl(k, i, v0, v1, t0, dur=0.7, dr=-13, color=TOM, sw=4.0, a=1.0, back_=True, t1=None):
    """An arrow that leaves v0 along the crust for v1 and, when back_, curls back to v0."""
    if t1 is not None:
        a *= 1 - k.p(t1, 0.25)
    pts = arc_pts(i, v0, v1, dr)
    if back_:
        pts += arc_pts(i, v1, v0, dr - 13)[1:]
    arrow(k, pts, color, sw, eo(k.p(t0, dur)), a, 9)


def bracket(k, i, v0, v1, t0, label=None, t_label=None, t1=None, dr=9, color=CHEESE, size=26, lab_dr=44):
    """A bracket along the crust from v0 to v1 and, on its word, the width it marks."""
    a = k.span(t0, t1, 0.25)
    if a <= 0:
        return
    p = eo(k.p(t0, 0.35))
    arc(k, i, v0, v1, dr, color, 3.0, p, a)
    for v in (v0, v1):
        k.line([cpt(i, fr(i, v), dr - 5), cpt(i, fr(i, v), dr + 5)], color, 3.0, a * p)
    if label:
        x, y = cpt(i, fr(i, (v0 + v1) / 2), dr + lab_dr)
        k.num(label, x, y + size * 0.36, size, t0 if t_label is None else t_label, color, t1)


def glow(k, i, v0, v1, v, color=CHEESE, sw=9.0):
    """The crust from v0 to v1 lit for a moment (v 0..1)."""
    if v > 0.01:
        arc(k, i, v0, v1, 0, color, sw, 1.0, 0.75 * v)


def dot(k, v, a=1.0, r=5.0, color=CHEESE):
    x, y, _ = vpose(v)
    k.rect(x - r, y - r, 2 * r, 2 * r, color, r=r, a=a)


# ------------------------------------------------------------------ the printed pass

def paper(k, x0, x1, y, s=1.0, end_l=False, end_r=False, a=1.0):
    """The paper of a printed pass from x0 to x1, centred on y; it shows an end only where asked.
    One drawing, so its border never steps: a run too long for the piece is the piece stretched."""
    assert not (end_l and end_r)
    n = (x1 - x0) / s
    if n <= 940:
        lx = x1 - 1000 * s if end_r else x0 - (0 if end_l else 60 * s)
        k.spr("pass-paper", lx, y - 90 * s, s, a, anchor="tl", clip=((x0 - lx) / s, 0, (x1 - lx) / s, 180))
    else:
        assert not (end_l or end_r), "a run this long shows no end"
        sx = (n + 120) / 1000
        k.spr("pass-paper", x0 - 60 * s, y - 90 * s, s, a, anchor="tl", sx=sx, clip=(60 / sx, 0, 1000 - 60 / sx, 180))


def inkp(k, kind, x, y, r, a=1.0, rot=0.0):
    k.spr(f"strip-pizza-{kind}", x, y, r / 100, a, rot=rot, anchor="c")


def bay_lines(k, xs, y, h, a=1.0, sw=2.0, dash=(9, 8)):
    """A dashed divider at every x in xs, h tall about y, drawn in ink on the paper."""
    for x in xs:
        k.line([(x, y - h / 2), (x, y + h / 2)], INK, sw, 0.5 * a, dash=dash)


def pass_row(k, kind, x, y, n, s=1.0, clip=None, a=1.0, bump=None):
    """A printed pass of n equal width bays from x: one pizza to a bay, each twice the one to its left, a divider
    between bays; clip: (x0, x1) of the paper it lies on."""
    path = skia.Path().addRect(skia.Rect.MakeLTRB(clip[0], y - 66 * s, clip[1], y + 66 * s)) if clip else None
    if path is not None:
        k.c.save()
        k.c.clipPath(path, skia.ClipOp.kIntersect, True)
    row = pass_bays(x, n, s)
    bay_lines(k, [x + j * PASS_BAY * s for j in range(1, n)], y, 132 * s, a, 2 * s, (9 * s, 8 * s))
    for j, (cx, r) in enumerate(row):
        inkp(k, kind, cx, y, r * (1 + 0.12 * (bump(j) if bump else 0)), a)
    if path is not None:
        k.c.restore()
    return [cx for cx, _ in row]


CLOSE = {"cx": 300, "cy": 1100, "r": 950, "cuts": (150, 450)}      # kit/gen/ep3.mjs, CLOSE
EDGE = {"cx": 130, "cy": 150, "r": 115, "left": 22, "right": 282, "top": 22, "bottom": 278}   # kit/gen/ep3.mjs, EDGE


def edge_deg(u):
    """The angle, clockwise from twelve, of the close up's cut at its old position u: 180 is the cut at 270 degrees,
    330 the last cut at 315, 405 half a slice on; the slice after the last cut ends at twelve, 360."""
    return 270 + 0.3 * (u - 180)


class Close:
    """A close up panel of a printed pass at (x, y), scale s: where its crust runs."""

    def __init__(self, geo, x, y, s, piece):
        self.g, self.x, self.y, self.s, self.piece = geo, x, y, s, piece

    def pt(self, u, dr=0.0):
        """The crust at piece x = u, dr units above it."""
        g = self.g
        return self.x + u * self.s, self.y + (g["cy"] - math.sqrt(g["r"] ** 2 - (u - g["cx"]) ** 2) - dr) * self.s

    def draw(self, k, a=1.0):
        k.spr(self.piece, self.x, self.y, self.s, a, anchor="tl")

    def needle(self, k, u, a=1.0, jit=0.0, s=1.0):
        x, y = self.pt(u)
        k.spr("strip-needle", x, y, s, a, rot=math.degrees(math.asin((u - self.g["cx"]) / self.g["r"])) + jit, anchor=(20, 96))

    def line(self, k, u0, u1, dr, color=TOM, sw=4.0, p=1.0, a=1.0, head=0):
        n = 12
        arrow(k, [self.pt(lerp(u0, u1, j / n), dr) for j in range(n + 1)], color, sw, p, a, head)


CL = Close(CLOSE, 0, 40, 2.0, "pass-close")


# ------------------------------------------------------------------ 1: title

# The title card: its last line builds from TITLE_TEXT_AT for TITLE_TEXT_DUR, so the card is
# fully shown from TITLE_BUILT until it slides off at TITLE_HOLD (s01). The poster is drawn between.
# Every k.p(start, duration) in title_card must end by TITLE_BUILT; test_posters.py reads them.
TITLE_TEXT_AT, TITLE_TEXT_DUR = 1.5, 0.6
TITLE_BUILT = TITLE_TEXT_AT + TITLE_TEXT_DUR
TITLE_HOLD, TITLE_SLIDE = 4.25, 0.75


def title_card(k, dy=0.0):
    c = k.c
    c.save()
    c.translate(0, dy)
    k.rect(-20, -20, 1240, 715, PAPER)
    k.rect(40, 40, 1120, 595, None, r=26, stroke=INK, sw=4)
    k.rect(0, 675, 1200, 14, SOFT, a=0.35)
    a1, a2, a3 = eo(k.p(0.2, 0.5)), eo(k.p(0.7, 0.5)), eo(k.p(TITLE_TEXT_AT, TITLE_TEXT_DUR))
    k.text("MATH 101, episode 3", 600, 215 - (1 - a1) * 16, 50, SOFT, "head", a=a1)
    k.text("Rounding", 600, 372, 170, TOM, "head", a=a2, scale=lerp(0.85, 1.0, back(k.p(0.7, 0.5))))
    k.line([(380, 410), (820, 410)], INK, 5, p=eo(k.p(1.1, 0.6)))
    k.text("Rounding: fixed significant bits, so most values round", 600, 480 + (1 - a3) * 12, 34, INK, "hand", a=a3)
    c.restore()


def intro_kitchen(k, cam):
    with k.cam(*cam):
        room(k)
        kitchen(k)


def s01(k):
    intro_kitchen(k, KCAM)
    title_card(k, -720 * eio(k.p(TITLE_HOLD, TITLE_SLIDE)))


# ------------------------------------------------------------------ 2: N1

FINE_PAN = (SCALE_X, COUNTER - (260 - 88) * 0.6)        # the fine scale's pan and dial, in the kitchen
FINE_DIAL = (SCALE_X, COUNTER - (260 - 178) * 0.6)


def s02(k):
    t0, tm = k.w("tonight's") + 0.3, k.w("mark")
    tland = k.w("number")
    cam = camlerp(KCAM, (560, 250, 1.9), eio(k.t / k.T))
    q = eio(k.p(t0, tland - t0))
    x0, y0 = KCH.cell(0, 1)
    x, y = lerp(x0, FINE_PAN[0] - 30, q), lerp(y0, FINE_PAN[1] - 34, q) - 46 * math.sin(math.pi * q)
    with k.cam(*cam):
        room(k)
        kitchen(k)
        tau = k.t - tland
        if 0 < tau < 2.0:      # the needle swings and settles on its mark
            fade = 1 - clamp((tau - 1.6) / 0.4)
            ang = math.radians(253 + 46 * math.exp(-2.6 * tau) * math.cos(9 * tau))
            tip = lambda a_: (FINE_DIAL[0] + math.cos(a_) * 24, FINE_DIAL[1] + math.sin(a_) * 24)
            k.line([FINE_DIAL, tip(math.radians(253))], PAPERL, 3.4, fade)
            k.line([FINE_DIAL, tip(ang)], TOM, 2.0, fade)
        if k.t > t0 - 0.3:
            lit = k.p(tland, 0.3)
            k.rect(x + 1, y + 1, 58, 36, CHEESE, r=5, a=0.75 * max(lit, pulse(k, t0 - 0.3, 0.6)))
            k.spr("paper-cell", x, y, 0.5, k.p(t0 - 0.3, 0.2), anchor="tl")
            k.rect(x + 4, y + 4, 52, 30, CHEESE, r=3, a=0.4 * lit)
    k.keyword("NO MARK FOR IT?", tm, None, y=606)


# ------------------------------------------------------------------ 3: E1

C3 = Chart(170, 96, 1.15)


def s03(k):
    backdrop(k)
    ch = C3
    te, tm, tc, t3 = k.w("episode"), k.w("matrix"), k.w("card"), k.w("three")
    ts = [k.w("sweet"), k.w("salty"), k.w("fresh")]
    ch.draw(k, hl_rows={r: k.p(ts[r], 0.3) for r in range(3)})
    pc = eo(k.p(tc - 0.2, 0.7))
    if pc > 0:
        k.spr("card-flat-margherita", ch.x + GL * ch.s + (1 - pc) * 900, ch.bottom - GM * ch.s, ch.s, anchor="tl")
    ps = eo(k.p(t3 - 0.2, 0.6))
    if ps > 0:
        x, y, s = lerp(ch.right - 120, 850, ps), 150, 1.3
        k.spr("score-card-margherita", x, y, s, clamp(ps * 3), anchor="tl")
        for i in range(3):
            k.text(FROWS[i], x + 22 * s, y + (68 + i * 32) * s, 17 * s, INK, "hand", "l", k.p(ts[i], 0.25))
            k.rect(x + 70 * s, y + (51 + i * 32) * s, 60 * s, 22 * s, CHEESE, r=5, a=0.5 * pulse(k, ts[i], 0.6))
    k.keyword("EPISODE 2", te, tm - 0.3)
    k.keyword("A MATRIX", tm, tc - 0.3)
    k.keyword("THREE SCORES", t3, None)


# ------------------------------------------------------------------ 4: N2, N3

def learn_label(k, i, txt, t0, t1):
    """One of the three things to learn: slides in from the right, leaves to the left."""
    pin = eo(k.p(t0, 0.45))
    pout = eio(k.p(t1, 0.35)) if t1 is not None else 0.0
    if pin <= 0 or pout >= 1:
        return
    assert len(txt.split()) <= 4
    size = 72 if len(txt) < 16 else 60
    dx = (1 - pin) * 1100 - pout * 1100
    wd = k.tw(txt, size, "head") + 150
    x = 600 - wd / 2 + dx
    k.rect(x, 262, wd, 124, PAPERL, r=22, stroke=INK, sw=4)
    k.rect(x + 22, 286, 76, 76, TOM, r=38, stroke=INK, sw=3)
    k.text(str(i), x + 60, 345, 54, WHITE, "head")
    k.text(txt, x + 118, 324 + size * 0.35, size, INK, "head", "l")
    k.kw.append(txt)


CHAIN_N, CHAIN_S, CHAIN_GAP = 5, 0.52, 56
CHAIN_X0 = (1200 - (CHAIN_N * 300 * CHAIN_S + (CHAIN_N - 1) * CHAIN_GAP)) / 2


def chain(k, t0, y=220, step=0.14, lit_i=None, a=1.0):
    """A line of blank charts with a clear gap between each: no dot and no link between them."""
    for i in range(CHAIN_N):
        p = eo(k.p(t0 + i * step, 0.5))
        if p <= 0:
            continue
        x = CHAIN_X0 + i * (300 * CHAIN_S + CHAIN_GAP) + (1 - p) * 1200
        k.spr("blank-chart", x, y, CHAIN_S, a, anchor="tl")
        v = lit_i(i) if lit_i else 0
        if v > 0:
            k.rect(x + 6, y + 6, 300 * CHAIN_S - 12, 380 * CHAIN_S - 12, CHEESE, r=10, a=0.38 * v * a, stroke=TOM, sw=5)


def s04(k):
    intro_kitchen(k, (560, 250, 1.9))
    k.wash(0.86)
    t1, t2, t3, tb = k.w("where") - 0.2, k.w("how") - 0.2, k.w("why") - 0.2, k.w("by") - 0.15
    ta, t16, tc = k.w("ai"), k.w("16"), k.w("cost")
    learn_label(k, 1, "WHERE NUMBERS LIVE", t1, t2)
    learn_label(k, 2, "ROUNDING", t2, t3)
    learn_label(k, 3, "A STEP CAN VANISH", t3, tb)
    k.keyword("AN AI MODEL", ta, t16 - 0.2)
    chain(k, ta - 0.1, y=250, lit_i=lambda i: pulse(k, ta + 0.5 + i * 0.2, 0.5))
    k.num("16", 600, 205, 110, t16, TOM, kind="head")
    if k.t > tc:      # one cell flickers
        x = CHAIN_X0 + 2 * (300 * CHAIN_S + CHAIN_GAP)
        fl = 0.5 + 0.5 * math.sin((k.t - tc) * 22)
        k.rect(x + 150 * CHAIN_S, 250 + 124 * CHAIN_S, 126 * CHAIN_S, 47 * CHAIN_S, TOM, a=0.75 * fl * (1 - k.p(tc + 1.1, 0.3)))


# ------------------------------------------------------------------ 5: meet, N4

def tape(k, x0, x1, y, p, a=1.0):
    """The Space Saver's tape measure pulled out from x0 toward x1."""
    if p <= 0.01:
        return
    xe = lerp(x0, x1, p)
    k.rect(x0, y - 5, xe - x0, 10, CHEESE, r=2, a=a, stroke=INK, sw=2)
    x = x0 + 14
    while x < xe - 4:
        k.line([(x, y - 5), (x, y)], INK, 1.5, a)
        x += 14


def s05(k):
    tw_, ty, tc = k.w("wants"), k.w("you"), k.w("check")
    pan = eio(k.p(2.0, 0.6))
    wide = eio(k.p(3.95, 0.8))
    cam = (lerp(lerp(430, 880, pan), 640, wide), lerp(400, 385, wide), lerp(1.4, 1.12, wide))
    sx, smv = walk(k, -160, 420, 0.1, 1.1)
    cx, cmv = walk(k, 1260, 920, 2.35, 1.0)
    if k.t > ty - 0.1:
        cx, cmv = walk(k, 920, 800, ty, 0.8)
    chop = 14 * pulse(k, tc, 0.4)
    tp = eo(k.p(tw_, 0.9)) * (1 - eio(k.p(ty - 0.5, 0.45)))
    with k.cam(*cam):
        room(k)
        kitchen(k)
        tape(k, sx + 36, 760, FLOOR - 124, tp)
        k.who("space-saver", sx, FLOOR, 0.8, walk=smv)
        if k.t > 2.35:
            k.who("new-cook", cx, FLOOR - chop, 0.85, walk=cmv, a=k.p(2.35, 0.25))
    k.namecard("THE SPACE SAVER", "wants everything smaller", 700, 250, 0.85, 1.9)
    k.namecard("YOU", "the new cook", 760, 250, 3.0, 3.9)
    k.partcard("SUNDAY, THE PROBLEM", k.n1 + 0.1, k.T - 0.25)


# ------------------------------------------------------------------ 6: P1

KW = (640, 385, 1.12)
CUP_IN = (CUP[0] + 140 * CUP[2], CUP[1] + 262 * CUP[2])     # where a scale stands inside the cupboard
STRIP_DIAL = (SCALE_X, COUNTER - (260 - 170) * 0.6)         # the strip dial of the coarse scale


def s06(k):
    tt, tdo, t32, tf, tg, tcu = k.w("tape"), k.w("do"), k.w("32"), k.w("fine"), k.w("goes"), k.w("cupboard")
    tst, td = k.w("stands"), k.w("dial")
    cam = camlerp(KW, (STRIP_DIAL[0], STRIP_DIAL[1], 3.0), eio(k.p(td - 0.5, 1.6)))
    sx, mv = walk(k, 60, 430, 0.5, 2.2)
    if k.t > tf - 0.3:
        sx, mv = walk(k, 430, 905, tf - 0.3, 1.2)
    lift = eio(k.p(tg - 0.1, 0.9))
    shut = k.t > tcu + 0.45
    drop = eo(k.p(tst - 0.35, 0.5))
    with k.cam(*cam):
        room(k)
        kitchen(k, scale=None, cup="shut" if (shut or k.t < tf - 0.2) else "open")
        if not shut:
            k.spr("scale-fine", lerp(SCALE_X, CUP_IN[0], lift), lerp(COUNTER, CUP_IN[1], lift) - 60 * math.sin(math.pi * lift), 0.6)
        if drop > 0:
            k.spr("scale-strip", SCALE_X, COUNTER - (1 - drop) * 420, 0.6)
        tape(k, sx + 36, 1010, FLOOR - 124, eo(k.p(tt - 0.3, 0.8)) * (1 - eio(k.p(tdo + 1.6, 0.5))))
        k.who("space-saver", sx, FLOOR, 0.8, walk=mv)
    hx, hy = scr(cam, sx + 20, FLOOR - 300)
    k.bubble("Do we need all 32?" if k.t >= t32 else "Do we need all", hx, hy, tdo, tf - 0.3, tail=0.2, maxw=420)
    k.keyword("A LONG STRIP", k.w("long"), None, y=600)


# ------------------------------------------------------------------ 7: P2

def dial_close(k, a=1.0, bump=None, dx=0.0):
    """The dough scale's dial seen close: the printed pass, cuts too fine to see, running off both ways."""
    paper(k, -100, 1300, 337, 2.2, a=a)
    with sub(k, dx, 337 * (1 - 2.2), 2.2):
        pass_row(k, "fan", -110, 337, 4, 1.0, clip=(-100, 700), a=a, bump=bump)


def s07(k):
    tso, tch, tonly, t8, tso2 = k.w("so"), k.w("chalks"), k.w("only"), k.w("8"), k.w("so", 2)
    tn, trd, trs, tsm, tbg = k.w("needle"), k.w("rides"), k.w("rests"), k.w("smaller"), k.w("bigger")
    ton, tst, tup = k.w("on", 2), k.w("starts"), k.w("up")
    now = {8: k.w("8", 2), 9: k.w("9"), 10: k.w("10"), 15: k.w("15")}
    a_dial = 1 - k.p(tso - 0.35, 0.5)
    if a_dial < 1:
        cam = camtrack(k, [(0, ALL, 0), (tonly - 0.3, (-450, 362, 2.2), 0.8), (tso2 - 0.1, ALL, 0.9), (ton - 0.2, P1, 1.0)])
        with k.cam(*cam):
            slate(k)
            pizza(k, 1, crust=k.p(tch, 0.7), cuts=8 * k.p(tonly, 1.7))
            pizza(k, 2, crust=k.p(tch + 0.7, 0.8), cuts=8 * k.p(tso2, 0.9))
            pizza(k, 3, crust=k.p(tch + 1.5, 1.0), cuts=8 * k.p(tso2 + 0.2, 0.9))
            rims(k, k.p(tsm, 0.4), k.p(tbg, 0.4))
            glow(k, 0, 4, 8, pulse(k, tsm + 0.1, 0.8))
            if pulse(k, tbg + 0.1, 0.8) > 0:
                k.line([polar(*PZ[4][:2], 400, a_) for a_ in range(238, 303, 4)], CHEESE, 9, 0.75 * pulse(k, tbg + 0.1, 0.8))
            numbers(k, now, {8: [k.w("8", 3)]})
            a8 = k.span(t8, tso2 - 0.1, 0.2)      # the count of slices, at the centre, away from the crust
            if a8 > 0:
                k.rect(PZ[1][0] - 15, 365 - 15, 30, 30, "#34393B", r=15, a=a8)
                k.num("8", PZ[1][0], 365 + 9, 26, t8, CHEESE, tso2 - 0.1)
            # the needle rides the crust, stopping only on cuts
            ride = [(trd + j * 0.42, 8 + j) for j in range(9)]
            keys = [(tn, 8.0)]
            for (ta, va), (tb, vb) in zip(ride, ride[1:]):
                keys += [(ta, va), (ta + 0.3, vb)]
            keys += [(trs + 0.2, 16.0), (trs + 0.55, 18.0), (k.w("meets"), 18.0), (k.w("meets") + 0.35, 20.0)]
            an = k.span(tn, tsm - 0.1, 0.25)
            if an > 0:
                needle(k, track(k, keys), an)
            an2 = k.p(tst, 0.25)
            if an2 > 0:
                needle(k, track(k, [(now[9] - 0.05, 8.0), (now[9] + 0.2, 9.0), (now[10] - 0.05, 9.0), (now[10] + 0.2, 10.0),
                                    (tup, 10.0), (now[15], 15.0)]), an2)
        sx, mv = slide_in(k, tso - 0.1, "r", 0.7)
        ox, mo = slide_out(k, tn - 0.5, "r", 0.6)
        if k.t < tn + 0.2:
            corner(k, "space-saver-chalk", "r", dx=sx + ox, walk_=max(mv, mo), flip=True)
    if a_dial > 0:
        with k.layer(a_dial):
            k.rect(-20, -20, 1240, 715, "#F3E6CC")
            dial_close(k, bump=lambda n: pulse(k, k.w("twice") + n * 0.16, 0.45), dx=-60 * eio(k.t / tso))
    k.keyword("A PASS OF PIZZAS", k.w("pass"), k.w("too") - 0.2)
    k.keyword("TOO FINE TO SEE", k.w("too"), tso - 0.3)
    k.keyword("A PRACTICE STRIP", k.w("practice"), tonly - 0.3)


# ------------------------------------------------------------------ 8: B1

C8 = Chart(40, 150, 0.95)
MINI = (600, 170, 0.47)            # the slate beside the chart: top left and scale
MINI_VIEW = (-1250, 27)            # the strip units at the window's top left: the left end of the strip and the first bay


def mini_pt(x, y):
    return MINI[0] + (x - MINI_VIEW[0]) * MINI[2], MINI[1] + (y - MINI_VIEW[1]) * MINI[2]


def chart_and_slate(k, ch_a=1.0, needle_v=8.0, line_p=1.0, now=None, away=0.0):
    backdrop(k, 0.8)
    ox, oy = mini_pt(0, 0)
    with clipped(k, skia.Path().addRect(skia.Rect.MakeXYWH(MINI[0], MINI[1], 1200 * MINI[2], 676 * MINI[2]))):
        with sub(k, ox, oy, MINI[2]):
            slate(k)
            strip(k, now, big=1.7)
            x, y, rot = vpose(needle_v)      # away: the needle has gone off past the left rim, to the smaller pizzas
            needle_at(k, (lerp(x, PZ[0][0] + 12, away), lerp(y, 365 - 25, away), lerp(rot, 0, away)), 1 - away)
    if ch_a > 0:
        C8.draw(k, ch_a)
        if line_p > 0:
            nx, ny = mini_pt(*vpose(needle_v)[:2])
            k.line([(C8.x + C8.w - 8, C8.cy(1)), (575, C8.cy(1)), (575, ny - 46), (nx, ny - 46), (nx, ny - 30)], SOFT, 2.5,
                   ch_a * (1 - away), p=line_p)


def s08(k):
    tc, ts = k.w("cell"), k.w("scale")
    chart_and_slate(k, line_p=eo(k.p(ts - 0.1, 0.8)))
    for r in range(3):
        for c in range(4):
            lift = eo(k.p(tc + (r * 4 + c) * 0.13, 0.35))
            if lift > 0:
                x, y = C8.cell(r, c)
                k.rect(x + 8, y + 8, GCW * C8.s, GCH * C8.s, INK, r=4, a=0.18 * lift)
                k.spr("paper-cell", x - 5 * lift, y - 7 * lift, C8.s, lift, anchor="tl")
    k.keyword("EVERY CELL, A NUMBER", k.w("number"), None, y=74)


# ------------------------------------------------------------------ 9: P3

BIN = (520, 668, 0.6)
CN = (70, 50, 1.4)                 # the chart's mozzarella corner, close: top left and scale
CN_GX, CN_GY = CN[0] + (GM + GL) * CN[2], CN[1] + (GM + GH) * CN[2]
RICH_Y = CN_GY + 3 * GCH * CN[2]   # the top of the row ruled in fresh ink


def chart_corner(k, cn=CN, a=1.0, rich=1.0, label=-9.0, outline=-9.0, value=None):
    """The chart's mozzarella corner with the rich row under it. value: [(text, t0, t1)] in the rich cell."""
    x, y, s = cn
    gx, gy = x + (GM + GL) * s, y + (GM + GH) * s
    ry = gy + 3 * GCH * s
    k.spr("chart-corner", x, y, s, a, anchor="tl")
    k.spr("mozzarella", gx + GCW * s / 2, y + (GM + GH / 2) * s, 0.36 * s, a, anchor="c")
    for r in range(3):
        k.text(FROWS[r], x + (GM + GL / 2) * s, gy + (r + 0.5) * GCH * s + 8 * s, 26 * s, INK, "hand", a=a)
    if rich > 0:
        k.spr("chart-row-rich", x - (1 - rich) * 500, ry - GM * s, s, a * clamp(rich * 3), anchor="tl")
        k.num("rich", x + (GM + GL / 2) * s, ry + GCH * s / 2 + 8 * s, 26 * s, label, INK)
        k.line([(gx + 4, ry + 4), (gx + GCW * s - 4, ry + 4), (gx + GCW * s - 4, ry + GCH * s - 4),
                (gx + 4, ry + GCH * s - 4), (gx + 4, ry + 4)], TOM, 5, a, p=eo(k.p(outline, 0.4)))
        for txt, t0, t1 in value or []:
            k.num(txt, gx + GCW * s / 2, ry + GCH * s / 2 + 13 * s, 37 * s, t0, INK, t1)


def cell_with(k, txt, x, y, s, a=1.0, size=30, t0=-9.0):
    """A paper cell with its top left at (x, y) and, from t0, the number it carries."""
    k.spr("paper-cell", x, y, s, a, anchor="tl")
    if txt and a > 0.5:
        k.num(txt, x + 60 * s, y + 38 * s + size * s * 0.36, size * s, t0, INK)


def s09(k):
    tcell, tset, tnd, tthrow, taway = k.w("cell"), k.w("set"), k.w("needle"), k.w("throw"), k.w("away")
    teach, tthen, truled, trich, tmoz, t17 = k.w("each"), k.w("then"), k.w("ruled"), k.w("rich"), k.w("mozzarella"), k.w("17")
    nv = 8.0
    a_ch = 1 - k.p(tthen - 0.1, 0.5)
    # every cell of this chart is under 8, so the needle is set past the left rim, where the smaller pizzas lie
    away = eio(k.p(tnd - 0.1, 0.5)) * (1 - eio(k.p(tthen - 0.4, 0.5)))
    chart_and_slate(k, a_ch, nv, away=away)
    bx, by, bs = BIN
    nx, ny = mini_pt(*vpose(nv)[:2])
    # one cell is carried to the needle, the needle is set on a cut out past the rim, the cell is thrown away
    x0, y0 = C8.cell(1, 3)
    if tcell - 0.2 < k.t < taway + 0.3:
        q, th = eio(k.p(tset - 0.5, tnd - tset + 0.5)), eio(k.p(tthrow, taway - tthrow))
        x, y = lerp(x0, nx - 60, q), lerp(y0 - 8, ny - 110, q)
        if th <= 0:
            k.spr("paper-cell", x, y, C8.s, k.p(tcell - 0.2, 0.2), anchor="tl")
        else:
            k.spr("paper-cell-crumpled", lerp(x + 50, bx, th), lerp(y + 30, by - 150, th) - 120 * math.sin(math.pi * th),
                  0.7, 1 - k.p(taway + 0.1, 0.2), rot=th * 300, anchor="c")
    k.spr("bin", bx, by, bs)
    # the cells of 1, 2 and 3: each numeral lit as spoken, each carried off past the left rim, each back as a tick
    lx, ly = mini_pt(PZ[0][0] + 6, 365)
    for i, (txt, (r, c)) in enumerate((("1", (1, 1)), ("2", (0, 0)), ("3", (2, 2)))):
        t0 = k.w(txt)
        x0, y0 = C8.cell(r, c)
        q = eio(k.p(t0 + 0.45, 0.9))
        a = k.p(t0, 0.15) * (1 - k.p(t0 + 1.2, 0.25)) * a_ch      # the cell and its numeral come up on the word, never before
        if a > 0:
            cell_with(k, txt, lerp(x0 - 5, lx - 60, q), lerp(y0 - 7, ly - 36, q), C8.s, a, 34, t0)
        if a_ch > 0:
            k.line([(C8.cx(c) + 16, C8.cy(r)), (C8.cx(c) + 23, C8.cy(r) + 8), (C8.cx(c) + 38, C8.cy(r) - 10)], BASIL, 5, a_ch,
                   p=eo(k.p(teach + i * 0.25, 0.3)))
    if a_ch < 1:
        with k.layer(1 - a_ch):
            chart_corner(k, CN, rich=eo(k.p(truled - 0.2, 0.6)), label=trich, outline=tmoz, value=[("17", t17, None)])
            k.line([(CN_GX + GCW * CN[2], RICH_Y + 42), (575, RICH_Y + 42), (575, ny - 46), (nx, ny - 46), (nx, ny - 30)], SOFT,
                   2.5, p=eo(k.p(t17 + 0.3, 0.7)))
    sx, mv = slide_in(k, 0.2, "r", 0.7)
    corner(k, "space-saver", "r", dx=sx, walk_=mv, s=0.56)
    k.keyword("CELL BY CELL", tcell, tthrow + 0.6, y=74)


# ------------------------------------------------------------------ 10: P4

CELL17 = (232, 196)                # where the paper cell that read 17 waits, beside the second pizza


def needle17(k, t_in, t_arrive, t_snap, a=1.0):
    """The needle comes to 17, trembles there, and snaps back to 16."""
    v = track(k, [(t_in, 16.0), (t_arrive, 17.0), (t_snap, 17.0), (t_snap + 0.12, 16.0)])
    jit = 5 * math.sin(k.t * 38) if t_arrive <= k.t < t_snap else 0.0
    needle(k, v, a * k.p(t_in - 0.2, 0.25), jit=jit)


def s10(k):
    tnext, tno, tnd, thang, tsnap = k.w("next"), k.w("no"), k.w("needle"), k.w("hangs"), k.w("snap")
    now = {16: k.w("16"), 18: k.w("18"), 20: k.w("20")}
    cam = camtrack(k, [(0, P12, 0), (tnext, P2, 1.2)])
    q = eio(k.p(0.3, tnext + 0.8 - 0.3))
    with k.cam(*cam):
        slate(k)
        strip(k, now, {16: [k.w("16", 2), k.w("16", 3)], 18: [k.w("18", 2)]})
        glow(k, 2, 16, 18, max(pulse(k, tno, 0.9), pulse(k, k.w("17", 2), 0.7)))
        cell_with(k, "17", lerp(-70, CELL17[0], q), lerp(250, CELL17[1], q) - 40 * math.sin(math.pi * q), 0.5, 1.0, 44)
        pencil(k, "17", 17, k.w("17", 2), dr=-40, size=22)
        needle17(k, tnd, thang + 0.3, tsnap)


# ------------------------------------------------------------------ 11: P5

CN11 = (880, 110, 1.15)


def s11(k):
    tnoth, tscrap, tcell, t16, tnever, tyou, twhy = (k.w("nothing"), k.w("scrap"), k.w("cell"), k.w("16"), k.w("never"),
                                                     k.w("you"), k.w("why"))
    t15, t16c, t17c = k.w("15"), k.w("16", 3), k.w("17", 2)
    cam = camtrack(k, [(0, P2, 0), (twhy - 0.3, P12, 1.0)])
    with k.cam(*cam):
        slate(k)
        strip(k, None, {15: [t15], 16: [t16, t16c]})
        hatch(k, 2, 16, 17, k.p(tnoth, 0.5))
        pencil(k, "17", 17, -9.0, tscrap + 0.1, dr=-40, size=22)      # row 10's 17, carried in; it fades here
        glow(k, 2, 16.5, 17.5, pulse(k, t17c, 1.0))
        for v, t0 in ((15, t15), (16, t16c)):
            dot(k, v, pulse(k, t0, 0.7), 9)
        needle(k, 16)
    # the paper cell that read 17 is crumpled into the bin
    cx0, cy0 = scr(cam, CELL17[0] + 30, CELL17[1] + 19)
    th = eio(k.p(tscrap, 0.9))
    pc = eo(k.p(tcell - 0.5, 0.6)) * (1 - eio(k.p(twhy - 0.4, 0.5)))
    if pc > 0:
        chart_corner(k, (CN11[0] + (1 - pc) * 420, CN11[1], CN11[2]), value=[("17", -9.0, t16 - 0.05), ("16", t16, None)])
    bx = 1010 + (1 - eo(k.p(tscrap - 0.6, 0.5)) * (1 - eio(k.p(tcell - 0.6, 0.4)))) * 300
    if th <= 0:
        k.spr("paper-cell", cx0 - 57, cy0 - 36, 0.95, anchor="tl")
        k.text("17", cx0, cy0 + 12, 40, INK)
    elif th < 1:
        k.spr("paper-cell-crumpled", lerp(cx0, bx, th), lerp(cy0, 560, th) - 150 * math.sin(math.pi * th), 0.8, rot=th * 320,
              anchor="c")
    k.spr("bin", bx, 668, 0.6)
    sx, mv = slide_in(k, 0.2, "l", 0.6)
    ox, mo = slide_out(k, tnever, "l", 0.9)
    if k.t < tnever + 1.0:
        corner(k, "space-saver", "l", dx=sx + ox, walk_=max(mv, mo), flip=k.t > tnever)
    else:
        ix, mi = slide_in(k, tyou - 0.5, "l", 0.6)
        corner(k, "new-cook", "l", dx=ix, walk_=mi)
        k.spr("menu", 232 + ix, 610, 0.55, k.p(tyou - 0.5, 0.2))
    k.partcard("THE TRICK", k.n1 + 0.2, k.T - 0.2, over=True)


# ------------------------------------------------------------------ 12: P6

def slices_tick(k, i, t0, step=0.09):
    for j in range(8):
        tint(k, i, j, 0.7 * pulse(k, t0 + j * step, 0.3))


def centre_count(k, i, txt, t0, t1):
    """The count of a pizza's slices at its centre, away from the crust and from every chalked cut."""
    cx, cy, r, _ = PZ[i]
    a = k.span(t0, t1, 0.2)
    if a > 0:
        k.rect(cx - 15, cy - 15, 30, 30, "#34393B", r=15, a=a)
        k.num(txt, cx, cy + 9, 26, t0, CHEESE, t1)


def trace_on(i):
    """The crust of pizza i from its first cut round through the seam to the next pizza's first cut."""
    b = BASE[i]
    a, z = cpt(i, 1 - SEAMF / 2, 8), cpt(i + 1, 0, 8)
    return arc_pts(i, b, 2 * b * (1 - SEAMF / 2), 8) + quad(a, ((a[0] + z[0]) / 2, min(a[1], z[1]) - 2.2 * HOP), z)[1:]


def s12(k):
    w8, w16, w8b, w8c, tso, w1 = k.w("8"), k.w("16"), k.w("8", 2), k.w("8", 3), k.w("so"), k.w("1")
    tnext, w16b, w32, w2 = k.w("next"), k.w("16", 2), k.w("32"), k.w("2")
    tthen, w32b, w64, w4 = k.w("then"), k.w("32", 2), k.w("64"), k.w("4")
    truns, truns2 = k.w("follow"), k.w("its")      # the redrawn narration: "Follow the crust", "Its crust reads from 16"
    cam = camtrack(k, [(0, P12, 0), (0.2, P1W, 1.0), (tnext - 0.2, P2, 1.0), (w32 - 0.6, W23, 0.8), (tthen - 0.2, P3, 1.0)])
    gone = k.T - 0.45
    with k.cam(*cam):
        slate(k)
        slices_tick(k, 1, w8c)
        tint(k, 1, 0, 0.9 * k.span(k.w("slice"), None))
        tint(k, 2, 0, 0.9 * k.span(k.w("each", 2), None))
        tint(k, 3, 0, 0.9 * k.span(k.w("slices", 3) - 0.2, None))
        strip(k, {32: w32}, {8: [w8], 16: [w16, w16b], 32: [w32b]})
        k.line(trace_on(1), TOM, 4, 1 - k.p(tnext - 0.3, 0.4), p=k.p(truns, w16 - truns + 0.2))
        glow(k, 1, 8, 15.7, pulse(k, w8b, 0.7), TOM, 7)
        k.line(trace_on(2), TOM, 4, 1 - k.p(tthen - 0.3, 0.4), p=k.p(truns2, w32 - truns2 + 0.2))
        centre_count(k, 1, "8", w8c, tso - 0.1)
        bracket(k, 1, 8, 9, k.w("slice"), "1", w1)
        bracket(k, 2, 16, 18, k.w("each", 2), "2", w2)
        bracket(k, 3, 32, 36, k.w("slices", 3) - 0.2, "4", w4)
        # a leader note off the third pizza's seam; 64 is never chalked on the crust
        an = k.span(w64 - 0.1, gone)
        if an > 0:
            sx_, sy_ = cpt(3, 1 - SEAMF / 2, 6)
            k.line([(sx_, sy_), (sx_ - 28, sy_ - 44), (sx_ - 60, sy_ - 44)], CHALK, 2.5, an, p=eo(k.p(w64 - 0.1, 0.3)))
            k.text("on to 64, next pizza", sx_ - 66, sy_ - 36, 24, CHALK, "hand", "r", an)


# ------------------------------------------------------------------ 13: P7

SLICE_X = (250, 520, 880)
SLICE_KEY = ("1", "2", "4")


def slice_spr(k, i, x, y, rot=0.0, a=1.0):
    r = PZ[i + 1][2]
    k.spr(f"chalk-slice-{SLICE_KEY[i]}", x, y, 1.0, a, rot=rot, anchor=(r * 0.4 + 12, r + 12))


def slices_row(k, lift=1.0, a=1.0, icons=1.0):
    """The three slices lifted out and stood side by side, points down, each twice the last."""
    for i in range(3):
        cx, cy, r, _ = PZ[i + 1]
        x, y, rot = lerp(cx, SLICE_X[i], lift), lerp(cy, 600, lift), lerp(22.5, 0, lift)
        k.spr("chalk-tint", x, y, r / 100, 0.9 * a, rot=rot - 22.5, anchor="c")
        slice_spr(k, i, x, y, rot, a)
        if icons > 0:
            k.spr(f"chalk-pizza-{SLICE_KEY[i]}", SLICE_X[i], 240, 0.5, a * icons, anchor="c")      # its own pizza, at half size


def slice_span(k, i, v, color=TOM):
    """The span between two cuts, along the crust of a slice in the row."""
    r = PZ[i + 1][2]
    if v > 0:
        k.line([polar(SLICE_X[i], 600, r + 9, d) for d in range(-22, 23, 4)], color, 6, v)


W13 = (350, 365, 0.5)


def s13(k):
    tsame, tthin, tfar, t17 = k.w("same"), k.w("thin"), k.w("far"), k.w("17")
    lift = eio(k.p(tsame + 0.1, 1.3))
    a_sl = 1 - k.p(t17 - 0.8, 0.5)
    cam = camlerp(W13, (600, 337.5, 1.0), lift)        # the three bays, then the row of slices at the old size
    if a_sl > 0:
        with k.layer(a_sl), k.cam(*cam):
            slate(k)
            if lift < 1:
                with k.layer(1 - lift):
                    for i in (1, 2, 3):
                        tint(k, i, 0, 0.9)
                    strip(k)
            slices_row(k, lift, icons=k.p(tsame + 1.2, 0.5))
            slice_span(k, 0, k.span(tthin - 0.2, tfar - 0.6))
            slice_span(k, 2, k.span(tfar - 0.2, t17 - 0.9))
    if a_sl < 1:
        with k.layer(1 - a_sl):
            if True:
                with k.cam(*P2):
                    slate(k)
                    strip(k)
                    glow(k, 2, 16, 18, 0.8 * k.p(t17 + 0.5, 0.4))
                    pencil(k, "17", 17, t17, k.T - 0.3, dr=-40, size=22)
    k.keyword("SAME CUTS, WIDER SLICES", k.w("wider"), k.w("a") - 0.1)
    k.keyword("FAR APART", tfar, t17 - 0.9)


# ------------------------------------------------------------------ 14: P8

def needle_at(k, pose, a=1.0, s=0.7):
    x, y, rot = pose
    k.spr("chalk-needle", x, y, s, a, rot=rot, anchor=(20, 96))


def hops(k, v0, moves, lift=60.0):
    """The needle's pose after a list of hops [(t0, v, seconds)], each straight from one cut to the next."""
    pose = vpose(v0)
    for t0, v, dur in moves:
        q = eio(k.p(t0, dur))
        if q > 0:
            x1, y1, r1 = vpose(v)
            r1 = r1 if abs(r1 - pose[2]) <= 180 else r1 - 360
            pose = (lerp(pose[0], x1, q), lerp(pose[1], y1, q) - lift * math.sin(math.pi * q), lerp(pose[2], r1, q))
    return pose


def quad(p0, c, p1, n=24):
    return [((1 - u) ** 2 * p0[0] + 2 * u * (1 - u) * c[0] + u * u * p1[0],
             (1 - u) ** 2 * p0[1] + 2 * u * (1 - u) * c[1] + u * u * p1[1]) for u in (j / n for j in range(n + 1))]


W14 = (450, 400, 0.55)             # the three bays on one screen


def x2a():
    """From the mark at 10 to the mark at 20, under the second pizza."""
    a, b = cpt(1, fr(1, 10), 14), cpt(2, fr(2, 20), 14)
    return quad(a, ((a[0] + b[0]) / 2, a[1] + 700), b)


def x2b():
    """From 20 to the same cut of the third pizza."""
    a, b = cpt(2, fr(2, 20), 14), cpt(3, fr(3, 40), 14)
    return quad(a, ((a[0] + b[0]) / 2, a[1] + 900), b)


def s14(k):
    t10, ttwo, ttimes, t2, t20, ttwo2, tdbl, t40 = (k.w("10"), k.w("two"), k.w("times"), k.w("2"), k.w("20"),
                                                    k.w("two", 2), k.w("doubles"), k.w("40"))
    with k.cam(*W14):
        slate(k)
        strip(k, None, {10: [t10], 20: [t20]}, big=2.0)
        arrow(k, x2a(), CHEESE, 7, eo(k.p(t20 - 0.1, 0.6)))
        arrow(k, x2b(), CHEESE, 7, eo(k.p(tdbl, 0.8)))
        gl = k.p(tdbl + 0.7, 0.3) * (0.6 + 0.4 * math.sin((k.t - tdbl) * 5))
        glow(k, 3, 39, 41, gl, sw=14)
        dot(k, 40, gl, 14)
        needle_at(k, hops(k, 8, [(ttwo - 0.1, 9, 0.3), (ttwo + 0.3, 10, 0.3), (ttwo2 - 0.2, 20, 0.7)], 90), k.p(ttwo - 0.5, 0.3), s=1.5)
        nx, ny = cpt(3, fr(3, 40), 130)
        k.num("40", nx - 20, ny - 130, 90, t40, CHEESE, k.T - 0.3)                  # in the air, not yet on the strip
    sx, sy, s = 30, 474, 1.25
    pc = eo(k.p(k.w("margherita") - 0.3, 0.5))
    k.spr("score-card-margherita", sx, sy + (1 - pc) * 260, s, anchor="tl")
    k.rect(sx + 70 * s, sy + 51 * s, 60 * s, 22 * s, CHEESE, r=5, a=0.5 * pulse(k, t10, 0.8) * pc)
    k.text("sweet", sx + 20 * s, sy + 69 * s, 26, INK, "hand", "l", pc)
    k.num("10", sx + 140 * s, sy + 71 * s, 32, t10, INK, align="l")
    pr = eo(k.p(k.w("family") - 0.3, 0.5))
    k.spr("recipe-card-margherita", 330, 512 + (1 - pr) * 260, 0.7, anchor="tl")
    k.num("x", 522, 604, 40, ttimes, TOM)
    k.num("2", 548, 606, 44, t2, TOM)
    k.partcard("NOW THE PARTY", 0.1, k.w("margherita") - 0.2, over=True)


# ------------------------------------------------------------------ 15: P9

RUN_N, RUN_S = 7, 2.2          # the dough scale's dial run: seven bays at the dial's own size on the screen


def screen_run(k, kind, n, q, a=1.0):
    """A fast pan along a printed pass seen at the dial's size, to its plain end: n equal bays, no mark at the end."""
    end = 60 + n * PASS_BAY * RUN_S + 50
    off = lerp(0, end - 1010, eio(q))
    xe = end - off
    k.rect(-20, -20, 1240, 715, "#F3E6CC")
    paper(k, -200, min(xe, 1400), 337, RUN_S, end_r=xe < 1400)
    with clipped(k, skia.Path().addRect(skia.Rect.MakeLTRB(-200, 337 - 148, xe - 50, 337 + 148))):
        with sub(k, -off, 0, 1.0):
            pass_row(k, kind, 60, 337, n, RUN_S)


def dial_run(k, q):
    """A fast pan along the dough scale's printed dial, to the strip's plain end: no mark there at all."""
    screen_run(k, "fan", RUN_N, q)


W15 = (750, 365, 0.45)             # the strip from the first bay to the half bay at its right end


def s15(k):
    teach, tdbl, ttimes, tno, treal = k.w("each"), k.w("doubled"), k.w("times"), k.w("no"), k.w("real") - 0.4
    ws = {v: k.w(str(v)) for v in (8, 9, 10, 16, 18, 20, 32, 36, 40)}
    with k.cam(*W15):
        slate(k)
        strip(k, {40: 0.75, 36: ws[36]}, {v: [t] for v, t in ws.items()}, big=2.2)
        g = eio(k.p(teach, tdbl - teach))
        if 0 < g and k.t < tdbl + 1.0:      # a ghost of the first pizza grows to twice its size, cut on cut
            k.spr("chalk-pizza-1", lerp(PZ[1][0], PZ[2][0], g), 365, lerp(1, 2, g), 0.55 * (1 - k.p(tdbl + 0.5, 0.5)), anchor="c")
        needle_at(k, hops(k, 20, [(0.15, 40, 0.6), (ttimes - 0.2, 10, 0.4), (ttimes + 0.45, 20, 0.45), (ttimes + 1.1, 40, 0.5)], 120), s=1.6)
        if pulse(k, tno, 1.2) > 0:
            k.line([polar(*PZ[4][:2], 400, a_) for a_ in range(238, 303, 4)], CHEESE, 16, 0.75 * pulse(k, tno, 1.2))
    cut = k.p(treal, 0.25)
    if cut > 0:
        with k.layer(cut):
            dial_run(k, k.p(treal + 0.1, k.we("ends") - treal - 0.1))
    k.keyword("SAME CUT, NEXT PIZZA", k.w("same"), teach - 0.2)
    k.keyword("A REAL PASS ENDS", k.w("real"), None)


# ------------------------------------------------------------------ 16: P10

def plus_label(k, txt, v, t0, t1=None, dr=62, color=TOM, size=26):
    i, f = vloc(v)
    x, y = cpt(i, f, dr)
    k.num(txt, x, y + size * 0.36, size, t0, color, t1)


def s16(k):
    tone, t1, t2, t3, ton, t16 = k.w("one"), k.w("1"), k.w("2"), k.w("3"), k.w("on", 2), k.w("16")
    tplus, t1b, t17, tsnap = k.w("plus"), k.w("1", 2), k.w("17"), k.w("snap")
    with k.cam(*P12):
        slate(k)
        strip(k, None, {16: [t16, k.w("16", 2), k.w("16", 3)]})
        v = track(k, [(ton + 0.35, 8.0), (t16, 16.0), (tplus + 0.2, 16.0), (tplus + 0.7, 17.0), (tsnap, 17.0), (tsnap + 0.12, 16.0)])
        for c in range(8, 17):      # the dot trail starts at 8: a dot on every cut the needle has rested on
            if k.t > ton + 0.35 and (v >= c or k.t > t16):
                dot(k, c, 0.9, 4.5)
        arc(k, 2, 16, 17, -13, TOM, 4, eo(k.p(tplus, 0.5)), 1 - k.p(tsnap + 0.6, 0.3), head=9)
        plus_label(k, "+ 1", 17, t1b, tsnap + 0.6)
        pencil(k, "17", 17, t17, k.T - 0.3, dr=-40, size=22)
        if k.t > tsnap:
            arc(k, 2, 17, 16, -26, TOM, 4, eo(k.p(tsnap, 0.3)), 1 - k.p(tsnap + 0.6, 0.3), head=9)
        jit = 5 * math.sin(k.t * 38) if tplus + 0.7 <= k.t < tsnap else 0.0
        if k.t > ton:      # the needle comes in from past the left rim, after the counter has cleared
            q = eo(k.p(ton, 0.35))
            x, y, rot = vpose(v)
            needle_at(k, (lerp(PZ[1][0] - 500, x, q), lerp(250, y, q), rot + jit))
    # one point at a time: an arrow and a counter, off the strip, cleared before the needle enters
    aa = k.span(tone, ton - 0.05)
    if aa > 0:
        arrow(k, [(150, 590), (300, 590)], TOM, 5, eo(k.p(tone, 0.4)), aa)
        k.text("+ 1", 225, 572, 40, TOM, "hand", a=aa)
        k.rect(336, 548, 84, 84, PAPERL, r=12, a=aa, stroke=INK, sw=3)
    for txt, ta, tb in (("1", t1, t2), ("2", t2, t3), ("3", t3, ton - 0.05)):
        k.num(txt, 378, 608, 56, ta, INK, tb)
    sx, mv = slide_in(k, 0.1, "r", 0.9)
    corner(k, "maitre-d", "r", dx=sx, walk_=mv)
    k.namecard("THE MAITRE D'", "wants the job done", 560, 250, 0.9, 1.95)
    k.keyword("A RUNNING TOTAL", k.w("running"), tone - 0.2)


# ------------------------------------------------------------------ 17: P11

def s17(k):
    tplus, t1, tsnap, tth, ton, t2, t1b = k.w("plus"), k.w("1"), k.w("snap"), k.w("thousand"), k.w("on"), k.w("2"), k.w("1", 2)
    cam = camtrack(k, [(0, P12, 0), (0.2, P2, 1.0)])
    with k.cam(*cam):
        slate(k)
        strip(k, None, {16: [k.w("16", n) for n in range(1, 7)]})
        for c in range(8, 17):
            dot(k, c, 0.9 * (1 - k.p(0.6, 0.5)), 4.5)
        curl(k, 2, 16, 17, tplus, tsnap - tplus + 0.35, t1=tsnap + 0.6)      # the one arrow that is labelled
        plus_label(k, "+ 1", 17, t1, tsnap + 0.6)
        n = 0
        t0 = tsnap + 0.8
        while t0 < tth - 0.2:      # the arrows after it are bare
            curl(k, 2, 16, 17, t0, 0.45, t1=t0 + 0.5)
            t0 += 0.6
            n += 1
        t0 = tth
        while t0 < ton - 0.5:      # a blur of bare arrows
            curl(k, 2, 16, 17, t0, 0.14, a=0.6, t1=t0 + 0.12)
            t0 += 0.11
        bracket(k, 2, 16, 18, t2 - 0.5, "2", t2)
        bracket(k, 2, 16, 17, t1b - 0.4, "1", t1b, dr=-13, lab_dr=-22, color=CHEESE)
        needle(k, 16, jit=3 * math.sin(k.t * 30) if tth < k.t < ton - 0.5 else 0.0)
    k.tag("1,000 POINTS", 850, 190, tth, ton - 0.3, size=34)
    sx, mv = slide_in(k, 0.2, "r", 0.7)
    corner(k, "maitre-d-alarmed", "r", dx=sx, walk_=mv)


# ------------------------------------------------------------------ 18: P12

R18 = (750, 330, 0.9)


def s18(k):
    tplus, t4, t20, tlands, ttwo, t18, t20c, t32 = (k.w("plus"), k.w("4"), k.w("20"), k.w("lands"), k.w("two"), k.w("18"),
                                                    k.w("20", 3), k.w("32"))
    tbut, t4b, tplus2, t2, tsnaps, tb1, tb2 = k.w("but"), k.w("4", 2), k.w("plus", 2), k.w("2"), k.w("snaps"), k.w("bigger"), k.w("bigger", 2)
    ton = k.w("on")
    cam = camtrack(k, [(0, P2, 0), (ton - 0.3, W23, 0.8), (tbut, P3, 0.9), (tb1 - 0.5, R18, 0.8)])
    steps = [(ton + j * (t32 - ton) / 6, 20 + 2 * j) for j in range(7)]
    keys = [(tplus, 16.0), (t20, 20.0), (ttwo - 0.3, 20.0), (ttwo - 0.05, 16.0), (t18 - 0.25, 16.0), (t18, 18.0), (t20c - 0.25, 18.0),
            (t20c, 20.0)]
    for (ta, va), (tb, vb) in zip(steps, steps[1:]):
        keys += [(ta, va), (ta + (tb - ta) * 0.7, vb)]
    keys += [(tplus2 + 0.1, 32.0), (tplus2 + 0.6, 34.0), (tsnaps, 34.0), (tsnaps + 0.12, 32.0)]
    v = track(k, keys)
    with k.cam(*cam):
        slate(k)
        strip(k, None, {16: [k.w("16")], 20: [t20, k.w("20", 2), t20c], 18: [t18], 32: [t32, k.w("32", 2), k.w("32", 3)]})
        a4 = 1 - k.p(ttwo - 0.4, 0.3)
        arc(k, 2, 16, 20, -13, TOM, 4, eo(k.p(tplus, t20 - tplus)), a4, head=9)
        plus_label(k, "+ 4", 17, t4, ttwo - 0.4)
        if a4 > 0 and k.t > tlands:
            x, y = cpt(2, 0.25, 62)
            tick(k, x, y + 4, 22, tlands)
        a2 = 1 - k.p(tbut - 0.2, 0.4)      # two at a time: the labelled steps, then on over the bare cuts
        for va, vb, t0 in [(16, 18, t18 - 0.25), (18, 20, t20c - 0.25)] + [(a_, a_ + 2, t_) for t_, a_ in steps[:-1]]:
            end = min(vb, 32 * (1 - SEAMF))
            arc(k, 2, va, end, -13, TOM, 3.5, eo(k.p(t0, 0.3)), a2, head=8)
        plus_label(k, "+ 2", 17, ttwo, tbut - 0.2)
        bracket(k, 3, 32, 36, t4b - 0.5, "4", t4b, tb1 - 0.4, lab_dr=60)
        a3 = 1 - k.p(tb1 - 0.4, 0.3)
        arc(k, 3, 32, 34, -16, TOM, 4, eo(k.p(tplus2, 0.5)), a3, head=9)
        plus_label(k, "+ 2", 34, t2, tb1 - 0.4, dr=-52)
        if k.t > tsnaps:
            arc(k, 3, 34, 32, -32, TOM, 4, eo(k.p(tsnaps, 0.3)), a3, head=9)
        am = k.span(t2 + 0.2, k.T - 0.4)      # a bare pencil mark at the midpoint, no numeral; it clears with the row
        k.line([cpt(3, fr(3, 34), -9), cpt(3, fr(3, 34), 9)], GREY, 3.5, am)
        # the same arrow on two pizzas: it lands on the smaller, and curls back on the bigger
        for tb, (i0, b0), (i1, b1), w in ((tb1, (1, 8), (2, 16), 1), (tb2, (2, 16), (3, 32), 2)):
            if tb == tb1:
                off = 1 - k.p(tb2 - 0.3, 0.3)
            else:
                off = 1.0
            arc(k, i0, b0, b0 + w, -12, CHEESE, 4, eo(k.p(tb, 0.4)), off, head=8)
            dot(k, b0 + w, off * k.p(tb + 0.4, 0.2), 5)
            curl(k, i1, b1, b1 + w, tb + 0.7, 0.6, dr=-12, color=CHEESE, a=off)
        if k.t < tb1 - 0.3:
            needle(k, v, k.p(tplus - 0.4, 0.3) * (1 - k.p(tb1 - 0.6, 0.3)))
    k.partcard("THE MATHS NAMES", k.n1 + 0.2, k.T - 0.2, over=True)


# ------------------------------------------------------------------ 19: P13

def bit_boxes(k, x, y, t0, t1=None, color=CHALK, size=50, gap=10):
    """Four bit boxes, empty, the leading one inked solid: it is fixed, and never stored."""
    a = k.span(t0, t1, 0.3)
    for j in range(4):
        p = eo(k.p(t0 + j * 0.1, 0.3))
        if p > 0:
            k.rect(x + j * (size + gap), y, size, size, color if j == 0 else None, r=6, a=a * p, stroke=color, sw=3)
    return x + size + gap, x + 4 * size + 3 * gap


W19 = (350, 365, 0.33)             # the whole strip


def s19(k):
    tsc, tnum, tfl, tpz, tex, tsl, tsig, t3, t8, tcut = (k.w("scale"), k.w("number"), k.w("floating"), k.w("pizza"),
                                                         k.w("exponent"), k.w("slices"), k.w("significant"), k.w("3"),
                                                         k.w("8"), k.w("cut"))
    cam = camtrack(k, [(0, W19, 0), (tpz - 0.3, P2, 0.8)])
    with k.cam(*cam):
        slate(k)
        slices_tick(k, 2, tsl, 0.12)
        strip(k)
        xa, xb = strip_ends()
        k.rect(xa - 70, PZ[1][1] - 560, xb - xa + 140, 1120, None, r=60, a=k.span(tsc, tpz - 0.2), stroke=TOM, sw=16)      # the whole strip
        if k.t > tpz:      # the second pizza
            k.line([polar(*PZ[2][:2], 156, d) for d in range(-68, 249, 6)], TOM, 5, 1 - k.p(tsl - 0.2, 0.3), p=eo(k.p(tpz, 0.6)))
        gl = k.p(tcut, 0.3) * (0.65 + 0.35 * math.sin((k.t - tcut) * 5))
        dot(k, 18, gl, 10)
    x0, x1 = bit_boxes(k, 96, 520, tsig - 0.5)
    ab = k.p(t3 - 0.2, 0.3)
    k.line([(x0, 580), (x0, 590), (x1, 590), (x1, 580)], CHEESE, 3, ab)
    k.num("3 stored bits", (x0 + x1) / 2, 622, 30, t3, CHEESE)
    k.num("8 cuts", 560, 645, 30, t8, CHEESE, align="l")
    arrow(k, [(590, 618), (610, 590)], CHEESE, 3, eo(k.p(t8 + 0.1, 0.3)), head=8)
    x18, y18 = scr(P2, *cpt(2, 0.125))
    k.line([(x18 + 6, y18 - 6), (x18 + 50, y18 - 92)], CHEESE, 2.5, p=eo(k.p(k.w("number", 4), 0.3)))
    k.tag("A NUMBER IT CAN STORE", x18 + 6, y18 - 112, k.w("number", 4), None, size=24, align="l")
    k.keyword("NUMBER FORMAT", tnum, tfl - 0.4)
    k.keyword("FLOATING POINT", tfl, tpz - 0.2)
    k.keyword("EXPONENT", tex, tsl - 0.2)
    k.keyword("SIGNIFICANT BITS", tsig, tcut - 0.2)


# ------------------------------------------------------------------ 20: P14

def s20(k):
    tsnap, tr, tsl, t17, t16, tr2, tit, thalf, tsum, tnext = (k.w("snap"), k.w("rounding"), k.w("sliver"), k.w("17"), k.w("16"),
                                                             k.w("rounding", 2), k.w("it"), k.w("half"), k.w("sum"), k.w("next"))
    v = track(k, [(0.3, 16.0), (tsnap - 0.1, 17.0), (tsnap + 0.25, 17.0), (tsnap + 0.37, 16.0), (tsum - 0.5, 16.0), (tsum + 0.2, 19.3),
                  (tsum + 0.7, 19.3), (tsum + 0.82, 20.0)])
    with k.cam(*P2):
        slate(k)
        strip(k, None, {16: [t16]})
        hatch(k, 2, 16, 17, k.span(tsl, tsum - 0.6, 0.5))
        pencil(k, "17", 17, t17, tsum - 0.6, dr=-40, size=22)
        if thalf - 0.3 < k.t < tsum - 0.4:      # half a slice: a bracket closes over the hatch
            c = eo(k.p(thalf - 0.3, 0.6))
            bracket(k, 2, lerp(15.6, 16, c), lerp(17.4, 17, c), thalf - 0.3, t1=tsum - 0.6, dr=-18, color=CHEESE)
        asum = 1 - k.p(k.T - 0.5, 0.3)
        afirst = asum * (1 - k.p(tnext - 0.2, 0.3))
        arc(k, 2, 16, 19.3, -13, TOM, 4, eo(k.p(tsum - 0.5, 0.7)), afirst, head=9)      # a sum lands, snaps
        if k.t > tsum + 0.7:
            arc(k, 2, 19.3, 20, -26, TOM, 3.5, eo(k.p(tsum + 0.7, 0.25)), afirst, head=7)
        arc(k, 2, 20, 22.6, -13, TOM, 4, eo(k.p(tnext, 0.7)), asum, head=9)          # the next one starts from the cut
        jit = 5 * math.sin(k.t * 38) if tsnap - 0.1 <= k.t < tsnap + 0.25 else 0.0
        needle(k, v, jit=jit)
    k.keyword("ROUNDING", tr, tsl - 0.2)
    k.keyword("ROUNDING ERROR", tr2, tit - 0.2)
    k.keyword("HALF A SLICE", thalf, tsum - 0.6)


# ------------------------------------------------------------------ 21: P15

FOUR_X = {"chalk": 165, "fan": 455, "band": 745, "solid": 1035}      # the still's order: strip, bf16, fp16, fp32
FOUR_Y, FOUR_R = 320, 105
DIM = 0.14                          # an unnamed pizza is a faint outline until its turn


def four_pizza(k, kind, a):
    x = FOUR_X[kind]
    if kind == "chalk":
        with k.layer(a):
            with clipped(k, skia.Path().addCircle(x, FOUR_Y, FOUR_R + 14)):
                k.spr("slate", x - 300, FOUR_Y - 169, 1.0, anchor="tl")
            k.spr("chalk-pizza-2", x, FOUR_Y, 1.0, anchor="c")
    else:
        inkp(k, kind, x, FOUR_Y, FOUR_R, a)


def panel(k, a=1.0):
    k.spr("pass-panel", 0, 40, 2.0, a, anchor="tl")


PANEL_CLIP = (44, 84, 1156, 596)


def paper_num(k, s, x, y, size, t0, t1=None, color=INK, align="c"):
    k.num(s, x, y, size, t0, color, t1, align)


S21_LABEL = (648 - 600, 640 - 430 - 14, 50)      # the "256" label: its offset from the big pizza's centre x, its baseline y, its size


def s21_beats(k):
    """When the pan lands, when the label 256 is fully drawn, and when the panel starts to fade."""
    t256, tand = k.w("256"), k.w("and", 2)
    return {"pan_start": t256 - 1.0, "pan_end": t256 - 1.0 + 0.8, "label_full": t256 + 0.3, "fade": tand - 0.4}


def s21(k):
    tprac, t8, tfine, tfp32, t83 = k.w("practice"), k.w("8"), k.w("fine"), k.w("fp32"), k.w("8,388,608")
    tfp16, t1024, tbf, t128 = k.w("fp16"), k.w("1,024"), k.w("bf16"), k.w("128")
    ton, t17, tfinds, t256, tand, t257, tsnaps, t256b = (k.w("on"), k.w("17"), k.w("finds"), k.w("256"), k.w("and", 2),
                                                         k.w("257"), k.w("snaps"), k.w("256", 2))
    backdrop(k, 0.9)
    a1 = 1 - k.p(ton - 0.4, 0.4)
    if a1 > 0:
        with k.layer(a1):
            for kind, t0 in (("chalk", tprac), ("solid", tfine), ("band", tfp16), ("fan", tbf)):
                four_pizza(k, kind, lerp(DIM, 1.0, k.p(t0, 0.3)))
            k.spr("scale-fine", FOUR_X["solid"], FOUR_Y - FOUR_R - 16, 0.5, eo(k.p(tfine, 0.3)))
            k.num("8", FOUR_X["chalk"], 500, 48, t8, INK)
            for kind, name, t0, num, t1 in (("solid", "fp32", tfp32, "8,388,608", t83), ("band", "fp16", tfp16, "1,024", t1024),
                                            ("fan", "bf16", tbf, "128", t128)):
                k.num(name, FOUR_X[kind], 478, 36, t0, TOM, kind="head")
                k.num(num, FOUR_X[kind], 530, 44, t1, INK)
    a2 = k.p(ton - 0.2, 0.4)
    a3 = k.p(s21_beats(k)["fade"], 0.5)
    if a2 > 0 and a3 < 1:      # the printed bf16 pass: its pizza from 16 to 32, then along to the one that starts at 256
        with k.layer(a2 * (1 - a3)):
            panel(k)
            go = eio(k.p(s21_beats(k)["pan_start"], 0.8))
            with clipped(k, skia.Path().addRect(skia.Rect.MakeLTRB(*PANEL_CLIP))):
                bay_lines(k, [150 + 900 * j - go * 900 for j in range(3)], 340, 520, 1.0, 3, (12, 10))
                if go < 1:
                    x = 600 - go * 900
                    inkp(k, "fan", x, 350, 215)
                    nx, ny = polar(x, 350, 215, 22.5)
                    k.spr("strip-needle", nx, ny, 0.9, k.p(t17 - 0.3, 0.3), rot=22.5, anchor=(20, 96))
                    paper_num(k, "17", nx + 62, ny - 62, 40, t17, color=SOFT)
                    if k.t > tfinds:
                        tick(k, nx + 92, ny - 66, 26, tfinds + 0.25)
                if go > 0:      # the pass runs on: the next bay's pizza is twice the size, its top in view
                    x = 600 + (1 - go) * 900
                    inkp(k, "fan", x, 640, 430)
                    paper_num(k, "256", x + S21_LABEL[0], S21_LABEL[1], S21_LABEL[2], t256)
    if a3 > 0:      # close on the first slice: 257 is dead centre, a tie, and snaps back to the even cut
        with k.layer(a3):
            CL.draw(k)
            u = track(k, [(t257 - 0.7, 150.0), (t257 - 0.1, 300.0), (tsnaps, 300.0), (tsnaps + 0.12, 150.0)])
            CL.line(k, 150, 300, 26, TOM, 4, eo(k.p(t257 - 0.7, 0.6)), 1 - k.p(tsnaps + 0.5, 0.3), head=10)
            x, y = CL.pt(150, 14)
            bump = 1 + 0.3 * pulse(k, t256b, 0.5)
            k.text("256", x - 78, y, 58, TOM if bump > 1.02 else INK, scale=bump)
            x, y = CL.pt(300, -40)
            paper_num(k, "257", x, y + 18, 50, t257, k.T - 0.3, SOFT)
            CL.needle(k, u, jit=4 * math.sin(k.t * 38) if t257 - 0.1 <= k.t < tsnaps else 0.0)
    k.tag("bf16", 130, 130, ton, None, size=34, color=TOM)


# ------------------------------------------------------------------ 22: P16

SHELF = (150, 440, 610)            # where the shelves start, and the two planks


def shelf(k, y, wide, t0, label):
    """A shelf of four small charts; wide: each chart takes twice the room."""
    p = eo(k.p(t0, 0.5))
    if p <= 0:
        return
    w = 96 * wide
    with clipped(k, skia.Path().addRect(skia.Rect.MakeLTRB(SHELF[0] - 10, y - 130, SHELF[0] + 4 * (w + 8) * p + 10, y + 20))):
        k.rect(SHELF[0] - 6, y, 4 * (w + 8) + 4, 10, WOOD, r=3, stroke=INK, sw=2.5)
        for i in range(4):
            k.spr("blank-chart", SHELF[0] + i * (w + 8), y - 116, 0.32, anchor="tl", sx=wide)
    k.num(label, SHELF[0] - 50, y - 36, 56, t0, TOM, kind="head")


def s22(k):
    tcells, t16, t32, twins, tbut = k.w("cells"), k.w("16"), k.w("32"), k.w("wins"), k.w("but")
    ttr, twt, tfp, tn, t2048, tround, tnoth = (k.w("training"), k.w("weights"), k.w("fp16"), k.w("nudge"), k.w("2,048"),
                                               k.w("round"), k.w("nothing"))
    backdrop(k, 0.9)
    a1 = 1 - k.p(tbut - 0.3, 0.4)
    if a1 > 0:
        with k.layer(a1):
            chain(k, 0.5, y=112, lit_i=lambda i: pulse(k, tcells + i * 0.16, 0.5))
            shelf(k, SHELF[1], 1, t16, "16")
            shelf(k, SHELF[2], 2, t32, "32")
            if k.t > twins:
                tick(k, 570, 404, 34, twins)
            sx, mv = slide_in(k, twins - 0.6, "r", 0.6)
            if k.t > twins - 0.6:
                corner(k, "space-saver-pleased", "r", dx=sx, walk_=mv)
    a2 = k.p(ttr - 0.3, 0.4)
    a3 = k.p(tn - 0.4, 0.5)
    if a2 > 0 and a3 < 1:      # one fp16 pizza, the needle resting on its first cut, nothing behind it
        with k.layer(a2 * (1 - a3)):
            panel(k)
            with clipped(k, skia.Path().addRect(skia.Rect.MakeLTRB(*PANEL_CLIP))):
                inkp(k, "band", 600, 400, 200)
            k.spr("strip-needle", 600, 200, 0.9, anchor=(20, 96))
    if a3 > 0:      # close on the first slice: the nudge reaches exactly half a slice, a tie, and rounds away
        with k.layer(a3):
            CL.draw(k)
            k.spr("pass-close-hatch", CL.x, CL.y, CL.s, k.p(tnoth - 0.3, 0.4), anchor="tl")
            u = track(k, [(t2048 - 0.7, 150.0), (t2048 - 0.1, 300.0), (tround, 300.0), (tround + 0.12, 150.0)])
            CL.line(k, 150, 300, 26, TOM, 4, eo(k.p(t2048 - 0.7, 0.6)), head=10)
            k.num("2,048 times smaller", 620, 244, 46, t2048, TOM)
            CL.needle(k, u, jit=4 * math.sin(k.t * 38) if t2048 - 0.1 <= k.t < tround else 0.0)
    if a2 > 0:
        nx = lerp(600, CL.pt(150)[0], a3)
        k.tag("WEIGHT", nx - 96, lerp(150, 262, a3), twt, None, size=30)
        k.tag("fp16", 130, 130, tfp, None, size=34, color=TOM)
    k.partcard("WHY AI CARES", 0.1, k.w("model's") + 0.3, over=True)


# ------------------------------------------------------------------ 23: P17

W23B = (750, 300, 0.95)            # the second and third bays, the formula under them


def s23(k):
    t2, te, tnext, tgap, tis, t2b, te2, tminus, tp, tplus, t1 = (k.w("2"), k.w("e"), k.w("next"), k.w("gap"), k.w("is"),
                                                                k.w("2", 2), k.w("e", 2), k.w("minus"), k.w("p"),
                                                                k.w("plus"), k.w("1"))
    tp2, tsig, tpy, tfp, t2049, t2048 = k.w("p", 2), k.w("significant"), k.w("python"), k.w("fp16"), k.w("2,049"), k.w("2,048")
    with k.cam(*W23B):
        slate(k)
        strip(k)
        bracket(k, 2, 16, 18, 0.3, "gap", tgap, lab_dr=62, color=CHEESE)
        # 2 to the power e marks the pizza's first cut; the next power of two is the next pizza's first cut
        x, y = cpt(2, 0, 8)
        k.line([(x, y), (x - 26, y - 62)], CHEESE, 2.5, p=eo(k.p(t2, 0.3)))
        k.num("2", x - 40, y - 68, 44, t2, CHEESE)
        k.num("e", x - 22, y - 90, 30, te, CHEESE)
        x3, y3 = cpt(3, 0, 10)
        arrow(k, [(x + 20, y - 96), (x3 - 150, y3 - 40), (x3 - 8, y3 - 4)], CHEESE, 3, eo(k.p(tnext, 0.7)), head=10)
    # the formula, built as spoken
    fy = 544
    k.num("gap =", 70, fy, 54, tis, CHALK, align="l")
    k.num("2", 212, fy, 58, t2b, CHALK, align="l")
    for txt, xx, t0 in (("(e", 246, te2), ("-", 292, tminus), ("p", 318, tp), ("+", 346, tplus), ("1)", 376, t1)):
        k.num(txt, xx, fy - 30, 36, t0, CHALK, align="l")
    k.num("p", 78, 612, 40, tp2, CHEESE)
    k.line([(98, 600), (116, 600)], CHEESE, 3, p=eo(k.p(tp2 + 0.2, 0.3)))
    bit_boxes(k, 126, 578, tsig - 0.5, size=40, gap=8)
    a3 = k.p(tpy - 0.3, 0.5)
    if a3 > 0:      # in Python: 2,049 is dead centre between two fp16 cuts, a tie, and goes to the even one
        with k.layer(a3):
            backdrop(k, 0.9)
            CL.draw(k)
            u = track(k, [(t2048 - 0.5, 300.0), (t2048 - 0.38, 150.0)])
            x, y = CL.pt(300, -40)
            paper_num(k, "2,049", x, y + 18, 50, t2049, k.T - 0.3, SOFT)
            x, y = CL.pt(150, 14)
            paper_num(k, "2,048", x - 104, y, 58, t2048)
            CL.needle(k, u, k.p(t2049 - 0.2, 0.25), jit=4 * math.sin(k.t * 38) if k.t < t2048 - 0.5 else 0.0)
            k.tag("fp16", 130, 130, tfp, None, size=34, color=TOM)
    k.keyword("IN PYTHON", tpy, k.n1 + 0.1)
    k.partcard("THE CATCH", k.n1 + 0.3, k.T - 0.2, over=True)


# ------------------------------------------------------------------ 24: P18

def cut_index(k, j, t0, pulses=()):
    """A cut's own number, counted from the pizza's first cut as 0, written inside the crust."""
    x, y = polar(350, 365, 82, 45 * j + 7)
    bump = max([pulse(k, t, 0.5) for t in pulses] + [0.0])
    a = k.p(t0, 0.2)
    if a > 0:
        k.text(str(j), x, y + 8, 22, CHEESE, a=a, scale=lerp(0.6, 1.0, back(k.p(t0, 0.3))) + 0.4 * bump)


def moving_pencil(k, txt, v0, v1, t0, t_go):
    """A pencilled number that falls to a cut at t_go and is gone."""
    v = lerp(v0, v1, eio(k.p(t_go, 0.5)) * 0.8)
    i, f = vloc(v)
    x, y = cpt(i, f, -40)
    k.num(txt, x, y + 8, 22, t0, GREY, t_go + 0.6)


def s24(k):
    t17, tdead, teven, t0, t16, t0b, t18, t1, tfell = (k.w("17"), k.w("dead"), k.w("even"), k.w("0"), k.w("16"), k.w("0", 2),
                                                       k.w("18"), k.w("1"), k.w("fell"))
    t19, t1b, t2, tup, t20 = k.w("19"), k.w("1", 2), k.w("2"), k.w("up"), k.w("20")
    with k.cam(*P2):
        slate(k)
        strip(k, None, {16: [t16, k.w("16", 2)], 18: [t18], 20: [t20]})
        for j in (0, 2, 4, 6):      # the even cuts, drawn heavier
            k.line([(350, 365), cpt(2, j / 8, -4)], CHALK, 6.5, k.p(teven + j * 0.05, 0.3))
        ab = k.span(tdead, tfell, 0.3)
        arc(k, 2, 17, 16.15, 9, CHEESE, 4, eo(k.p(tdead, 0.5)), ab, head=8)      # a balance of two equal arcs
        arc(k, 2, 17, 17.85, 9, CHEESE, 4, eo(k.p(tdead, 0.5)), ab, head=8)
        moving_pencil(k, "17", 17, 16, t17, tfell)
        moving_pencil(k, "19", 19, 20, t19, tup)
        cut_index(k, 0, t0, (t0b,))
        cut_index(k, 1, t1, (t1b,))
        cut_index(k, 2, t2)
    k.keyword("TIE TO EVEN", teven, t16 - 0.3)


# ------------------------------------------------------------------ 25: P19

class EdgeClose(Close):
    """The close up of the pass's end: the last bay's pizza, its crust a circle; u is a position along the crust."""

    def pt(self, u, dr=0.0):
        g = self.g
        x, y = polar(g["cx"], g["cy"], g["r"] + dr, edge_deg(u))
        return self.x + x * self.s, self.y + y * self.s

    def at(self, x, y):
        """A point of the piece, given in its own units."""
        return self.x + x * self.s, self.y + y * self.s

    def rot(self, u):
        return edge_deg(u) - 360


ED = EdgeClose(EDGE, 20, 60, 1.9, "pass-edge")
INF_AT = (1125, 300)               # the last mark of all, past the strip's end
FP16_BAYS = 5                     # the fp16 pass: five bays, its last the biggest pizza


def pass_pan(k, kind, n, q):
    """A pan right along a printed pass of n bays to its end."""
    screen_run(k, kind, n, q)


def cell_inf(k, x, y, a=1.0):
    k.spr("paper-cell", x, y, 0.6, a, anchor="tl")
    infinity(k, x + 36, y + 23, 30, INK, a, sw=3)


def s25(k):
    tfp, tlast, t504, t32, t504b, t520, tnd, tsn, t504c = (k.w("fp16"), k.w("last"), k.w("65,504"), k.w("32"), k.w("65,504", 2),
                                                          k.w("65,520"), k.w("needle"), k.w("snaps"), k.w("65,504", 3))
    t520b, tsw, tinf, tnoth = k.w("65,520", 2), k.w("swings"), k.w("infinity"), k.w("nothing")
    backdrop(k, 0.9)
    a2 = k.p(tlast - 0.6, 0.5)
    if a2 < 1:
        with k.layer(1 - a2):
            pass_pan(k, "band", FP16_BAYS, k.p(0.4, tfp))
    if a2 > 0:
        with k.layer(a2):
            ED.draw(k)
            # past the last cut the crust is tinted for half a slice; the tint stops short of the boundary line
            ED.line(k, 330, 398, 0, TOM, 24, k.p(t504b, t520 - t504b), 0.35)
            x, y = ED.at(372, 52)
            k.line([ED.pt(330, 3), (x - 74, y - 4)], INK, 2.5, k.p(t504, 0.2))        # a leader from the last cut to its number
            bump = 1 + 0.3 * max(pulse(k, t504b, 0.5), pulse(k, t504c, 0.5))
            k.text("65,504", x, y + 4, 40, TOM if bump > 1.02 else INK, a=k.p(t504, 0.2), scale=bump * lerp(0.6, 1, back(k.p(t504, 0.3))))
            ab = k.p(t32 - 0.4, 0.3)
            ED.line(k, 180, 330, -30, INK, 3, eo(k.p(t32 - 0.4, 0.4)))
            for u in (180, 330):
                k.line([ED.pt(u, -37), ED.pt(u, -23)], INK, 3, ab)
            x, y = ED.pt(255, -66)
            paper_num(k, "32", x, y + 16, 46, t32)
            k.line([ED.pt(405, -30), ED.pt(405, 40)], INK, 3.5, p=eo(k.p(t520, 0.3)), dash=None)
            x, y = ED.at(372, 100)
            k.line([ED.pt(405, 6), (x - 74, y - 4)], SOFT, 2, k.p(t520, 0.3))
            paper_num(k, "65,520", x, y, 38, t520, color=SOFT)
            # a needle set inside the tint snaps back; one set on the boundary line swings off the end
            u = track(k, [(tnd, 372.0), (tsn, 372.0), (tsn + 0.12, 330.0), (t520b - 0.3, 330.0), (t520b, 405.0)])
            sw_ = eio(k.p(tsw, 0.9))
            x, y = ED.pt(u)
            rot = ED.rot(u)
            jit = 4 * math.sin(k.t * 38) if tnd + 0.3 <= k.t < tsn else 0.0
            k.spr("strip-needle", lerp(x, INF_AT[0], sw_), lerp(y, INF_AT[1], sw_) - 70 * math.sin(math.pi * sw_), 1.0,
                  k.p(tnd - 0.2, 0.25), rot=lerp(rot, 0, sw_) + jit, anchor=(20, 96))
            infinity(k, INF_AT[0], INF_AT[1] + 26, 84, INK, p=eo(k.p(tinf, 0.6)), sw=5)
    # nothing stops the work: more cells drift in and pass on without a pause, each now carrying the sign
    j = 0
    while tnoth + j * 0.85 < k.T:
        x = -90 + (k.t - tnoth - j * 0.85) * 250
        if -90 < x < 1210:
            cell_inf(k, x, 606)
        j += 1
    k.tag("fp16", 130, 38, tfp, None, size=34, color=TOM)


# ------------------------------------------------------------------ 26: P20

A26, B26 = (280, 290, 100), (760, 390, 200)       # two bf16 pizzas, whole, in equal bays 480 wide, close: the one from 32,768 and the next


def s26(k):
    tfp, t1024, tshort, tbf, tlong, t128 = k.w("fp16"), k.w("1,024"), k.w("short"), k.w("bf16"), k.w("long"), k.w("128")
    tso, t520, ton2, t32768, t536, t256 = k.w("so"), k.w("65,520"), k.w("on", 2), k.w("32,768"), k.w("65,536"), k.w("256")
    t520b, t280, t536b, tsn, t536c, t536d, t512 = (k.w("65,520", 2), k.w("65,280"), k.w("65,536", 2), k.w("snaps"),
                                                   k.w("65,536", 3), k.w("65,536", 4), k.w("512"))
    backdrop(k, 0.9)
    a2 = k.p(ton2 - 0.3, 0.5)
    up = 1 - k.p(ton2 - 0.5, 0.3)      # the upper strip clears, and takes its 1,024 and the 128 with it
    if a2 < 1:
        with k.layer(1 - a2):
            pu = eo(k.p(tfp - 0.3, 0.5)) * up
            if pu > 0:
                with k.layer(pu):
                    paper(k, -100, 700, 190, 1.0, end_r=True)
                    pass_row(k, "band", -124, 190, 5, clip=(-100, 676))
                    infinity(k, 772, 190, 64, INK, p=eo(k.p(tshort, 0.5)), sw=4.5)
                    k.tag("fp16", 110, 86, tfp, None, size=32, color=TOM)
                    k.num("1,024", 250, 98, 40, t1024, INK)
            pl = eo(k.p(tbf - 0.3, 0.5))
            if pl > 0:
                with k.layer(pl):
                    paper(k, -100, 1300, 460, 1.0)
                    xs = pass_row(k, "fan", 60, 460, 7, clip=(-100, 1300),
                                  bump=lambda n: 0.4 * pulse(k, tlong + n * 0.08, 0.4))
                    k.tag("bf16", 110, 356, tbf, None, size=32, color=TOM)
                    k.num("128", 250, 368, 40, t128, INK, ton2 - 0.5)
                    # 65,520 lies on the pizza that ends at 65,536: the sixth of seven, its mark just before the seam
                    r6 = PASS_TOP / 2
                    x, y = polar(xs[5], 460, r6, 345)
                    k.line([polar(xs[5], 460, r6 - 6, 345), polar(xs[5], 460, r6 + 14, 345)], SOFT, 3, p=eo(k.p(t520, 0.3)))
                    paper_num(k, "65,520", x - 26, y - 34, 30, t520, color=SOFT)
    if a2 > 0:      # close on the lower strip: the end of one bf16 pizza and the start of the next
        with k.layer(a2):
            panel(k)
            (ax, ay, ar), (bx, by, br) = A26, B26
            with clipped(k, skia.Path().addRect(skia.Rect.MakeLTRB(*PANEL_CLIP))):
                inkp(k, "cut", ax, ay, ar)
                inkp(k, "cut", bx, by, br)
                bay_lines(k, [(ax + bx) / 2], 330, 520, 1.0, 3, (12, 10))
            fa = 345.0      # 65,520 is 16 below the pizza's end: drawn just before the open seam, clear of the first cut
            gone = t536d - 0.3
            x, y = polar(ax, ay, ar + 30, 6)
            paper_num(k, "32,768", x + 52, y + 4, 40, t32768, t256 - 0.1)
            bump = 1 + 0.3 * max(pulse(k, t536b, 0.5), pulse(k, t536c, 0.5), pulse(k, t536d, 0.5))
            k.text("65,536", bx - 66, by - br - 18, 40, TOM if bump > 1.02 else INK, a=k.p(t536, 0.2),
                   scale=bump * lerp(0.6, 1, back(k.p(t536, 0.3))))
            # the bracket 256 on the first pizza's last slice, then 65,280 on its last cut
            ab = k.span(t256 - 0.3, t280 - 0.1)
            k.line([polar(ax, ay, ar + 16, d) for d in range(315, 361, 3)], INK, 3, ab, p=eo(k.p(t256 - 0.3, 0.4)))
            for d in (315, 360):
                k.line([polar(ax, ay, ar + 9, d), polar(ax, ay, ar + 23, d)], INK, 3, ab)
            x, y = polar(ax, ay, ar + 54, 322)
            paper_num(k, "256", x - 6, y + 10, 46, t256, t280 - 0.1)
            x, y = polar(ax, ay, ar + 30, 315)
            paper_num(k, "65,280", x - 46, y + 2, 40, t280, gone)
            # 65,520, pencilled inside the last slice, its mark on the crust
            a5 = 1 - k.p(gone, 0.3)
            mx, my = polar(ax, ay, ar, fa)
            k.line([polar(ax, ay, ar - 9, fa), polar(ax, ay, ar + 9, fa)], SOFT, 3.5, a5)
            x, y = polar(ax, ay, ar + 80, fa)      # on the same ray as its mark and the needle, beyond the needle
            bump = 1 + 0.3 * pulse(k, t520b, 0.5)
            k.text("65,520", x, y + 8, 30, SOFT, a=a5, scale=bump)
            sn_ = eio(k.p(tsn, 0.35))      # the needle snaps up across the seam, to the nearer cut
            jit = 4 * math.sin(k.t * 38) if k.t < tsn else 0.0      # between two cuts it cannot rest, as in row 10
            k.spr("strip-needle", lerp(mx, bx, sn_), lerp(my, by - br, sn_) - 40 * math.sin(math.pi * sn_), 0.9,
                  rot=lerp(fa - 360, 0, sn_) + jit, anchor=(20, 96))
            # from 65,536 the next slice
            ac = k.p(t512 - 0.5, 0.3)
            k.line([polar(bx, by, br + 16, d) for d in range(0, 46, 3)], INK, 3, ac, p=eo(k.p(t512 - 0.5, 0.5)))
            for d in (0, 45):
                k.line([polar(bx, by, br + 9, d), polar(bx, by, br + 23, d)], INK, 3, ac)
            x, y = polar(bx, by, br + 46, 22.5)
            paper_num(k, "512", x + 8, y + 10, 46, t512)
            k.tag("bf16", 130, 130, -9.0, None, size=34, color=TOM)


# ------------------------------------------------------------------ 27: P21

BOX = (330, 150, 1.45)
CELLS27 = [(60, 104), (60, 222), (60, 340)]
TAGS27 = [(398, 322), (548, 322), (698, 322)]
BAR27 = (900, 300, 250, 36)        # one scoop, as a bar


def flip_cell(k, i, txt, t_in, t_flip):
    """A paper cell waiting face down; at t_flip it turns over and shows its number."""
    x, y = CELLS27[i]
    p = eo(k.p(t_in + i * 0.12, 0.5))
    if p <= 0:
        return
    f = k.p(t_flip - 0.15, 0.3) if t_flip is not None else 0.0
    sx = abs(math.cos(math.pi * f))
    name = "paper-cell" if f > 0.5 else "paper-cell-down"
    k.spr(name, x - (1 - p) * 300 + 66 * (1 - sx), y, 1.1, anchor="tl", sx=max(sx, 0.02))
    if txt and f >= 1:
        k.num(txt, x + 66, y + 54, 40, t_flip, INK)


def s27(k):
    tb, trow, t1, t001, t127, t127n, t0004, thalf, t0, tq = (k.w("boxes"), k.w("row"), k.w("1"), k.w("0.01"), k.w("1.27"),
                                                           k.w("127"), k.w("0.004"), k.w("half"), k.w("0"),
                                                           k.w("quantization"))
    backdrop(k, 0.9)
    bx, by, bs = BOX
    pb = eo(k.p(tb - 0.3, 0.6))
    k.spr("pizza-box", bx, by + (1 - pb) * 600, bs, anchor="tl")
    flip_cell(k, 0, "1.27", trow - 0.3, t127)
    flip_cell(k, 1, None, trow - 0.3, None)       # the middle cell stays face down
    flip_cell(k, 2, "0.004", trow - 0.3, t0004)
    lx, ly = bx + 190 * bs, by + 244 * bs + 12
    k.num("1 scoop", lx - 6, ly, 36, t1, INK, align="r")
    k.num("= 0.01", lx + 6, ly, 36, t001, INK, align="l")
    for i, (txt, t0_) in enumerate((("127", t127n), (None, None), ("0", t0))):
        if txt:
            x, y = TAGS27[i]
            pt = eo(k.p(t0_ - 0.25, 0.3))
            k.spr("box-tag", x, y - (1 - pt) * 40, 1.25, pt, anchor="tl")
            k.num(txt, x + 60, y + 58, 40, t0_, INK)
    x, y, w, h = BAR27      # under half a scoop: what the count cannot keep is hatched
    ab = k.p(thalf - 0.5, 0.3)
    k.rect(x, y, w, h, PAPERL, r=4, a=ab, stroke=INK, sw=3)
    k.rect(x, y, w * 0.4 * eo(k.p(thalf - 0.3, 0.5)), h, CHEESE, r=4, a=ab, stroke=INK, sw=3)
    k.line([(x + w / 2, y - 10), (x + w / 2, y + h + 10)], INK, 3, ab, dash=(5, 5))
    k.text("half a scoop", x + w / 2, y - 20, 30, INK, a=k.p(thalf, 0.25))
    ah = k.p(t0 + 0.3, 0.4)
    if ah > 0:
        hatch_lines(k, x, y, w * 0.4, h, ah)
    sx, mv = slide_in(k, 0.3, "r", 0.7)
    corner(k, "space-saver", "r", dx=sx, walk_=mv)
    k.keyword("QUANTIZATION", tq, None)


# ------------------------------------------------------------------ 28: P22

S28 = (510, 150, 0.55)             # the fresh copy of the strip: top left and scale
V28 = (150, 27)                    # the strip units at the window's top left: the second and third bays
B28 = 80                           # a bay of the mirrored pass, on the screen
M28 = (840, 336)                   # the mark the mirrored pizzas shrink toward


def s28(k):
    tk, tthing, tst, tcut, tbelow, tzero, tsign, tmir = (k.w("kitchen", 2), k.w("thing"), k.w("stored"), k.w("cut"),
                                                         k.w("below"), k.w("zero"), k.w("sign"), k.w("mirrors"))
    k.rect(-20, -20, 1240, 715, PAPER)
    # the kitchen picture, inside the dashed chalk outline
    po = eo(k.p(tk - 0.3, 0.9))
    k.spr("chalk-outline-dashed", 20, 170, 0.76, anchor="tl", clip=(0, 0, 600 * po, 420))
    k.spr("scale-strip", 248, 456, 1.0, eo(k.p(tk, 0.4)))
    pf = eo(k.p(tthing - 0.3, 0.5))
    if pf > 0:
        k.spr("flour-bag", 248, 260 - (1 - pf) * 300, 0.8)
    # what a number format holds: a fresh copy of the strip alone, no number on it, nothing behind the needle
    ps = eo(k.p(tst - 0.3, 0.5))
    pm = k.p(tbelow - 0.5, 0.5)
    if ps > 0 and pm < 1:
        with k.layer(ps * (1 - pm)):
            with clipped(k, skia.Path().addRect(skia.Rect.MakeXYWH(S28[0], S28[1], 1200 * S28[2], 676 * S28[2]))):
                with sub(k, S28[0] - S28[2] * V28[0], S28[1] - S28[2] * V28[1], S28[2]):
                    slate(k)
                    strip(k, nums=False)
                    needle(k, 20.0, s=1.2)
            k.num("the cut is the number", S28[0] + 600 * S28[2], S28[1] + 632 * S28[2], 64 * S28[2], tcut, CHALK)
    # below zero: a sign, and the whole pass mirrored across a mark that is not a cut
    if pm > 0:
        with k.layer(pm):
            k.spr("slate", S28[0], S28[1], 1.1, anchor="tl")
            mx, my = M28
            mir = eo(k.p(tmir, 0.8))
            for n in range(1, 5):      # equal bays each side of the mark; the mark is the divider between the first two
                k.line([(mx + n * B28, my - 80), (mx + n * B28, my + 80)], CHALK, 2, 0.6 * mir, dash=(9, 8))
                k.line([(mx - n * B28 * mir, my - 80), (mx - n * B28 * mir, my + 80)], CHALK, 2, 0.6 * mir, dash=(9, 8))
            for n, r in enumerate((4, 8, 16, 32)):
                d = (n + 0.5) * B28
                k.spr("chalk-pizza-1", mx + d, my, r / 50, anchor="c")
                k.spr("chalk-pizza-1", mx - d * mir, my, r / 50, mir, anchor="c", flip=True)
            k.line([(mx, my - 80), (mx, my + 80)], CHALK, 3)
            k.num("0", mx, my + 128, 44, tzero, CHEESE)
            k.line([(mx - 190, my - 110), (mx - 130, my - 110)], TOM, 8, p=eo(k.p(tsign, 0.3)))
    k.partcard("OUT OF THE KITCHEN", 0.1, tk - 0.2, over=True)
    k.wash(0.92 * k.p(k.T - 0.45, 0.45))


# ------------------------------------------------------------------ 29: recap

def s29(k):
    t2, t3 = k.w("rounding") - 0.45, k.w("small") - 0.55
    tcuts, tspread, tnear, tstep, tbig, tvan = k.w("cuts"), k.w("spread"), k.w("nearest"), k.w("step"), k.w("big"), k.w("vanish")
    a1 = 1 - k.p(t2, 0.4)
    a2 = k.p(t2 + 0.15, 0.4) * (1 - k.p(t3, 0.4))
    a3 = k.p(t3 + 0.15, 0.4)
    if a1 > 0:      # the three tinted slices widening
        with k.layer(a1):
            with k.cam(*W14):
                slate(k)
                for n, i in enumerate((1, 2, 3)):
                    tint(k, i, 0, 0.9 * k.p(tcuts + n * 0.3, 0.3))
                strip(k, nums=False)
                for n, i in enumerate((1, 2, 3)):
                    bracket(k, i, BASE[i], BASE[i] * 1.125, tspread + n * 0.25, size=52, lab_dr=88)
    if a2 > 0:      # the snap and the hatched sliver
        with k.layer(a2):
            with k.cam(350, 320, 1.8):
                slate(k)
                strip(k, nums=False)
                hatch(k, 2, 16, 17, k.p(tnear + 0.5, 0.4))
                v = track(k, [(t2 + 0.4, 16.0), (tnear - 0.3, 17.0), (tnear + 0.3, 17.0), (tnear + 0.42, 16.0)])
                needle(k, v, jit=5 * math.sin(k.t * 38) if tnear - 0.3 <= k.t < tnear + 0.3 else 0.0)
    if a3 > 0:      # bare arrows, no label, curling back
        with k.layer(a3):
            with k.cam(1150, 300, 1.2):
                slate(k)
                strip(k, nums=False)
                for t0 in (tstep, tbig, tvan):
                    curl(k, 3, 32, 34, t0, 0.6, dr=-16)
                needle(k, 32.0)
    band(k, "REMEMBER", eo(k.p(0.05, 0.4)))


# ------------------------------------------------------------------ 30: coming up

def end_card(k, a):
    if a <= 0:
        return
    with k.layer(a):
        k.rect(-20, -20, 1240, 715, PAPER)
        k.rect(40, 40, 1120, 595, None, r=26, stroke=INK, sw=4)
        k.text("MATH 101, episode 3", 600, 235, 50, SOFT, "head")
        k.text("Rounding", 600, 372, 150, TOM, "head")
        k.line([(400, 410), (800, 410)], INK, 5)
        k.text("Next: episode 4", 600, 480, 40, INK, "hand")


L30 = pass_bays(342, 4)            # the printed pass at its small end: four bays, the pizzas halving, the biggest at 902
Y30 = 350
TRAY_X = L30[0][0]                 # the centre of the smallest pizza's bay; the crumb tray fills the bay to its left


def rul(j):
    """Mark j of the crumb tray below the smallest pizza: 0 is the first, at the far left."""
    return tray_mark(TRAY_X, j)


def left_arrow(k, x, y, a=1.0, n=34):
    arrow(k, [(x + n / 2, y), (x - n / 2, y)], TOM, 4, 1.0, a, 9)


def s30(k):
    tmul, teach, tpast, tzero, tcount = k.w("multiplies"), k.w("each"), k.w("past"), k.w("zero"), k.w("count")
    cam = camtrack(k, [(0, (600, 337.5, 1.0), 0), (tpast - 0.6, (330, 348, 2.4), 1.1)])
    # the needle slides left with each chance: pizza to pizza, then down the tray, part of the way that is left
    # each time, snapping to a mark, until it ends on the last one
    stops = [(tmul + 0.5, L30[2][0], Y30 - L30[2][1]), (teach, L30[1][0], Y30 - L30[1][1]), (teach + 0.7, L30[0][0], Y30 - L30[0][1])]
    dt = (tzero - 0.3 - tpast) / 3
    stops += [(tpast + n * dt, rul(j), Y30) for n, j in enumerate((4, 2, 1, 0))]
    x, y = L30[3][0], Y30 - L30[3][1]
    arrows = []
    for t0, x1, y1 in stops:
        q = eio(k.p(t0, 0.3))
        over = 4 * math.sin(math.pi * k.p(t0 + 0.3, 0.12))      # it lands a little short of the cut, and snaps to it
        if k.t >= t0:
            arrows.append(((x + x1) / 2, min(y, y1) - (22 if y1 < Y30 else 46), t0))
        x, y = lerp(x, x1, q) + over, lerp(y, y1, q)
    with k.cam(*cam):
        k.rect(-20, -20, 1240, 715, PAPER)
        panel(k)
        with clipped(k, skia.Path().addRect(skia.Rect.MakeLTRB(*PANEL_CLIP))):
            for cx, r in L30:
                inkp(k, "cut", cx, Y30, r)
            bay_lines(k, [342 + PASS_BAY * j for j in range(4)], Y30, 132, 1.0, 2, (9, 8))      # the tray's divider, then the bays'
            k.spr("strip-tray", tray_span(TRAY_X)[0], Y30 - 62, 1.0, anchor="tl")
        k.spr("strip-needle", x, y, 0.42 if k.t > tpast else 0.8, k.p(tmul - 0.3, 0.3), anchor=(20, 96))
        k.num("0", rul(0) - 9, Y30 + 22, 16, tzero, TOM)
    # one small arrow per chance; on "Count the steps instead" they lift off and line up in a row, uncounted
    row = eio(k.p(tcount, 0.9))
    for n, (ax, ay, t0) in enumerate(arrows):
        sx, sy = scr(cam, ax, ay)
        left_arrow(k, lerp(sx, 330 + n * 90, row), lerp(sy, 200, row), k.p(t0, 0.25))
    sx, mv = slide_in(k, 0.1, "r", 0.9)
    corner(k, "head-chef", "r", dx=sx, walk_=mv)
    k.namecard("THE HEAD CHEF", "the brilliant superstar", 560, 250, 0.9, 1.95)
    band(k, "COMING UP IN EPISODE 4", eo(k.p(0.1, 0.4)))
    end_card(k, eio(k.p(k.n1 + 2.0, 0.6)))


# ================================================================== dispatch

SCENES = {name: f for name, f in list(globals().items()) if len(name) == 3 and name[0] == "s" and name[1:].isdigit()}


def draw(k):
    SCENES[k.id](k)
