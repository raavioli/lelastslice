"""The 65 scenes of the Surprise video, staged from flow-plan.md (in this folder) "Sequence".

One function per row of the plan, s01 to s65. Kit pieces (kit/gen/ep7.mjs for the new ones) plus the
pieces whose size is the lesson, drawn here at the size a scene needs: the Order Wheel with its filled
wedges and spokes, the halving gauge on its stand, the pile of baskets and its ticks.

The Order Wheel: each wedge is filled hub to rim in its own colour, a spoke stands on every seam, the
pointer is fixed at the top. The halving gauge is a ring of marks fixed on the stand just outside the
rim, our teaching instrument: marks at 1/32, 1/16, 1/8, 1/4 and 1/2 of a turn read 5, 4, 3, 2 and 1
bits, the whole turn reads 0. A wedge is laid by turning the wheel by hand until a spoke is under the
pointer; its far spoke then ends at share * 360 degrees clockwise from the pointer.

Geometry the tests read: SHARES, SHARES_EXACT, SURPRISE_NATS, GAUGE_MARKS, GAUGE_BITS, PILE_N, KEPT,
HALVING_TICKS, MEAL_BITS, ENTROPY, PLAIN, turn_deg, bits_of, pile_x and the drawing helpers wheel,
draw_wedge, draw_spoke, draw_gauge, draw_stand, far_spoke, kept_bracket and halving_tick.
"""
import math

import skia

from lls_video.engine import (BASIL, CHEESE, CRUST, INK, PAPER, PAPERL, SOFT, TOM, WHITE, WOOD,
                             clamp, col, eio, eo, back, lerp)

FLOOR = 610
GREY = "#B4AEA2"
BOARD = "#34393B"
U = 1.6
LESSON = "Surprise and entropy: the log of one over a chance"
ITEM_COLOUR = {"cookie": "#F3DDAA", "dip": "#E9B8A5", "salad": "#BFD8A5", "plain": "#DCD5C6"}
EQUAL_COLOURS = ("#F3DDAA", "#D3E4D6", "#E9B8A5", "#BFD8A5", "#E8C07D", "#C9D9EE", "#F4E2BD", "#DCD5C6")
NAMES = ("cookie", "dip", "salad")
SHARES = (0.665, 0.245, 0.090)
_E2 = math.exp(2) + math.e + 1
SHARES_EXACT = (math.exp(2) / _E2, math.e / _E2, 1 / _E2)         # 0.665241, 0.244728, 0.090031
SURPRISE_NATS = (0.41, 1.41, 2.41)                                # shown; the unrounded values place nothing
GAUGE_MARKS = (1 / 32, 1 / 16, 1 / 8, 1 / 4, 1 / 2, 1.0)          # bits 5, 4, 3, 2, 1, 0
GAUGE_BITS = (5, 4, 3, 2, 1, 0)
REVEAL = (1 / 2, 1 / 4, 1 / 8, 1 / 16, 1 / 32, 1.0)               # the order the gauge draws its marks
PILE_N = 20
KEPT = (10, 4, 1)
HALVING_TICKS = tuple(PILE_N / 2 ** i for i in range(1, 6))        # 10, 5, 2.5, 1.25, 0.625
MEAL_BITS = (1.0, 1.32, 2.0)                                      # shown; unrounded 1, 1.321928, 2
ENTROPY = 0.83
PLAIN = 1.41
THIRDS = 1.099
# the wheel's own order, clockwise from the pointer when a wedge is laid: the salad first
STORY_NAMES = ("salad", "cookie", "dip")
STORY_SHARES = (SHARES_EXACT[2], SHARES_EXACT[0], SHARES_EXACT[1])

TITLE_TEXT_AT, TITLE_TEXT_DUR = 1.5, 0.6
TITLE_BUILT = TITLE_TEXT_AT + TITLE_TEXT_DUR
TITLE_HOLD, TITLE_SLIDE = 3.6, 0.75

PILE_X0, PILE_S = 50.0, 0.72
PILE_STEP = 76.0
PILE_TOP = 0.0


def turn_deg(share):
    """A wedge laid from the pointer: its far spoke ends this many degrees clockwise from the pointer."""
    return share * 360.0


def bits_of(chance):
    return -math.log2(chance)


def pile_x(n):
    """The x of the edge after n baskets of the pile-row drawn at PILE_X0, PILE_S (a gap's middle)."""
    return PILE_X0 + PILE_S * (1.0 + PILE_STEP * n)


def pile_tick_x(pos):
    """The x of a halving tick: pos baskets from the left edge of the pile."""
    return PILE_X0 + PILE_S * (1.0 + PILE_STEP * pos)


def polar(cx, cy, r, deg):
    rad = math.radians(deg)
    return (cx + math.sin(rad) * r, cy - math.cos(rad) * r)


# ---- the wheel, its spokes, its gauge and its stand

def draw_wedge(k, cx, cy, r, a0, a1, fill, a=1.0):
    """One wedge filled hub to rim, from a0 to a1 degrees clockwise from the top."""
    if a <= 0.003 or a1 - a0 <= 0:
        return
    path = skia.Path()
    path.moveTo(cx, cy)
    n = max(2, int((a1 - a0) / 3))
    for j in range(n + 1):
        path.lineTo(*polar(cx, cy, r, a0 + (a1 - a0) * j / n))
    path.close()
    paint = skia.Paint(AntiAlias=True, Color=col(fill))
    paint.setAlphaf(clamp(a))
    k.c.drawPath(path, paint)


def draw_spoke(k, cx, cy, r, deg, a=1.0, sw=3.0):
    k.line([(cx, cy), polar(cx, cy, r, deg)], INK, sw, a)


def draw_stand(k, cx, cy, r, a=1.0):
    """The stand the wheel and its gauge are fixed on: a post, a foot and two legs."""
    if a <= 0.003:
        return
    top, base = cy + r * 1.3, cy + r * 1.62
    k.line([(cx, top), (cx, base)], INK, 4, a)
    k.line([(cx - r * 0.45, base), (cx + r * 0.45, base)], INK, 4, a)
    k.line([(cx - r * 0.22, base - r * 0.2), (cx, base - r * 0.04), (cx + r * 0.22, base - r * 0.2)], INK, 3, a)


def gauge_scale(r):
    return (r + 4.0) / 156.0


def draw_gauge(k, cx, cy, r, a=1.0, upto=6):
    """The halving gauge round a wheel of radius r: the whole ring when upto is 6, else only the first marks drawn."""
    if a <= 0.003 or upto <= 0:
        return
    if upto >= 6:
        k.spr("halving-gauge", cx, cy, gauge_scale(r), a, anchor="c")
        return
    k.rect(cx - r - 4, cy - r - 4, 2 * r + 8, 2 * r + 8, None, r=r + 4, a=a, stroke=INK, sw=2)
    k.rect(cx - r - 18 * gauge_scale(r), cy - r - 18 * gauge_scale(r), 2 * r + 36 * gauge_scale(r), 2 * r + 36 * gauge_scale(r),
           None, r=r + 18 * gauge_scale(r), a=a, stroke=INK, sw=2)
    for f in REVEAL[:upto]:
        deg = (f * 360.0) % 360.0
        k.line([polar(cx, cy, r + 4, deg), polar(cx, cy, (r + 4) * 190 / 156 + (12 * gauge_scale(r) if f == 1.0 else 0), deg)], TOM, 3, a)


def gauge_xy(cx, cy, r, f, extra=0.0):
    """The point just outside the gauge at fraction f of a turn."""
    return polar(cx, cy, (r + 4) * 190 / 156 + extra, (f * 360.0) % 360.0)


def far_spoke(k, cx, cy, r, deg, a=1.0, q=False):
    """Where a laid wedge's far spoke ends: a tomato dot on the rim and a short tick out through the gauge."""
    if a <= 0.003:
        return
    k.line([polar(cx, cy, r, deg), polar(cx, cy, (r + 4) * 190 / 156 + 10, deg)], TOM, 3.5, a)
    x, y = polar(cx, cy, r, deg)
    k.rect(x - 5, y - 5, 10, 10, TOM, r=5, a=a, stroke=INK, sw=1.8)
    if q:
        k.text("?", *polar(cx, cy, (r + 4) * 190 / 156 + 34, deg), 30, TOM, "head", a=a)


def seams(shares):
    tot = float(sum(shares))
    out, acc = [], 0.0
    for s in shares:
        out.append((acc, acc + s / tot * 360.0))
        acc += s / tot * 360.0
    return out


def wheel(k, cx, cy, r, shares, names=None, rot=0.0, a=1.0, pointer=True, gauge=False, upto=6, lit=None, lit_a=1.0,
          icons=None):
    """The Order Wheel: wedges filled hub to rim, a spoke on every seam, a rim, a hub, the fixed pointer; with
    gauge=True the gauge and the stand under it. rot turns the wheel by hand, clockwise degrees."""
    if a <= 0.003:
        return
    cols = [ITEM_COLOUR.get(names[i], EQUAL_COLOURS[i % len(EQUAL_COLOURS)]) if names and names[i] else EQUAL_COLOURS[i % len(EQUAL_COLOURS)]
            for i in range(len(shares))]
    if gauge:
        draw_stand(k, cx, cy, r, a=a)
    sm = seams(shares)
    for (a0, a1), c in zip(sm, cols):
        draw_wedge(k, cx, cy, r, rot + a0, rot + a1, c, a=a)
    for a0, a1 in sm:
        draw_spoke(k, cx, cy, r, rot + a0, a=a)
    k.rect(cx - r, cy - r, 2 * r, 2 * r, None, r=r, a=a, stroke=INK, sw=4)
    if lit is not None and lit_a > 0.003:
        a0, a1 = sm[lit]
        n = max(2, int((a1 - a0) / 6))
        k.line([(cx, cy)] + [polar(cx, cy, r, rot + a0 + (a1 - a0) * j / n) for j in range(n + 1)] + [(cx, cy)], TOM, 6, a * lit_a)
    show_icons = (r >= 40) if icons is None else icons
    if show_icons and names:
        for (a0, a1), name in zip(sm, names):
            if not name:
                continue
            width = a1 - a0
            fr = 0.74 if width < 60 else 0.6
            sz = min(0.24, r * 0.0021)
            if r * fr * math.radians(width) > 130 * sz * 0.9 or r >= 70:
                pic(k, name, *polar(cx, cy, r * fr, rot + (a0 + a1) / 2), sz, a)
    k.rect(cx - 9, cy - 9, 18, 18, PAPERL, r=9, a=a, stroke=INK, sw=3)
    if gauge:
        draw_gauge(k, cx, cy, r, a=a, upto=upto)
    if pointer:
        ps = 0.55 * max(0.6, min(1.0, r / 120))
        k.spr("wheel-pointer", cx, cy - r + 6, ps, a, anchor=(22, 42))


def salad_rot(p=0.0, hold=-16.2):
    """The wheel's turn: the pointer set inside the salad wedge (p 0), then turned until the salad's spoke is under it (p 1)."""
    return lerp(hold, 0.0, eio(p))


