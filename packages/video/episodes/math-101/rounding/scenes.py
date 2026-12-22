"""The 30 segments of the Rounding video, staged from flow-plan.md (in this folder) "Sequence".

One function per row of the plan, s01 to s30. Each draws a whole frame for the
time k.t inside its segment. Kit pieces only; this file adds layout, labels and
motion. The bar rule: a click on the practice scale is a bare chalk line until
its number is spoken; the number is chalked in on the word that says it and
stays for the rest of the episode (CHALKED). A pencilled number that is not a
click is written on its word and cleared at the end of its row.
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


def hatch_lines(k, x, y, w, h, a=1.0, color=INK, op=0.5):
    """Hatching over a small straight bar: what is lost. Ink on paper; the chalk bar passes CHALK."""
    with clipped(k, skia.Path().addRect(skia.Rect.MakeXYWH(x, y, w, h))):
        d = 0.0
        while d < w + h:
            k.line([(x + d, y), (x + d - h, y + h)], color, 1.8, op * a)
            d += 9


def quad(p0, c, p1, n=24):
    return [((1 - u) ** 2 * p0[0] + 2 * u * (1 - u) * c[0] + u * u * p1[0],
             (1 - u) ** 2 * p0[1] + 2 * u * (1 - u) * c[1] + u * u * p1[1]) for u in (j / n for j in range(n + 1))]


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


def kitchen(k, scale="scale-fine-bar", cup="shut", chart=True, slate=False):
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
        if scale == "scale-fine-bar":      # the fine scale reads on a ruled bar too, its needle at rest
            k.line([(SCALE_X - 18, COUNTER - 102 * 0.6), (SCALE_X - 18, COUNTER - 60 * 0.6)], TOM, 2.4)


def backdrop(k, a=0.86):
    """The kitchen, washed out, behind a close up on paper."""
    with k.cam(700, 300, 1.5):
        room(k)
        kitchen(k, scale=None)
    k.wash(a)


CORNER_L, CORNER_R, CORNER_Y = 120, 1090, 668


def corner(k, name, side, s=None, lean=0.0, dx=0.0, a=1.0, walk_=0.0, flip=False, dy=0.0):
    """A character at a bottom corner of a close up."""
    s = s or (0.58 if name.startswith(("head-chef", "order-taker")) else 0.64)
    x = (CORNER_L if side == "l" else CORNER_R) + dx
    k.who(name, x, CORNER_Y + dy, s, a, lean=lean, walk=walk_, flip=flip)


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


# ------------------------------------------------------------------ the chalk bar

# View W of the figures, kit/gen/ep3.mjs: x is linear in the value.
BAR_X0 = 88
BAR_U = 16
BAR_TOP, BAR_BOT = 400, 456
BAR_MID = 428
PLATE_AT = 62
TOP_CLICK = 60
CRUMB = list(range(8))
STRETCH = {8: list(range(8, 16)), 16: list(range(16, 32, 2)), 32: list(range(32, 64, 4))}
CLICKS = CRUMB + STRETCH[8] + STRETCH[16] + STRETCH[32]
HEAVY = (0, 8, 16, 32)
CHALKED = {0: 7, 1: 9, 2: 9, 3: 9, 7: 7, 8: 7, 9: 7, 10: 7, 15: 7, 16: 10, 18: 10, 20: 10,
           32: 12, 36: 15, 40: 15, 60: 7}

WHOLE = (620, 400, 0.92)
CRUMB16 = (280, 400, 1.7)
S16 = (472, 400, 1.85)
S32 = (820, 400, 1.35)
S1632 = (700, 400, 1.15)
S17 = (472, 440, 1.85)      # S16 lower, so the brackets below the number rows stay inside the frame


def bar_x(v):
    """The x of value v on the chalk bar: linear in the value."""
    return BAR_X0 + BAR_U * v


def bar_pt(v, y=BAR_MID):
    return bar_x(v), y


def track(k, keys):
    """A value at k.t from [(t, v), ...]: it holds each v until the next t, easing between pairs
    whose times differ; write (t0, a), (t1, b) for a move from a to b between t0 and t1."""
    v = keys[0][1]
    for (t0, v0), (t1, v1) in zip(keys, keys[1:]):
        if k.t >= t0:
            v = lerp(v0, v1, eio(clamp((k.t - t0) / max(t1 - t0, 1e-6))))
    return v


def needle(k, v, a=1.0, s=0.85, jit=0.0):
    """The needle stays upright and slides along the bar."""
    x = bar_x(v)
    k.spr("chalk-needle", x + jit, 392, s, a, rot=0, anchor=(20, 96))


def needle_ink(k, x, y, a=1.0, s=0.85, jit=0.0):
    k.spr("ink-needle", x + jit, y, s, a, rot=0, anchor=(20, 96))


def slate(k):
    k.spr("slate", -40, 70, 2.15, anchor="tl")


def bar_sprite(k, a=1.0, clip=None):
    k.spr("chalk-bar", 0, 0, 1.0, a, anchor="tl", clip=clip)


def numbers(k, now=None, pulses=None, a=1.0, size=26):
    """The numbers chalked so far. now: {click: t0} for the ones this row chalks; pulses: {click: [t, ...]}."""
    here = sn(k)
    for v, row in CHALKED.items():
        if row > here:
            continue
        t0 = now[v] if now and v in now and row == here else -9.0
        va = k.p(t0, 0.2) * a
        if va <= 0:
            continue
        bump = max([pulse(k, t, 0.5) for t in (pulses or {}).get(v, [])] + [pulse(k, t0, 0.4)])
        y = 508 if v < 16 and v % 2 else 484
        k.text(str(v), bar_x(v), y, size, CHEESE if bump > 0.05 else CHALK, "hand", a=va, scale=1 + 0.35 * bump)


def pencil(k, s, v, t0, t1=None, size=24, color=GREY, dy=-40, needle=None, dx=0.0, align="c"):
    """A pencilled number, centred on its own value; while the needle points at that value it stands 12 units beside
    the needle's line instead (left edge there), so the needle never runs through it and it never sits over another click."""
    if needle is not None and abs(needle - v) < 0.7:
        dx, align = 12.0, "l"
    k.num(s, bar_x(v) + dx, BAR_TOP + dy, size, t0, color, t1, align)


def bar(k, now=None, pulses=None, nums=True, a=1.0, clip=None, plate=True):
    """The whole practice bar on the slate."""
    bar_sprite(k, a, clip)
    if plate:
        k.text("over", 1120, 432, 22, CHALK, a=a)
    if nums:
        numbers(k, now, pulses, a)


def hatch(k, v0, v1, a=1.0):
    if a <= 0.003 or v1 <= v0:
        return
    hatch_lines(k, bar_x(v0), BAR_TOP, bar_x(v1) - bar_x(v0), BAR_BOT - BAR_TOP, a, CHALK, 0.75)    # chalk on the slate


def tint_gap(k, v0, v1, a=1.0):
    if a <= 0.003:
        return
    k.rect(bar_x(v0), BAR_TOP, bar_x(v1) - bar_x(v0), BAR_BOT - BAR_TOP, TOM, a=0.35 * a)


def glow_click(k, v, p, color=CHEESE):
    if p > 0.01:
        k.line([(bar_x(v), BAR_TOP), (bar_x(v), BAR_BOT)], color, 8, 0.75 * p)


def bracket(k, v0, v1, t0, label=None, t_label=None, t1=None, y=370, color=CHEESE, size=26):
    a = k.span(t0, t1, 0.25)
    if a <= 0:
        return
    p = eo(k.p(t0, 0.35))
    x0, x1 = bar_x(v0), bar_x(v1)
    k.line([(x0, y), (x1, y)], color, 3.0, a * p)
    k.line([(x0, y - 8), (x0, y + 8)], color, 3.0, a * p)
    k.line([(x1, y - 8), (x1, y + 8)], color, 3.0, a * p)
    if label:
        k.num(label, (x0 + x1) / 2, y - 16, size, t0 if t_label is None else t_label, color, t1)


def along(k, v0, v1, t0, dur=0.6, y=360, color=TOM, sw=4.0, a=1.0, head=9, back_=False, t1=None):
    if t1 is not None:
        a *= 1 - k.p(t1, 0.25)
    pts = [(bar_x(lerp(v0, v1, j / 12)), y) for j in range(13)]
    if back_:
        pts += [(bar_x(lerp(v1, v0, j / 12)), y - 16) for j in range(1, 13)]
    arrow(k, pts, color, sw, eo(k.p(t0, dur)), a, head)


def panel(k, a=1.0):
    k.spr("ink-panel", 0, 40, 2.0, a, anchor="tl")


PANEL_CLIP = (44, 84, 1156, 596)


def paper_num(k, s, x, y, size, t0, t1=None, color=INK, align="c"):
    k.num(s, x, y, size, t0, color, t1, align)


# ------------------------------------------------------------------ 1: title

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

FINE_PAN = (SCALE_X, COUNTER - (260 - 88) * 0.6)
FINE_DIAL = (SCALE_X, COUNTER - (260 - 178) * 0.6)


def s02(k):
    t0, tm = k.w("tonight's") + 0.3, k.w("place")
    tland = k.w("number")
    cam = camlerp(KCAM, (560, 250, 1.9), eio(k.t / k.T))
    q = eio(k.p(t0, tland - t0))
    x0, y0 = KCH.cell(0, 1)
    x, y = lerp(x0, FINE_PAN[0] - 30, q), lerp(y0, FINE_PAN[1] - 34, q) - 46 * math.sin(math.pi * q)
    with k.cam(*cam):
        room(k)
        kitchen(k)
        tau = k.t - tland
        if 0 < tau < 2.0:
            fade = 1 - clamp((tau - 1.6) / 0.4)
            dx = 12 * math.exp(-2.6 * tau) * math.cos(9 * tau)
            ytop, ybot = FINE_DIAL[1] - 20 * 0.6, FINE_DIAL[1] + 22 * 0.6
            k.line([(FINE_DIAL[0] - 18, ytop), (FINE_DIAL[0] - 18, ybot)], PAPERL, 3.4, fade)
            k.line([(FINE_DIAL[0] - 18 + dx, ytop), (FINE_DIAL[0] - 18 + dx, ybot)], TOM, 2.0, fade)
        if k.t > t0 - 0.3:
            lit = k.p(tland, 0.3)
            k.rect(x + 1, y + 1, 58, 36, CHEESE, r=5, a=0.75 * max(lit, pulse(k, t0 - 0.3, 0.6)))
            k.spr("paper-cell", x, y, 0.5, k.p(t0 - 0.3, 0.2), anchor="tl")
            k.rect(x + 4, y + 4, 52, 30, CHEESE, r=3, a=0.4 * lit)
    k.keyword("NO PLACE FOR IT?", tm, None, y=606)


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
    if k.t > tc:
        x = CHAIN_X0 + 2 * (300 * CHAIN_S + CHAIN_GAP)
        fl = 0.5 + 0.5 * math.sin((k.t - tc) * 22)
        k.rect(x + 150 * CHAIN_S, 250 + 124 * CHAIN_S, 126 * CHAIN_S, 47 * CHAIN_S, TOM, a=0.75 * fl * (1 - k.p(tc + 1.1, 0.3)))


# ------------------------------------------------------------------ 5: meet, N4

def tape(k, x0, x1, y, p, a=1.0):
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
CUP_IN = (CUP[0] + 140 * CUP[2], CUP[1] + 262 * CUP[2])
BAR_DIAL = (SCALE_X, COUNTER - (260 - 170) * 0.6)


def s06(k):
    tt, tdo, t32, tf, tg, tcu = k.w("tape"), k.w("do"), k.w("32"), k.w("fine"), k.w("goes"), k.w("cupboard")
    tst, td = k.w("stands"), k.w("bar")
    cam = camlerp(KW, (BAR_DIAL[0], BAR_DIAL[1], 3.0), eio(k.p(td - 0.5, 1.6)))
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
            k.spr("scale-fine-bar", lerp(SCALE_X, CUP_IN[0], lift), lerp(COUNTER, CUP_IN[1], lift) - 60 * math.sin(math.pi * lift), 0.6)
        if drop > 0:
            k.spr("scale-bar", SCALE_X, COUNTER - (1 - drop) * 420, 0.6)
        tape(k, sx + 36, 1010, FLOOR - 124, eo(k.p(tt - 0.3, 0.8)) * (1 - eio(k.p(tdo + 1.6, 0.5))))
        k.who("space-saver", sx, FLOOR, 0.8, walk=mv)
    hx, hy = scr(cam, sx + 20, FLOOR - 300)
    k.bubble("Do we need all 32?" if k.t >= t32 else "Do we need all", hx, hy, tdo, tf - 0.3, tail=0.2, maxw=420)
    k.keyword("A LONG BAR", k.w("long"), None, y=600)


# ------------------------------------------------------------------ 7: P2

def dial_close(k, a=1.0):
    """The dough scale's bar seen close: stretches doubling, clicks a grey blur."""
    k.rect(40, 250, 1120, 180, PAPERL, r=8, a=a, stroke=INK, sw=3)
    marks = [80 + 1040 * c for c in (0, 1 / 15, 3 / 15, 7 / 15, 1)]   # four stretches in the ratio 1, 2, 4, 8 filling the bar
    for i, x in enumerate(marks):
        k.line([(x, 270), (x, 410)], INK, 4, a)
        if i < len(marks) - 1:
            k.rect(x + 4, 286, marks[i + 1] - x - 8, 108, "#8A847A", a=0.4 * a)


def s07(k):
    tso, tch, tthree, t8, tso2 = k.w("so"), k.w("chalks"), k.w("three"), k.w("8"), k.w("so", 2)
    tn, tsl, trs = k.w("needle"), k.w("slides"), k.w("rests")
    tstart, tup = k.w("starts"), k.w("up")
    tbelow, t0, t7 = k.w("below"), k.w("0"), k.w("7")
    t60, tover = k.w("60"), k.w("over")
    now = {8: k.w("8", 3), 9: k.w("9"), 10: k.w("10"), 15: k.w("15"), 0: t0, 7: t7, 60: t60}
    a_dial = 1 - k.p(tso - 0.35, 0.5)
    if a_dial < 1:
        cam = camtrack(k, [(0, WHOLE, 0), (tthree - 0.2, WHOLE, 0.6), (tstart - 0.2, CRUMB16, 1.0),
                           (tbelow - 0.2, CRUMB16, 0.6), (t60 - 0.4, S32, 1.0)])
        chalk_p = k.p(tch, 1.4)
        with k.cam(*cam):
            slate(k)
            bar_sprite(k, clip=(0, 0, 1180 * chalk_p, 500) if chalk_p < 1 else None)
            for v in (8, 16, 32):
                glow_click(k, v, pulse(k, tthree, 0.7))
            nclick = 8 * k.p(t8, 1.2)
            for j, v in enumerate(STRETCH[8]):
                if nclick > j:
                    k.line([(bar_x(v), BAR_TOP), (bar_x(v), BAR_TOP + 28)], CHALK, 2.4, min(1.0, nclick - j))
            a8 = k.span(t8, tso2 - 0.1, 0.2)
            if a8 > 0:
                k.num("8", (bar_x(8) + bar_x(16)) / 2, 340, 28, t8, CHEESE, tso2 - 0.1)
            ride = [(tsl + j * 0.28, 8 + j) for j in range(8)]
            keys = [(tn, 8.0)]
            for (ta, va), (tb, vb) in zip(ride, ride[1:]):
                keys += [(ta, va), (ta + 0.18, vb)]
            keys += [(trs + 0.15, 15.0)]
            if k.t > tn:
                needle(k, track(k, keys), k.span(tn, tstart - 0.1, 0.25))
            if k.t > tstart:
                needle(k, track(k, [(now[9] - 0.05, 8.0), (now[9] + 0.2, 9.0), (now[10] - 0.05, 9.0),
                                    (now[10] + 0.2, 10.0), (tup, 10.0), (now[15], 15.0)]), k.p(tstart, 0.25))
            numbers(k, now, {8: [k.w("8", 3)], 60: [t60]})
            for v in CRUMB:
                glow_click(k, v, pulse(k, tbelow, 0.6))
            glow_click(k, 60, pulse(k, t60, 0.6))
            if pulse(k, tover, 0.7) > 0:
                k.rect(1080, 388, 80, 80, None, stroke=CHEESE, sw=5, a=pulse(k, tover, 0.7))
            k.num("over", 1120, 432, 22, tover, CHALK)
        sx, mv = slide_in(k, tso - 0.1, "r", 0.7)
        ox, mo = slide_out(k, tn - 0.5, "r", 0.6)
        if k.t < tn + 0.2:
            corner(k, "space-saver-chalk", "r", dx=sx + ox, walk_=max(mv, mo), flip=True)
    if a_dial > 0:
        with k.layer(a_dial):
            k.rect(-20, -20, 1240, 715, "#F3E6CC")
            dial_close(k)
    k.keyword("A RULED BAR", k.w("ruled"), k.w("too") - 0.5)
    k.keyword("TOO FINE TO SEE", k.w("too"), tso - 0.3)
    k.keyword("A PRACTICE SCALE", k.w("practice"), tthree - 0.3)


# ------------------------------------------------------------------ 8: B1

C8 = Chart(40, 150, 0.95)
MINI = (620, 150, 1.8)            # the inset on the wall: the slate seen close on the crumb clicks, scale 1.8
MINI_BOX = (620, 150, 566, 270)