# ---- the pile of baskets and its halving ticks

def pile(k, y, a=1.0):
    k.spr("pile-row", PILE_X0, y, PILE_S, a, anchor="tl")


def halving_tick(k, pos, y, a=1.0, h=22):
    """A halving tick at pos baskets from the left edge of the pile (10, 5, 2.5, 1.25 or 0.625), above the row."""
    if a <= 0.003:
        return
    x = pile_tick_x(pos)
    k.line([(x, y - h), (x, y)], SOFT, 3, a)


def kept_bracket(k, n, y, a=1.0, p=1.0):
    """A bracket from the pile's left edge to the edge after the n baskets that are kept."""
    if a <= 0.003:
        return
    x0, x1 = pile_x(0), pile_x(n)
    bracket(k, x0, x0 + (x1 - x0) * p, y, TOM, a, p)
    return x1


def bit_scale(k, y, a=1.0, upto=6):
    """The ruler over the pile: the whole pile at the right end, a tick at each halving, no numerals."""
    if a <= 0.003:
        return
    k.line([(pile_x(0), y), (pile_x(PILE_N), y)], INK, 3, a)
    for j, pos in enumerate(HALVING_TICKS):
        if j < upto - 1:
            halving_tick(k, pos, y, a=a)
    k.line([(pile_x(0), y - 12), (pile_x(0), y + 6)], INK, 3, a)
    k.line([(pile_x(PILE_N), y - 12), (pile_x(PILE_N), y + 6)], INK, 3, a)


def px(n):
    return n / U


def at(k, word, n=1, off=0.0):
    """The cue time, or a time already past when this beat reuses a settled picture and the word is not spoken here."""
    try:
        return k.w(word, n, off)
    except KeyError:
        return -1.0


def cue(k, *words):
    """The first of these words that is spoken, so a real take and the synthetic split both cue."""
    for word in words:
        t = at(k, word)
        if t >= 0:
            return t
    return -1.0


def ap(k, t0, d=0.4):
    return eo(k.p(t0, d))


def room(k, kind="shop"):
    k.rect(-20, -20, 1240, 715, PAPER if kind == "shop" else PAPERL)
    k.rect(-20, 470 if kind == "shop" else 500, 1240, 215, WOOD if kind == "shop" else "#E9E2D3", a=0.55)
    k.rect(-20, 466 if kind == "shop" else 496, 1240, 8, CRUST, a=0.6)


def arrow(k, a, b, color=INK, sw=4.0, al=1.0, p=1.0, head=14):
    if p <= 0 or al <= 0.003:
        return
    q = (lerp(a[0], b[0], p), lerp(a[1], b[1], p))
    k.line([a, q], color, sw, al)
    if p < 0.999:
        return
    ang = math.atan2(b[1] - a[1], b[0] - a[0])
    for d in (0.5, -0.5):
        k.line([b, (b[0] - head * math.cos(ang + d), b[1] - head * math.sin(ang + d))], color, sw, al)


def bracket(k, x0, x1, y, color=TOM, a=1.0, p=1.0, up=False, tick=10):
    d = -tick if up else tick
    k.line([(x0, y + d), (x0, y), (x0 + (x1 - x0) * p, y)] + ([(x1, y), (x1, y + d)] if p >= 1 else []), color, 4, a)


def pic(k, name, x, y, s=0.3, a=1.0):
    table = {"cookie": "item-cookie", "dip": "item-dip", "salad": "item-salad",
             "pepperoni": "item-pepperoni-large", "garlic": "item-garlic-bread", "cola": "item-cola",
             "meal": "item-pepperoni-large"}
    k.spr(table.get(name, name), x, y, s, a, anchor="c")


def hatch(k, x0, x1, y, h, a=1.0):
    if a <= 0.003 or x1 - x0 < 1:
        return
    k.rect(min(x0, x1), y, abs(x1 - x0), h, "#F4E2BD", a=a * 0.7)
    lo, hi = min(x0, x1), max(x0, x1)
    x = lo - h
    while x < hi:
        xa, xb = max(x, lo), min(x + h, hi)                       # parallel strokes, each cut to the box
        if xb > xa:
            k.line([(xa, y + h - (xa - x)), (xb, y + h - (xb - x))], INK, 1.6, a * 0.55)
        x += 8


def taker(k, x, base, face="sure", s=0.7, a=1.0):
    k.spr(f"order-taker-{face}", x, base, s, a)


def blank_book(k, x, y, s=1.1, a=1.0):
    """An open order book with blank pages, so no unspoken numeral is drawn."""
    if a <= 0.003:
        return
    w, h = 260 * s, 170 * s
    k.rect(x - w / 2, y - h, w, h, TOM, r=8, a=a, stroke=INK, sw=3)
    k.rect(x - w / 2 + 12 * s, y - h + 12 * s, w / 2 - 18 * s, h - 24 * s, PAPERL, r=4, a=a, stroke=INK, sw=2)
    k.rect(x + 6 * s, y - h + 12 * s, w / 2 - 18 * s, h - 24 * s, PAPERL, r=4, a=a, stroke=INK, sw=2)
    k.rect(x - 6 * s, y - h, 12 * s, h, BASIL, a=a)


def tally_equal(k, x, y, s=1.0, a=1.0, rise=1.0):
    """A tally board whose three columns are the same height: the gym shop's thirds."""
    if a <= 0.003:
        return
    k.spr("tally-board", x, y, s, a)
    bw, bh = 228 * s, 144 * s
    k.rect(x - bw / 2, y - 188 * s, bw, bh, BOARD, a=a)
    marks = max(1, int(round(5 * rise)))
    for i, name in enumerate(NAMES):
        cx = x - 70 * s + i * 70 * s
        pic(k, name, cx, y - 206 * s, 0.28 * s, a)
        for j in range(marks):
            xx = cx - 16 * s + j * 8 * s
            k.line([(xx, y - 168 * s), (xx, y - 128 * s)], PAPERL, 3.2, a)


def pic_bubble(k, x, y, a, pics, w=120, h=56):
    """A speech label with pictures and no words."""
    if a <= 0.003:
        return
    k.rect(x - w / 2, y - h - 18, w, h, PAPERL, r=12, a=a, stroke=INK, sw=2.5)
    k.line([(x - 8, y - 18), (x, y), (x + 8, y - 18)], INK, 2.5, a)
    n = len(pics)
    for i, name in enumerate(pics):
        pic(k, name, x - (n - 1) * 22 + i * 44, y - h / 2 - 18, 0.22, a)


def title_card(k, dy=0.0):
    fade = 1.0 if dy >= -8 else clamp(1.0 + (dy + 8) / 180.0)
    if fade <= 0.003:
        return
    c = k.c
    c.save()
    c.translate(0, dy)
    with k.layer(fade):
        k.rect(-20, -20, 1240, 715, PAPER)
        k.rect(40, 40, 1120, 595, None, r=26, stroke=INK, sw=4)
        k.rect(0, 675, 1200, 14, SOFT, a=0.35)
        a1, a2, a3 = eo(k.p(0.2, 0.5)), eo(k.p(0.7, 0.5)), eo(k.p(TITLE_TEXT_AT, TITLE_TEXT_DUR))
        k.text("MATH 101, episode 7", 600, 215 - (1 - a1) * 16, 50, SOFT, "head", a=a1)
        k.text("And a Side Salad", 600, 352, 100, TOM, "head", a=a2, scale=lerp(0.85, 1.0, back(k.p(0.7, 0.5))))
        k.line([(300, 400), (900, 400)], INK, 5, p=eo(k.p(1.1, 0.6)))
        k.text(LESSON, 600, 480 + (1 - a3) * 12, 34, INK, "hand", a=a3)
    c.restore()


def end_card(k, a):
    if a <= 0:
        return
    with k.layer(a):
        k.rect(-20, -20, 1240, 715, PAPER)
        k.rect(40, 40, 1120, 595, None, r=26, stroke=INK, sw=4)
        k.text("MATH 101, episode 7", 600, 235, 50, SOFT, "head")
        k.text("And a Side Salad", 600, 372, 100, TOM, "head")
        k.line([(400, 410), (800, 410)], INK, 5)
        k.text("Next: the season test", 600, 480, 40, INK, "hand")


def ring(k, cx, cy, rx, ry, a=1.0, color=INK, sw=3.0, n=32):
    if a <= 0.003:
        return
    pts = [(cx + rx * math.cos(2 * math.pi * i / n), cy + ry * math.sin(2 * math.pi * i / n)) for i in range(n + 1)]
    k.line(pts, color, sw, a)


def tick(k, x, y, a=1.0, color=BASIL):
    if a <= 0.003:
        return
    k.line([(x - 10, y), (x - 3, y + 9), (x + 12, y - 10)], color, 3.5, a)


def finger(k, x, y, a=1.0):
    if a <= 0.003:
        return
    k.rect(x - 8, y, 16, 36, "#E8C07D", r=7, a=a, stroke=INK, sw=2)
    k.rect(x - 14, y + 28, 28, 22, "#E8C07D", r=6, a=a, stroke=INK, sw=2)


def scooter(k, x, y, a=1.0):
    k.rect(x - 16, y - 6, 28, 8, "#DCD5C6", r=3, a=a, stroke=INK, sw=2)
    k.rect(x - 18, y + 2, 8, 8, INK, r=4, a=a)
    k.rect(x + 8, y + 2, 8, 8, INK, r=4, a=a)
    k.line([(x + 8, y - 6), (x + 14, y - 18)], INK, 2.5, a)


def shop_door(k, x, y, a=1.0):
    k.rect(x - 12, y - 20, 24, 28, WOOD, r=2, a=a, stroke=INK, sw=2)
    k.rect(x + 4, y - 6, 4, 4, INK, r=2, a=a)


def s01(k):
    room(k)
    k.spr("phone-desk", 600, FLOOR, 1.1, 1.0)
    k.spr("desk-phone", 700, FLOOR - 90, 0.9, 1.0)
    title_card(k, -720 * eio(k.p(TITLE_HOLD, TITLE_SLIDE)))


def s05(k):
    room(k)
    k.tag("FRIDAY", 280, 70, at(k, "Friday"), None, size=32, color=TOM)
    t_f, t_t = at(k, "Friday"), at(k, "Taker")
    car = ap(k, t_f, 0.4)
    k.spr("parked-car", 280, 520, 1.0, car)
    k.spr("caller-seated", 250, 430, 0.7, car)
    k.spr("hand-phone", 310, 400, 0.7, car)
    k.namecard("THE CALLER", "that is you", 40, 110, t_f, t_f + 1.5)
    shop = ap(k, at(k, "answers"), 0.4)
    k.spr("shop-front", 880, 300, 0.62, shop)
    k.line([(400, 360), (820, 300)], TOM, 3, shop)
    ot = ap(k, t_t, 0.4)
    k.spr("phone-desk", 860, FLOOR, 0.9, ot)
    taker(k, 800, FLOOR, "listening", 0.65, ot)
    k.spr("desk-monitor", 1080, 340, 0.62, ot, anchor="c")
    k.namecard("THE ORDER TAKER", "the chain's voice agent", 700, 110, t_t, t_t + 1.5)
    for i, name in enumerate(("pepperoni", "salad")):
        pic(k, name, 1080, 310 + i * 32, 0.16, ap(k, at(k, "whole") + 0.2 * i))