def mini_pt(x, y):
    """A point of the slate (the chalk bar's units) in the frame: bar x 70 at the inset's left, bar y 428 at its middle."""
    return MINI[0] + 10 + (x - 70) * MINI[2], 250 + (y - 428) * MINI[2]


def chart_and_slate(k, ch_a=1.0, needle_v=8.0, line_p=1.0, now=None):
    backdrop(k, 0.8)
    with clipped(k, skia.Path().addRect(skia.Rect.MakeXYWH(*MINI_BOX))):
        with sub(k, MINI[0] + 10 - 70 * MINI[2], 250 - 428 * MINI[2], MINI[2]):
            slate(k)
            bar(k, now)
            needle(k, needle_v, s=0.6)
    if ch_a > 0:
        C8.draw(k, ch_a)
        if line_p > 0:
            nx, ny = mini_pt(*bar_pt(needle_v, 392))
            k.line([(C8.x + C8.w - 8, C8.cy(1)), (575, C8.cy(1)), (575, ny - 46), (nx, ny - 46), (nx, ny - 30)], SOFT, 2.5,
                   ch_a, p=line_p)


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
CN = (70, 50, 1.4)
CN_GX, CN_GY = CN[0] + (GM + GL) * CN[2], CN[1] + (GM + GH) * CN[2]
RICH_Y = CN_GY + 3 * GCH * CN[2]


def chart_corner(k, cn=CN, a=1.0, rich=1.0, label=-9.0, outline=-9.0, value=None):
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
    k.spr("paper-cell", x, y, s, a, anchor="tl")
    if txt and a > 0.5:
        k.num(txt, x + 60 * s, y + 38 * s + size * s * 0.36, size * s, t0, INK)


def s09(k):
    tcell, tset, tnd, tthrow, taway = k.w("cell"), k.w("set"), k.w("needle"), k.w("throw"), k.w("away")
    teach, tthen, truled, trich, tmoz, t17 = k.w("each"), k.w("then"), k.w("ruled"), k.w("rich"), k.w("mozzarella"), k.w("17")
    now = {1: k.w("1"), 2: k.w("2"), 3: k.w("3")}
    nv = track(k, [(tnd, 8.0), (tnd + 0.4, 1.0), (now[2], 2.0), (now[3], 3.0)])
    a_ch = 1 - k.p(tthen - 0.1, 0.5)
    chart_and_slate(k, a_ch, nv if k.t > tnd else 8.0, now=now)
    bx, by, bs = BIN
    nx, ny = mini_pt(*bar_pt(nv if k.t > tnd else 8.0, 392))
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
    for i, (txt, (r, c)) in enumerate((("1", (1, 1)), ("2", (0, 0)), ("3", (2, 2)))):
        t0 = k.w(txt)
        x0, y0 = C8.cell(r, c)
        q = eio(k.p(t0 + 0.45, 0.9))
        a = k.p(t0, 0.15) * (1 - k.p(t0 + 1.2, 0.25)) * a_ch
        mx, my = mini_pt(*bar_pt(int(txt), 392))
        if a > 0:
            cell_with(k, txt, lerp(x0 - 5, mx - 60, q), lerp(y0 - 7, my - 36, q), C8.s, a, 34, t0)
        if a_ch > 0:
            k.line([(C8.cx(c) + 16, C8.cy(r)), (C8.cx(c) + 23, C8.cy(r) + 8), (C8.cx(c) + 38, C8.cy(r) - 10)], BASIL, 5, a_ch,
                   p=eo(k.p(teach + i * 0.25, 0.3)))
    if a_ch < 1:
        with k.layer(1 - a_ch):
            chart_corner(k, CN, rich=eo(k.p(truled - 0.2, 0.6)), label=trich, outline=tmoz, value=[("17", t17, None)])
            pass            # the 17 goes to the bar in the next scene; no line to the needle that still rests on 3
    sx, mv = slide_in(k, 0.2, "r", 0.7)
    corner(k, "space-saver", "r", dx=sx, walk_=mv, s=0.56)
    k.keyword("CELL BY CELL", tcell, tthrow + 0.6, y=74)


# ------------------------------------------------------------------ 10: P4

def s10(k):
    tnext, tno, tnd, thang, tsnap = k.w("next"), k.w("no"), k.w("needle"), k.w("hangs"), k.w("snap")
    now = {16: k.w("16"), 18: k.w("18"), 20: k.w("20")}
    cam = camtrack(k, [(0, CRUMB16, 0), (tnext, S16, 1.2)])
    q = eio(k.p(0.3, tnext + 0.8 - 0.3))
    v = track(k, [(tnd, 16.0), (thang + 0.3, 17.0), (tsnap, 17.0), (tsnap + 0.12, 16.0)])
    jit = 5 * math.sin(k.t * 38) if thang + 0.3 <= k.t < tsnap else 0.0
    with k.cam(*cam):
        slate(k)
        bar(k, now, {16: [k.w("16", 2), k.w("16", 3)], 18: [k.w("18", 2)]})
        if pulse(k, tno, 0.9) > 0:
            k.rect(bar_x(16), BAR_TOP, bar_x(18) - bar_x(16), BAR_BOT - BAR_TOP, CHEESE, a=0.35 * pulse(k, tno, 0.9))
        cell_with(k, "17", lerp(40, bar_x(17) - 40, q), lerp(180, 220, q) - 40 * math.sin(math.pi * q), 0.5, 1.0, 44)
        pencil(k, "17", 17, k.w("17", 2), needle=v)
        needle(k, v, k.p(tnd - 0.2, 0.25), jit=jit)
        glow_click(k, 16, pulse(k, k.w("16", 3), 0.6))


# ------------------------------------------------------------------ 11: P5

CN11 = (980, 90, 0.95)


def s11(k):
    tnoth, tscrap, tcell, t16, tnever, tyou, twhy = (k.w("nothing"), k.w("scrap"), k.w("cell"), k.w("16"), k.w("never"),
                                                     k.w("you"), k.w("why"))
    t15, t16c, t17c = k.w("15"), k.w("16", 3), k.w("17", 2)
    cam = camtrack(k, [(0, S16, 0), (twhy - 0.3, CRUMB16, 1.0)])
    with k.cam(*cam):
        slate(k)
        bar(k, None, {15: [t15], 16: [t16, t16c]})
        hatch(k, 16, 17, k.p(tnoth, 0.5))
        pencil(k, "17", 17, -9.0, tscrap + 0.1)
        glow_click(k, 15, pulse(k, t15, 0.7))
        glow_click(k, 16, pulse(k, t16c, 0.7))
        if pulse(k, t17c, 1.0) > 0:
            k.rect(bar_x(16), BAR_TOP, bar_x(18) - bar_x(16), BAR_BOT - BAR_TOP, CHEESE, a=0.3 * pulse(k, t17c, 1.0))
        needle(k, 16)
    cx0, cy0 = scr(cam, bar_x(17), 220)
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
        corner(k, "space-saver", "l", dx=sx + ox, walk_=max(mv, mo), flip=k.t > tnever, dy=120)
    else:
        ix, mi = slide_in(k, tyou - 0.5, "l", 0.6)
        corner(k, "new-cook", "l", dx=ix, walk_=mi)
        k.spr("menu", 232 + ix, 610, 0.55, k.p(tyou - 0.5, 0.2))
    k.partcard("THE TRICK", k.n1 + 0.2, k.T - 0.2, over=True)


# ------------------------------------------------------------------ 12: P6

def s12(k):
    w8, w16, w8b, w8c, tso, w1 = k.w("8"), k.w("16"), k.w("8", 2), k.w("8", 3), k.w("so"), k.w("1")
    tnext, w16b, w32, w2 = k.w("next"), k.w("16", 2), k.w("32"), k.w("2")
    tthen, w32b, w64, w4 = k.w("then"), k.w("32", 2), k.w("64"), k.w("4")
    cam = camtrack(k, [(0, CRUMB16, 0), (tnext - 0.2, S16, 1.0), (tthen - 0.2, S32, 1.0)])
    gone = k.T - 0.45
    with k.cam(*cam):
        slate(k)
        bar(k, {32: w32}, {8: [w8], 16: [w16, w16b], 32: [w32b]})
        k.line([(bar_x(8), BAR_TOP - 10), (bar_x(16), BAR_TOP - 10)], TOM, 4, 1 - k.p(tnext - 0.3, 0.4),
               p=k.p(k.w("follow"), w16 - k.w("follow") + 0.2))
        glow_click(k, 8, pulse(k, w8, 0.6))
        glow_click(k, 16, pulse(k, w16, 0.6))
        ntick = 8 * k.p(w8c, 0.8)
        for j, v in enumerate(STRETCH[8]):
            glow_click(k, v, 0.7 * pulse(k, w8c + j * 0.08, 0.25) if ntick > j else 0)
        a8 = k.span(w8c, tso - 0.1, 0.2)
        if a8 > 0:
            k.num("8", (bar_x(8) + bar_x(16)) / 2, 340, 26, w8c, CHEESE, tso - 0.1)
        tint_gap(k, 8, 9, 0.9 * k.span(k.w("gap"), None))
        bracket(k, 8, 9, k.w("gap"), "1", w1)
        tint_gap(k, 16, 18, 0.9 * k.span(k.w("gap", 2), None))
        bracket(k, 16, 18, k.w("gap", 2), "2", w2)
        glow_click(k, 32, pulse(k, w32b, 0.6))
        k.line([(bar_x(32), BAR_TOP - 10), (bar_x(62), BAR_TOP - 10)], TOM, 4, p=k.p(tthen, 0.8))
        an = k.span(w64 - 0.1, gone)
        if an > 0:
            k.num("64", 1120, 360, 24, w64, GREY, gone)
        tint_gap(k, 32, 36, 0.9 * k.span(k.w("gaps"), None))
        bracket(k, 32, 36, k.w("gaps"), "4", w4)


# ------------------------------------------------------------------ 13: P7

GAP_X = (220, 500, 860)


def s13(k):
    tsame, twide, tfar, t17 = k.w("same"), k.w("wider"), k.w("far"), k.w("17")
    lift = eio(k.p(tsame + 0.1, 1.3))
    a_sl = 1 - k.p(t17 - 0.8, 0.5)
    if a_sl > 0:
        with k.layer(a_sl):
            with k.cam(*WHOLE):
                slate(k)
                if lift < 1:
                    bar(k, nums=False)
                    tint_gap(k, 8, 9, 0.9)
                    tint_gap(k, 16, 18, 0.9)
                    tint_gap(k, 32, 36, 0.9)
            if lift > 0:
                for i, (v0, v1, w) in enumerate(((8, 9, 1), (16, 18, 2), (32, 36, 4))):
                    x = GAP_X[i]
                    ww = 70 * w
                    k.rect(x, 360, ww, 56, None, stroke=CHALK, sw=3, a=lift)
                    k.line([(x, 360), (x, 416)], CHALK, 3, lift)
                    k.line([(x + ww, 360), (x + ww, 416)], CHALK, 3, lift)
                    tint_gap_screen = True
                    k.rect(x, 360, ww, 56, TOM, a=0.3 * lift)
    if a_sl < 1:
        with k.layer(1 - a_sl):
            with k.cam(*S16):
                slate(k)
                bar(k)
                tint_gap(k, 16, 18, 0.8 * k.p(t17 + 0.5, 0.4))
                pencil(k, "17", 17, t17, k.T - 0.3)
    k.keyword("SAME CLICKS, WIDER GAPS", twide, k.w("that") - 0.1)
    k.keyword("FAR APART", tfar, t17 - 0.9)


# ------------------------------------------------------------------ 14: P8

def s14(k):
    t10, ttwo, ttimes, t2, t20, ttwo2, tdbl, t40 = (k.w("10"), k.w("two"), k.w("times"), k.w("2"), k.w("20"),
                                                    k.w("two", 2), k.w("doubles"), k.w("40"))
    with k.cam(*WHOLE):
        slate(k)
        bar(k, {10: t10, 20: t20}, {10: [t10], 20: [t20]})
        arrow(k, quad((bar_x(10), 340), ((bar_x(10) + bar_x(20)) / 2, 250), (bar_x(20), 340)), CHEESE, 7, eo(k.p(t20 - 0.1, 0.6)))
        arrow(k, quad((bar_x(20), 340), ((bar_x(20) + bar_x(40)) / 2, 230), (bar_x(40), 340)), CHEESE, 7, eo(k.p(tdbl, 0.8)))
        glow_click(k, 40, k.p(tdbl + 0.7, 0.3) * (0.6 + 0.4 * math.sin((k.t - tdbl) * 5)))
        needle(k, track(k, [(ttwo - 0.1, 8.0), (ttwo + 0.2, 9.0), (ttwo + 0.5, 10.0), (ttwo2 - 0.2, 10.0), (ttwo2 + 0.4, 20.0)]),
               k.p(ttwo - 0.5, 0.3), s=1.1)
        k.num("40", bar_x(40), 250, 70, t40, CHEESE, k.T - 0.3)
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

def s15(k):
    teach, tdbl, ttimes, tend, tdouble, tswing, tover = (k.w("each"), k.w("doubled"), k.w("times"), k.w("ends"),
                                                         k.w("double"), k.w("goes"), k.w("over"))
    ws = {v: k.w(str(v)) for v in (8, 9, 10, 16, 18, 20, 32, 36, 40)}
    with k.cam(*WHOLE):
        slate(k)
        bar(k, {40: 0.75, 36: ws[36]}, {v: [t] for v, t in ws.items()})
        g = eio(k.p(teach, tdbl - teach))
        if 0 < g < 1:
            x0, x1 = bar_x(8), bar_x(16)
            w = (x1 - x0) * lerp(1, 2, g)
            k.rect(lerp(x0, bar_x(16), g), BAR_TOP, w, BAR_BOT - BAR_TOP, None, stroke=CHEESE, sw=3, a=0.55)
        needle(k, track(k, [(0.15, 20.0), (0.75, 40.0), (ttimes - 0.2, 40.0), (ttimes + 0.2, 10.0),
                            (ttimes + 0.7, 20.0), (ttimes + 1.2, 40.0), (tdouble, 40.0), (tswing + 0.6, 64.0)]), s=1.1)
        if k.t > tend:
            arrow(k, [(bar_x(40), 340), (bar_x(62), 340), (1120, 340)], TOM, 4, eo(k.p(tdouble, 0.8)), head=10)
        if pulse(k, tover, 0.7) > 0:
            k.rect(1080, 388, 80, 80, None, stroke=CHEESE, sw=5, a=pulse(k, tover, 0.7))
    k.keyword("SAME CLICK, NEXT STRETCH", k.w("same"), teach - 0.2)
    k.keyword("THE BAR ENDS", tend, None)


# ------------------------------------------------------------------ 16: P10

def s16(k):
    tone, t1, t2, t3, ton, t16 = k.w("one"), k.w("1"), k.w("2"), k.w("3"), k.w("on", 2), k.w("16")
    tplus, t1b, t17, tsnap = k.w("plus"), k.w("1", 2), k.w("17"), k.w("snap")
    with k.cam(*CRUMB16):
        slate(k)
        bar(k, {1: t1, 2: t2, 3: t3}, {16: [t16, k.w("16", 2), k.w("16", 3)]})
        v = track(k, [(t1, 0.0), (t1 + 0.25, 1.0), (t2, 1.0), (t2 + 0.25, 2.0), (t3, 2.0), (t3 + 0.25, 3.0),
                      (ton, 3.0), (t16, 16.0), (tplus + 0.2, 16.0), (tplus + 0.7, 17.0), (tsnap, 17.0), (tsnap + 0.12, 16.0)])
        for c in range(0, 17):
            if k.t > t1 and (v >= c or k.t > t16):
                k.rect(bar_x(c) - 4, BAR_TOP - 10, 8, 8, CHEESE, r=4, a=0.9)
        along(k, 16, 17, tplus, 0.5, t1=tsnap + 0.6)
        k.num("+ 1", bar_x(17) - 14, 330, 26, t1b, TOM, tsnap + 0.6, align="r")      # left of the needle's stem
        along(k, 0, 1, tone, 0.4, t1=t1 - 0.05)
        k.num("+ 1", bar_x(0.5), 330, 26, tone, TOM, t1 - 0.05)
        pencil(k, "17", 17, t17, k.T - 0.3, needle=v)
        if k.t > tsnap:
            along(k, 17, 16, tsnap, 0.3, y=344, t1=tsnap + 0.6)
        jit = 5 * math.sin(k.t * 38) if tplus + 0.7 <= k.t < tsnap else 0.0
        needle(k, v, k.p(0.2, 0.25), jit=jit)
    sx, mv = slide_in(k, 0.1, "r", 0.9)
    corner(k, "maitre-d", "r", dx=sx, walk_=mv, dy=60)
    k.namecard("THE MAITRE D'", "wants the job done", 560, 250, 0.9, 1.95)
    k.keyword("A RUNNING TOTAL", k.w("running"), tone - 0.2)


# ------------------------------------------------------------------ 17: P11