def s06(k):
    room(k)
    k.spr("parked-car", 220, 540, 0.9)
    k.spr("caller-seated", 200, 450, 0.6)
    k.spr("hand-phone", 250, 420, 0.6)
    k.spr("phone-desk", 900, FLOOR, 0.95)
    taker(k, 860, FLOOR, "sure", 0.65)
    k.spr("desk-monitor", 1040, 340, 0.75, anchor="c")
    k.bubble("ANYTHING ON THE SIDE?", 860, 280, at(k, "Anything"), at(k, "And") - 0.05)
    k.bubble("AND A SIDE SALAD", 250, 300, at(k, "And"), at(k, "reads") - 0.05)
    pic(k, "pepperoni", 1040, 300, 0.2)
    pic(k, "salad", 1040, 340, 0.2, ap(k, at(k, "salad")))
    pic_bubble(k, 860, 250, ap(k, at(k, "reads"), 0.3) * (0.0 if k.t >= at(k, "card") else 1.0),
               ("pepperoni", "salad"), 140, 56)
    k.rect(1000, 400, 80, 40, CHEESE, r=6, a=ap(k, at(k, "card")), stroke=INK, sw=2)


def s07(k):
    room(k, "kitchen")
    k.spr("kitchen-screen", 420, 540, 1.05)
    sides = ("cookie",) * 5
    for i, n in enumerate(sides):
        pic(k, n, 420, 316 + i * 36, 0.2)
    pic(k, "salad", 420, 316 + 5 * 36, 0.22, ap(k, at(k, "lands")))
    t = at(k, "cookies")
    k.spr("line-cook-raised", 860, FLOOR, 0.85, ap(k, t, 0.3))
    k.namecard("THE LINE COOK", "reads the tickets", 700, 80, t, t + 1.5)


def s29(k):
    room(k)
    taker(k, 600, FLOOR, "sure", 0.8)
    for i, x in enumerate((160, 320, 880, 1040)):
        k.spr("shop-front", x, 280, 0.7, ap(k, at(k, "every") + 0.1 * i))
        k.line([(x, 280), (560 if x < 600 else 640, 450)], SOFT, 2, ap(k, at(k, "answers") + 0.1 * i))
        wheel(k, x, 200, 26, SHARES, a=ap(k, at(k, "row")))
    k.tag("IN OUR STORY", 600, 70, at(k, "story"), None, size=26)
    k.tag("THE CHAIN'S ROW", 600, 120, at(k, "row"), None, size=24)


def s30(k):
    room(k)
    k.spr("shop-front", 300, 400, 1.0)
    k.spr("gym-sign", 520, 220, 1.0, ap(k, at(k, "gym")))
    tally_equal(k, 860, 500, 1.05, ap(k, at(k, "tally")), rise=ap(k, at(k, "third"), 0.8))
    k.tag("A THIRD EACH", 860, 120, at(k, "third"), None, size=24)


def s36(k):
    room(k)
    k.tag("FRIDAY'S TOWN SHOP", 600, 70, at(k, "Friday"), None, size=26)
    k.spr("kitchen-screen", 280, 540, 0.85)
    for i, n in enumerate(("cookie", "cookie", "dip", "cookie", "salad")):
        pic(k, n, 280, 340 + i * 32, 0.16)
    k.tag("CALLERS: THE CHAIN'S ROW", 280, 140, at(k, "tickets"), None, size=20)
    with k.layer(0.35):
        taker(k, 860, FLOOR, "sure", 0.7)
    wheel(k, 980, 280, 46, (1, 1, 1), NAMES, a=0.8)
    k.tag("LEARNED NOTHING", 900, 120, at(k, "nothing"), None, size=22)


def s48(k):
    room(k)
    taker(k, 240, FLOOR, "listening", 0.75)
    k.spr("desk-phone", 160, 520, 0.8)
    k.spr("sound-line-clean", 400, 180, 1.0, ap(k, at(k, "speech")), anchor="c")
    for i in range(4):
        k.tile(480 + i * 70, 260, 64, 50, "word", ap(k, at(k, "words")))
    k.rect(760, 260, 70, 50, None, stroke=TOM, sw=3, a=ap(k, at(k, "chance")))
    shares = (0.3, 0.2, 0.15, 0.2, 0.15)
    x = 480
    for s in shares:
        k.tile(x, 370, 360 * s, 50, "word", ap(k, at(k, "every")))
        x += 360 * s
    k.line([(400, 200), (560, 260)], SOFT, 2, ap(k, at(k, "every")))
    k.line([(620, 310), (620, 370)], SOFT, 2, ap(k, at(k, "every")))
    k.tag("TRAINS ON CROSS ENTROPY", 700, 80, at(k, "trains"), None, size=22)


def s54(k):
    k.rect(-20, -20, 1240, 715, PAPER)
    a_ibm = ap(k, at(k, "IBM"))
    k.rect(130, 70, 140, 90, PAPERL, r=8, a=a_ibm, stroke=INK, sw=2.5)
    k.text("IBM", 200, 108, 22, INK, "head", a=a_ibm)
    k.num("1977", 200, 142, 22, at(k, "1977"))
    a = ap(k, at(k, "250"))
    for r in range(10):
        for c in range(25):
            k.rect(80 + c * 18, 200 + r * 16, 14, 12, PAPERL, r=2, a=a * (0.2 if k.t >= at(k, "8") else 1.0), stroke=INK, sw=1)
    k.tag("vocabulary: 250 words", 400, 390, at(k, "250"), None, size=20)
    k.tag("perplexity 7.74", 640, 430, at(k, "7.74"), None, size=20)
    wheel(k, 920, 250, 64, tuple([1] * 8), a=ap(k, at(k, "8")))
    k.tag("about 8 equally likely words", 920, 360, at(k, "8"), None, size=20)


def s58(k):
    k.rect(-20, -20, 1240, 715, PAPER)
    k.tag("OUT OF THE KITCHEN", 600, 80, at(k, "Out"), None, size=28, color=TOM)
    k.line([(80, 180), (80, 500), (220, 500)], SOFT, 4, ap(k, at(k, "kitchen")), dash=(12, 10))


def s59(k):
    s58(k)
    k.tag("REAL", 900, 120, at(k, "Real"), None, size=28, color=BASIL)
    k.spr("hand-phone", 860, 280, 0.8, ap(k, at(k, "voice")))
    k.spr("kitchen-screen", 900, 460, 0.5, ap(k, at(k, "ticket")))
    k.spr("shop-front", 1040, 300, 0.6, ap(k, at(k, "chain")))
    taker(k, 1040, 500, "sure", 0.4, ap(k, at(k, "agent")))


def made_up_group(k, settled=False):
    a_made = 1.0 if settled else ap(k, at(k, "Made"))
    a_wheel = 1.0 if settled else ap(k, at(k, "wheel"))
    a_learned = 1.0 if settled else ap(k, at(k, "learned"))
    a_thirds = 1.0 if settled else ap(k, at(k, "thirds"))
    a_shops = 1.0 if settled else ap(k, at(k, "shops"))
    a_regular = 1.0 if settled else ap(k, at(k, "regular"))
    a_car = 1.0 if settled else ap(k, at(k, "car"))
    a_crackly = 1.0 if settled else ap(k, at(k, "crackly"))
    a_shift = 1.0 if settled else ap(k, at(k, "Shift"))
    k.tag("MADE UP", 300, 36, 0.0 if settled else at(k, "Made"), None, size=28, color=TOM)
    wheel(k, 200, 210, 32, STORY_SHARES, STORY_NAMES, a=a_wheel, gauge=True)
    with k.layer(0.35 * a_learned):
        taker(k, 320, 340, "sure", 0.38)
    wheel(k, 450, 210, 32, (1, 1, 1), a=a_thirds)
    k.spr("shop-front", 180, 430, 0.45, a_shops)
    k.spr("gym-sign", 260, 360, 0.55, a_shops)
    k.who("customer-b", 390, 500, 0.42, a_regular)
    k.spr("parked-car", 530, 470, 0.45, a_car)
    k.spr("sound-line-jagged", 230, 455, 0.5, a_crackly, anchor="c")
    k.spr("clipboard", 540, 300, 0.55, a_shift)
    k.spr("chalk-outline-dashed", 360, 530, 1.15, a_made, anchor="bc")


def s60(k):
    k.rect(-20, -20, 1240, 715, PAPER)
    made_up_group(k, settled=False)


def s61(k):
    k.rect(-20, -20, 1240, 715, PAPER)
    made_up_group(k, settled=True)
    k.tag("OUT OF THE KITCHEN", 860, 36, 0.0, None, size=28, color=TOM)
    k.tag("REAL", 900, 120, 0.0, None, size=28, color=BASIL)
    k.spr("hand-phone", 860, 280, 0.8)
    k.spr("kitchen-screen", 900, 460, 0.5)
    k.spr("shop-front", 1040, 300, 0.6)
    taker(k, 1040, 500, "sure", 0.4)
    k.spr("sound-line-clean", 900, 520, 0.7, ap(k, at(k, "recognizer")), anchor="c")
    for i in range(8):
        k.tile(760 + i * 40, 560, 36, 28, "word", ap(k, at(k, "weighs")))
    wheel(k, 1140, 560, 18, SHARES, a=ap(k, at(k, "wheel")))


# ---- helpers shared by the redrawn scenes

NAT_X0, NAT_PX = 200.0, 200.0       # the natural unit axis: 0 at NAT_X0, 200 scene units a natural unit
COL_Y0, COL_PX = 540.0, 140.0       # the tally column: 0 at COL_Y0, 140 scene units a natural unit going up
LAID = {"cookie": (32.4, SHARES_EXACT[0]), "dip": (32.4 + 239.487, SHARES_EXACT[1]), "salad": (0.0, SHARES_EXACT[2])}


def paper(k):
    k.rect(-20, -20, 1240, 715, PAPER)


def laid(name):
    """(rot, far spoke degrees) when this side's wedge of the story wheel is laid from the pointer."""
    start = {"salad": 0.0, "cookie": turn_deg(STORY_SHARES[0]), "dip": turn_deg(STORY_SHARES[0] + STORY_SHARES[1])}[name]
    share = SHARES_EXACT[NAMES.index(name)]
    return -start, turn_deg(share)


def laid_wheel(k, cx, cy, r, name, a=1.0, gauge=True, far=True, icons=None, lit=False):
    """The story wheel with this side's wedge laid from the pointer, and its far spoke."""
    rot, deg = laid(name)
    wheel(k, cx, cy, r, STORY_SHARES, STORY_NAMES, rot=rot, a=a, gauge=gauge, icons=icons,
          lit=STORY_NAMES.index(name) if lit else None)
    if far:
        far_spoke(k, cx, cy, r, deg, a=a)
    return deg