def s17(k):
    tplus, t1, tsnap, tth, ton, t2, t1b = k.w("plus"), k.w("1"), k.w("snap"), k.w("thousand"), k.w("only"), k.w("2"), k.w("1", 2)
    cam = camtrack(k, [(0, CRUMB16, 0), (0.2, S17, 1.0)])
    with k.cam(*cam):
        slate(k)
        bar(k, None, {16: [k.w("16", n) for n in range(1, 7)]})
        along(k, 16, 17, tplus, tsnap - tplus + 0.35, back_=True, t1=tsnap + 0.6)
        k.num("+ 1", bar_x(17), 330, 26, t1, TOM, tsnap + 0.6)
        t0 = tsnap + 0.8
        while t0 < tth - 0.2:
            along(k, 16, 17, t0, 0.45, back_=True, t1=t0 + 0.5)
            t0 += 0.6
        t0 = tth
        while t0 < k.w("still") - 0.5:
            along(k, 16, 17, t0, 0.14, a=0.6, back_=True, t1=t0 + 0.12)
            t0 += 0.11
        bracket(k, 16, 18, t2 - 0.5, "2", t2, y=540)
        bracket(k, 16, 17, t1b - 0.4, "1", t1b, y=585)
        needle(k, 16, jit=3 * math.sin(k.t * 30) if tth < k.t < k.w("still") - 0.5 else 0.0)
    k.tag("1,000 POINTS", 850, 190, tth, k.w("still") - 0.3, size=34)
    sx, mv = slide_in(k, 0.2, "r", 0.7)
    corner(k, "maitre-d-alarmed", "r", dx=sx, walk_=mv)


# ------------------------------------------------------------------ 18: P12

def s18(k):
    tplus, t4, t20, tlands, ttwo, t18, t20c, t32 = (k.w("plus"), k.w("4"), k.w("20"), k.w("lands"), k.w("two"), k.w("18"),
                                                    k.w("20", 3), k.w("32"))
    tbut, t4b, tplus2, t2, tsnaps, tb1, tb2 = k.w("but"), k.w("4", 2), k.w("plus", 2), k.w("2"), k.w("snaps"), k.w("bigger"), k.w("bigger", 2)
    ton = k.w("on")
    cam = camtrack(k, [(0, S16, 0), (ton - 0.3, S1632, 0.8), (tbut, S32, 0.9), (tb1 - 0.5, WHOLE, 0.8)])
    v = track(k, [(tplus, 16.0), (t20, 20.0), (ttwo - 0.3, 20.0), (ttwo - 0.05, 16.0), (t18, 18.0), (t20c, 20.0),
                  (t32, 32.0), (tplus2 + 0.1, 32.0), (tplus2 + 0.6, 34.0), (tsnaps, 34.0), (tsnaps + 0.12, 32.0)])
    with k.cam(*cam):
        slate(k)
        bar(k, None, {16: [k.w("16")], 20: [t20, k.w("20", 2), t20c], 18: [t18], 32: [t32, k.w("32", 2), k.w("32", 3)]})
        a4 = 1 - k.p(ttwo - 0.4, 0.3)
        along(k, 16, 20, tplus, t20 - tplus, a=a4)
        k.num("+ 4", bar_x(18), 330, 26, t4, TOM, ttwo - 0.4)
        if a4 > 0 and k.t > tlands:
            tick(k, bar_x(20) + 10, 340, 22, tlands)
        a2 = 1 - k.p(tbut - 0.2, 0.4)
        for va, vb, t0 in ((16, 18, t18 - 0.25), (18, 20, t20c - 0.25), (20, 22, ton), (22, 24, ton + 0.2),
                           (24, 26, ton + 0.4), (26, 28, ton + 0.6), (28, 30, ton + 0.8), (30, 32, t32 - 0.2)):
            along(k, va, vb, t0, 0.3, a=a2, sw=3.5, head=8)
        k.num("+ 2", bar_x(17), 330, 26, ttwo, TOM, tbut - 0.2)
        bracket(k, 32, 36, t4b - 0.5, "4", t4b, tb1 - 0.4)
        a3 = 1 - k.p(tb1 - 0.4, 0.3)
        along(k, 32, 34, tplus2, 0.5, a=a3)
        k.num("+ 2", bar_x(34), 330, 26, t2, TOM, tb1 - 0.4)
        if k.t > tsnaps:
            along(k, 34, 32, tsnaps, 0.3, y=344, a=a3)
        am = k.span(t2 + 0.2, k.T - 0.4)
        k.line([(bar_x(34), BAR_TOP - 9), (bar_x(34), BAR_TOP + 9)], GREY, 3.5, am)
        for tb, (b0, w), (b1,) in ((tb1, (8, 1), (16,)), (tb2, (16, 2), (32,))):
            off = 1 - k.p(tb2 - 0.3, 0.3) if tb == tb1 else 1.0
            along(k, b0, b0 + w, tb, 0.4, color=CHEESE, a=off, head=8)
            along(k, b1, b1 + w, tb + 0.7, 0.6, color=CHEESE, a=off, back_=True)
        if k.t < tb1 - 0.3:
            needle(k, v, k.p(tplus - 0.4, 0.3) * (1 - k.p(tb1 - 0.6, 0.3)))
    k.partcard("THE MATHS NAMES", k.n1 + 0.2, k.T - 0.2, over=True)


# ------------------------------------------------------------------ 19: P13

def bit_boxes(k, x, y, t0, t1=None, color=CHALK, size=50, gap=10):
    a = k.span(t0, t1, 0.3)
    for j in range(4):
        p = eo(k.p(t0 + j * 0.1, 0.3))
        if p > 0:
            k.rect(x + j * (size + gap), y, size, size, color if j == 0 else None, r=6, a=a * p, stroke=color, sw=3)
    return x + size + gap, x + 4 * size + 3 * gap


def s19(k):
    tsc, tnum, tfl, tst, tex, tcl, tsig, t3, t8, tclick = (k.w("scale"), k.w("number"), k.w("floating"), k.w("stretch"),
                                                           k.w("exponent"), k.w("clicks"), k.w("significant"), k.w("3"),
                                                           k.w("8"), k.w("click"))
    cam = camtrack(k, [(0, WHOLE, 0), (tst - 0.3, S16, 0.8)])
    with k.cam(*cam):
        slate(k)
        bar(k)
        k.rect(70, 250, 1110, 280, None, r=20, a=k.span(tsc, tst - 0.2), stroke=TOM, sw=8)
        if k.t > tst:
            k.rect(bar_x(16) - 8, BAR_TOP - 20, bar_x(32) - bar_x(16) + 16, BAR_BOT - BAR_TOP + 28, None,
                   stroke=TOM, sw=5, a=1 - k.p(tcl - 0.2, 0.3))
        for j, v in enumerate(STRETCH[16]):
            glow_click(k, v, pulse(k, tcl + j * 0.08, 0.25))
        glow_click(k, 18, k.p(tclick, 0.3) * (0.65 + 0.35 * math.sin((k.t - tclick) * 5)))
    x0, x1 = bit_boxes(k, 430, 548, tsig - 0.5)
    ab = k.p(t3 - 0.2, 0.3)
    k.line([(x0, 608), (x0, 618), (x1, 618), (x1, 608)], CHEESE, 3, ab)
    k.num("3 stored bits", (x0 + x1) / 2, 648, 30, t3, CHEESE)
    k.num("8 clicks", 760, 648, 30, t8, CHEESE, align="l")
    k.keyword("NUMBER FORMAT", tnum, tfl - 0.4)
    k.keyword("FLOATING POINT", tfl, tst - 0.2)
    k.keyword("EXPONENT", tex, tcl - 0.2)
    k.keyword("SIGNIFICANT BITS", tsig, tclick - 0.2)
    k.tag("A NUMBER IT CAN STORE", 700, 200, k.w("store"), None, size=24)


# ------------------------------------------------------------------ 20: P14

def s20(k):
    tsnap, tr, tpiece, t17, t16, tr2, thalf, tsum, tnext = (k.w("snap"), k.w("rounding"), k.w("piece"), k.w("17"), k.w("16"),
                                                            k.w("rounding", 2), k.w("half"), k.w("sum"), k.w("next"))
    v = track(k, [(0.3, 16.0), (tsnap - 0.1, 17.0), (tsnap + 0.25, 17.0), (tsnap + 0.37, 16.0), (tsum - 0.5, 16.0),
                  (tsum + 0.2, 19.3), (tsum + 0.7, 19.3), (tsum + 0.82, 20.0)])
    with k.cam(*S16):
        slate(k)
        bar(k, None, {16: [t16]})
        hatch(k, 16, 17, k.span(tpiece, tsum - 0.6, 0.5))
        pencil(k, "17", 17, t17, tsum - 0.6, needle=v)
        if thalf - 0.3 < k.t < tsum - 0.4:
            bracket(k, 16, 17, thalf - 0.3, t1=tsum - 0.6, y=370)
        asum = 1 - k.p(k.T - 0.5, 0.3)
        afirst = asum * (1 - k.p(tnext - 0.2, 0.3))
        along(k, 16, 19.3, tsum - 0.5, 0.7, a=afirst)
        along(k, 20, 22.6, tnext, 0.7, a=asum)
        jit = 5 * math.sin(k.t * 38) if tsnap - 0.1 <= k.t < tsnap + 0.25 else 0.0
        needle(k, v, jit=jit)
    k.keyword("ROUNDING", tr, tpiece - 0.2)
    k.keyword("ROUNDING ERROR", tr2, thalf - 0.2)
    k.keyword("HALF A GAP", thalf, tsum - 0.6)