def mini_strip(k, names, x0, step, y, t0, r=32, gap=0.12, a=1.0):
    """A strip of laid wedges, one for each caller, each wheel turned to its side's wedge, drawn in order from t0."""
    for i, name in enumerate(names):
        al = ap(k, t0 + gap * i, 0.2) * a
        laid_wheel(k, x0 + i * step, y, r, name, a=al, gauge=False, icons=False)


def nat_axis(k, y, a=1.0, n=3):
    """A bare axis for natural units: 0 at the left, a tick for each whole unit, no numerals."""
    if a <= 0.003:
        return
    k.line([(NAT_X0, y), (NAT_X0 + n * NAT_PX + 60, y)], INK, 3, a)
    for i in range(n + 1):
        k.line([(NAT_X0 + i * NAT_PX, y - 8), (NAT_X0 + i * NAT_PX, y + 8)], INK, 2.5, a)


def nat_x(v):
    return NAT_X0 + v * NAT_PX


def nat_mark(k, v, y, a=1.0, color=TOM, h=46):
    """A marker standing on the axis at v natural units."""
    if a <= 0.003:
        return
    x = nat_x(v)
    k.line([(x, y), (x, y - h)], color, 4, a)
    k.rect(x - 7, y - h - 12, 14, 14, color, r=7, a=a, stroke=INK, sw=2)


def column(k, x, a=1.0, top=2.6):
    """A tally column: a tall bare column standing on its base."""
    if a <= 0.003:
        return
    k.rect(x - 30, COL_Y0 - top * COL_PX, 60, top * COL_PX, PAPERL, a=a, stroke=INK, sw=3)


def col_y(v):
    return COL_Y0 - v * COL_PX


def col_mark(k, x, v, a=1.0, color=TOM):
    if a <= 0.003:
        return
    k.line([(x - 40, col_y(v)), (x + 40, col_y(v))], color, 4, a)


def col_hatch(k, x, v0, v1, a=1.0):
    hatch(k, x - 30, x + 30, col_y(max(v0, v1)), abs(col_y(v0) - col_y(v1)), a)


def vbracket(k, x, y0, y1, color=TOM, a=1.0, p=1.0):
    if a <= 0.003:
        return
    k.line([(x - 10, y0), (x, y0), (x, y0 + (y1 - y0) * p)] + ([(x - 10, y1)] if p >= 1 else []), color, 4, a)


def arc_bracket(k, cx, cy, r, f0, f1, a=1.0, p=1.0):
    """A tomato arc just outside the gauge between two marks (fractions of a turn)."""
    if a <= 0.003:
        return
    rr = (r + 4) * 190 / 156 + 22
    n = 8
    d0, d1 = f0 * 360.0, f1 * 360.0
    k.line([polar(cx, cy, rr, d0 + (d1 - d0) * j / n) for j in range(n + 1)], TOM, 4, a, p=p)


def tags_pair(k, ft, tf, bt, tb, x, y, size=20):
    """A fraction tag and its bits tag beside it, left aligned from x."""
    k.tag(ft, x, y, tf, None, size=size, align="l")
    w = k.tw(ft, size, "head")
    k.tag(bt, x + w + 38, y, tb, None, size=size, color=TOM, align="l")
    return x + w + 38 + k.tw(bt, size, "head")


def leader(k, f, cx, cy, r, tx, ty, t0, extra=8, color=TOM):
    """A thin leader from the gauge mark at fraction f of a turn to a tag whose left edge is at (tx, ty)."""
    x0, y0 = gauge_xy(cx, cy, r, f, extra)
    k.line([(x0, y0), (tx - 10, ty - 7)], color, 2, ap(k, t0, 0.3))


def clip_sheet(k, x, y, s=1.2, names=(), a=1.0):
    k.spr("clipboard", x, y, s, a)


# ---- scenes

def s02(k):
    room(k)
    k.spr("desk-monitor", 600, 330, 1.15, 1.0, anchor="c")
    lit = ap(k, at(k, "thinnest"), 0.4)
    wheel(k, 600, 300, 42, STORY_SHARES, STORY_NAMES, rot=-16.2, lit=0, lit_a=lit)
    k.spr("desk-phone", 180, 520, 1.0)
    pic_bubble(k, 180, 430, ap(k, at(k, "salad"), 0.3), ("salad",), 90, 50)


def s03(k):
    paper(k)
    t1, t2, t3 = at(k, "chance"), at(k, "entropy"), at(k, "undo")
    a1, a2, a3 = k.span(t1, t2), k.span(t2, t3), k.span(t3, None)
    if a1 > 0:
        k.keyword("CHANCE BECOMES A READING", t1, t2)
        laid_wheel(k, 600, 380, 110, "salad", a=a1, lit=True)
    if a2 > 0:
        k.keyword("THE SURPRISE TO EXPECT", t2, t3)
        seq = ("cookie", "cookie", "dip", "cookie", "salad", "cookie", "dip")
        mini_strip(k, seq, 170, 140, 380, t2 + 0.2, r=40, a=a2)
    if a3 > 0:
        k.keyword("A SURPRISE UNDONE", t3, None)
        wheel(k, 600, 380, 110, (1, 1, 1, 1), a=a3)


def s04(k):
    paper(k)
    k.tag("WHY AI CARES", 600, 80, at(k, "matters"), None, size=32, color=TOM)
    k.rect(280, 180, 640, 70, PAPERL, stroke=INK, sw=3, a=ap(k, at(k, "loss")))
    shares = (0.18, 0.12, 0.28, 0.08, 0.34)
    x = 300
    drop = ap(k, at(k, "word"), 0.5)
    for i, s in enumerate(shares):
        w = 600 * s
        k.tile(x, 280, w, 70, "word", ap(k, at(k, "surprise")))
        if i == 3:
            k.rect(x, 280, w, 70, None, stroke=TOM, sw=4, a=ap(k, at(k, "word")))
            if drop > 0.05:
                k.tile(560, 180, 80, 70, "word", drop)
        x += w
    p = ap(k, at(k, "came"), 0.9)
    sm = seams(shares)
    rot = lerp(-sm[3][0] - sm[3][1] * 0.0 - 20.0, -sm[3][0], eio(p))
    wheel(k, 420, 500, 80, shares, None, rot=rot, a=ap(k, at(k, "came"), 0.4), icons=False, lit=3, lit_a=p)
    far_spoke(k, 420, 500, 80, sm[3][1] - sm[3][0], a=p)
    k.tag("THE LOSS", 700, 520, at(k, "came"), None, size=26, color=TOM)


def s08(k):
    room(k)
    taker(k, 220, FLOOR, "sure", 0.75)
    k.spr("desk-monitor", 700, 360, 1.15, anchor="c")
    k.tag("OUR STORY'S GUESS", 700, 80, at(k, "story"), None, size=26)
    k.text("Anything on the side?", 700, 140, 26, INK, "hand", a=ap(k, at(k, "guess")))
    wheel(k, 700, 330, 44, STORY_SHARES, STORY_NAMES, rot=-16.2, a=ap(k, at(k, "Wheel")), lit=0, lit_a=0.4)
    k.tag("THE ORDER WHEEL", 1000, 180, at(k, "Wheel"), None, size=24)
    k.tag("cookie share: about 0.665", 1000, 280, at(k, "0.665"), None, size=22)
    k.tag("dip share: about 0.245", 1000, 340, at(k, "0.245"), None, size=22)
    k.tag("salad share: about 0.090", 1000, 400, at(k, "0.090"), None, size=22)


def s09(k):
    room(k)
    k.spr("desk-monitor", 700, 360, 1.15, anchor="c")
    k.spr("desk-phone", 200, 520, 0.9)
    k.bubble("AND A SIDE SALAD", 200, 430, at(k, "word"), at(k, "same") - 0.05)
    k.tag("NOBODY SPINS", 360, 80, at(k, "Nobody"), at(k, "same"), size=26)
    wheel(k, 700, 330, 44, STORY_SHARES, STORY_NAMES, rot=-16.2, pointer=False, lit=0, lit_a=ap(k, at(k, "thinnest"), 0.4) * 0.5)
    p = ap(k, at(k, "pointer"), 0.5)
    k.spr("wheel-pointer", 700, 330 - 44 + 6 - (1 - p) * 70, 0.55, p, anchor=(22, 42))
    k.tag("THE AGENT'S GUESS", 1000, 300, at(k, "guess"), None, size=24)


def s10(k):
    room(k)
    k.spr("desk-monitor", 700, 360, 1.15, anchor="c")
    wheel(k, 700, 300, 64, STORY_SHARES, STORY_NAMES, rot=-16.2)
    ds = ap(k, at(k, "stand"), 0.4)
    draw_stand(k, 700, 300, 64, a=ds)
    draw_gauge(k, 700, 300, 64, a=ap(k, at(k, "rim"), 0.5))
    k.tag("THE SURPRISE METER", 1000, 230, at(k, "Meter"), None, size=24, color=TOM)
    k.tag("our teaching instrument", 1000, 300, at(k, "instrument"), None, size=22)
    k.tag("a halving gauge", 1000, 370, at(k, "halving"), None, size=22)


def s11(k):
    paper(k)
    cx, cy, r = 400, 390, 120
    p = ap(k, at(k, "Lay"), 1.4)
    wheel(k, cx, cy, r, STORY_SHARES, STORY_NAMES, rot=salad_rot(p), gauge=True, lit=0, lit_a=p)
    done = ap(k, at(k, "between"), 0.5) if p >= 0.99 else 0.0
    far_spoke(k, cx, cy, r, turn_deg(STORY_SHARES[0]), a=done, q=True)
    arc_bracket(k, cx, cy, r, 1 / 16, 1 / 8, a=done, p=done)
    k.tag("THE SURPRISE", 900, 330, at(k, "surprise"), None, size=26, color=TOM)
    k.keyword("COUNT THE BITS", at(k, "count"), k.n1 + 0.05)
    k.partcard("THE TRICK", k.n1, k.T, over=True)


def s12(k):
    paper(k)
    cx, cy, r = 330, 380, 120
    cues = [at(k, "1/2"), at(k, "1/4"), at(k, "1/8"), at(k, "1/16"), at(k, "1/32"), at(k, "whole")]
    upto = sum(1 for t in cues if t >= 0 and k.t >= t)
    wheel(k, cx, cy, r, STORY_SHARES, STORY_NAMES, gauge=True, upto=upto)
    for f, frac, bits, wf, wb, ty in ((1 / 32, "1/32", "5 bits", "1/32", "5", 150), (1 / 16, "1/16", "4 bits", "1/16", "4", 215),
                                      (1 / 8, "1/8", "3 bits", "1/8", "3", 280), (1 / 4, "1/4", "2 bits", "1/4", "2", 345)):
        tags_pair(k, frac, at(k, wf), bits, at(k, wb), 560, ty)
        leader(k, f, cx, cy, r, 560, ty, at(k, wf))
    tags_pair(k, "1/2", at(k, "1/2"), "1 bit", at(k, "1"), 470, 600)
    leader(k, 0.5, cx, cy, r, 470, 600, at(k, "1/2"), extra=40)
    end = tags_pair(k, "whole turn", at(k, "whole"), "0 bits", at(k, "0"), 80, 165)
    x0, y0 = polar(cx, cy, r + 8, 0.0)
    k.line([(x0, y0 - 4), (end + 8, 158)], TOM, 2, ap(k, at(k, "whole"), 0.3))
    k.tag("our teaching instrument", 900, 120, at(k, "gauge"), None, size=24)


def s13(k):
    room(k)
    t = at(k, "rings")
    k.who("customer-b", 78, FLOOR, 0.40, ap(k, t, 0.3))
    k.spr("hand-phone", 112, 528, 0.40, ap(k, t, 0.3))
    k.namecard("THE REGULAR", "orders his usual", 40, 80, t, t + 1.5)
    cx, cy, r = 640, 370, 120
    wheel(k, cx, cy, r, (0.97, 0.03), ("pepperoni", None), a=ap(k, at(k, "usual")), gauge=True)
    far_spoke(k, cx, cy, r, turn_deg(0.97), a=ap(k, at(k, "far"), 0.5))
    k.tag("BARELY ANY SURPRISE", 960, 200, at(k, "barely"), None, size=26, color=TOM)


def s14(k):
    paper(k)
    k.bubble("DELIVERY OR COLLECTION?", 300, 140, at(k, "Delivery"), at(k, "Two") - 0.05)
    cx, cy, r = 700, 390, 120
    aw = ap(k, at(k, "Two"))
    p = ap(k, at(k, "Lay"), 1.2)
    wheel(k, cx, cy, r, (0.5, 0.5), None, rot=lerp(-60, 0, eio(p)), a=aw, gauge=True, lit=0, lit_a=p)
    if aw > 0.5:
        scooter(k, cx + 60, cy, aw)
        shop_door(k, cx - 60, cy, aw)
    far_spoke(k, cx, cy, r, 180.0, a=ap(k, at(k, "mark"), 0.4) if p >= 0.99 else 0.0)
    k.tag("1/2", 790, 590, at(k, "1/2"), None, size=22, align="l")
    k.tag("1 bit", 860, 590, at(k, "1"), None, size=22, color=TOM, align="l")
    k.keyword("ONE HALVING, 1 BIT", at(k, "1"), None)


def s15(k):
    paper(k)
    rows = ((220, 0.25, "0.25", "chance 0.25", "2 bits", "2"), (600, 0.125, "1/8", "chance 1/8", "3 bits", "3"),
            (980, 1.0, "certain", "a certain answer", "0 bits", "0"))
    for cx, chance, cue_w, label, bits, bw in rows:
        r = 92
        ap_ = ap(k, at(k, cue_w), 0.5) if cue_w != "certain" else ap(k, at(k, "certain"), 0.5)
        wheel(k, cx, 370, r, (chance, 1 - chance) if chance < 1 else (1.0,), None, a=1.0, gauge=True, icons=False)
        far_spoke(k, cx, 370, r, turn_deg(chance), a=ap(k, at(k, bw), 0.4))
        k.tag(label, cx, 190, at(k, cue_w), None, size=22)
        k.tag(bits, cx + 20, 590, at(k, bw), None, size=22, color=TOM)


def s16(k):
    room(k)
    k.who("shift-manager", 220, FLOOR, 0.85)
    k.namecard("THE SHIFT MANAGER", "tries the obvious rule", 40, 60, 0.0, 1.5)
    wheel(k, 520, 280, 80, STORY_SHARES, STORY_NAMES)
    k.spr("clipboard", 900, 520, 1.6)
    k.tag("SURPRISE", 900, 200, at(k, "surprise"), None, size=26)
    pic(k, "salad", 820, 280, 0.22, ap(k, at(k, "salad")))
    k.text("about 0.090", 920, 286, 26, INK, "hand", a=ap(k, at(k, "0.090")))
    pic(k, "cookie", 820, 350, 0.22, ap(k, at(k, "cookie")))
    k.text("about 0.665", 920, 356, 26, INK, "hand", a=ap(k, at(k, "0.665")))
    ring(k, 880, 352, 108, 38, ap(k, at(k, "bigger")))


def s17(k):
    paper(k)
    k.spr("clipboard", 160, 520, 1.2)
    pic(k, "salad", 125, 370, 0.16)
    k.text("about 0.090", 185, 376, 17, INK, "hand", a=ap(k, at(k, "share")))
    pic(k, "cookie", 125, 420, 0.16)
    k.text("about 0.665", 185, 426, 17, INK, "hand", a=ap(k, at(k, "share")))
    k.line([(102, 348), (122, 452)], INK, 3, ap(k, at(k, "reading")))
    k.tag("THESE ARE SHARES", 160, 200, at(k, "share"), None, size=24)
    laid_wheel(k, 500, 380, 90, "cookie", a=ap(k, at(k, "gauge"), 0.5), gauge=True)
    laid_wheel(k, 860, 380, 90, "salad", a=ap(k, at(k, "thinner"), 0.5), gauge=True)
    k.keyword("THINNER WEDGE, MORE BITS", at(k, "thinner"), None)


def s18(k):
    paper(k)
    cx, cy, r = 300, 390, 110
    wheel(k, cx, cy, r, (0.5, 0.5), None, rot=0.0, gauge=True, icons=False)
    far_spoke(k, cx, cy, r, 180.0, a=ap(k, at(k, "Halvings"), 0.5))
    k.tag("EPISODE 4", 860, 110, at(k, "4"), None, size=24)
    k.tag("halvings are bits: 1 bit each", 860, 200, at(k, "1", 1), None, size=22)
    k.tag("shrinks by e, about 2.718", 860, 290, at(k, "2.718"), None, size=22)
    k.tag("natural units: 1 natural unit each", 860, 380, at(k, "1", 2), None, size=22)
    k.tag("1 bit is about 0.6931 natural units", 860, 470, at(k, "0.6931"), None, size=22, color=TOM)


def s19(k):
    paper(k)
    k.tag("THE FORMULA, COMING LATER", 600, 90, at(k, "formula"), None, size=24)
    cues = (("cookie", "0.41", 220), ("dip", "1.41", 600), ("salad", "2.41", 980))
    for name, word, cx in cues:
        al = ap(k, cue(k, "sides", word), 0.5)
        laid_wheel(k, cx, 330, 75, name, a=al, gauge=True, icons=True)
        k.tag(f"about {word} natural units", cx, 520, at(k, word), None, size=22)


def s20(k):
    paper(k)
    cx, cy, r = 400, 380, 120
    laid_wheel(k, cx, cy, r, "salad", gauge=True, lit=True)
    arc_bracket(k, cx, cy, r, 1 / 16, 1 / 8, a=ap(k, at(k, "between"), 0.4), p=ap(k, at(k, "between"), 0.8))
    k.tag("1/8 mark: 3 bits", 640, 300, at(k, "3"), None, size=24, color=TOM, align="l")
    leader(k, 1 / 8, cx, cy, r, 640, 300, at(k, "3"))
    k.tag("1/16 mark: 4 bits", 640, 220, at(k, "4"), None, size=24, color=TOM, align="l")
    leader(k, 1 / 16, cx, cy, r, 640, 220, at(k, "4"))
    k.tag("THE SALAD'S SURPRISE", 800, 440, at(k, "salad's"), None, size=24)


def s21(k):
    paper(k)
    rows = (("cookie", "0.41", "2", 170), ("dip", "1.41", "1", 330), ("salad", "2.41", "0", 490))
    for name, nat, sc_, y in rows:
        k.spr("score-card-blank", 170, y, 0.5, anchor="c")
        pic(k, name, 110, y, 0.16)
        k.num(sc_, 180, y + 8, 26, at(k, sc_))
        k.tag(f"about {nat} natural units", 300, y + 8, 0.0, None, size=22, align="l")
    xs = 880
    vbracket(k, xs, 170, 490, TOM, ap(k, at(k, "exactly")), ap(k, at(k, "exactly"), 0.8))
    k.tag("exactly 2 natural units", 960, 330, at(k, "exactly"), None, size=22, align="l")


def meal_pile(k, y, upto=1):
    """The pile of 20 baskets with its ruler of halving ticks, no numerals."""
    pile(k, y)
    bit_scale(k, y - 24, 1.0, upto=6)


def s22(k):
    paper(k)
    k.keyword("SURPRISES ADD", at(k, "Surprises"), at(k, "Take"))
    k.tag("EPISODE 5", 200, 130, at(k, "5's"), None, size=22)
    y = 330
    ap_ = ap(k, at(k, "pile"), 0.5)
    pile(k, y, ap_)
    bit_scale(k, y - 24, ap_, upto=1)
    k.tag("the pile of 20 baskets", 1030, 230, at(k, "20"), None, size=22)
    pic(k, "pepperoni", 560, 200, 0.35, ap(k, at(k, "pepperoni")))
    k.tag("chance 0.5", 560, 270, at(k, "0.5"), None, size=22)
    kp = ap(k, at(k, "keeps", 1), 0.8)
    for i in range(KEPT[0]):
        pic(k, "pepperoni", PILE_X0 + PILE_S * (39 + PILE_STEP * i), y + 28, 0.14, kp)
    kept_bracket(k, KEPT[0], y + 90, a=kp, p=kp)
    halving_tick(k, HALVING_TICKS[0], y - 24, a=kp)
    k.tag("1 bit", pile_x(KEPT[0]) + 50, y + 100, at(k, "1"), None, size=22, color=TOM)
    pic(k, "garlic", 760, 200, 0.35, ap(k, at(k, "Garlic")))
    kg = ap(k, at(k, "keeps", 2), 0.8)
    kept_bracket(k, KEPT[1], y + 150, a=kg, p=kg)
    pic(k, "garlic", 28, y + 150, 0.17, kg)
    k.tag("about 1.32 bits", pile_x(KEPT[1]) + 120, y + 150, at(k, "1.32"), None, size=22, color=TOM)
    k.tag("chance 0.4 after it", pile_x(KEPT[1]) + 330, y + 150, at(k, "0.4"), None, size=22)


def s23(k):
    paper(k)
    y = 330
    meal_pile(k, y)
    ys = (430, 500, 570)
    items = ("pepperoni", "garlic", "cola")
    cue_c = ap(k, at(k, "cola"), 0.5)
    als = (1.0, 1.0, cue_c)
    for n, yy, item, al in zip(KEPT, ys, items, als):
        kept_bracket(k, n, yy, a=al, p=al)
        pic(k, item, 28, yy, 0.17, al)
    k.tag("1 bit", pile_x(KEPT[0]) + 50, ys[0], 0.0, None, size=22, color=TOM)
    k.tag("chance 0.5", pile_x(KEPT[0]) + 190, ys[0], 0.0, None, size=22)
    k.tag("about 1.32 bits", pile_x(KEPT[1]) + 120, ys[1], 0.0, None, size=22, color=TOM)
    k.tag("chance 0.4 after it", pile_x(KEPT[1]) + 330, ys[1], 0.0, None, size=22)
    k.tag("2 bits", pile_x(KEPT[2]) + 50, ys[2], at(k, "2"), None, size=22, color=TOM)
    k.tag("chance 0.25 after both", pile_x(KEPT[2]) + 250, ys[2], at(k, "0.25"), None, size=22)
    k.keyword("MULTIPLY CHANCES, ADD BITS", at(k, "multiplying"), at(k, "wheel"))
    k.tag("no new wheel is made for the meal", 800, 640, at(k, "wheel"), None, size=22)