# ------------------------------------------------------------------ 21: P15

FOUR = [("eight", 180, "practice"), ("solid", 180, "fp32"), ("grey", 180, "fp16"), ("lines", 180, "bf16")]
DIM = 0.14


def s21_x(v):
    """The x of value v in the close view at 256 of the bf16 bar: 200 px a unit, so the gap of 1 is 200 px and the gap of 2 is 400 px."""
    return 660 + (v - 256) * 200.0


def s21(k):
    tprac, t8, tfine, tfp32, t83 = k.w("practice"), k.w("8"), k.w("fine"), k.w("fp32"), k.w("8,388,608")
    tfp16, t1024, tbf, t128 = k.w("fp16"), k.w("1,024"), k.w("bf16"), k.w("128")
    ton, t17, tfinds, t256, t257, tsnaps, t256b = (k.w("on"), k.w("17"), k.w("finds"), k.w("256"),
                                                   k.w("257"), k.w("snaps"), k.w("256", 2))
    backdrop(k, 0.9)
    a1 = 1 - k.p(ton - 0.4, 0.4)
    if a1 > 0:
        with k.layer(a1):
            rows = [("eight", 130, tprac, "8", t8, "practice"), ("lines", 250, tbf, "128", t128, "bf16"),
                    ("grey", 370, tfp16, "1,024", t1024, "fp16"), ("solid", 490, tfine, "8,388,608", t83, "fp32")]
            for kind, y, t0, num, t1, lab in rows:
                a = lerp(DIM, 1.0, k.p(t0, 0.3))
                k.spr(f"ink-bar-run-{kind}", 300, y, 1.0, a, anchor="tl")
                k.num(num, 1040, y + 55, 34, t1, INK)
                k.num(lab, 90, y + 55, 28, t0, TOM, kind="head", align="l")
            k.spr("scale-fine-bar", 200, 560, 0.35, eo(k.p(tfine, 0.3)))
    a2 = k.p(ton - 0.2, 0.4)
    if a2 > 0:
        with k.layer(a2):
            panel(k)
            go = eio(k.p(t256 - 1.0, 0.8))
            if go < 1:
                with k.layer(1 - go):
                    with clipped(k, skia.Path().addRect(skia.Rect.MakeLTRB(*PANEL_CLIP))):
                        # the stretch from 16 to 32: 128 clicks, 840 px long from x 236; 17 is click 8 of 128 (a gap of 1/8), a sixteenth along
                        k.spr("ink-bar-run-lines", 180, 280, 1.4, anchor="tl")
                        x17 = 180 + 56 + 840 / 16
                        needle_ink(k, x17, 360, k.p(t17 - 0.3, 0.3))
                        paper_num(k, "17", x17 + 30, 250, 40, t17, color=SOFT)
                        if k.t > tfinds:
                            tick(k, x17 + 70, 250, 26, tfinds + 0.25)
            if go > 0:
                with k.layer(go):
                    with clipped(k, skia.Path().addRect(skia.Rect.MakeLTRB(*PANEL_CLIP))):
                        # close view at 256: a gap of 1 to its left, a gap of 2 to its right, drawn to one scale
                        k.rect(60, 280, 1080, 70, None, stroke=INK, sw=3)
                        for v, sw in ((253, 3), (254, 3), (255, 3), (256, 6), (258, 3)):
                            k.line([(s21_x(v), 280), (s21_x(v), 350)], INK, sw)
                        bump = 1 + 0.3 * pulse(k, t256b, 0.5)
                        k.text("256", s21_x(256), 395, 40, TOM if bump > 1.02 else INK, a=k.p(t256, 0.25), scale=bump)
                        ink_h(k, s21_x(255), s21_x(256), 440, t256, None, "1", 34)
                        ink_h(k, s21_x(256), s21_x(258), 440, t256 + 0.3, None, "2", 34)
                        if k.t > t257 - 0.2:
                            paper_num(k, "257", s21_x(257), 240, 42, t257, k.T - 0.3, SOFT)
                            u = track(k, [(t257 - 0.1, 1.0), (tsnaps, 1.0), (tsnaps + 0.12, 0.0)])
                            needle_ink(k, lerp(s21_x(256), s21_x(257), u), 330,
                                       jit=4 * math.sin(k.t * 38) if t257 - 0.1 <= k.t < tsnaps else 0.0)
                        else:
                            needle_ink(k, s21_x(256), 330, k.p(t256, 0.3))
    k.tag("bf16", 130, 130, ton, None, size=34, color=TOM)


# ------------------------------------------------------------------ 22: P16

SHELF = (150, 440, 610)


def shelf(k, y, wide, t0, label):
    p = eo(k.p(t0, 0.5))
    if p <= 0:
        return
    w = 96 * wide
    with clipped(k, skia.Path().addRect(skia.Rect.MakeLTRB(SHELF[0] - 10, y - 130, SHELF[0] + 4 * (w + 8) * p + 10, y + 20))):
        k.rect(SHELF[0] - 6, y, 4 * (w + 8) + 4, 10, WOOD, r=3, stroke=INK, sw=2.5)
        for i in range(4):
            k.spr("blank-chart", SHELF[0] + i * (w + 8), y - 116, 0.32, anchor="tl", sx=wide)
    k.num(label, SHELF[0] - 50, y - 36, 56, t0, TOM, kind="head")


GAP_A, GAP_B = 380.0, 780.0       # two neighbouring clicks of the fp16 bar seen close: a gap is 400 px, half a gap 200 px


def gap_close(k, y=300, a=1.0):
    """Two neighbouring clicks of a stretch, drawn big enough to show a whole gap, the half gap at its middle."""
    k.rect(240, y, 640, 70, None, stroke=INK, sw=3, a=a)
    for x in (GAP_A, GAP_B):
        k.line([(x, y), (x, y + 70)], INK, 4.5, a)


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
    if a2 > 0:
        with k.layer(a2):
            panel(k)
            gap_close(k)
            x0 = GAP_A
            k.tag("WEIGHT", x0, 200, twt, None, size=30)
            nx = x0
            if k.t > tn:
                half = (GAP_B - GAP_A) / 2
                arrow(k, [(x0, 270), (x0 + half, 270)], TOM, 4, eo(k.p(tn, 0.6)), head=10)
                k.num("2,048 times smaller", 700, 244, 40, t2048, TOM)
                hatch_lines(k, x0, 300, half, 70, k.p(tnoth - 0.3, 0.4))
                u = track(k, [(t2048 - 0.1, 1.0), (tround, 1.0), (tround + 0.12, 0.0)])
                nx = lerp(x0, x0 + half, u)
            needle_ink(k, nx, 340)
    k.tag("fp16", 130, 130, tfp, None, size=34, color=TOM)
    k.partcard("WHY AI CARES", 0.1, k.w("model's") + 0.3, over=True)


# ------------------------------------------------------------------ 23: P17

def s23(k):
    t2, te, tnext, tgap, tis, t2b, te2, tminus, tp, tplus, t1 = (k.w("2"), k.w("e"), k.w("next"), k.w("gap"), k.w("is"),
                                                                k.w("2", 2), k.w("e", 2), k.w("minus"), k.w("p"),
                                                                k.w("plus"), k.w("1"))
    tp2, tsig, tpy, tfp, t2049, t2048 = k.w("p", 2), k.w("significant"), k.w("python"), k.w("fp16"), k.w("2,049"), k.w("2,048")
    with k.cam(*S1632):
        slate(k)
        bar(k)
        bracket(k, 16, 18, 0.3, "gap", tgap, y=350)
        k.num("2", bar_x(16) - 36, 300, 44, t2, CHEESE)
        k.num("e", bar_x(16) - 16, 278, 30, te, CHEESE)
        k.line([(bar_x(16) - 22, 318), (bar_x(16), BAR_TOP - 6)], CHEESE, 3, k.p(te, 0.3))     # ties the label to the heavy mark at 16
        arrow(k, [(bar_x(16) + 20, 296), (bar_x(32) - 40, 296), (bar_x(32), 380)], CHEESE, 3, eo(k.p(tnext, 0.7)), head=10)
    fy = 544
    k.num("gap =", 70, fy, 54, tis, CHALK, align="l")
    k.num("2", 212, fy, 58, t2b, CHALK, align="l")
    for txt, xx, t0 in (("(e", 246, te2), ("-", 292, tminus), ("p", 318, tp), ("+", 346, tplus), ("1)", 376, t1)):
        k.num(txt, xx, fy - 30, 36, t0, CHALK, align="l")
    k.num("p", 78, 612, 40, tp2, CHEESE)
    bit_boxes(k, 126, 578, tsig - 0.5, size=40, gap=8)
    a3 = k.p(tpy - 0.3, 0.5)
    if a3 > 0:
        with k.layer(a3):
            backdrop(k, 0.9)
            panel(k)
            gap_close(k)
            x0 = GAP_A
            half = (GAP_B - GAP_A) / 2
            paper_num(k, "2,049", x0 + half + 24, 270, 44, t2049, t2048 - 0.05, SOFT)
            paper_num(k, "2,048", x0, 270, 50, t2048)
            needle_ink(k, lerp(x0 + half, x0, eio(k.p(t2048 - 0.4, 0.3))), 340, k.p(t2049 - 0.2, 0.25))
            k.tag("fp16", 130, 130, tfp, None, size=34, color=TOM)
    k.keyword("IN PYTHON", tpy, k.n1 + 0.1)
    k.partcard("THE CATCH", k.n1 + 0.3, k.T - 0.2, over=True)