def s24(k):
    paper(k)
    y = 220
    pile(k, y)
    bit_scale(k, y - 24, 1.0, upto=6)
    kept_bracket(k, KEPT[2], y + 70, a=ap(k, at(k, "basket"), 0.5), p=ap(k, at(k, "basket"), 0.7))
    for pos, word, bits, dx in ((HALVING_TICKS[4], "5", "5 bits", -25), (HALVING_TICKS[3], "4", "4 bits", 25)):
        tx, t0 = pile_tick_x(pos), at(k, word)
        k.line([(tx, y - 70), (tx, y - 48)], TOM, 2.5, ap(k, t0, 0.3))                 # a leader down to its own tick
        k.tag(bits, tx + dx, y - 78, t0, None, size=20, color=TOM)
    a_book = ap(k, 0.0, 0.35)
    blank_book(k, 250, 640, 1.15, a_book)
    a_page = a_book * ap(k, at(k, "Page"))
    pic(k, "pepperoni", 138, 500, 0.16, a_page)
    k.text("x", 162, 506, 18, INK, "hand", a=a_page)
    pic(k, "garlic", 186, 500, 0.16, a_page)
    k.text("x", 210, 506, 18, INK, "hand", a=a_page)
    pic(k, "cola", 226, 500, 0.16, a_page)
    k.tag("chance 0.05", 178, 575, at(k, "0.05"), None, size=18)
    for i, length in enumerate((42, 58, 78)):
        k.line([(300, 500 + i * 22), (300 + length, 500 + i * 22)], TOM, 3, a_book)
    k.tag("about 4.32 bits", 560, 575, at(k, "4.32"), None, size=22, color=TOM)


def s25(k):
    room(k)
    k.who("shift-manager", 160, FLOOR, 0.7)
    k.spr("clipboard", 280, 560, 1.15)
    for i, name in enumerate(NAMES):
        pic(k, name, 230 + i * 50, 430, 0.18)
        if i < 2:
            k.text("+", 255 + i * 50, 436, 22, INK, "hand")
    k.line([(210, 460), (350, 460)], INK, 2.5)
    k.text("3", 280, 490, 26, INK, "hand", a=ap(k, at(k, "3")))
    x0 = 560
    for i, (name, v) in enumerate(zip(NAMES, SURPRISE_NATS)):
        y = 150 + i * 70
        k.rect(x0, y - 18, v * 200, 36, ITEM_COLOUR[name], a=ap(k, at(k, "surprises")), stroke=INK, sw=3)
        pic(k, name, x0 - 34, y, 0.2, ap(k, at(k, "surprises")))
    k.tag("THE THREE SURPRISES", 700, 90, at(k, "surprises"), None, size=22)
    mx = x0 + PLAIN * 200
    k.line([(mx, 110), (mx, 340)], TOM, 4, ap(k, at(k, "1.41")))
    k.tag("plain average: about 1.41 natural units", 800, 400, at(k, "1.41"), None, size=22)


def s26(k):
    paper(k)
    k.tag("WRONG FOR THIS ROW", 600, 80, at(k, "Wrong"), None, size=26, color=TOM)
    mix = ("cookie", "cookie", "dip", "cookie", "salad", "cookie", "cookie", "dip")
    t0 = at(k, "short")
    mini_strip(k, mix, 110, 140, 330, t0, r=40)
    for i, name in enumerate(mix):
        pic(k, name, 110 + i * 140, 450, 0.17, ap(k, t0 + 0.12 * i, 0.2))
    k.tag("THE COOKIE COMES MOST OFTEN", 600, 560, at(k, "often"), None, size=24)
    k.tag("THE SHIFT MANAGER'S TALLY", 600, 620, at(k, "tally"), None, size=22)


def s27(k):
    paper(k)
    wheel(k, 140, 110, 44, STORY_SHARES, STORY_NAMES)
    mix = ("cookie", "cookie", "dip", "cookie", "salad", "cookie")
    mini_strip(k, mix, 330, 130, 130, at(k, "When"), r=36)
    y = 480
    nat_axis(k, y)
    p = ap(k, at(k, "settles"), 1.2)
    nat_mark(k, lerp(0.91, ENTROPY, p), y, ap(k, at(k, "settles"), 0.3))      # six calls average 0.91; the marker waits for "settles"
    k.tag("natural units", nat_x(3) + 30, y + 44, at(k, "When"), None, size=20, align="l")
    k.tag("running average: about 0.83 natural units", 600, 560, at(k, "0.83"), None, size=22)


def s28(k):
    paper(k)
    y = 500
    nat_axis(k, y)
    k.keyword("THE SURPRISE TO EXPECT", at(k, "expect"), at(k, "certain"))
    nat_mark(k, ENTROPY, y)
    k.tag("ENTROPY", nat_x(ENTROPY) + 10, 400, at(k, "entropy"), None, size=24, color=TOM, align="r")
    a0 = ap(k, at(k, "certain"), 0.5)
    wheel(k, 150, 170, 44, (1.0,), None, a=a0)
    nat_mark(k, 0.0, y, ap(k, at(k, "0")), h=70)
    k.tag("0 natural units", nat_x(0) + 10, 560, at(k, "0"), None, size=20)
    a1 = ap(k, at(k, "thirds"), 0.5)
    wheel(k, 150, 300, 44, (1, 1, 1), NAMES, a=a1)
    nat_mark(k, THIRDS, y, ap(k, at(k, "1.099")), h=90)
    k.tag("equal thirds: about 1.099 natural units", nat_x(THIRDS) + 250, 345, at(k, "1.099"), None, size=20)


def s31(k):
    paper(k)
    wheel(k, 140, 110, 44, STORY_SHARES, STORY_NAMES)
    mix = ("cookie", "dip", "salad", "cookie", "dip", "salad")
    mini_strip(k, mix, 330, 130, 130, at(k, "often"), gap=0.1, r=36)
    y = 480
    nat_axis(k, y)
    nat_mark(k, PLAIN, y, ap(k, at(k, "plain"), 0.4))
    k.tag("plain average: about 1.41 natural units", 600, 560, at(k, "1.41"), None, size=22)


def s32(k):
    paper(k)
    tally_equal(k, 170, 640, 0.8)
    wheel(k, 1000, 160, 50, STORY_SHARES, STORY_NAMES)
    k.tag("CALLERS FOLLOW", 170, 420, at(k, "callers"), at(k, "agent"), size=22)
    k.tag("THE AGENT SCORES WITH", 1000, 70, at(k, "scores"), None, size=22)
    y = 330
    nat_axis(k, y)
    nat_mark(k, PLAIN, y, ap(k, at(k, "cross"), 0.4))
    k.tag("CROSS ENTROPY", nat_x(PLAIN), 220, at(k, "cross"), None, size=24, color=TOM)


def s33(k):
    paper(k)
    x = 600
    column(k, x)
    wheel(k, 250, 150, 44, (1, 1, 1), NAMES, a=ap(k, at(k, "thirds")) * 0.9)
    wheel(k, 950, 150, 44, STORY_SHARES, STORY_NAMES, a=ap(k, at(k, "both"), 0.4))
    col_mark(k, x, THIRDS, ap(k, at(k, "1.099")))
    k.tag("scored with thirds: about 1.099 natural units", 260, col_y(THIRDS) + 6, at(k, "1.099"), None, size=20)
    col_mark(k, x, PLAIN, ap(k, at(k, "both")), color=INK)
    k.tag("cross entropy, gym shop", 920, col_y(PLAIN) - 24, at(k, "both"), None, size=20)
    k.tag("THE LEAST", 260, 260, at(k, "least"), None, size=22)


def s34(k):
    s33(k)
    x = 600
    col_hatch(k, x, THIRDS, PLAIN, ap(k, at(k, "hatched")))
    k.tag("about 0.309 natural units", 665, (col_y(THIRDS) + col_y(PLAIN)) / 2, at(k, "0.309"), None, size=20, align="l")
    k.tag("THE EXTRA SURPRISE", 900, 520, at(k, "extra"), at(k, "KL"), size=20)
    k.tag("THE KL DIVERGENCE", 300, 520, at(k, "KL"), None, size=22, color=TOM)


def s35(k):
    paper(k)
    x = 600
    column(k, x)
    p = ap(k, at(k, "match"), 1.0)
    shares = tuple(lerp(a, 1 / 3, p) for a in STORY_SHARES)
    wheel(k, 300, 130, 40, shares, STORY_NAMES)
    wheel(k, 900, 130, 40, (1, 1, 1), STORY_NAMES)
    v = lerp(PLAIN, THIRDS, p)
    col_mark(k, x, THIRDS, 1.0)
    col_mark(k, x, v, 1.0, color=INK)
    if p < 0.98:
        col_hatch(k, x, THIRDS, v, 1.0 - p)
    else:
        k.tag("rows match: 0 natural units", 880, 420, at(k, "0"), None, size=22)
    k.tag("the gauge has no length for this", 300, 500, at(k, "gauge"), None, size=22)


def s37(k):
    paper(k)
    wheel(k, 160, 110, 44, (1, 1, 1), NAMES)
    for i, name in enumerate(NAMES):
        al = ap(k, at(k, "every"), 0.5)
        wheel(k, 480 + i * 170, 220, 44, (1, 1, 1), NAMES, rot=-120 * i, a=al, icons=False)
        far_spoke(k, 480 + i * 170, 220, 44, 120.0, a=al)
    y = 500
    nat_axis(k, y)
    nat_mark(k, THIRDS, y, ap(k, at(k, "1.099")))
    k.tag("about 1.099 natural units", 600, 580, at(k, "1.099"), None, size=22)


def s38(k):
    paper(k)
    taker(k, 80, 330, "sure", 0.30, ap(k, at(k, "real")))
    wheel(k, 300, 140, 44, STORY_SHARES, STORY_NAMES, a=ap(k, at(k, "real")))
    wheel(k, 700, 140, 44, (1, 1, 1), NAMES)
    x = 600
    column(k, x)
    col_mark(k, x, THIRDS)
    col_mark(k, x, ENTROPY, ap(k, at(k, "0.83")), color=INK)
    col_hatch(k, x, ENTROPY, THIRDS, ap(k, at(k, "hatch")))
    k.tag("the wheel's entropy: about 0.83 natural units", 290, col_y(ENTROPY) + 10, at(k, "0.83"), None, size=20)
    k.tag("about 0.266 natural units", 665, (col_y(THIRDS) + col_y(ENTROPY)) / 2, at(k, "0.266"), None, size=20, align="l")


def s39(k):
    paper(k)
    swap = at(k, "Swap")
    swapped = swap >= 0 and k.t >= swap
    xa, xb = 350, 850
    column(k, xa, top=2.0)
    column(k, xb, top=2.0)
    k.tag("GYM SHOP", xa, 130, at(k, "shops"), None, size=20)
    k.tag("FRIDAY'S TOWN SHOP", xb, 130, at(k, "shops"), None, size=20)
    gym, town = (PLAIN, THIRDS), (THIRDS, ENTROPY)
    ga, tw_ = (town, gym) if swapped else (gym, town)
    for x, (v1, v0) in ((xa, ga), (xb, tw_)):
        col_mark(k, x, v0, 1.0)
        col_mark(k, x, v1, 1.0, color=INK)
        col_hatch(k, x, v0, v1, 1.0)
    thirds, chain = ((1, 1, 1), None), (STORY_SHARES, STORY_NAMES)
    ca, aa = (chain, thirds) if swapped else (thirds, chain)           # the swap trades the two rows' jobs, so the hatch above follows
    wheel(k, 200, 195, 34, ca[0], ca[1], a=0.9)
    wheel(k, 480, 195, 34, aa[0], aa[1], a=0.9)
    wheel(k, 700, 195, 34, aa[0], aa[1], a=0.9)
    wheel(k, 1000, 195, 34, ca[0], ca[1], a=0.9)
    k.tag("CALLERS", 200, 250, 0.0, None, size=16)
    k.tag("AGENT EXPECTS", 480, 250, at(k, "expects"), None, size=16)
    k.tag("CALLERS", 700, 250, at(k, "callers"), None, size=16)
    k.tag("AGENT EXPECTS", 1000, 250, at(k, "expects"), None, size=16)
    k.who("shift-manager", 80, FLOOR, 0.48)
    k.keyword("SWAP, AND IT CHANGES", swap, None)


def s40(k):
    paper(k)
    k.keyword("UNDO THE AVERAGE", at(k, "Undo"), None)
    cx, cy, r = 700, 390, 130
    k.rect(cx - r, cy - r, 2 * r, 2 * r, None, r=r, stroke=INK, sw=4)
    k.rect(cx - 9, cy - 9, 18, 18, PAPERL, r=9, stroke=INK, sw=3)
    k.spr("wheel-pointer", cx, cy - r + 6, 0.55, 1.0, anchor=(22, 42))
    k.spr("counter-card", 300, 300, 1.0, anchor="c")
    k.tag("EQUAL WEDGES", 300, 200, at(k, "wedges"), None, size=22)
    k.num("1", 300, 310, 36, at(k, "1"))


def s41(k):
    paper(k)
    cx, cy, r = 300, 390, 110
    laid_wheel_q = ap(k, at(k, "0.25"), 0.5)
    wheel(k, cx, cy, r, (0.25, 0.75), None, gauge=True, icons=False, a=1.0)
    far_spoke(k, cx, cy, r, 90.0, a=laid_wheel_q)
    k.tag("2 bits", 520, 390, at(k, "2", 1), None, size=22, color=TOM)
    k.tag("chance 0.25", 300, 200, at(k, "0.25"), None, size=22)
    n = 1
    if at(k, "2", 2) >= 0 and k.t >= at(k, "2", 2):
        n = 2
    if at(k, "4") >= 0 and k.t >= at(k, "4"):
        n = 4
    k.spr("counter-card", 860, 190, 0.9, anchor="c")
    k.num(str(n), 860, 200, 34, at(k, "2", 2) if n == 2 else (at(k, "4") if n == 4 else 0.0))
    wheel(k, 860, 400, 100, tuple([1] * n))
    k.tag("times e", 600, 560, cue(k, "e"), None, size=24, color=TOM)
    arrow(k, (690, 556), (740, 556), TOM, 3, ap(k, cue(k, "e"), 0.4))


def s42(k):
    paper(k)
    k.keyword("PERPLEXITY", at(k, "perplexity"), None)
    y = 520
    nat_axis(k, y)
    nat_mark(k, ENTROPY, y)
    k.tag("the wheel's entropy: about 0.832 natural units", 420, 440, at(k, "0.832"), None, size=20)
    k.spr("counter-card", 300, 230, 0.85, anchor="c")
    k.num("2.30", 300, 238, 26, at(k, "2.30"))
    k.tag("about 2.30 equal wedges", 300, 305, at(k, "2.30"), None, size=18)
    wheel(k, 700, 240, 44, (0.435, 0.435, 0.13), None, a=ap(k, at(k, "fewer")))
    wheel(k, 880, 240, 44, (1, 1, 1), None, a=ap(k, at(k, "thirds")))
    k.tag("FEWER THAN 3", 700, 330, at(k, "3"), None, size=20)
    k.tag("3 equal wedges", 880, 330, at(k, "3", 2), None, size=20)
    pic(k, "cookie", 560, 230, 0.25, ap(k, at(k, "cookie")))


def s43(k):
    paper(k)
    cx, cy, r = 330, 390, 110
    q = at(k, "entropy's")
    p = ap(k, q, 0.9) if q >= 0 else 0.0
    share = lerp(0.25, 0.435, p)
    wheel(k, cx, cy, r, (share, 1 - share), None, gauge=True, icons=False)
    far_spoke(k, cx, cy, r, turn_deg(share), a=ap(k, at(k, "mark"), 0.4))
    k.tag("2 bits: the quarter turn mark", 560, 390, at(k, "2"), q if q >= 0 else None, size=22, color=TOM)
    k.tag("about 0.435 of a turn", 330, 600, at(k, "0.435"), None, size=22)
    w4 = ap(k, at(k, "4"), 0.4)
    en = ap(k, at(k, "2.30"), 0.5)
    shares = (1, 1, 1, 1) if en < 0.5 else (0.435, 0.435, 0.13)
    wheel(k, 880, 390, 110, shares, None, a=w4 if en < 0.5 else 1.0)
    k.tag("4 equal wedges fill the turn", 880, 200, at(k, "4"), q if q >= 0 else None, size=22)
    k.tag("about 2.30 fill it", 880, 600, at(k, "2.30"), None, size=22, color=TOM)


def s44(k):
    paper(k)
    cx, cy, r = 230, 390, 95
    wheel(k, cx, cy, r, (0.25, 0.75), None, gauge=True, icons=False)
    far_spoke(k, cx, cy, r, 90.0, a=1.0)
    k.tag("2 bits", 400, 390, at(k, "2"), None, size=22, color=TOM)
    k.tag("THE SAME SURPRISE", 600, 90, at(k, "same"), None, size=24)
    k.tag("about 1.386 natural units", 560, 250, at(k, "1.386"), None, size=22)
    a4 = ap(k, at(k, "4"), 0.5)
    wheel(k, 920, 390, 100, (1, 1, 1, 1), None, a=a4)
    k.tag("4 wedges", 920, 540, at(k, "4"), None, size=22)
    au = ap(k, at(k, "Undone"))
    arrow(k, (440, 440), (800, 440), BASIL, 3, au)
    k.tag("undone in bits", 620, 480, at(k, "Undone"), None, size=18)
    arrow(k, (700, 270), (820, 340), BASIL, 3, au)
    k.tag("undone in natural units", 960, 220, at(k, "Undone"), None, size=18)


def s45(k):
    room(k)
    k.who("shift-manager", 180, FLOOR, 0.85)
    k.spr("clipboard", 780, 560, 2.05)
    k.tag("about 1.386 natural units", 780, 248, at(k, "1.386"), None, size=18)
    k.tag("as bits", 780, 300, at(k, "bits"), None, size=18)
    k.tag("about 2.61 wedges", 780, 338, at(k, "2.61"), None, size=18)
    arrow(k, (780, 262), (780, 286), INK, 3, ap(k, at(k, "bits")))
    k.tag("2 bits", 780, 376, at(k, "2"), None, size=18)
    k.tag("as natural units", 780, 418, at(k, "7.39"), None, size=17)
    k.tag("about 7.39 wedges", 780, 460, at(k, "7.39"), None, size=17)
    arrow(k, (780, 390), (780, 404), INK, 3, ap(k, at(k, "7.39")))
    k.line([(768, 266), (792, 282)], INK, 3, ap(k, at(k, "2.61")))
    k.line([(768, 392), (792, 406)], INK, 3, ap(k, at(k, "7.39")))
    k.tag("WRONG UNIT", 780, 506, at(k, "Then"), None, size=22, color=TOM)


def s46(k):
    s45(k)
    wheel(k, 1100, 200, 42, (1, 1, 1, 1), a=ap(k, at(k, "Undo")))
    arrow(k, (980, 150), (1050, 180), BASIL, 3, ap(k, at(k, "Undo")))
    arrow(k, (980, 250), (1050, 220), BASIL, 3, ap(k, at(k, "Undo")))
    tick(k, 960, 148, ap(k, at(k, "Undo")))
    tick(k, 960, 252, ap(k, at(k, "Undo")))
    k.keyword("ITS OWN UNIT", at(k, "unit"), k.T - 0.6)


def s47(k):
    paper(k)
    k.partcard("THE NAMES", 0.0, at(k, "is"), over=True)
    cx, cy, r = 300, 400, 105
    laid_wheel(k, cx, cy, r, "salad", gauge=True)
    k.tag("SURPRISE", 800, 190, at(k, "Surprise"), None, size=24, color=TOM)
    k.text("the log of one over the chance", 800, 260, 28, INK, "hand", a=ap(k, at(k, "log")))
    k.tag("ENTROPY", 800, 430, at(k, "Entropy"), None, size=24)
    k.spr("score-card-blank", 800, 520, 0.75, ap(k, at(k, "Shannon")), anchor="c")
    k.text("SHANNON", 800, 508, 22, INK, "head", a=ap(k, at(k, "Shannon")))
    k.num("1948", 800, 542, 22, at(k, "1948"))


def s49(k):
    paper(k)
    shares = (0.3, 0.2, 0.15, 0.2, 0.15)
    x = 200
    outlined = 200
    for i, s in enumerate(shares):
        w = 800 * s
        k.tile(x, 140, w, 60, "word")
        if i == 3:
            outlined = x + w / 2
            k.rect(x, 140, w, 60, None, stroke=TOM, sw=4, a=ap(k, at(k, "came")))
        x += w
    cx_ = 200
    for i, s_ in enumerate(shares):
        wc = 800 * s_
        k.rect(cx_, 260, wc, 60, ITEM_COLOUR["plain"] if i == 3 else PAPERL, stroke=INK, sw=3, a=ap(k, at(k, "happened")))
        cx_ += wc
    k.tag("WHAT HAPPENED", 600, 250, at(k, "happened"), None, size=20)
    k.line([(outlined, 200), (outlined, 260)], SOFT, 2.5, ap(k, at(k, "word")))
    k.tag("THE WORD THAT CAME", outlined, 345, at(k, "word"), None, size=20)
    sm = seams(shares)
    p = ap(k, at(k, "surprise"), 1.0)
    wheel(k, 330, 520, 70, shares, None, rot=lerp(0.0, -sm[3][0], eio(p)), gauge=True, icons=False, lit=3, lit_a=p)
    far_spoke(k, 330, 520, 70, sm[3][1] - sm[3][0], a=p)
    k.tag("COUNTED ZERO TIMES", 360, 305, at(k, "average"), None, size=20)
    k.keyword("THE LOSS", at(k, "loss"), None)