# ------------------------------------------------------------------ 24: P18

def s24(k):
    t17, tdead, teven, t0, t16, t0b, t18, t1, tfell = (k.w("17"), k.w("dead"), k.w("even"), k.w("0"), k.w("16"), k.w("0", 2),
                                                       k.w("18"), k.w("1"), k.w("fell"))
    t19, t1b, t2, tup, t20 = k.w("19"), k.w("1", 2), k.w("2"), k.w("up"), k.w("20")
    tbottom, thalf, tzero = k.w("bottom"), k.w("half"), k.w("0", 4)
    a_c = 1 - k.p(tbottom - 0.2, 0.4)
    if a_c > 0:
        with k.layer(a_c), k.cam(*S16):
            slate(k)
            bar(k, None, {16: [t16, k.w("16", 2)], 18: [t18], 20: [t20]})
            for j, v in enumerate(STRETCH[16]):
                # the click's number sits to the right of its line and under the short ruled marks, so no line runs over it
                if j == 0:
                    k.num("0", bar_x(v) + 14, 448, 20, t0, CHEESE)
                elif j == 1:
                    k.num("1", bar_x(v) + 14, 448, 20, t1, CHEESE)
                elif j == 2:
                    k.num("2", bar_x(v) + 14, 448, 20, t2, CHEESE)
                if j % 2 == 0:
                    k.line([(bar_x(v), BAR_TOP), (bar_x(v), BAR_TOP + 36)], CHALK, 4.0, k.p(teven + j * 0.05, 0.3))
            nv = track(k, [(tfell, 17.0), (tfell + 0.4, 16.0), (t19, 16.0), (tup, 19.0), (tup + 0.4, 20.0)])
            pencil(k, "17", lerp(17, 16, eio(k.p(tfell, 0.5)) * 0.8), t17, tfell + 0.6, needle=nv)
            pencil(k, "19", lerp(19, 20, eio(k.p(tup, 0.5)) * 0.8), t19, tup + 0.6, needle=nv)
            needle(k, nv)
    if a_c < 1:
        with k.layer(1 - a_c), k.cam(*CRUMB16):
            slate(k)
            bar(k, {0: tzero})
            pencil(k, "1/2", 0.5, thalf, tzero + 0.5)
            needle(k, track(k, [(0.0, 1.0), (thalf - 0.1, 1.0), (thalf + 0.2, 0.5), (tzero, 0.5), (tzero + 0.3, 0.0)]))
            glow_click(k, 0, pulse(k, tzero, 0.6))
    k.keyword("TIE TO EVEN", teven, t16 - 0.3)


# ------------------------------------------------------------------ 25: P19

def cell_inf(k, x, y, a=1.0):
    k.spr("paper-cell", x, y, 0.6, a, anchor="tl")
    infinity(k, x + 36, y + 23, 30, INK, a, sw=3)


def s25(k):
    t60, t62, tclick0, tsw, tover, tover2 = k.w("60"), k.w("62"), k.w("does"), k.w("goes"), k.w("over"), k.w("over", 2)
    tfp, t504, t32, t520, tsn, t520b, tinf, tnoth = (k.w("fp16"), k.w("65,504"), k.w("32"), k.w("65,520"),
                                                     k.w("snaps"), k.w("65,520", 2), k.w("infinity"), k.w("nothing", 2))
    a2 = k.p(tfp - 0.4, 0.5)
    if a2 < 1:
        with k.layer(1 - a2), k.cam(*S32):
            slate(k)
            bar(k, {60: t60}, {60: [t60]})
            pencil(k, "62", 62, t62, dx=-16, align="r")
            k.line([(bar_x(64), 360), (bar_x(64), 388)], CHALK, 3, k.p(tclick0, 0.3), dash=(6, 6))
            needle(k, track(k, [(t62, 60.0), (tsw, 62.0), (tsw + 0.6, 64.0)]))
            if pulse(k, tover, 0.6) > 0:
                k.rect(1080, 388, 80, 80, None, stroke=CHEESE, sw=5, a=pulse(k, tover, 0.6))
    if a2 > 0:
        with k.layer(a2):
            backdrop(k, 0.9)
            panel(k)
            k.spr("ink-bar-end", 80, 240, 1.0, anchor="tl")
            paper_num(k, "65,504", 780, 264, 36, t504)
            a32 = k.p(t32, 0.3)
            k.line([(580, 220), (780, 220)], INK, 3, a32)
            k.line([(580, 212), (580, 228)], INK, 3, a32)
            k.line([(780, 212), (780, 228)], INK, 3, a32)
            paper_num(k, "32", 680, 200, 40, t32)
            k.rect(780, 290, 100, 70, TOM, a=0.3 * k.p(t504, 0.4))
            paper_num(k, "65,520", 880, 208, 30, t520, color=SOFT)
            needle_ink(k, track(k, [(t520, 880.0), (tsn, 880.0), (tsn + 0.2, 780.0), (t520b, 780.0), (t520b + 0.3, 910.0)]), 325, k.p(t520 - 0.2, 0.25))
            paper_num(k, "over", 980, 335, 34, tover2, color=INK)
            infinity(k, 1105, 325, 60, INK, p=eo(k.p(tinf, 0.6)), sw=5)
            k.tag("fp16", 130, 130, tfp, None, size=34, color=TOM)
    if a2 > 0:
        j = 0
        while tnoth + j * 0.85 < k.T:
            x = -90 + (k.t - tnoth - j * 0.85) * 250
            if -90 < x < 1210:
                cell_inf(k, x, 606)
            j += 1


# ------------------------------------------------------------------ 26: P20

S26_PX = 0.7        # close view at 65,536: one unit of value is 0.7 px, so the gap 256 is 179.2 px and the gap 512 is 358.4 px
S26_X536 = 780.0


def s26_x(v):
    """The x of value v in the close view at 65,536 of the bf16 bar: linear in the value."""
    return S26_X536 + (v - 65536) * S26_PX


def ink_h(k, x0, x1, y, t0, t1=None, label=None, size=34, a=1.0):
    """A bracket of the printed bars, drawn under the bar."""
    ab = k.span(t0, t1, 0.25) * a
    if ab <= 0:
        return
    k.line([(x0, y), (x1, y)], INK, 3, ab)
    k.line([(x0, y - 8), (x0, y + 8)], INK, 3, ab)
    k.line([(x1, y - 8), (x1, y + 8)], INK, 3, ab)
    if label:
        paper_num(k, label, (x0 + x1) / 2, y + 36, size, t0, t1)