def s50(k):
    room(k)
    k.tag("OUR SIDE WHEEL", 400, 60, at(k, "side"), None, size=22)
    laid_wheel(k, 400, 330, 105, "salad", gauge=True)
    k.spr("order-ticket", 900, 560, 0.7, ap(k, at(k, "salad")))
    pic(k, "salad", 900, 450, 0.22, ap(k, at(k, "salad")))
    k.tag("the loss: about 2.41 natural units", 900, 200, at(k, "2.41"), None, size=22)


def s51(k):
    paper(k)
    k.keyword("TWO READINGS", at(k, "two"), at(k, "salad's"))
    laid_wheel(k, 300, 400, 90, "salad", gauge=True, a=ap(k, at(k, "rarity"), 0.5))
    k.tag("RARITY, ON THE GAUGE", 300, 190, at(k, "rarity"), None, size=22, color=TOM)
    k.spr("doubt-track", 845, 460, 1.342, anchor="c")
    k.spr("sound-line-clean", 860, 380, 0.8, anchor="c")
    k.spr("doubt-marker", 980, 450, 0.8, ap(k, at(k, "doubt")), anchor=(18, 124))
    k.tag("DOUBT, ON THE INK TRACK", 860, 550, at(k, "doubt"), None, size=22)


def s52(k):
    paper(k)
    k.spr("doubt-track", 600, 400, 1.5, anchor="c")
    for i in range(6):
        k.tile(200 + i * 70, 160, 64, 48, "word", ap(k, at(k, "transcript")))
    k.spr("score-card-blank", 900, 180, 0.7, ap(k, at(k, "likelihood")), anchor="c")
    k.tag("LOG LIKELIHOOD", 900, 120, at(k, "likelihood"), None, size=20)
    t_minus = cue(k, "minus", "minus it")
    show_minus = ap(k, at(k, "negative")) * (0.0 if k.t >= t_minus else 1.0)
    k.text("-", 870, 190, 36, INK, "hand", a=show_minus)
    k.line([(900, 180), (950, 190), (930, 200)], SOFT, 2, ap(k, at(k, "negative")))
    p = ap(k, t_minus, 0.8)
    nx = lerp(980, 620, p)
    k.spr("doubt-marker", nx, 370, 0.85, anchor=(18, 124))
    arrow(k, (980, 430), (nx, 430), INK, 3.5, 1.0, p)
    k.tag("THE SURPRISE OF WHAT IT HEARD", 600, 520, at(k, "heard"), None, size=20)


def s53(k):
    paper(k)
    k.spr("sound-line-clean", 280, 60, 0.8, anchor="c")
    k.spr("sound-line-jagged", 900, 60, 0.8, anchor="c")
    for cx, jagged in ((280, False), (900, True)):
        laid_wheel(k, cx, 195, 42, "salad", gauge=True, icons=False)
        k.spr("doubt-track", cx, 360, 0.9, anchor="c")
        tw = 520 * 0.9
        x0 = cx - tw / 2
        for z in (0.25, 0.5, 0.75):
            k.line([(x0 + tw * z, 346), (x0 + tw * z, 374)], SOFT, 2)
        taker(k, cx, FLOOR + 40, "sure" if not jagged else "unsure", 0.5)
        nx = x0 + tw * (0.38 if jagged else 0.88)
        al = 1.0 if not jagged else ap(k, at(k, "high"))
        k.spr("doubt-marker", nx, 330, 0.7, al, anchor=(18, 124))
        arrow(k, (x0 + tw - 12, 392), (nx, 392), INK, 3, al)
    k.tag("NOT ASKED ABOUT", 280, 440, at(k, "asked"), None, size=20)
    k.bubble("DID YOU SAY SALAD?", 900, 445, at(k, "Did"), None)
    k.tag("IBM, 1977", 600, 60, at(k, "1977"), None, size=22)


def s55(k):
    paper(k)
    k.tag("THE FORMULA", 600, 70, at(k, "formula"), None, size=28, color=TOM)
    laid_wheel(k, 220, 250, 70, "salad", gauge=True, lit=True)
    k.text("the surprise of an outcome", 700, 380, 28, INK, "hand", a=ap(k, at(k, "log")))
    k.text("equals the log of one over its chance", 700, 430, 28, INK, "hand", a=ap(k, at(k, "chance")))
    arrow(k, (500, 250), (640, 250), BASIL, 3, ap(k, at(k, "chance")))
    k.tag("a chance", 500, 300, at(k, "chance"), None, size=20)
    arrow(k, (840, 250), (980, 250), TOM, 3, ap(k, at(k, "surprise")))
    k.tag("log", 740, 258, at(k, "log"), None, size=24)
    k.tag("its surprise", 980, 300, at(k, "surprise"), None, size=20)


def s56(k):
    paper(k)
    k.tag("IN CODE", 600, 70, at(k, "code"), None, size=28, color=TOM)
    lines = ["def surprise(chance):", "    return math.log(one / chance)",
             "def entropy(row):", "    return sum(c * surprise(c) for c in row)"]
    for i, line in enumerate(lines):
        k.text(line, 80, 160 + i * 36, 22, INK, "hand", align="l", a=ap(k, at(k, "code") + 0.1 * i))
    k.text("the entropy equals the sum over every outcome", 600, 360, 24, INK, "hand", a=ap(k, at(k, "expect")))
    k.text("of its chance times its surprise", 600, 400, 24, INK, "hand", a=ap(k, at(k, "weighted")))
    for i, n in enumerate(NAMES):
        pic(k, n, 200 + i * 70, 500, 0.25, ap(k, at(k, "row")))
    k.line([(180, 545), (390, 545)], TOM, 4, ap(k, at(k, "expect")))
    k.tag("A WEIGHTED SUM", 900, 80, at(k, "weighted"), None, size=22)


def s57(k):
    paper(k)
    k.text("the surprise of an outcome equals the log of one over its chance", 600, 80, 22, INK, "hand")
    k.text("the entropy equals the sum over every outcome of its chance times its surprise", 600, 120, 20, INK, "hand")
    laid_wheel(k, 300, 270, 75, "salad", gauge=True, icons=False)
    k.tag("log base 2: bits", 300, 440, at(k, "2"), None, size=22)
    y = 500
    k.tag("log base e: natural units", 860, 440, at(k, "e"), None, size=22)
    nat_axis(k, y, ap(k, at(k, "e"), 0.5))
    nat_mark(k, SURPRISE_NATS[2], y, ap(k, at(k, "e"), 0.5), h=60)


def s62(k):
    paper(k)
    k.tag("REMEMBER", 600, 70, 0.0, None, size=28, color=TOM)
    laid_wheel(k, 330, 380, 100, "cookie", gauge=True)
    laid_wheel(k, 830, 380, 100, "salad", gauge=True)
    k.tag("SURPRISE", 580, 200, at(k, "surprise"), None, size=24, color=TOM)


def s63(k):
    paper(k)
    k.tag("REMEMBER", 600, 70, 0.0, None, size=28, color=TOM)
    scored = at(k, "scores") >= 0 and k.t >= at(k, "scores")
    wheel(k, 160, 300, 50, STORY_SHARES if scored else (1, 1, 1), STORY_NAMES if scored else NAMES)
    mini_strip(k, ("cookie", "dip", "salad", "cookie", "dip", "salad"), 300, 100, 190, 0.2, r=36)
    x = 900
    column(k, x, top=2.4)
    col_mark(k, x, THIRDS, ap(k, at(k, "Entropy")), color=INK)
    k.tag("ENTROPY", 740, col_y(THIRDS) + 30, at(k, "Entropy"), None, size=22)
    if scored:
        k.tag("THE AGENT SCORES WITH", 220, 400, at(k, "scores"), None, size=20)
        col_mark(k, x, PLAIN, 1.0)
        k.tag("CROSS ENTROPY", 1060, col_y(PLAIN) - 40, at(k, "cross"), None, size=22)
        col_hatch(k, x, THIRDS, PLAIN, ap(k, at(k, "KL")))
        k.tag("THE KL DIVERGENCE", 1060, (col_y(THIRDS) + col_y(PLAIN)) / 2 + 22, at(k, "KL"), None, size=22, color=TOM)


def s64(k):
    paper(k)
    k.tag("REMEMBER", 600, 70, 0.0, None, size=28, color=TOM)
    wheel(k, 230, 330, 85, (0.25, 0.75), None, gauge=True, icons=False)
    far_spoke(k, 230, 330, 85, 90.0, a=1.0)
    k.tag("bits", 420, 335, at(k, "bits"), None, size=22)
    p = ap(k, at(k, "undoes"), 2.8)
    n = 1 if p < 0.35 else (2 if p < 0.7 else 4)
    wheel(k, 900, 330, 95, tuple([1] * n))
    y = 545
    nat_axis(k, y, 1.0, n=2)
    nat_mark(k, 1.386, y, 1.0)
    k.tag("natural units", 480, 610, at(k, "natural"), None, size=22)
    k.tag("PERPLEXITY", 600, 160, at(k, "Perplexity"), None, size=24, color=TOM)


def closed_book(k, x, y, s=1.0, a=1.0):
    """The order book shut: a cover, a spine and a band, no page and no numeral."""
    if a <= 0.003:
        return
    w, h = 190 * s, 250 * s
    k.rect(x - w / 2, y - h, w, h, TOM, r=10, a=a, stroke=INK, sw=3)
    k.rect(x - w / 2, y - h, 22 * s, h, BASIL, r=6, a=a, stroke=INK, sw=2)
    k.rect(x - w / 2 + 50 * s, y - h + 60 * s, w - 90 * s, 60 * s, PAPERL, r=6, a=a, stroke=INK, sw=2)


def s65(k):
    a_end = eio(k.p(k.n1 + 1.5, 0.6)) if k.d["words"] else 0.0
    if a_end < 0.999:
        with k.layer(max(0.0, 1.0 - a_end)):
            paper(k)
            wheel(k, 380, 340, 140, STORY_SHARES, STORY_NAMES, gauge=True)
            closed_book(k, 860, 500, 1.0)
            if k.d["words"]:
                k.tag("THE SEASON TEST", 600, 70, at(k, "test"), None, size=32, color=TOM)
    if a_end > 0:
        end_card(k, a_end)


SCENES = {name: f for name, f in list(globals().items()) if len(name) == 3 and name[0] == "s" and name[1:].isdigit()}


def draw(k):
    SCENES[k.id](k)