def s26(k):
    tfp, t1024, tshort, tbf, tlong, t128 = k.w("fp16"), k.w("1,024"), k.w("short"), k.w("bf16"), k.w("long"), k.w("128")
    tso, t520, ton2, t32768, t536, t256 = k.w("so"), k.w("65,520"), k.w("so"), k.w("32,768"), k.w("65,536"), k.w("256")
    t520b, t280, t536b, tsn, t512 = k.w("65,520", 2), k.w("65,280"), k.w("65,536", 2), k.w("snaps"), k.w("512")
    backdrop(k, 0.9)
    a2 = k.p(ton2 - 0.3, 0.5)
    if a2 < 1:
        with k.layer(1 - a2):
            # one x scale for both bars: the run from 32,768 to 65,536 is the same length on each, 600 px from x 120
            k.spr("ink-bar-run-grey", 80, 150, 1.0, eo(k.p(0.2, 0.5)), anchor="tl")       # the bars stand from the scene's start
            k.rect(720, 168, 80, 94, None, stroke=INK, sw=4, a=eo(k.p(tshort, 0.4)))
            k.tag("fp16", 110, 96, tfp, None, size=32, color=TOM)
            k.num("1,024 clicks", 330, 108, 40, t1024, INK)
            k.spr("ink-bar-run-lines", 80, 400, 1.0, eo(k.p(tbf - 0.3, 0.5)), anchor="tl")
            ab = eo(k.p(tbf - 0.3, 0.5))      # the next stretch is twice as long and as tall as the bar: 128 lines 9.375 apart
            k.line([(720, 430), (1220, 430)], INK, 3, ab)
            k.line([(720, 500), (1220, 500)], INK, 3, ab)
            for i in range(1, 54):
                k.line([(720 + 9.375 * i, 438), (720 + 9.375 * i, 492)], INK, 0.9, ab)
            k.tag("bf16", 110, 346, tbf, None, size=32, color=TOM)
            k.num("128 clicks", 330, 358, 40, t128, INK)
            paper_num(k, "65,520", 720, 140, 28, t520, color=SOFT)
            paper_num(k, "over", 760, 224, 26, tshort)
    if a2 > 0:
        with k.layer(a2):
            panel(k)
            tclose = t520b - 0.3
            ws = 1 - k.p(tclose, 0.4)
            if ws > 0:
                with k.layer(ws):
                    k.spr("ink-bar-run-lines", 180, 260, 1.5, anchor="tl")
                    paper_num(k, "32,768", 200, 240, 32, t32768)
                    paper_num(k, "65,536", 1040, 240, 32, t536)
            wc = k.p(tclose + 0.1, 0.4)
            if wc > 0:
                with k.layer(wc):
                    k.rect(200, 300, 980, 70, None, stroke=INK, sw=3)
                    for v, sw in ((64768, 3), (65024, 3), (65280, 3), (65536, 6), (66048, 3)):
                        k.line([(s26_x(v), 300), (s26_x(v), 370)], INK, sw)
                    paper_num(k, "65,520", s26_x(65520) - 40, 270, 28, t520b, tsn + 0.5, color=SOFT)
                    paper_num(k, "65,280", s26_x(65280), 410, 30, t280, t512)
                    paper_num(k, "65,536", s26_x(65536), 410, 30, t536b)
                    ink_h(k, s26_x(65280), s26_x(65536), 456, t280, None, "256", 36)
                    ink_h(k, s26_x(65536), s26_x(66048), 456, t512, None, "512", 36)
                    u = eio(k.p(tsn, 0.35))
                    needle_ink(k, lerp(s26_x(65520), s26_x(65536), u), 335)
            k.tag("bf16", 130, 130, -9.0, None, size=34, color=TOM)


# ------------------------------------------------------------------ 27: P21

BOX = (330, 150, 1.45)
CELLS27 = [(60, 104), (60, 222), (60, 340)]
TAGS27 = [(398, 322), (548, 322), (698, 322)]
BAR27 = (900, 300, 250, 36)


def flip_cell(k, i, txt, t_in, t_flip):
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
    flip_cell(k, 1, None, trow - 0.3, None)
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
    x, y, w, h = BAR27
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

def s28(k):
    tk, tthing, tst, tclick, tbelow, tzero, tsign = (k.w("kitchen"), k.w("thing"), k.w("stored"), k.w("click"),
                                                     k.w("below"), k.w("zero"), k.w("sign"))
    k.rect(-20, -20, 1240, 715, PAPER)
    po = eo(k.p(tk - 0.3, 0.9))
    k.spr("chalk-outline-dashed", 20, 170, 0.76, anchor="tl", clip=(0, 0, 600 * po, 420))
    k.spr("scale-bar", 248, 456, 1.0, eo(k.p(tk, 0.4)))
    pf = eo(k.p(tthing - 0.3, 0.5))
    if pf > 0:
        k.spr("flour-bag", 248, 260 - (1 - pf) * 300, 0.8)
    ps = eo(k.p(tst - 0.3, 0.5))
    if ps > 0:
        with k.layer(ps):
            with sub(k, 520, 160, 0.52):
                slate(k)
                bar(k, nums=False, plate=False)       # no word on the plate at this size
                needle(k, 20.0, s=1.2)
                glow_click(k, 0, pulse(k, tbelow, 0.5))
            k.num("THE CLICK IS THE NUMBER", 820, 536, 28, tclick, CHALK)
            k.num("0", 566, 424, 28, tzero, CHEESE)
            if k.t > tsign:
                k.spr("box-tag", 752, 250, 0.8, k.p(tsign, 0.3), anchor="tl")
                k.num("-", 788, 298, 36, tsign, TOM)
    k.partcard("OUT OF THE KITCHEN", 0.1, tk - 0.2, over=True)
    k.wash(0.92 * k.p(k.T - 0.45, 0.45))


# ------------------------------------------------------------------ 29: recap

def s29(k):
    t2, t3 = k.w("rounding") - 0.45, k.w("small") - 0.55
    tclicks, tspread, tnear, tstep, tbig, tvan = k.w("clicks"), k.w("spread"), k.w("nearest"), k.w("step"), k.w("big"), k.w("vanish")
    a1 = 1 - k.p(t2, 0.4)
    a2 = k.p(t2 + 0.15, 0.4) * (1 - k.p(t3, 0.4))
    a3 = k.p(t3 + 0.15, 0.4)
    if a1 > 0:
        with k.layer(a1), k.cam(*WHOLE):
            slate(k)
            bar(k, nums=False)
            tint_gap(k, 8, 9, 0.9 * k.p(tclicks, 0.3))
            tint_gap(k, 16, 18, 0.9 * k.p(tclicks + 0.3, 0.3))
            tint_gap(k, 32, 36, 0.9 * k.p(tclicks + 0.6, 0.3))
            bracket(k, 8, 9, tspread)
            bracket(k, 16, 18, tspread + 0.25)
            bracket(k, 32, 36, tspread + 0.5)
    if a2 > 0:
        with k.layer(a2), k.cam(*S16):
            slate(k)
            bar(k, nums=False)
            hatch(k, 16, 17, k.p(tnear + 0.5, 0.4))
            v = track(k, [(t2 + 0.4, 16.0), (tnear - 0.3, 17.0), (tnear + 0.3, 17.0), (tnear + 0.42, 16.0)])
            needle(k, v, jit=5 * math.sin(k.t * 38) if tnear - 0.3 <= k.t < tnear + 0.3 else 0.0)
    if a3 > 0:
        with k.layer(a3), k.cam(*S32):
            slate(k)
            bar(k, nums=False)
            for t0 in (tstep, tbig, tvan):
                along(k, 32, 34, t0, 0.6, back_=True)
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


# The printed left end of the bar (kit ink-bar-left, sprite x): click 0 at 120, crumb clicks 7.5 apart up to the
# stretch that starts at 180; the stretches 180, 240, 360 and 600 hold 8 clicks each, twice as long each time.
LEFT_X0 = 40                                   # where the sprite sits in the scene
LEFT_START = 900                               # a click of the stretch that starts at 600 (600 + 5 x 60)
LEFT_STOPS = [600, 360, 240, 180, 150, 120]    # the first click of each stretch, then crumb click 4 and click 0


def left_arrow(k, x, y, a=1.0, n=34):
    arrow(k, [(x + n / 2, y), (x - n / 2, y)], TOM, 4, 1.0, a, 9)


def s30(k):
    tmul, teach, tcrumb, tzero, tcount = k.w("multiplies"), k.w("each"), k.w("crumb"), k.w("zero"), k.w("count")
    cam = camtrack(k, [(0, (600, 337.5, 1.0), 0), (tcrumb - 0.4, (280, 340, 1.8), 1.1)])
    stops = [x + LEFT_X0 for x in LEFT_STOPS]
    times = [tmul + 0.5, teach, teach + 0.7, tcrumb, tcrumb + 0.5, tzero - 0.2]
    x = LEFT_X0 + LEFT_START
    arrows = []
    for t0, x1 in zip(times, stops):
        q = eio(k.p(t0, 0.3))
        if k.t >= t0:
            arrows.append(((x + x1) / 2, 250, t0))
        x = lerp(x, x1, q)
    with k.cam(*cam):
        k.rect(-20, -20, 1240, 715, PAPER)
        panel(k)
        k.spr("ink-bar-left", LEFT_X0, 260, 1.0, anchor="tl")      # its rails end inside the panel, at sprite x 1110
        needle_ink(k, x, 330, k.p(tmul - 0.3, 0.3))
        k.num("0", LEFT_X0 + LEFT_STOPS[-1], 392, 22, tzero, TOM)
    row = eio(k.p(tcount, 0.9))
    for n, (ax, ay, t0) in enumerate(arrows):
        sx, sy = scr(cam, ax, ay)
        left_arrow(k, lerp(sx, 330 + n * 90, row), lerp(sy, 200, row), k.p(t0, 0.25))
    sx, mv = slide_in(k, 0.1, "r", 0.9)
    corner(k, "order-taker", "r", dx=sx, walk_=mv)
    k.namecard("THE ORDER TAKER", "the phone ordering AI", 560, 250, 0.9, 1.95)
    band(k, "COMING UP IN EPISODE 4", eo(k.p(0.1, 0.4)))
    end_card(k, eio(k.p(k.n1 + 2.0, 0.6)))


SCENES = {name: f for name, f in list(globals().items()) if len(name) == 3 and name[0] == "s" and name[1:].isdigit()}


def draw(k):
    SCENES[k.id](k)
