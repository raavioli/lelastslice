"""The 61 scenes of the Softmax video, staged from flow-plan.md (in this folder) "Sequence".

One function per row of the plan, s01 to s61: the objects its "The viewer sees" column lists, moved as its
"Motion, in order" column says, on the word each cue waits for (k.w) and at the plan's pace. Kit pieces
(kit/gen/ep6.mjs for the new ones) plus the pieces whose size is the lesson, which are drawn here at the size
a scene needs: the strip of rim, the tile, the row frame and the wedges of the Order Wheel.

Rules the plan sets and this file keeps (flow-plan.md "Rules every row below obeys"):
- the number rule: a numeral is drawn only from the word that says it (k.num and k.tag on a spoken cue), and
  stays only inside its panel; a score that is not spoken shows as point marks (card_arcs);
- the one piece rule: an item keeps one colour (ITEM_COLOUR) as strip, tile and wedge;
- the strip rule: a strip is 10 cm times e for each score point (STRIPS_CM); length on screen is linear in cm;
- the ring rule: strips join end to end; spokes run from the seams to the hub; a wedge is filled hub to rim;
- the row rule: tiles edge to edge, each its share of the row, filling the frame exactly (fit, row);
- the wheel rule: wedges from the row's shares, pictures outside the rim, share inside its wedge, and the
  temperature dial drawn only by wheel(), so it is never apart from the wheel;
- the screen rule: chalk only on the dashed outline, hatching only past a strip a format cannot hold.

Geometry the tests read (tests/test_softmax_geometry.py, tests/test_softmax_rules.py, tests/test_softmax_kit.py):
softmax, ROW, FLAT, SHARP, SIZES, START_CM, STRIPS_CM, RIM_CM, fit, strip_lengths, wedge_turns, ITEM_COLOUR, DIAL, wheel_disc.
"""
import math

import skia

from lls_video.engine import manifest
from lls_video.engine import (BASIL, CHEESE, CRUST, INK, PAPER, PAPERL, SOFT, TOM, WHITE, WOOD,
                             clamp, eio, eo, back, lerp, walk, col)

FLOOR = 610            # where feet and stands rest
GREY = "#B4AEA2"       # a faint or hinted thing

# ---- mirrored from kit/gen/ep6.mjs (tests/test_softmax_kit.py reads both)
ITEM_COLOUR = {"cookie": "#F3DDAA", "dip": "#E9B8A5", "salad": "#BFD8A5", "add": "#7FB069", "no-thanks": "#E9E2D3", "plain": "#DCD5C6"}
DIAL = {"size": 200, "r": 74, "lo": -120, "hi": 150, "zero": -150, "face": 40}

# ---- the maths of the episode


def softmax(scores, T=1.0):
    """The shares of a row: e to each score over T, each out of the total."""
    sizes = [math.exp(s / T) for s in scores]
    tot = sum(sizes)
    return [v / tot for v in sizes]


NAMES = ("cookie", "dip", "salad")
SCORES = (2, 1, 0)
SIZES = tuple(math.exp(s) for s in SCORES)          # about 7.389, about 2.718 and 1
START_CM = 10.0
STRIPS_CM = tuple(START_CM * math.exp(s) for s in SCORES)  # 73.9, 27.2, 10
RIM_CM = sum(STRIPS_CM)                             # 111.1
TOTAL = sum(SIZES)                                  # about 11.107, the rim in start strips
LOG_RIM = math.log(TOTAL)                           # about 2.41
ROW, FLAT, SHARP = softmax(SCORES), softmax(SCORES, 2), softmax(SCORES, 0.5)
BUTTONS = softmax((2, 0))                           # 0.881 and 0.119
WORD_ROW = (0.46, 0.24, 0.15, 0.08, 0.07)
WORD_TINT = ("#F3D3C9", "#E9E2D3", "#D3E4D6", "#F4E2BD", "#DCD5C6")
CM_PX = 4.6                                          # pixels for one centimetre of rim
WEDGE_FILL = (ITEM_COLOUR["cookie"], ITEM_COLOUR["dip"], ITEM_COLOUR["salad"])



def fit(shares, span):
    """Widths that fill span exactly, in the proportions of shares (one next choice, edge to edge)."""
    tot = float(sum(shares))
    return [s / tot * span for s in shares]


def strip_lengths(sizes, unit):
    """A strip is as long as its size: unit long for a size of 1, or for 1 cm when unit is CM_PX."""
    return [s * unit for s in sizes]


def wedge_turns(shares):
    tot = float(sum(shares))
    return [s / tot * 360.0 for s in shares]


DIAL_STOPS = ((0.0, DIAL["zero"]), (0.1, DIAL["lo"]), (0.5, -60.0), (1.0, 0.0), (2.0, 45.0), (100.0, DIAL["hi"]))


def dial_angle(T):
    """Where the dial's pointer stands for a temperature: its bare marks are 0.1, 0.5, 1, 2 and 100; 0 would lie in the gap."""
    for (t0, a0), (t1, a1) in zip(DIAL_STOPS, DIAL_STOPS[1:]):
        if T <= t1:
            return lerp(a0, a1, (T - t0) / (t1 - t0))
    return DIAL_STOPS[-1][1]

# ---- the title card

# The title card: its last line builds from TITLE_TEXT_AT for TITLE_TEXT_DUR, so the card is
# fully shown from TITLE_BUILT until it slides off at TITLE_HOLD (s01). The poster is drawn between.
# Every k.p(start, duration) in title_card must end by TITLE_BUILT; test_posters.py reads them.
TITLE_TEXT_AT, TITLE_TEXT_DUR = 1.5, 0.6
TITLE_BUILT = TITLE_TEXT_AT + TITLE_TEXT_DUR
TITLE_HOLD, TITLE_SLIDE = 3.6, 0.75


def title_card(k, dy=0.0):
    c = k.c
    c.save()
    c.translate(0, dy)
    k.rect(-20, -20, 1240, 715, PAPER)
    k.rect(40, 40, 1120, 595, None, r=26, stroke=INK, sw=4)
    k.rect(0, 675, 1200, 14, SOFT, a=0.35)
    a1, a2, a3 = eo(k.p(0.2, 0.5)), eo(k.p(0.7, 0.5)), eo(k.p(TITLE_TEXT_AT, TITLE_TEXT_DUR))
    k.text("MATH 101, episode 6", 600, 215 - (1 - a1) * 16, 50, SOFT, "head", a=a1)
    k.text("One Last Offer", 600, 352, 100, TOM, "head", a=a2, scale=lerp(0.85, 1.0, back(k.p(0.7, 0.5))))
    k.line([(300, 400), (900, 400)], INK, 5, p=eo(k.p(1.1, 0.6)))
    k.text("Softmax and temperature: scores become shares of one row", 600, 480 + (1 - a3) * 12, 34, INK, "hand", a=a3)
    c.restore()


def end_card(k, a):
    if a <= 0:
        return
    with k.layer(a):
        k.rect(-20, -20, 1240, 715, PAPER)
        k.rect(40, 40, 1120, 595, None, r=26, stroke=INK, sw=4)
        k.text("MATH 101, episode 6", 600, 235, 50, SOFT, "head")
        k.text("One Last Offer", 600, 372, 100, TOM, "head")
        k.line([(400, 410), (800, 410)], INK, 5)
        k.text("Next: episode 7", 600, 480, 40, INK, "hand")


def at(k, word, n=1, off=0.0):
    """The time a spoken word starts."""
    return k.w(word, n, off)


def ap(k, t0, d=0.4):
    return eo(k.p(t0, d))


def pulse(k, t0, d=0.6):
    p = k.p(t0, d)
    return math.sin(math.pi * p) if 0 < p < 1 else 0.0


def room(k, kind="shop"):
    """The wall and the floor of a room: the shop counter, or the back office."""
    k.rect(-20, -20, 1240, 715, PAPER if kind == "shop" else PAPERL)
    k.rect(-20, 470 if kind == "shop" else 500, 1240, 215, WOOD if kind == "shop" else "#E9E2D3", a=0.55)
    k.rect(-20, 466 if kind == "shop" else 496, 1240, 8, CRUST, a=0.6)


def table(k, a=1.0):
    """The prep table, seen from above: strips of rim are cut and laid on it."""
    k.rect(-20, -20, 1240, 715, PAPER)
    k.spr("prep-table-top", 600, 337, 1.95, a * 0.8, anchor="c")


def arrow(k, a, b, color=INK, sw=4.0, al=1.0, p=1.0, head=14):
    """An arrow from a to b, drawn on up to fraction p of its length."""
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
    """A bracket from x0 to x1 at y, its ends turned down (or up)."""
    d = -tick if up else tick
    k.line([(x0, y + d), (x0, y), (x0 + (x1 - x0) * p, y)] + ([(x1, y), (x1, y + d)] if p >= 1 else []), color, 4, a)


def dashed(k, x, y, w, h, color=SOFT, a=1.0, sw=3):
    k.line([(x, y), (x + w, y), (x + w, y + h), (x, y + h), (x, y)], color, sw, a, dash=(10, 8))


def cross(k, x, y, r=9, color=INK, sw=4.0, a=1.0):
    """A times sign."""
    k.line([(x - r, y - r), (x + r, y + r)], color, sw, a)
    k.line([(x - r, y + r), (x + r, y - r)], color, sw, a)


def divide(k, x, y, r=10, color=INK, sw=4.0, a=1.0):
    """A divide sign: a bar with a dot over and under it."""
    k.line([(x - r, y), (x + r, y)], color, sw, a)
    for dy in (-r * 0.75, r * 0.75):
        k.rect(x - 2.5, y + dy - 2.5, 5, 5, color, r=2.5, a=a)


def pic(k, name, x, y, s=0.3, a=1.0):
    """The picture a piece carries: its item, or its button."""
    if name in ("cookie", "dip", "salad"):
        k.spr(f"item-{name}", x, y, s, a, anchor="c")
    elif name in ("add", "no-thanks"):
        label = "Add" if name == "add" else "No thanks"
        size = max(62 * s * 0.52, 20)                         # a chip's word is never under 20 px
        w, h = max(150 * s, k.tw(label, size) + 24), max(62 * s, size * 1.5)
        k.rect(x - w / 2, y - h / 2, w, h, ITEM_COLOUR[name], r=h / 3, a=a, stroke=INK, sw=2)
        k.text(label, x, y + size * 0.3, size, INK, "hand", a=a)


def card(k, x, y, face="blank", s=0.6, a=1.0):
    """A score card centred at (x, y): blank, or scribbled long, short or minus."""
    k.spr(f"score-card-{face}", x, y, s, a, anchor="c")


def hop_pts(x0, x1, y, h):
    return [(lerp(x0, x1, i / 16), y - h * math.sin(math.pi * i / 16)) for i in range(17)]


def hop(k, x0, x1, y, h=None, p=1.0, color=TOM, a=1.0, sw=4.0, head=True):
    """One point mark arc from x0 to x1 over the line y, drawn on up to fraction p."""
    if p <= 0 or a <= 0.003:
        return
    h = abs(x1 - x0) * 0.42 if h is None else h
    pts = hop_pts(x0, x1, y, h)
    k.line(pts[:max(2, int(round(p * 16)) + 1)], color, sw, a)
    if head and p >= 0.999:
        ang = math.atan2(pts[16][1] - pts[14][1], pts[16][0] - pts[14][0])
        for d in (0.5, -0.5):
            k.line([pts[16], (pts[16][0] - 11 * math.cos(ang + d), pts[16][1] - 11 * math.sin(ang + d))], color, sw, a)


def card_arcs(k, x, y, n, s=0.6, a=1.0, color=TOM):
    """A score shown as things to count: n point mark arcs on a card centred at (x, y); a half arc for a half."""
    whole, half = int(n), n - int(n)
    count = whole + (1 if half > 0 else 0)
    w = min(34 * s, 150 * s / max(count, 1))
    x0 = x - count * w / 2
    for i in range(count):
        hop(k, x0 + i * w + 2, x0 + (i + 1) * w - 2, y + 14 * s, 24 * s, 1.0 if i < whole else 0.5, color, a, 3.5, head=False)
def strip(k, x, y, w, name, h=54, a=1.0, picture=True, colour=None, sw=3.0):
    """One rim strip or tile of an item, its top left at (x, y), w long: one piece, one colour."""
    if a <= 0.003 or w <= 0.2:
        return
    k.rect(x, y, w, h, colour or ITEM_COLOUR[name], r=min(2.0 * sw, w / 3), a=a, stroke=INK, sw=min(sw, max(sw / 3, w / 5)))   # a sliver's outline is thin, so its colour shows
    if not picture or name is None:
        return
    if w >= 10 * sw:
        s = min(h * 0.74, w * 0.8) / 130 if name in NAMES else min(h * 0.5 / 62, w * 0.86 / 150)
        pic(k, name, x + w / 2, y + h / 2, s, a)
    else:                                              # a sliver carries its picture just over it, on a short pin
        k.line([(x + w / 2, y - 4 * sw / 3), (x + w / 2, y - 14 * sw / 3)], SOFT, 2.0 * sw / 3, a)
        pic(k, name, x + w / 2, y - 30 * sw / 3, 0.22 * sw / 3, a)


def line_of(k, x, y, lengths, names, h=54, a=1.0, picture=True, colours=None, sw=3.0):
    """Pieces end to end from (x, y). Returns the right end."""
    for i, w in enumerate(lengths):
        strip(k, x, y, w, names[i] if names else None, h, a, picture, colours[i] if colours else None, sw)
        x += w
    return x


def row(k, x, y, span, shares, names=NAMES, h=90, a=1.0, frame=True, picture=True, colours=None, sw=3.0):
    """One next choice: its tiles edge to edge, each its share of span, filling the frame exactly."""
    if frame:
        k.rect(x, y, span, h, None, r=2 * sw, stroke=INK, sw=sw * 5 / 3, a=a)
    line_of(k, x, y, fit(shares, span), names, h, a, picture, colours, sw)


def frame_of(k, x, y, span, h=90, a=1.0, sw=3.0):
    """The row's empty frame."""
    k.rect(x, y, span, h, PAPERL, r=2 * sw, a=a * 0.7)
    k.rect(x, y, span, h, None, r=2 * sw, stroke=INK, sw=sw * 5 / 3, a=a)


def outline_of(k, x, y, span, shares, h=90, a=1.0, sw=3.0):
    """A faint outline of a row: its frame and its dividers, no tile."""
    d = (7 * sw / 3, 6 * sw / 3)
    k.line([(x, y), (x + span, y), (x + span, y + h), (x, y + h), (x, y)], SOFT, 2.5 * sw / 3, a, dash=d)
    cx = x
    for w in fit(shares, span)[:-1]:
        cx += w
        k.line([(cx, y), (cx, y + h)], SOFT, 2.5 * sw / 3, a, dash=d)


def shrink(k, p, src, dst, sizes, names=NAMES, a=1.0, picture=True, sw=3.0, colours=None):
    """The line of strips at src (x, y, length, h) shrinks as one piece, by one factor, into the row at dst."""
    x, y, ln, h = (lerp(s, d, p) for s, d in zip(src, dst))
    line_of(k, x, y, fit(sizes, ln), names, h, a, picture, colours, sw)


def spread(mids, sep):
    """The angles the rim's pictures stand at: each at the middle of its wedge, and where narrow wedges would stack
    two pictures, both moved apart round the rim, evenly, until they are sep degrees apart."""
    out = list(mids)
    n = len(out)
    if n < 2 or sep * n > 360:
        return out
    for _ in range(40):
        moved = False
        for i in range(n if n > 2 else 1):
            j = (i + 1) % n
            gap = (out[j] - out[i]) % 360.0
            if gap < sep - 1e-6:
                out[i] -= (sep - gap) / 2
                out[j] += (sep - gap) / 2
                moved = True
        if not moved:
            break
    return out

def wheel_disc(k, cx, cy, r, a=1.0):
    """The Order Wheel's face: a pale disc so the temperature dial always sits on a wheel."""
    k.rect(cx - r, cy - r, 2 * r, 2 * r, PAPERL, r=r, a=a, stroke=INK, sw=4)


def fill_wedge(k, cx, cy, r, a0, turn, colour, a=1.0):
    """One wedge filled hub to rim, degrees clockwise from twelve."""
    if a <= 0.003 or turn <= 0:
        return
    n = max(2, int(abs(turn) / 6) + 1)
    path = skia.Path()
    path.moveTo(cx, cy)
    for j in range(n + 1):
        deg = a0 + turn * j / n
        path.lineTo(cx + math.sin(math.radians(deg)) * r, cy - math.cos(math.radians(deg)) * r)
    path.close()
    k.c.drawPath(path, skia.Paint(AntiAlias=True, Color=col(colour, int(255 * a))))
    k.c.drawPath(path, skia.Paint(AntiAlias=True, Color=col(INK, int(255 * a)), Style=skia.Paint.kStroke_Style, StrokeWidth=3))


def _spoke(spokes, i):
    """How far spoke i is drawn: spokes is True, False, or one progress (0 to 1) for each spoke."""
    if spokes is True:
        return 1.0
    if not spokes:
        return 0.0
    return spokes[i]


def ring_bare(k, cx, cy, r, shares, a=1.0, band=30):
    """The rim alone: the strips bent into a ring of bands in their own colours, seams marked, nothing on the face."""
    if a <= 0.003:
        return
    ang = 0.0
    for i, turn in enumerate(wedge_turns(shares)):
        path = skia.Path()
        n = max(2, int(turn / 5) + 1)
        for j in range(n + 1):
            deg = math.radians(ang + turn * j / n)
            (path.moveTo if j == 0 else path.lineTo)(cx + math.sin(deg) * r, cy - math.cos(deg) * r)
        for j in range(n, -1, -1):
            deg = math.radians(ang + turn * j / n)
            path.lineTo(cx + math.sin(deg) * (r - band), cy - math.cos(deg) * (r - band))
        path.close()
        k.c.drawPath(path, skia.Paint(AntiAlias=True, Color=col(ITEM_COLOUR[NAMES[i]], int(255 * a))))
        k.c.drawPath(path, skia.Paint(AntiAlias=True, Color=col(INK, int(255 * a)), Style=skia.Paint.kStroke_Style, StrokeWidth=3))
        ang += turn


def wheel(k, cx, cy, r, shares, names=None, rot=0.0, dial=None, a=1.0, pointer=True, lit=None, lit_a=0.0, words=None, dial_a=1.0, spokes=True, fills=None, disc=True, hub=True, colours=None, from_rim=False):
    """The Order Wheel: one wedge for each strip, filled hub to rim in that strip colour, spokes from the seams,
    pictures outside the rim, share inside its wedge. dial: the temperature dial's pointer; drawn here and nowhere else."""
    if a <= 0.003:
        return
    if disc:
        wheel_disc(k, cx, cy, r, a)
    ang = rot
    P = lambda deg, rad: (cx + math.sin(math.radians(deg)) * rad, cy - math.cos(math.radians(deg)) * rad)
    turns = wedge_turns(shares)
    ps = max(0.6, min(1.0, r / 110))
    pr = r + 16 + 20 * ps
    at_ = spread([rot + sum(turns[:i]) + t / 2 for i, t in enumerate(turns)], math.degrees(2 * math.asin(min(1.0, (0.34 * ps * 130 / 2 + 5) / pr))))
    for i in range(len(at_)):                                  # a picture never sits on the pointer (top) or on the stand's post (bottom)
        d = at_[i] % 360.0
        for centre in ((0.0, 180.0) if pointer else (180.0,)):
            off = (d - centre + 180.0) % 360.0 - 180.0
            if abs(off) < 9.0:
                at_[i] = centre + (9.0 if off >= 0 else -9.0)
                break
    for i, turn in enumerate(turns):
        colour = colours[i] if colours else (ITEM_COLOUR[names[i]] if names and names[i] in ITEM_COLOUR else WEDGE_FILL[i % 3])
        fill_wedge(k, cx, cy, r, ang, turn, colour, a * (1.0 if fills is None else fills[i]))
        sp = _spoke(spokes, i)
        if sp > 0.003:
            k.line([P(ang, r), (cx, cy)] if from_rim else [(cx, cy), P(ang, r)], INK, 3, a, p=sp)
        mid = ang + turn / 2
        if lit == i and lit_a > 0.003:
            n = max(2, int(turn / 6))
            k.line([(cx, cy)] + [P(ang + turn * j / n, r) for j in range(n + 1)] + [(cx, cy)], TOM, 6, a * lit_a)
        if names and names[i]:
            pic(k, names[i], *P(at_[i], pr), 0.34 * ps, a)
        if words and words[i]:
            outside = turn < 40                                      # a thin wedge cannot hold its share: it sits past the pictures
            wx, wy = P(mid, pr + 40 if outside else (r * 0.8 if dial is not None else r * 0.52))
            k.text(words[i], wx, wy + 6, 26, INK, "hand", a=a)
        ang += turn
    if _spoke(spokes, 0) > 0.003:
        k.line([P(ang, r), (cx, cy)] if from_rim else [(cx, cy), P(ang, r)], INK, 3, a, p=_spoke(spokes, 0))      # the last seam closes the turn on the first spoke
    if hub:
        k.rect(cx - 9, cy - 9, 18, 18, PAPERL, r=9, a=a, stroke=INK, sw=3)
    if pointer:
        k.spr("wheel-pointer", cx, cy - r + 8, 0.62 * max(0.6, min(1.0, r / 120)), a, anchor=(22, 42))
    if dial is not None and dial_a > 0.003:
        aa = a * dial_a
        sd = r * 0.6 / (DIAL["size"] / 2)
        k.spr("wheel-dial", cx, cy, sd, aa, anchor="c")
        tip = (cx + math.sin(math.radians(dial)) * (DIAL["r"] - 4) * sd, cy - math.cos(math.radians(dial)) * (DIAL["r"] - 4) * sd)
        k.line([(cx, cy), tip], PAPERL, 7 * max(0.6, sd), aa)
        k.line([(cx, cy), tip], TOM, 4 * max(0.6, sd), aa)


def dial_xy(cx, cy, r, deg, out=1.0):
    """A point just outside the dial's scale on a wheel of radius r, at the pointer angle deg: where a tag for the setting sits."""
    rad = r * 0.6 * DIAL["r"] / (DIAL["size"] / 2) * out
    return cx + math.sin(math.radians(deg)) * rad, cy - math.cos(math.radians(deg)) * rad


def stand(k, cx, cy, r, a=1.0, s=1.0):
    """The wheel's stand: its post starts at the bottom of the rim."""
    k.spr("wheel-stand", cx, cy + r + 89 * s, s, a, anchor="c")


def spin(k, shares, idx, t0, dur=1.8, turns=2):
    """The turn of the wheel during one spin that comes to rest with wedge idx under the pointer."""
    t = wedge_turns(shares)
    mid = sum(t[:idx]) + t[idx] / 2
    return -(mid + 360.0 * turns) * eo(k.p(t0, dur))


def kiosk(k, x, base=FLOOR, s=0.8, a=1.0, pizza=True):
    """The kiosk on its basket page: a pizza in the basket, the pay button at the foot of the screen."""
    k.spr("kiosk-checkout", x, base, s, a)
    if pizza:
        k.spr("item-pepperoni-large", x - 76 * s, base - 404 * s, 0.25 * s, a, anchor="c")


def kglass(x, base=FLOOR, s=0.8):
    """The glass of a kiosk drawn at (x, base, s): (left, top, width, height)."""
    return x - 116 * s, base - 476 * s, 232 * s, 294 * s


def offer(k, cx, cy, s, name="cookie", a=1.0, words=1.0, lit=None, bottom=None):
    """The offer card centred at (cx, cy): its words, its one slot with one item in it, its two buttons.
    bottom: a y below which the card is cut off (it slides up from under the edge of a screen)."""
    if a <= 0.003:
        return
    clip = None
    if bottom is not None:
        vis = (bottom - (cy - 110 * s)) / s
        if vis <= 0:
            return
        clip = (0, 0, 300, min(220.0, vis))
    k.spr("offer-card", cx, cy, s, a, anchor="c", clip=clip)
    shown = (lambda y: bottom is None or y < bottom - 4)
    if words > 0 and shown(cy - 36 * s):
        k.text("One last thing.", cx, cy - 68 * s, 26 * s, INK, "hand", a=a * words)
        k.text("Add a cookie?", cx, cy - 40 * s, 26 * s, INK, "hand", a=a * words)
    if shown(cy + 70 * s):
        for i, (lab, dy) in enumerate((("Add", 9), ("No thanks", 63))):
            if lit == i:
                k.rect(cx + 62 * s - 66 * s, cy + (dy - 31) * s, 132 * s, 48 * s, None, r=14 * s, stroke=TOM, sw=4, a=a)
            k.text(lab, cx + 62 * s, cy + dy * s, 22 * s, INK, "hand", a=a)
        if name:
            pic(k, name, cx - 74 * s, cy + 28 * s, 0.62 * s, a)


def slot_xy(cx, cy, s):
    """The middle of the offer card's one slot."""
    return cx - 74 * s, cy + 28 * s


def marker(k, lit):
    """The move marker: two small picture pegs in the top right corner, a strip on the first and a ring on
    the second, with no word and no numeral. lit is 1 or 2."""
    for i, x in enumerate((1066, 1124)):
        on = lit == i + 1
        k.rect(x, 26, 48, 48, "#F7E3A1" if on else PAPERL, r=10, a=1.0 if on else 0.55, stroke=INK, sw=3 if on else 2)
        al = 1.0 if on else 0.45
        if i == 0:
            k.rect(x + 8, 40, 32, 12, ITEM_COLOUR["cookie"], r=2, a=al, stroke=INK, sw=2)
        else:
            k.rect(x + 12, 34, 24, 24, None, r=12, stroke=INK, sw=3, a=al)


def remember(k):
    k.rect(-20, -20, 1240, 715, PAPER)
    k.tag("REMEMBER", 600, 70, 0.0, None, size=40, color=TOM)


def people(k, name, x, base, s=0.6, t0=None, x0=None, dur=1.5, flip=False, a=1.0):
    """A person standing at (x, base); with t0 and x0 they walk in from x0 first."""
    if t0 is None:
        k.who(name, x, base, s, a, flip=flip)
        return
    px, m = walk(k, x0, x, t0, dur)
    k.who(name, px, base, s, a, walk=m, flip=flip)
# ---- the opening

def s01(k):                                         # the title card, held; it lifts to the shop counter
    room(k)
    kiosk(k, 600, FLOOR, 0.9)                        # the counter and its kiosk, and nobody: the customer comes with her card, in scene 5
    title_card(k, -720 * eio(k.p(TITLE_HOLD, TITLE_SLIDE)))


def s02(k):                                         # N1: three items, a scribbled card over each, a plain arrow toward an empty row frame
    k.rect(-20, -20, 1240, 715, PAPER)
    ts, tb, tf = at(k, "scores"), at(k, "become"), at(k, "shares")
    for i, (n, face) in enumerate(zip(NAMES, ("long", "short", "minus"))):
        x = 380 + i * 220
        pic(k, n, x, 235, 0.85, ap(k, 0.2 + 0.2 * i))
        a = ap(k, ts + 0.45 * i, 0.35)
        card(k, x, 110 + (1 - a) * -14, face, 0.72, a)
    arrow(k, (600, 320), (600, 400), INK, 5, ap(k, tb, 0.2), eo(k.p(tb, 0.7)))
    frame_of(k, 300, 440, 600, 100, ap(k, tf, 0.5))

def s03(k):                                         # N2: strips of rim, gaps, the temperature dial
    k.rect(-20, -20, 1240, 715, PAPER)
    t1, t2, t3 = at(k, "strips"), at(k, "gaps"), at(k, "temperature")
    a1, a2, a3 = k.span(t1 - 0.5, t2 - 0.2), k.span(t2, t3 - 0.2), k.span(t3, None)
    k.keyword("STRIPS OF RIM", t1, t2 - 0.4)
    k.keyword("ONLY THE GAPS COUNT", t2, t3 - 0.2)
    k.keyword("THE TEMPERATURE DIAL", t3, None)
    with k.layer(a1):
        lens = strip_lengths(STRIPS_CM, 3.2)
        join = eio(k.p(at(k, "rim"), 1.0))
        x = 280
        for i, n in enumerate(NAMES):
            strip(k, x, 300, lens[i], n, 44)
            x += lens[i] + 18 * (1 - join)
        wheel(k, 900, 340, 120, ROW, NAMES, a=join)
        stand(k, 900, 340, 120, join)
    with k.layer(a2):
        lens = strip_lengths(STRIPS_CM, 3.2)
        x = 220
        for i, n in enumerate(NAMES):
            strip(k, x, 280, lens[i], n, 44)
            if i:
                bracket(k, x - lens[i-1], x, 340, up=True)
            x += lens[i]
        sh = 8 * math.sin(k.p(t2 + 0.2, 2.4) * math.pi)
        lens2 = [v + sh * (1 if i == 0 else -0.5) for i, v in enumerate(lens)]
    with k.layer(a3):
        tf, tsh = at(k, "flattens"), at(k, "sharpens")
        T = lerp(lerp(1.0, 2.0, eio(k.p(tf, 0.7))), 0.5, eio(k.p(tsh, 0.7)))
        sh = softmax(SCORES, T)
        wheel(k, 330, 380, 170, sh, NAMES, dial=dial_angle(T))
        stand(k, 330, 380, 170)
        row(k, 610, 335, 480, sh)


def word_row(k, x, y, span, shares, h=70, a=1.0, lettered=True):
    """One row of word tiles edge to edge; only "pepperoni" is lettered, as the still draws it."""
    k.rect(x, y, span, h, None, r=6, stroke=INK, sw=5.0, a=a)
    ws = fit(shares, span)
    line_of(k, x, y, ws, None, h, a, False, WORD_TINT)
    if lettered and ws[0] > 96:
        k.text("pepperoni", x + ws[0] / 2, y + h / 2 + 8, 26, INK, "hand", a=a)


def word_shares(T):
    return softmax([math.log(v) for v in WORD_ROW], T)


def slot_box(k, x, y, w=150, h=56, a=1.0):
    """An empty slot in a sentence: a dashed outline, no question mark."""
    dashed(k, x, y, w, h, SOFT, a)


def s04(k):                                         # N3: the sentence and its slot, scribbled cards become one row of word tiles; the temperature dial, then one spin
    k.rect(-20, -20, 1240, 715, PAPER)
    k.keyword("WHY AI CARES", 0.3, None)
    tsc, tc, tt, tsp, td = at(k, "scores"), at(k, "chances"), at(k, "temperature"), at(k, "ai"), at(k, "dial")
    k.text("two large", 110, 566, 46, INK, "hand", "l", a=ap(k, 0.4))
    ca = ap(k, tsc, 0.3) * (1 - ap(k, tc, 0.4))
    for i, face in enumerate(("long", "short", "long", "minus", "short")):
        card(k, 170 + i * 105, 330, face, 0.48, ca * ap(k, tsc + 0.1 * i, 0.25))
    T = lerp(lerp(1.0, 1.9, eio(k.p(tt, 0.6))), 0.75, eio(k.p(tt + 0.7, 0.6)))
    sh = word_shares(T)
    ra = ap(k, tc, 0.4)
    word_row(k, 110, 295, 540, sh, a=ra)
    rot = spin(k, sh, 0, tsp, 1.3)
    wheel(k, 920, 330, 160, sh, rot=rot, dial=dial_angle(T), a=ra, colours=WORD_TINT)
    drop = eio(k.p(td, 0.7))                        # the token the pointer rests on drops into the slot
    slot_box(k, 290, 524, 170, 58, ap(k, 0.6) * (1 - drop))
    if drop > 0:
        x, y = lerp(845, 300, drop), lerp(120, 528, drop)
        k.rect(x, y, 150, 50, WORD_TINT[0], r=6, stroke=INK, sw=3, a=clamp(drop * 4))
        k.text("pepperoni", x + 75, y + 34, 26, INK, "hand", a=clamp(drop * 4))


# ---- cold open, P1 and P2

def s05(k):                                         # P1 beat 1: the offer card alone; [meet] the customer at the kiosk; the card slides up over the basket
    tm = k.we("card")
    ts, to, ta = at(k, "slides"), at(k, "one"), at(k, "add")
    zz = eio(k.p(ts - 0.4, 1.4))
    with k.cam(lerp(600, 640, zz), lerp(337.5, 300, zz), lerp(1.0, 1.75, zz)):
        room(k)
        ak = ap(k, tm, 0.6)
        kiosk(k, 640, 620, 0.95, ak)
        x, m = walk(k, -140, 400, tm + 0.15, 1.5)
        if k.t > tm:
            k.who("customer-a", x, 620, 0.85, walk=m)
        gx, gy, gw, gh = kglass(640, 620, 0.95)
        tap = pulse(k, at(k, "opens"), 0.7)
        k.rect(gx + 20, gy + 50, gw - 40, 44, None, r=10, stroke=TOM, sw=3, a=tap)
        up = eo(k.p(ts, 0.8))
        cs = gw * 0.94 / 300
        cy = gy + gh * 0.4 + (1 - up) * gh * 0.8
        if up > 0:
            offer(k, gx + gw / 2, cy, cs, "cookie" if up > 0.95 else None, words=0.25 + 0.75 * ap(k, to, 0.3), bottom=gy + gh - 2)
            for t0, dy in ((to, -68), (ta, -40)):   # its words light as they are spoken
                k.rect(gx + gw / 2 - 80 * cs, cy + (dy - 22) * cs, 160 * cs, 28 * cs, CHEESE, r=5, a=0.4 * pulse(k, t0, 1.0))
    big = 1 - eio(k.p(tm - 0.1, 0.6))               # the card alone, large, then it drops out of sight
    if big > 0:
        k.rect(-20, -20, 1240, 715, PAPER, a=clamp(big * 3))
        offer(k, 600, 337 + (1 - big) * 620, 2.1, "cookie")
    k.namecard("THE CUSTOMER", "about to pay", 30, 30, tm + 0.2, tm + 2.2)


def s06(k):                                         # P1 beat 2: the screen close up; the one slot; three items wait in a line and try it in turn
    room(k)
    kiosk(k, 400, 760, 1.3)
    tj, tsl = at(k, "just"), at(k, "slot")
    tc, td, tsa = at(k, "cookie"), at(k, "dip"), at(k, "salad")
    cs = 0.94 * (1 + 0.035 * pulse(k, tj, 0.8))
    first = 1 - ap(k, tsl - 0.3, 0.3)               # the cookie of the scene before leaves the slot as it is named the one slot
    offer(k, 400, 300, cs, None, words=1.0)
    sx, sy = slot_xy(400, 300, 0.94)
    pic(k, "cookie", sx, sy, 0.58, first)
    lit = ap(k, tsl, 0.3)
    k.rect(sx - 52, sy - 52, 104, 104, None, r=12, stroke=TOM, sw=5, a=lit * (0.55 + 0.45 * abs(math.sin(k.t * 3))))
    k.keyword("ONE SLOT", tsl, None)
    for i, (n, t0, t1) in enumerate(((NAMES[0], tc, td), (NAMES[1], td, tsa), (NAMES[2], tsa, None))):
        wx, wy = 790 + i * 135, 330
        a = ap(k, t0, 0.25)
        go = eio(k.p(t0 + 0.2, 0.4)) - (eio(k.p(t1 - 0.25, 0.35)) if t1 is not None else 0.0)
        pic(k, n, lerp(wx, sx, go), lerp(wy, sy, go), lerp(0.8, 0.58, go), a)
        k.rect(wx - 44, wy + 62, 88, 6, SOFT, r=3, a=a * 0.35)


CROWD = (("customer-a", "cookie"), ("customer-b", "dip"), ("customer-a", "cookie"), ("customer-b", "salad"), ("customer-a", "cookie"))
DRIFT_ROW = (250, 470, 700, 92)                      # the card's row under the kiosk: left, top, width, height


def drifting(t):
    """Shares whose two dividers drift left and right and do not settle: the widths are not set yet."""
    c = 0.48 + 0.1 * math.sin(t * 1.1)
    d = 0.3 + 0.07 * math.sin(t * 1.7 + 1.0)
    return [c, d, 1 - c - d]


def drift_row(k, a=1.0, gap=0.0):
    x, y, span, h = DRIFT_ROW
    frame_of(k, x, y, span, h, a)
    ws = fit(drifting(k.t), span - 2 * gap)
    for i, n in enumerate(NAMES):
        strip(k, x + sum(ws[:i]) + gap * i, y, ws[i], n, h, a)


def seen_a(px):
    """How much of the picture over a passing customer shows: none until they are past the kiosk, which showed it to them."""
    return clamp((px - 730) / 30)


def s07(k):                                         # P1 beat 3: customers pass, each sees one item; the showings land on one row; the dividers drift
    room(k)
    k.rect(-20, 396, 1240, 8, CRUST, a=0.5)
    tt, te = at(k, "tiles"), at(k, "edge")
    kiosk(k, 600, 400, 0.6)
    gx, gy, gw, gh = kglass(600, 400, 0.6)
    x, y, span, h = DRIFT_ROW
    ra = ap(k, tt, 0.5)
    drift_row(k, ra, gap=16 * (1 - eio(k.p(te, 0.6))))
    centres = {"cookie": x + span * 0.24, "dip": x + span * 0.62, "salad": x + span * 0.9}
    shown = None
    for i, (who, n) in enumerate(CROWD):
        t0 = 0.15 + i * 1.3
        p = k.p(t0, 5.2)
        if p <= 0 or p >= 1:
            continue
        px = lerp(-90, 1290, p)
        k.who(who, px, 400, 0.5, walk=1.0, t_off=i * 0.37)
        pic(k, n, px, 400 - 228, 0.3, seen_a(px))
        if 520 < px:
            shown = n
        dp = k.p(t0 + 5.2 * 0.53, 0.7)              # the showing drops into the row and lands on its item's tile
        if 0 < dp:
            pic(k, n, lerp(600, centres[n], eio(dp)), lerp(250, y + h / 2, eio(dp)), 0.34, clamp(dp * 5) * (1 - ra) * (1 - k.p(t0 + 5.2 * 0.53 + 2.4, 0.5)))
    offer(k, gx + gw / 2, gy + gh * 0.4, gw * 0.94 / 300, shown, words=0.0)
    k.tag("ONE SLOT, ONE ROW", 600, 628, at(k, "row"), None, size=30)


OFFICE_X = (330, 480, 630)                           # the three items and their score cards in the back office


def office_cards(k, t_cards=None, nums=None, a=1.0, y=215, faces=None):
    """The three items in a line, a score card under each; nums are (text, time) written on the cards."""
    for i, n in enumerate(NAMES):
        pic(k, n, OFFICE_X[i], y, 0.7, a)
        ca = a * (1.0 if t_cards is None else ap(k, t_cards + 0.4 * i, 0.3))
        card(k, OFFICE_X[i], y + 110, "blank", 0.7, ca)
        if nums:
            k.num(nums[i][0], OFFICE_X[i], y + 125, 44, nums[i][1])


def s08(k):                                         # P2 beat 1: [meet] the Head Chef; three blank cards; one item goes to the small kiosk; 2, 1, 0
    tm = k.we("shares")
    b = eio(k.p(tm, 0.5))
    if b < 1:
        room(k)
        k.rect(-20, 396, 1240, 8, CRUST, a=0.5)
        kiosk(k, 600, 400, 0.6)
        gx, gy, gw, gh = kglass(600, 400, 0.6)
        offer(k, gx + gw / 2, gy + gh * 0.4, gw * 0.94 / 300, "cookie", words=0.0)
        drift_row(k)
    with k.layer(b):
        room(k, "office")
        people(k, "head-chef", 130, 620, 0.62, tm + 0.1, -160, 1.4)
        tw, tr = at(k, "writes"), at(k, "real")
        office_cards(k, tw, (("2", at(k, "2")), ("1", at(k, "1")), ("0", at(k, "0"))))
        kiosk(k, 1040, 600, 0.55, ap(k, tm + 0.3), pizza=True)
        gx, gy, gw, gh = kglass(1040, 600, 0.55)
        cs = gw * 0.94 / 300
        offer(k, gx + gw / 2, gy + gh * 0.4, cs, None, a=ap(k, tm + 0.3), words=0.0)
        sx, sy = slot_xy(gx + gw / 2, gy + gh * 0.4, cs)
        fly = eio(k.p(tr, 1.0))                     # an item's picture, not a score card, goes to the kiosk and fills its slot
        if fly > 0:
            pic(k, "cookie", lerp(OFFICE_X[0], sx, fly), lerp(215, sy, fly) - 60 * math.sin(math.pi * fly), lerp(0.7, 0.62 * cs, fly))
    k.namecard("THE HEAD CHEF", "the brilliant superstar", 30, 30, tm + 0.2, tm + 2.2)


BOARD = (1000, 330, 1.95)                            # the Shift Manager's clipboard: centre and scale


def board_row(k, shares, names, t0, y=318 + 12, span=176, h=56, a=1.0):
    """Her row on the clipboard: its tiles edge to edge."""
    cx, cy, s = BOARD
    row(k, cx - span / 2, y, span, shares, names, h, a * ap(k, t0, 0.4))
    return cx - span / 2, span


def s09(k):                                         # P2 beat 2: [meet] the Shift Manager; score over the total, 3; her row has no salad tile; NEVER SHOWS
    room(k, "office")
    k.namecard("THE SHIFT MANAGER", "tries the obvious rule", 30, 30, 0.15, 2.2)
    office_cards(k, None, (("2", 0.0), ("1", 0.0), ("0", 0.0)))
    people(k, "shift-manager", 770, 620, 0.62, 0.1, 1340, 1.6, flip=True)
    cx, cy, s = BOARD
    t3, t2, t1, tn = at(k, "3"), at(k, "two"), at(k, "one"), at(k, "never")
    k.spr("clipboard", cx, cy, s, ap(k, 1.4, 0.5), anchor="c")
    k.text("total", cx - 30, 272, 30, INK, "hand", a=ap(k, at(k, "total"), 0.3))
    k.num("3", cx + 34, 274, 40, t3)
    for i, x in enumerate(OFFICE_X):                # a dividing line under each card, the total under each line
        k.line([(x - 44, 372), (x + 44, 372)], INK, 4, p=eo(k.p(t3 + 0.35 + 0.15 * i, 0.3)))
        k.num("3", x, 420, 44, t3 + 0.5 + 0.15 * i)
    x0, span = board_row(k, (2, 1), ("cookie", "dip"), t2 - 0.3)
    k.text("two thirds", x0 + span / 3, 330 + 56 + 26, 22, INK, "hand", a=ap(k, t2, 0.25))
    k.text("one third", x0 + span * 5 / 6 - 8, 330 + 56 + 50, 22, INK, "hand", a=ap(k, t1, 0.25))
    pic(k, "salad", cx - 40, 450, 0.32, ap(k, at(k, "nothing"), 0.3))
    k.tag("NEVER SHOWS", cx - 30, 548, tn, None, size=24, color=TOM)


def crown(k, x, y, a=1.0):
    """A small mark over a card: the highest score of its line."""
    k.line([(x - 12, y), (x - 12, y - 14), (x - 5, y - 7), (x, y - 16), (x + 5, y - 7), (x + 12, y - 14), (x + 12, y), (x - 12, y)], TOM, 3, a)


def s10(k):                                         # P2 beat 3: tomorrow's cards, the same order; her second row; UPSIDE DOWN; NOT A SHARE; THE TRICK
    room(k, "office")
    X = (150, 290, 430)
    t0, t1, t2 = at(k, "0"), at(k, "1"), at(k, "2")
    tsame, tup, tnot = at(k, "same"), at(k, "upside"), at(k, "not")
    k.text("today", 70, 122, 28, SOFT, "hand", "l")
    k.text("tomorrow", 70, 392, 28, SOFT, "hand", "l", a=ap(k, 0.3))
    for i, n in enumerate(NAMES):
        pic(k, n, X[i], 160, 0.42)
        card(k, X[i], 225, "blank", 0.62)
        k.text(("2", "1", "0")[i], X[i], 238, 36, INK, "hand")
        pic(k, n, X[i], 430, 0.42, ap(k, 0.3))
        card(k, X[i], 495, "blank", 0.62, ap(k, 0.3 + 0.1 * i))
        k.num(("0", "minus 1", "minus 2")[i], X[i], 506, 30, (t0, t1, t2)[i])
    crown(k, X[0] - 44, 204, ap(k, tsame, 0.3))
    crown(k, X[0] - 44, 474, ap(k, tsame + 0.3, 0.3))
    span, h, rx = 300, 70, 620
    row(k, rx, 190, span, (2, 1), ("cookie", "dip"), h)
    k.text("two thirds", rx + span / 3, 190 + h + 28, 24, INK, "hand")
    k.text("one third", rx + span * 5 / 6, 190 + h + 28, 24, INK, "hand")
    tg = at(k, "gives")
    row(k, rx, 460, span, (1, 2), ("dip", "salad"), h, ap(k, tg, 0.5))
    k.text("two thirds", rx + span * 2 / 3, 460 + h + 28, 24, INK, "hand", a=ap(k, at(k, "two"), 0.25))
    arrow(k, (rx + span + 50, 225), (rx + span + 50, 495), INK, 4, ap(k, tg + 0.4, 0.2), eo(k.p(tg + 0.4, 0.6)))
    k.tag("UPSIDE DOWN", 1060, 380, tup, at(k, "score") - 0.2, size=28, color=TOM)
    k.keyword("NOT A SHARE", tnot, k.n1 + 0.2)
    k.partcard("THE TRICK", k.n1 + 0.15, k.T + 1.0)

# ---- the trick, P3 to P10

def cards_and_strips(k, lengths, nums=None, y_card=180, y_strip=340, unit=CM_PX, a=1.0):
    lens = strip_lengths(lengths, unit)
    xs = (250, 560, 900)
    for i, n in enumerate(NAMES):
        pic(k, n, xs[i], y_card - 70, 0.45, a)
        card(k, xs[i], y_card, "blank", 0.7, a)
        if nums:
            k.num(nums[i][0], xs[i], y_card + 12, 36, nums[i][1])
        strip(k, xs[i] - lens[i] / 2, y_strip, lens[i], n, 48, a)
    return lens


def s11(k):                                         # P3 beat 1: a score to a size; start strips 10 cm
    k.rect(-20, -20, 1240, 715, PAPER)
    marker(k, 1)
    people(k, "head-chef", 105, 620, 0.42, at(k, "first") - 0.2, -150, 1.2)
    t10 = at(k, "10")
    for i, n in enumerate(NAMES):
        pic(k, n, 280 + i * 280, 160, 0.5, ap(k, 0.2 + 0.1 * i))
        card(k, 280 + i * 280, 250, "blank", 0.7, ap(k, 0.3 + 0.1 * i))
        card_arcs(k, 280 + i * 280, 250, SCORES[i], 0.7, ap(k, 0.4))
        grow = eio(k.p(at(k, "strip") + 0.15 * i, 0.6))
        strip(k, 280 + i * 280 - START_CM * 9 / 2, 360, START_CM * 9 * grow, n, 48)
    k.tag("10 cm", 600, 450, t10, None, size=30, color=TOM)


def s12(k):                                         # P3 beat 2: each point multiplies by e; 0 leaves the strip; a point below 0 goes the other way
    k.rect(-20, -20, 1240, 715, PAPER)
    marker(k, 1)
    te, t0, tb = at(k, "e"), at(k, "0"), at(k, "below")
    k.tag("times e", 220, 140, te, None, size=28, color=TOM)
    k.tag("about 2.718", 220, 190, at(k, "2.718"), None, size=26, color=TOM)
    grow = lerp(1.0, math.e, eio(k.p(te, 0.8)))
    strip(k, 360, 160, START_CM * 9 * grow, "dip", 48)                          # a score of 1: one times e
    strip(k, 360, 280, START_CM * 9, "salad", 48, a=ap(k, t0, 0.3))             # a score of 0: left as it is
    cut = lerp(1.0, 1 / math.e, eio(k.p(tb, 0.8)))
    strip(k, 360, 400, START_CM * 9 * cut, "dip", 48, a=ap(k, tb, 0.3) * 0.55)  # tomorrow's: the same rule, a point the other way
    k.text("tomorrow", 250, 430, 24, SOFT, "hand", "l", a=ap(k, tb, 0.3))
    k.tag("cut by e", 620, 424, tb, None, size=26, color=TOM)


def s13(k):                                         # P3 beat 3: salad 10 cm, dip 27.2 cm, cookie 73.9 cm
    k.rect(-20, -20, 1240, 715, PAPER)
    marker(k, 1)
    cards_and_strips(k, STRIPS_CM, (("2", at(k, "2")), ("1", at(k, "1")), ("0", at(k, "0"))), unit=5.2)
    k.num("73.9 cm", 250, 430, 28, at(k, "73.9"))
    k.num("27.2 cm", 560, 430, 28, at(k, "27.2"))
    k.num("10 cm", 900, 430, 28, at(k, "10"))


def s14(k):                                         # P4 beat 1: salad 10 cm; dip 10 times e, 27.2 cm
    k.rect(-20, -20, 1240, 715, PAPER)
    marker(k, 1)
    strip(k, 180, 220, START_CM * 9, "salad", 54)
    k.tag("10 cm", 180 + START_CM * 9 / 2, 300, at(k, "10"), None, size=28)
    strip(k, 180, 360, STRIPS_CM[1] * 9, "dip", 54, a=ap(k, at(k, "dip's"), 0.3))
    k.tag("27.2 cm", 180 + STRIPS_CM[1] * 9 / 2, 440, at(k, "27.2"), None, size=28)


def s15(k):                                         # P4 beat 2: cookie 73.9 cm; tomorrow 1.35 cm
    k.rect(-20, -20, 1240, 715, PAPER)
    marker(k, 1)
    strip(k, 120, 200, STRIPS_CM[0] * 9, "cookie", 54)
    k.tag("73.9 cm", 120 + STRIPS_CM[0] * 9 / 2, 280, at(k, "73.9"), None, size=28)
    tw = 10 / math.e ** 2
    strip(k, 120, 380, tw * 9, "salad", 54, a=ap(k, at(k, "tomorrow's"), 0.3))
    k.tag("1.35 cm", 180, 470, at(k, "1.35"), None, size=28, color=TOM)
    k.text("tomorrow", 190, 410, 24, SOFT, "hand", "l", a=ap(k, at(k, "tomorrow's"), 0.3))


def s16(k):                                         # P4 beat 3: cuts shorten a strip and never reach zero
    k.rect(-20, -20, 1240, 715, PAPER)
    marker(k, 1)
    n = sum(eio(k.p(at(k, "dividing") + 0.55 * i, 0.45)) for i in range(4))
    length = START_CM * 9 * math.exp(-n)                   # the same 9 px a centimetre as scenes 14 and 15
    strip(k, 200, 300, max(length, 3), "salad", 54)
    k.keyword("STILL ABOVE ZERO", at(k, "still"), at(k, "every") - 0.2)
    k.keyword("EVERY STRIP ABOVE ZERO", at(k, "every"), None)


ROW_BOX = (350, 390, 500, 96)


def row_numbers(k, times, y=None, shares=ROW, box=ROW_BOX, size=32, texts=("0.665", "0.245", "0.090"), dxs=(0, 0, 0)):
    x, by, span, h = box
    ws = fit(shares, span)
    for i, t0 in enumerate(times):
        k.num(texts[i], x + sum(ws[:i]) + ws[i] / 2 + dxs[i], (by - 14) if y is None else y, size, t0)


def one_wide(k, t0, t1=None):
    x, y, span, h = ROW_BOX
    a = k.span(t0, t1)
    bracket(k, x, x + span, y + h + 18, a=a, p=eo(k.p(t0, 0.5)), up=True)
    k.tag("1 wide", x + span / 2, y + h + 66, t0, t1, size=28)


def s17(k):                                         # P5 beat 1: strips end to end; bend into a bare ring; 111.1 cm; joining does no dividing
    table(k)
    marker(k, 2)
    lens = strip_lengths(STRIPS_CM, 3.4)
    join = eio(k.p(at(k, "join"), 1.2))
    x = 600 - sum(lens) / 2
    y = 220
    xx = x
    for i, n in enumerate(NAMES):
        strip(k, xx, y, lens[i], n, 48, a=1 - join, picture=False)
        xx += lens[i]
    bracket(k, x, x + sum(lens), y + 70, a=ap(k, at(k, "rim"), 0.2) * (1 - join), up=True)
    ring_bare(k, 600, 400, 130, ROW, a=join)
    k.tag("111.1 cm", 980, 300, at(k, "111.1"), None, size=30)
    k.tag("NO DIVIDING", 980, 560, at(k, "dividing"), None, size=28, color=TOM)


def s18(k):                                         # P5 beat 2: the ring on its stand, the hub, then a spoke from each seam on its word
    table(k)
    marker(k, 2)
    cx, cy, r = 600, 340, 170
    ring_bare(k, cx, cy, r, ROW, band=36)
    stand(k, cx, cy, r, ap(k, at(k, "stand"), 0.4), 1.1)
    k.rect(cx - 10, cy - 10, 20, 20, PAPERL, r=10, stroke=INK, sw=3, a=ap(k, at(k, "hub"), 0.3))
    sp = [eio(k.p(at(k, w), 0.5)) for w in ("each", "meet", "straight")]
    wheel(k, cx, cy, r, ROW, NAMES, pointer=False, spokes=sp, fills=(0, 0, 0), disc=False, hub=False, from_rim=True)


def s19(k):                                         # P5 beat 3: the spokes cut the face; the wedges fill one at a time, hub to rim
    table(k)
    marker(k, 2)
    cx, cy, r = 600, 340, 180
    stand(k, cx, cy, r, 1.0, 1.1)
    f = [eio(k.p(at(k, "wedge"), 0.6)), eio(k.p(at(k, "spokes", 2), 0.6)), eio(k.p(at(k, "strip"), 0.6))]
    ring_bare(k, cx, cy, r, ROW, band=36)                       # the joined strips of scene 18 stay until the wedges fill
    wheel(k, cx, cy, r, ROW, NAMES, pointer=False, fills=f, lit=0, lit_a=pulse(k, at(k, "wedge"), 1.0), disc=False)
    k.keyword("A WEDGE", at(k, "wedge"), None)


def s20(k):                                         # P5 beat 4: wedge width is strip length along the rim
    table(k)
    marker(k, 2)
    wheel(k, 600, 340, 180, ROW, NAMES, lit=0, lit_a=pulse(k, at(k, "width"), 1.2))
    stand(k, 600, 340, 180)
    lens = strip_lengths(STRIPS_CM, 3.0)
    x = 200
    for i, n in enumerate(NAMES):
        strip(k, x, 560, lens[i], n, 36, picture=False)
        x += lens[i]


def bent(k, cx, top, span, shares, p, h=40, a=1.0, names=NAMES):
    """The row bending into a ring: at p = 0 it lies flat with its top at `top`; at p = 1 its two ends meet."""
    kap = max(1e-4, p) * 2 * math.pi / span
    s0 = 0.0
    for w, n in zip(fit(shares, span), names):
        m = max(2, int(w / 6))
        pts = []
        for j in range(m + 1):
            th = kap * (s0 + w * j / m - span / 2)
            pts.append((cx + math.sin(th) / kap, top + h / 2 + (1 - math.cos(th)) / kap))
        k.line(pts, INK, h + 6, a)
        k.line(pts, ITEM_COLOUR[n], h, a)
        s0 += w
    return 1 / kap


def spins(k, shares, plan):
    """The wheel's turn through several spins, each (wedge, start, seconds): it comes to rest on each wedge in turn."""
    t = wedge_turns(shares)
    mid = lambda i: sum(t[:i]) + t[i] / 2
    rot, last = 0.0, 0.0
    for idx, t0, dur in plan:
        rot -= (720.0 + (mid(idx) - last) % 360.0) * eo(k.p(t0, dur))
        last = mid(idx)
    return rot


KIOSKS = ((150, "customer-a"), (350, "customer-b"), (550, "customer-a"))        # the three kiosks of scenes 20 and 21
WHEEL_AT = (900, 350, 160)


def kiosk_line(k, shown, alphas=(1, 1, 1)):
    """Three kiosks in a line, a customer at each; shown[i] is the item on kiosk i's card, or None for an empty slot."""
    for (x, who), n, a in zip(KIOSKS, shown, alphas):
        if a <= 0.003:
            continue
        k.who(who, x - 62, 630, 0.5, a)
        kiosk(k, x + 20, 630, 0.52, a)
        gx, gy, gw, gh = kglass(x + 20, 630, 0.52)
        offer(k, gx + gw / 2, gy + gh * 0.4, gw * 0.94 / 300, n, a=a, words=0.0)

def s21(k):                                         # P6 beat 1: pointer on the stand; a fair spin
    room(k)
    cx, cy, r = 900, 350, 160
    rot = spin(k, ROW, 0, at(k, "spin"), 1.4)
    wheel(k, cx, cy, r, ROW, NAMES, rot=rot, pointer=k.t > at(k, "pointer"))
    stand(k, cx, cy, r)
    k.tag("THE ORDER WHEEL", cx, 96, at(k, "pointer"), None, size=28)


def s22(k):                                         # P6 beat 2: cookie 73.9 of 111.1; wedge 0.665
    room(k)
    wheel(k, 420, 340, 180, ROW, NAMES, words=("0.665", None, None) if k.t > at(k, "0.665") else None, lit=0, lit_a=ap(k, at(k, "0.665"), 0.3))
    stand(k, 420, 340, 180)
    k.num("73.9 cm", 860, 220, 36, at(k, "73.9"))
    k.line([(780, 246), (940, 246)], INK, 4, a=ap(k, at(k, "111.1"), 0.3))              # out of: 73.9 over 111.1
    k.num("111.1 cm", 860, 292, 36, at(k, "111.1"))
    k.num("=", 860, 345, 36, at(k, "0.665"))
    k.num("0.665", 860, 395, 40, at(k, "0.665"), color=TOM)


def s23(k):                                         # P6 beat 3: dip 0.245, salad 0.090; why not always the cookie
    room(k)
    words = (None, "0.245" if k.t > at(k, "0.245") else None, "0.090" if k.t > at(k, "0.090") else None)
    wheel(k, 900, 300, 160, ROW, NAMES, words=words)
    stand(k, 900, 300, 160)
    kiosk_line(k, ["cookie", "cookie", "salad"], (1, 1, ap(k, at(k, "cookie"), 0.3)))


def s24(k):                                         # P6 beat 4: a wheel that is all cookie, the salad unseen; the real wheel lands on the salad; three tags
    room(k)
    cx, cy, r = WHEEL_AT
    tal, tn, tth, tr, to = at(k, "never"), at(k, "never"), at(k, "that"), at(k, "research"), at(k, "our")
    fa = k.span(tal - 0.3, tth - 0.2)
    rot = spins(k, ROW, ((2, tth + 0.2, 1.4),))
    wheel(k, cx, cy, r, ROW, NAMES, rot=rot)
    stand(k, cx, cy, r)
    wheel(k, 690, 225, 70, (1,), ("cookie",), rot=-720 * eo(k.p(tal, 1.6)), a=fa * 0.55, spokes=False)       # faint: a wheel that is all cookie, no seam and so no spoke
    k.text("always the cookie", 690, 104, 22, SOFT, "hand", a=fa)
    real = k.t > tth + 1.6
    kiosk_line(k, ["salad" if real else "cookie", "cookie", "cookie"])
    pic(k, "salad", 700, 560, 0.6, k.span(tal, tth + 1.4))                                   # the salad stands off the card, unseen
    k.rect(645, 618, 110, 6, SOFT, r=3, a=k.span(tal, tth + 1.4) * 0.35)
    k.tag("NEVER SHOWN, NEVER LEARNED", 600, 70, tn, tth - 0.2, size=30, color=TOM)
    k.tag("RESEARCH, NOT A CHAIN", 600, 70, tr, to - 0.2, size=30)
    k.tag("OUR SHOP BORROWS IT", 600, 70, to, None, size=30)

def s25(k):                                         # P7 beat 1: FRIDAY; clips of 5; cards 7, 6 and 5
    k.rect(-20, -20, 1240, 715, PAPER)
    t5, t7, t6, t5b = at(k, "5"), at(k, "7"), at(k, "6"), at(k, "5", 2)
    k.keyword("FRIDAY", 0.45, at(k, "so"))
    k.rect(30, 236, 400, 6, CRUST, a=0.6)
    for i, (x, who) in enumerate(((70, "customer-a"), (150, "customer-b"), (300, "customer-a"), (385, "customer-b"), (215, "customer-b"))):
        k.who(who, x, 240, 0.34, t_off=i * 0.3, flip=i % 2 == 1)
    for x in (110, 345):
        kiosk(k, x, 240, 0.34)
    for i, n in enumerate(NAMES):
        x, y = 720 + i * 170, 186
        pic(k, n, x, y - 45 * 0.72 - 30, 0.4)
        card(k, x, y, "blank", 0.72)
        turned = (t7, t6, t5b)[i]
        card_arcs(k, x, y, SCORES[i], 0.72, 1 - ap(k, turned - 0.25, 0.2))
        k.num(("7", "6", "5")[i], x, y + 14, 42, turned)
        ca = ap(k, at(k, "reads") + 0.12 * i, 0.3)
        k.spr("card-clip", x + 58, y - 38 - (1 - ca) * 30, 0.62, ca, anchor="c")
        k.num("5", x + 58, y - 20, 24, t5)
    lens = strip_lengths(STRIPS_CM, 3.0)
    x = 200
    for i, n in enumerate(NAMES):
        strip(k, x, 420, lens[i], n, 44)
        x += lens[i]


def s26(k):                                         # P7 beat 2: strips about 148 times longer; rim about 165 m; same wedges
    k.rect(-20, -20, 1240, 715, PAPER)
    g = lerp(1.0, 4.0, eio(k.p(at(k, "grows"), 1.4)))
    lens = strip_lengths(STRIPS_CM, 3.0 * g)
    x = 600 - sum(lens) / 2
    for i, n in enumerate(NAMES):
        strip(k, x, 200, lens[i], n, 44)                  # the strips grow past both edges; the wheel keeps its size
        x += lens[i]
    wheel(k, 600, 430, 140, ROW, NAMES)
    stand(k, 600, 430, 140)
    k.num("about 148 times", 300, 160, 34, at(k, "148"))
    k.num("about 165 m", 770, 440, 34, at(k, "165"), align="l")


def s27(k):                                         # P7 beat 3: same shares 0.665, 0.245, 0.090
    k.rect(-20, -20, 1240, 715, PAPER)
    words = tuple(txt if k.t > at(k, txt) else None for txt in ("0.665", "0.245", "0.090"))
    wheel(k, 360, 340, 180, ROW, NAMES, words=words)
    stand(k, 360, 340, 180)
    row(k, 640, 300, 460, ROW, h=80)
    row_numbers(k, (at(k, "0.665"), at(k, "0.245"), at(k, "0.090")), y=280, box=(640, 300, 460, 80), dxs=(0, -18, 34))


def s28(k):                                         # P7 beat 4: tomorrow same shares; only the gaps count
    k.rect(-20, -20, 1240, 715, PAPER)
    t0, t1, t2 = at(k, "0"), at(k, "1"), at(k, "2")
    for i, n in enumerate(NAMES):
        pic(k, n, 200 + i * 160, 140, 0.4)
        card(k, 200 + i * 160, 210, "blank", 0.6)
        k.num(("0", "minus 1", "minus 2")[i], 200 + i * 160, 222, 24, (t0, t1, t2)[i])
    wheel(k, 860, 340, 160, ROW, NAMES)
    stand(k, 860, 340, 160)
    row(k, 200, 420, 460, ROW, h=70)
    k.keyword("ONLY THE GAPS COUNT", at(k, "only"), None)


def s29(k):                                         # P8 beat 1: 1000, 999, 998; scale reads over; hatch
    k.rect(-20, -20, 1240, 715, PAPER)
    for i, n in enumerate(NAMES):
        pic(k, n, 180 + i * 200, 140, 0.4)
        card(k, 180 + i * 200, 210, "blank", 0.65)
        k.num(("1000", "999", "998")[i], 180 + i * 200, 222, 32, at(k, ("1000", "999", "998")[i]))
    held = ap(k, at(k, "holds"), 0.3)
    for i, n in enumerate(NAMES):
        strip(k, 80, 280 + i * 52, 1300, n, 40, held, picture=False)
    hw = manifest()["overflow-hatch"]["w"] * 1.1
    k.spr("overflow-hatch", 730, 268, 1.1, held, anchor="tl", sx=max(1.0, 480 / hw))
    k.spr("scale-coarse", 280, 560, 0.9, ap(k, at(k, "scale"), 0.3), anchor="c")
    k.tag("over", 280, 470, at(k, "over"), None, size=30, color=TOM)
    k.tag("EPISODE 3", 280, 640, at(k, "3's"), None, size=22)


def s30(k):                                         # P8 beat 2: take 1000 off; strips 10, 3.68, 1.35; same wedges
    k.rect(-20, -20, 1240, 715, PAPER)
    t0, t1, t2 = at(k, "0"), at(k, "1"), at(k, "2")
    for i, n in enumerate(NAMES):
        pic(k, n, 180 + i * 180, 130, 0.35)
        card(k, 180 + i * 180, 200, "blank", 0.6)
        k.num(("0", "minus 1", "minus 2")[i], 180 + i * 180, 212, 24, (t0, t1, t2)[i])
    shifted = (10.0, 10 / math.e, 10 / math.e ** 2)
    lens = strip_lengths(shifted, 22)
    x = 120
    mids = []
    for i, n in enumerate(NAMES):
        strip(k, x, 320, lens[i], n, 44)
        mids.append(x + lens[i] / 2)
        x += lens[i] + 16
    k.num("10 cm", mids[0], 400, 26, at(k, "10"))
    k.num("3.68 cm", mids[1] + 40, 440, 26, at(k, "3.68"))
    k.num("1.35 cm", mids[2] + 40, 400, 26, at(k, "1.35"))
    wheel(k, 900, 360, 150, ROW, NAMES)
    stand(k, 900, 360, 150)


def s31(k):                                         # P8 beat 3: 32 bit format reads 0; maths strip still there
    k.rect(-20, -20, 1240, 715, PAPER)
    k.spr("scale-coarse", 360, 360, 1.1, anchor="c")
    k.tag("32 BIT", 360, 180, at(k, "32"), None, size=28)
    k.tag("0", 360, 520, at(k, "0"), None, size=30, color=TOM)
    strip(k, 700, 340, 18, "salad", 40, a=ap(k, at(k, "maths"), 0.3), picture=False)
    k.tag("far below the top", 709, 420, at(k, "far"), None, size=26)
    k.keyword("STILL ABOVE ZERO", at(k, "zero"), None)



BIGW = (740, 345, 180)


def s32(k):                                         # P9 beat 1: meet the menu developer; temperature dial to 2
    room(k, "office")
    cx, cy, r = BIGW
    tg, td, tt, t2 = at(k, "give"), at(k, "dial"), at(k, "turns"), at(k, "2")
    people(k, "menu-developer", 250, 625, 0.8, 0.1, -180, 1.5)
    k.namecard("THE MENU DEVELOPER", "wants her salad seen", 30, 30, 0.2, 2.2)
    deg = lerp(dial_angle(1), dial_angle(2), eio(k.p(tt, 1.2)))
    wheel(k, cx, cy, r, ROW, NAMES, dial=deg, dial_a=ap(k, td - 0.6, 0.5), lit=2, lit_a=pulse(k, at(k, "salad"), 1.2))
    stand(k, cx, cy, r)
    k.bubble("GIVE THE NEW ONE A GO", 300, 300, tg, tt - 0.1, size=30, maxw=260)
    x, y = dial_xy(cx, cy, r, dial_angle(2), 1.45)
    k.tag("2", x, y + 10, t2, None, size=30, color=TOM)


def big_cards(k, xs, y, t_note, note, n_from, n_to, t_change, nums, s=1.0, a=1.0):
    """Three score cards showing point marks; a pencilled note lands on each; the arcs change; the cards read their numbers on their words."""
    for i, n in enumerate(NAMES):
        x = xs[i]
        pic(k, n, x - 150 * s * 0.5 - 6, y - 70 * s, 0.4 * s, a)
        card(k, x, y, "blank", 1.15 * s, a)
        ch = eio(k.p(t_change + 0.15 * i, 0.5))
        card_arcs(k, x - 40 * s, y - 6 * s, n_from[i], 0.9 * s, a * (1 - ch))
        card_arcs(k, x - 40 * s, y - 6 * s, n_to[i], 0.9 * s, a * ch)
        k.text(note, x, y + 74 * s, 24 * s, SOFT, "hand", a=a * ap(k, t_note + 0.12 * i, 0.3))
        k.num(nums[i][0], x + 62 * s, y + 14 * s, 40 * s, nums[i][1])

def s33(k):                                         # P9 beat 2: temperature dial divides by 2; cards act as 1, 0.5 and 0
    room(k, "office")
    wheel(k, 1050, 170, 105, ROW, NAMES, dial=dial_angle(2))
    stand(k, 1050, 170, 105)
    k.keyword("THE TEMPERATURE DIAL", at(k, "divides"), None)
    big_cards(k, (220, 500, 780), 400, at(k, "2"), "divided by 2", SCORES, (1, 0.5, 0), at(k, "act"),
              (("1", at(k, "1")), ("0.5", at(k, "0.5")), ("0", at(k, "0"))))


def s34(k):                                         # P9 beat 3: strips closer; 0.506, 0.307, 0.186; flatter wheel
    k.rect(-20, -20, 1240, 715, PAPER)
    lens = strip_lengths([START_CM * math.exp(s / 2) for s in SCORES], CM_PX)
    x = 80
    for i, n in enumerate(NAMES):
        strip(k, x, 180, lens[i], n, 44)
        x += lens[i] + 10
    row(k, 80, 300, 500, ROW, h=50, a=0.35, picture=False)
    row(k, 80, 380, 500, FLAT, h=70)
    row_numbers(k, (at(k, "0.506"), at(k, "0.307"), at(k, "0.186")), y=510, shares=FLAT, box=(80, 380, 500, 70), texts=("0.506", "0.307", "0.186"))
    k.keyword("A FLATTER WHEEL", at(k, "flatter"), None)
    f = eio(k.p(at(k, "width"), 1.0))
    sh = [lerp(a, b, f) for a, b in zip(ROW, FLAT)]
    wheel(k, 960, 330, 150, sh, NAMES, dial=dial_angle(2), lit=2, lit_a=pulse(k, at(k, "more"), 1.3))
    stand(k, 960, 330, 150)


def s35(k):                                         # P10 beat 1: meet the analyst; temperature dial to 0.5; 4, 2 and 0
    room(k, "office")
    k.spr("wall-screen", 200, 300, 1.0, anchor="bc")
    k.spr("head-office-analyst-seated", 210, 640, 1.0, ap(k, 0.1, 0.5))
    k.namecard("THE HEAD OFFICE ANALYST", "turns the temperature dial", 30, 30, 0.2, 2.2)
    t5 = at(k, "0.5")
    deg = lerp(dial_angle(2), dial_angle(0.5), eio(k.p(at(k, "turns"), 1.2)))
    q = eio(k.p(at(k, "turns"), 1.2))
    wheel(k, 560, 250, 140, [lerp(a, b, q) for a, b in zip(FLAT, SHARP)], NAMES, dial=deg)       # the wheel follows the dial: flatter at 2, then sharper at 0.5
    stand(k, 560, 250, 140)
    x, y = dial_xy(560, 250, 140, dial_angle(0.5), 1.5)
    k.tag("0.5", x - 6, y + 10, t5, None, size=28, color=TOM)
    big_cards(k, (560, 800, 1040), 530, at(k, "dividing"), "divided by 0.5", SCORES, (4, 2, 0), at(k, "doubles"),
              (("4", at(k, "4")), ("2", at(k, "2")), ("0", at(k, "0"))), s=0.82)


def s36(k):                                         # P10 beat 2: strips further apart; 0.867, 0.117, 0.016; sharper wheel
    k.rect(-20, -20, 1240, 715, PAPER)
    lens = strip_lengths([START_CM * math.exp(s / 0.5) for s in SCORES], 1.1)
    x = 80
    for i, n in enumerate(NAMES):
        strip(k, x, 160, min(lens[i], 700), n, 40)
        x += min(lens[i], 700) + 8
    row(k, 100, 280, 500, SHARP, h=70)
    ws = fit(SHARP, 500)
    for i, (txt, dx) in enumerate((("0.867", 0), ("0.117", 24), ("0.016", 96))):
        k.num(txt, 100 + sum(ws[:i]) + ws[i] / 2 + dx, 390, 32, at(k, txt))
    k.keyword("A SHARPER WHEEL", at(k, "sharper"), None, y=56)
    k.text("strips of rim", 80, 120, 22, SOFT, "hand", "l")
    k.text("shares of the rim", 100, 262, 22, SOFT, "hand", "l")
    k.line([(693, 380), (693, 336), (680, 296)], SOFT, 2, a=ap(k, at(k, "0.016"), 0.3))
    wheel(k, 960, 360, 150, SHARP, NAMES, dial=dial_angle(0.5))
    stand(k, 960, 360, 150)


def s37(k):                                         # P10 beat 3: gaps; cookie leads; 100; TEMPERATURE
    k.rect(-20, -20, 1240, 715, PAPER)
    to, tco, tev, t100, tte = at(k, "order"), at(k, "cookie"), at(k, "every"), at(k, "100"), at(k, "temperature")
    stops = ((0.5, to), (1.0, tco), (2.0, tev), (100.0, t100))
    deg = dial_angle(0.5)
    T = 0.5
    for (Ta, ta), (Tb, tb) in zip(stops, stops[1:]):
        q = eio(k.p(tb, 0.9))
        deg = lerp(deg, dial_angle(Tb), q)
        T = math.exp(lerp(math.log(T), math.log(Tb), q))
    wheel(k, 300, 340, 190, softmax(SCORES, T), NAMES, dial=deg)
    stand(k, 300, 340, 190)
    for i, (Ts, ts) in enumerate(stops[:3]):
        row(k, 640, 150 + i * 78, 460, softmax(SCORES, Ts), h=44, a=0.4 * ap(k, stops[i + 1][1], 0.4), picture=False)
    row(k, 640, 430, 460, softmax(SCORES, T), h=90)
    x, y = dial_xy(300, 340, 190, dial_angle(100), 1.4)
    k.tag("100", x + 18, y + 22, t100, None, size=28, color=TOM)
    k.tag("TEMPERATURE", 150, 84, tte, None, size=32)
    k.line([(176, 101), dial_xy(300, 340, 190, -45)], SOFT, 2.5, a=ap(k, tte, 0.3))



def s38(k):                                         # P11 beat 1: THE NAMES; LOGITS; SOFTMAX; JOHN BRIDLE, 1989
    k.rect(-20, -20, 1240, 715, PAPER)
    tl, tso = at(k, "logits"), at(k, "softmax")
    for i, face in enumerate(("long", "short", "minus")):
        card(k, 150, 260 + i * 72, face, 0.6)
    arrow(k, (245, 332), (345, 332), INK, 5)
    lens = strip_lengths(STRIPS_CM, 2.4)
    x = 370
    for i, n in enumerate(NAMES):
        strip(k, x, 300, lens[i], n, 40)
        x += lens[i]
    wheel(k, 980, 332, 140, ROW, NAMES, dial=dial_angle(1))
    stand(k, 980, 332, 140)
    k.tag("LOGITS", 150, 200, tl, tso - 0.2, size=32, color=TOM)
    k.tag("SOFTMAX", 300, 250, tso, None, size=32, color=TOM)
    k.text("JOHN BRIDLE,", 250, 470, 34, INK, "head", "l", a=ap(k, at(k, "john"), 0.3))
    k.num("1989", 520, 470, 34, at(k, "1989"), kind="head")
    k.partcard("THE NAMES", 0.1, at(k, "scores") - 0.1, over=True)


def loop_pts(a, b, sag):
    """A looping arrow from a down and round to b."""
    ax, ay = a
    bx, by = b
    c1, c2 = (ax, ay + sag), (bx + 90, by + sag * 0.2)
    return [((1 - t) ** 3 * ax + 3 * (1 - t) ** 2 * t * c1[0] + 3 * (1 - t) * t * t * c2[0] + t ** 3 * bx,
             (1 - t) ** 3 * ay + 3 * (1 - t) ** 2 * t * c1[1] + 3 * (1 - t) * t * t * c2[1] + t ** 3 * by) for t in [i / 24 for i in range(25)]]


def s39(k):                                         # P11 beat 2: A LANGUAGE MODEL; a card for every next token; one row of word tiles; one spin; the token rides back
    k.rect(-20, -20, 1240, 715, PAPER)
    k.keyword("A LANGUAGE MODEL", 0.2, None)
    tsc, tso, tsp, ttk, tag_ = at(k, "scores"), at(k, "softmax"), at(k, "spin"), at(k, "token", 2), at(k, "again")
    people(k, "head-chef", 95, 400, 0.42)
    ride = eio(k.p(ttk + 0.5, 1.3))
    again = ap(k, tag_, 0.3)
    for i, face in enumerate(("long", "short", "long", "minus", "short")):
        a = ap(k, tsc + 0.12 * i, 0.25) * (1 - ap(k, tso + 0.8, 0.4)) + again * ap(k, tag_ + 0.1 * i, 0.25)
        card(k, 230 + i * 88, 250, face, 0.4, min(1.0, a))
    ra = ap(k, tso + 0.3, 0.5)
    arrow(k, (640, 250), (700, 250), INK, 4, ra, eo(k.p(tso + 0.3, 0.4)))
    word_row(k, 720, 215, 420, WORD_ROW, a=ra)
    wa = ap(k, tsp - 0.9, 0.5)
    arrow(k, (930, 295), (930, 318), SOFT, 3, wa)
    rot = spin(k, WORD_ROW, 0, tsp, 1.4)
    wheel(k, 930, 450, 118, WORD_ROW, rot=rot, a=wa, words=["pepperoni"] + [None] * 4 if ride <= 0 else None, colours=WORD_TINT)
    k.text("two large", 90, 600, 44, INK, "hand", "l")
    pts = loop_pts((810, 470), (385, 620), 150)
    k.line(pts, SOFT, 3, wa, dash=(9, 7))
    slot_box(k, 270, 560, 160, 56, 1 - clamp(ride * 3 - 2))
    if ride > 0:
        x, y = pts[min(24, int(ride * 24))]
        x, y = lerp(x, 350, clamp(ride * 4 - 3)), lerp(y, 588, clamp(ride * 4 - 3))
        k.rect(x - 78, y - 26, 156, 52, WORD_TINT[0], r=6, stroke=INK, sw=3)
        k.text("pepperoni", x, y + 9, 28, INK, "hand")
        slot_box(k, 450, 560, 160, 56, clamp(ride * 4 - 3))       # the sentence is one token longer, with a new empty slot
def s40(k):                                         # P11 beat 3: low keeps to the likeliest token, high lets the others in; one spin at each
    k.rect(-20, -20, 1240, 715, PAPER)
    tlo, tke, thi, tle = at(k, "low"), at(k, "keeps"), at(k, "high"), at(k, "lets")
    q1, q2 = eio(k.p(tlo, 0.5)), eio(k.p(thi, 0.5))
    T = math.exp(lerp(lerp(0.0, math.log(0.5), q1), math.log(2.6), q2))
    deg = lerp(lerp(0.0, dial_angle(0.3), q1), dial_angle(20), q2)
    sh = word_shares(T)
    t = wedge_turns(sh)
    m0, m1 = t[0] / 2, t[0] + t[1] / 2
    rot = -(720 + m0) * eo(k.p(tke, 1.1)) - (720 + (m1 - m0)) * eo(k.p(tle, 1.1))
    cx, cy, r = 360, 340, 190
    wheel(k, cx, cy, r, sh, rot=rot, dial=deg, colours=WORD_TINT)       # the tile carries the word; the wheel keeps its face clear for the dial and its tags
    for word, d in (("low", dial_angle(0.3)), ("high", dial_angle(20))):
        x, y = dial_xy(cx, cy, r, d, 1.66)          # outside the scale's arc and past the pointer's tip
        k.tag(word, x, y + 8, 0.3, None, size=22)
    word_row(k, 640, 220, 480, sh, h=84)
    k.text("two large", 650, 470, 44, INK, "hand", "l")
    slot_box(k, 830, 430, 170, 58)
    k.keyword("TEMPERATURE", 0.2, None)

def s41(k):                                         # P12 beat 1: the log undoes e; share is strip out of the rim
    k.rect(-20, -20, 1240, 715, PAPER)
    k.keyword("THE LOG UNDOES E", 0.3, None)
    lens = strip_lengths(STRIPS_CM, 3.2)
    x = 200
    for i, n in enumerate(NAMES):
        strip(k, x, 240, lens[i], n, 48)
        x += lens[i]
    wheel(k, 860, 400, 140, ROW, NAMES)
    stand(k, 860, 400, 140)
    row(k, 200, 420, 400, ROW, h=64)
    k.text("strips of rim", 200, 225, 22, SOFT, "hand", "l")
    k.text("shares of the rim", 200, 405, 22, SOFT, "hand", "l")
    k.tag("11.1 times", 600, 600, at(k, "11.1"), None, size=28, color=TOM)
    lit = ap(k, at(k, "strip"), 0.4)                       # its strip out of the rim: the salad's strip lights, and so does its tile
    k.rect(200 + lens[0] + lens[1], 240, lens[2], 48, None, r=4, stroke=TOM, sw=5, a=lit)
    k.rect(200 + 400 * (ROW[0] + ROW[1]), 420, 400 * ROW[2], 64, None, r=4, stroke=TOM, sw=5, a=lit)


def s42(k):                                         # P12 beat 2: rim 11.107 start strips; log about 2.41
    k.rect(-20, -20, 1240, 715, PAPER)
    wheel(k, 320, 340, 160, ROW, NAMES, lit=2, lit_a=0.8)
    stand(k, 320, 340, 160)
    k.tag("11.107", 700, 200, at(k, "11.107"), None, size=32)
    k.text("salad's share: 1 over 11.107", 700, 280, 26, INK, "hand", "l", a=ap(k, at(k, "over"), 0.3))
    k.text("minus the natural log of 11.107", 700, 350, 26, INK, "hand", "l", a=ap(k, at(k, "11.107", 2), 0.3))
    k.tag("about minus 2.41", 700, 430, at(k, "2.41"), None, size=32, color=TOM)


def s43(k):                                         # P12 beat 3: logs minus 0.41, minus 1.41, minus 2.41; 1 apart
    k.rect(-20, -20, 1240, 715, PAPER)
    wheel(k, 280, 340, 150, ROW, NAMES)
    stand(k, 280, 340, 150)
    labs = (("minus 0.41", at(k, "0.41")), ("minus 1.41", at(k, "1.41")), ("minus 2.41", at(k, "2.41")))
    for i, n in enumerate(NAMES):
        pic(k, n, 620, 180 + i * 90, 0.35)
        k.tag(labs[i][0], 820, 180 + i * 90, labs[i][1], None, size=28)
    ba = ap(k, at(k, "apart"), 0.3)
    for j in range(2):                                        # a bracket from each log to the next
        y0 = 180 + j * 90 - 18
        k.line([(960, y0), (985, y0), (985, y0 + 90), (960, y0 + 90)], TOM, 4, ba)
    k.tag("1 apart", 1090, 215, at(k, "1"), None, size=26, color=TOM)
    k.tag("1 apart", 1090, 305, at(k, "1"), None, size=26, color=TOM)


def power(k, x, y, base, top, a_top=1.0, a_T=0.0, a=1.0, flash=0.0):
    """e to the power of a score, in the still's words: the base at (x, y), the score raised beside it; with a dial the score sits over T."""
    k.text(base, x, y, 46, INK, "hand", "r", a=a)
    cx = x + 14 + k.tw(top, 26) / 2
    k.text(top, cx, y - 30 - 16 * a_T, 26, TOM, "hand", a=a * a_top)
    k.line([(cx - k.tw(top, 26) / 2, y - 38), (cx + k.tw(top, 26) / 2, y - 38)], TOM, 2.5, a * a_T)
    if flash > 0:
        k.rect(cx - 16, y - 36, 32, 30, CHEESE, r=8, a=a * a_T * flash * 0.8)
    k.text("T", cx, y - 12, 26, TOM, "head", a=a * a_T)
    return cx + k.tw(top, 26) / 2, y - 34


def formula(k, t, a=1.0, flash=0.0):
    """The formula of the lecture, built as spoken. t: the times of its parts (share, top, line, bottom, T), each None until shown."""
    P = lambda key, d=0.3: 0.0 if t.get(key) is None else ap(k, t[key], d)
    k.text("share of item i", 330, 392, 40, INK, "hand", "r", a=a * P("share"))
    k.text("=", 360, 392, 40, INK, "hand", a=a * P("share"))
    p1 = power(k, 520, 350, "e", "its score", P("top"), P("T"), a * P("top"), flash)
    k.line([(400, 376), (790, 376)], INK, 4, a * P("line"), p=1.0 if t.get("line") is None else eo(k.p(t["line"], 0.5)))
    p2 = power(k, 560, 450, "sum of e", "every score", P("bottom"), P("T"), a * P("bottom"), flash)
    k.text("each strip out of the rim", 595, 505, 22, SOFT, "hand", a=a * P("fit"))
    return p1, p2

def s44(k):                                         # P13 beat 1: formula from strips and wedges; temperature dial
    k.rect(-20, -20, 1240, 715, PAPER)
    tsh, te1, tdv, tto, tdl, tte = at(k, "share"), at(k, "e"), at(k, "divided"), at(k, "total"), at(k, "dial"), at(k, "temperature")
    lens = strip_lengths(STRIPS_CM, 3.6)
    x = 80
    for i, n in enumerate(NAMES):
        strip(k, x, 150, lens[i], n, 36)
        x += lens[i]
    wheel(k, 1040, 170, 100, ROW, NAMES, dial=dial_angle(1), a=ap(k, tdl, 0.5))
    stand(k, 1040, 170, 100)
    p1, p2 = formula(k, {"share": tsh, "top": te1, "line": tdv, "bottom": tto, "fit": tdv + 0.5, "T": tte})
    x, y = dial_xy(1040, 170, 100, 60, 1.5)
    k.tag("T", x + 4, y, tte, None, size=26, color=TOM)


def s45(k):                                         # P13 beat 2: IN CODE; three scores in; the printed line 0.665 0.245 0.090; the row; adding to 1
    k.rect(-20, -20, 1240, 715, PAPER)
    k.keyword("IN CODE", 0.1, None)
    x, y, span, h = ROW_BOX
    tin = at(k, "scores")
    go = eio(k.p(tin, 0.9))
    for i, n in enumerate(NAMES):
        cx, cy = lerp(120, 330, go), 200 + i * 62
        a = 1 - ap(k, tin + 0.7, 0.3)
        pic(k, n, cx - 86, cy, 0.3, a)
        card(k, cx, cy, "blank", 0.55, a)
        card_arcs(k, cx, cy, SCORES[i], 0.55, a)
    k.rect(400, 160, 520, 150, "#3A4245", r=12, stroke=INK, sw=4)            # the screen of the lecture's own code: a bezel and a glow
    k.rect(414, 174, 492, 122, "#F3F6EE", r=6)
    ws = fit(ROW, span)
    t3 = (at(k, "0.665"), at(k, "0.245"), at(k, "0.090"))
    for i, txt in enumerate(("0.665", "0.245", "0.090")):
        k.num(txt, 560 + i * 100, 248, 36, t3[i])
    da = eio(k.p(t3[2] + 0.5, 0.7))
    if da > 0:
        row(k, x, lerp(310, y, da), span, ROW, h=h, a=clamp(da * 3))
    one_wide(k, at(k, "1"))
def small_formula(k, cx, cy, z, tT=None, flash=0.0, cond=None):
    """The formula of scene 40, small, with the score over T in each power; cond: when "when T > 0" is written beside it."""
    with k.cam(600 - (cx - 600) / z, 337.5 - (cy - 337.5) / z + 60, z):
        formula(k, {"share": -9, "top": -9, "line": -9, "bottom": -9, "T": -9}, flash=flash)
        if cond is not None:
            k.text("when T > 0", 820, 392, 34, TOM, "hand", "l", a=ap(k, cond, 0.3))
def s46(k):                                         # P14 beat 1: THE CATCH; the temperature dial to 0: no row at all; near 0 is fine; at 0.1 the cookie holds about 0.99995
    k.rect(-20, -20, 1240, 715, PAPER)
    tt, t0, tz, tno, t01, t99 = at(k, "turn"), at(k, "0"), at(k, "zero"), at(k, "no"), at(k, "0.1"), at(k, "0.99995")
    cx, cy, r = 280, 370, 200
    q0, q1 = eio(k.p(tt, t0 - tt + 0.2)), eio(k.p(t01 - 0.6, 0.7))
    deg = lerp(lerp(dial_angle(1), DIAL["zero"], q0), dial_angle(0.1), q1)
    gone = ap(k, tno, 0.4) * (1 - ap(k, t01, 0.4))
    sh = softmax(SCORES, 0.1) if k.t > t01 else softmax(SCORES, lerp(1.0, 0.25, q0))
    wheel(k, cx, cy, r, sh if gone < 0.5 else (1,), NAMES if gone < 0.5 else None, dial=deg, fills=None if gone < 0.5 else (0,), spokes=gone < 0.5)
    stand(k, cx, cy, r)
    x, y = dial_xy(cx, cy, r, DIAL["zero"], 1.42)
    k.tag("0", x - 4, y + 16, t0, t01 - 0.4, size=28, color=TOM)                  # beside the gap, where 0 would be
    x, y = dial_xy(cx, cy, r, dial_angle(0.1), 1.5)
    k.tag("0.1", x - 16, y + 6, t01, None, size=28, color=TOM)
    small_formula(k, 860, 200, 0.8, flash=pulse(k, tz, 1.4), cond=tz + 0.3)
    bx, by, span, h = 620, 430, 500, 84
    frame_of(k, bx, by, span, h)
    row(k, bx, by, span, sh, h=h, a=1 - gone)
    k.tag("about 0.99995", bx + span / 2, by + h + 56, t99, None, size=30, color=TOM)
    k.partcard("THE CATCH", 0.1, tt - 0.1, over=True)
TIE_TINT = (ITEM_COLOUR["cookie"], ITEM_COLOUR["dip"], ITEM_COLOUR["salad"])      # the row's tiles keep the items' colours, as the wheel does
TIE_T = 0.5            # how near 0 scene 43's row is drawn: the third tile, as wide as its share, is still a hairline the frame can show
def s47(k):                                         # P14 beat 2: two cards tied at the top, 2, 2 and 0: near 0 they hold about 0.5 each; the third is a sliver
    k.rect(-20, -20, 1240, 715, PAPER)
    tn, t0b, t5 = at(k, "near"), at(k, "0", 2), at(k, "0.5")
    for i, (txt, t0) in enumerate((("2", at(k, "2")), ("2", at(k, "2", 2)), ("0", at(k, "0")))):
        card(k, 560 + i * 170, 170, "blank", 0.85, ap(k, 0.2 + 0.1 * i))
        k.num(txt, 560 + i * 170, 186, 46, t0)
    q = eio(k.p(tn, 1.6))
    T = math.exp(lerp(0.0, math.log(TIE_T), q))
    cx, cy, r = 250, 360, 170
    sh = softmax((2, 2, 0), T)
    wheel(k, cx, cy, r, sh, dial=lerp(dial_angle(1), dial_angle(0.1) - 14, q))
    stand(k, cx, cy, r)
    x, y = dial_xy(cx, cy, r, DIAL["zero"], 1.42)
    k.tag("near 0", x - 4, y + 16, t0b, None, size=28, color=TOM)
    bx, by, span, h = 540, 400, 560, 90
    k.rect(bx, by, span, h, None, r=6, stroke=INK, sw=5.0)
    ws = fit(sh, span)
    line_of(k, bx, by, ws, None, h, colours=TIE_TINT, picture=False)
    bracket(k, bx + 4, bx + ws[0] + ws[1] - 4, by - 18, a=ap(k, t5 - 0.3, 0.2), p=eo(k.p(t5 - 0.3, 0.4)))
    k.tag("about 0.5 each", bx + (ws[0] + ws[1]) / 2, by - 44, t5, None, size=30, color=TOM)
def s48(k):                                         # P14 beat 3: she multiplies where she should divide; her rows for 2 and 0.5, SWAPPED; DIVIDE, NEVER MULTIPLY
    room(k, "office")
    tm, t2, t5, tsw = at(k, "multiplies"), at(k, "2"), at(k, "0.5"), at(k, "swapped")
    people(k, "shift-manager", 110, 630, 0.6)
    bx, by = 330, 330
    k.spr("clipboard", bx, by, 2.0, anchor="c")
    for i in range(2):                               # on the clipboard: the point marks, a sign, a sketch of the wheel with the temperature dial on it
        hop(k, bx - 84 + i * 30, bx - 58 + i * 30, by + 12, 22, head=False)
    fix = eio(k.p(k.n1 + 0.5, 0.4))
    cross(k, bx - 4, by, 11 * (1 + 0.5 * pulse(k, tm, 0.9)), TOM, 5, a=1 - fix)
    k.line([(bx - 22, by + 16), (bx + 14, by - 16)], INK, 3, a=ap(k, k.n1 + 0.25, 0.2) * (1 - fix))      # struck
    divide(k, bx - 4, by, 12, BASIL, 5, a=fix)
    wheel(k, bx + 56, by, 34, ROW, dial=dial_angle(1), pointer=False)
    rx, span, h = 620, 470, 76
    k.num("2", rx - 44, 190 + 50, 44, t2)
    row(k, rx, 190, span, SHARP, h=h, a=ap(k, t2 - 0.5, 0.4))           # her row for 2 is the sharp row
    k.num("0.5", rx - 54, 450 + 50, 44, t5)
    row(k, rx, 450, span, FLAT, h=h, a=ap(k, t5 - 0.5, 0.4))            # her row for 0.5 is the flat row
    xa = ap(k, tsw, 0.3)
    arrow(k, (rx + 150, 292), (rx + 320, 424), TOM, 5, xa, eo(k.p(tsw, 0.5)))
    arrow(k, (rx + 320, 292), (rx + 150, 424), TOM, 5, xa, eo(k.p(tsw, 0.5)))
    k.tag("SWAPPED", rx + 440, 366, tsw, k.n1 + 0.25, size=32, color=TOM)
    k.tag("DIVIDE, NEVER MULTIPLY", rx + 235, 610, k.n1 + 0.6, None, size=32)
def s49(k):                                         # P15 beat 1: the card's own two buttons; Add scores 2; No thanks is fixed at 0, pinned
    room(k)
    ta, tn, t2, t0 = at(k, "add"), at(k, "no"), at(k, "2"), at(k, "0")
    kiosk(k, 150, 640, 0.6)
    people(k, "customer-a", 290, 640, 0.6, flip=True)
    cx, cy, s = 640, 310, 1.55
    lit = 0 if ta <= k.t < ta + 0.7 else 1 if tn <= k.t < tn + 0.9 else None
    offer(k, cx, cy, s, "cookie", lit=lit)
    hov = 0.5 + 0.5 * math.sin(k.t * 2.4)            # the customer's hand hovers between the two
    k.rect(cx + 62 * s + 70, cy + lerp(-12, 44, hov) * s, 22, 22, CHEESE, r=11, a=k.span(at(k, "tap") - 0.2, t2 - 0.2), stroke=INK, sw=3)
    for i, (txt, t_, dy) in enumerate((("2", t2, 2), ("0", t0, 56))):
        a = ap(k, t_ - 0.5, 0.35)
        yy = cy + dy * s
        k.line([(cx + 130 * s, yy), (975, yy)], SOFT, 2.5, a, dash=(5, 5))
        card(k, 1050, yy + (1 - a) * -30, "blank", 0.75, a)
        k.num(txt, 1050, yy + 14, 44, t_)
    k.spr("pin", 1050, cy + 56 * s - 30, 1.1, ap(k, at(k, "fixed"), 0.3), anchor="c")

TWO = ("add", "no-thanks")


def s50(k):                                         # P15 beat 2: strips 73.9 and 10; two wedges; 0.881 and 0.119
    k.rect(-20, -20, 1240, 715, PAPER)
    strip(k, 120, 180, 73.9 * CM_PX, "add", 50, picture=False)
    strip(k, 120 + 73.9 * CM_PX, 180, 10 * CM_PX, "no-thanks", 50, picture=False)
    k.text("Add", 120 + 73.9 * CM_PX / 2, 155, 30, INK, "hand")
    k.text("No thanks", 120 + 73.9 * CM_PX + 10 * CM_PX / 2 + 20, 155, 30, INK, "hand")
    k.num("73.9 cm", 200, 260, 28, at(k, "73.9"))
    k.num("10 cm", 120 + 73.9 * CM_PX + 20, 260, 28, at(k, "10"))
    wheel(k, 860, 380, 150, BUTTONS, TWO, words=("0.881", "0.119") if k.t > at(k, "0.119") else None)
    stand(k, 860, 380, 150)
    k.num("0.881", 200, 315, 32, at(k, "0.881"))
    k.num("0.119", 120 + 73.9 * CM_PX + 20, 315, 32, at(k, "0.119"))


def s51(k):                                         # P15 beat 3: cards 5 and 3 same wedges; equal cards 0.5 each
    k.rect(-20, -20, 1240, 715, PAPER)
    t5, t3, tsa, teq, th = at(k, "5"), at(k, "3"), at(k, "same"), at(k, "equal"), at(k, "0.5")
    A = 1 - ap(k, teq - 0.3, 0.3)
    B = ap(k, teq, 0.3)
    for j, n in enumerate(TWO):
        x = 180 + j * 190
        pic(k, n, x, 90, 0.5)
        card(k, x, 160, "blank", 0.7)
        k.num(("5", "3")[j], x, 174, 40, (t5, t3)[j], t1=teq - 0.3)
        card_arcs(k, x, 160, 2, 0.7, B)
    wheel(k, 860, 280, 140, BUTTONS, TWO, a=A)
    x, y, span, h = 200, 420, 500, 80
    frame_of(k, x, y, span, h)
    outline_of(k, x, y, span, BUTTONS, h, A)
    row(k, x, y, span, BUTTONS, TWO, h=h, a=ap(k, tsa, 0.5) * A, picture=False)
    k.text("Add", x + span * BUTTONS[0] / 2, y - 14, 28, INK, "hand", a=ap(k, tsa, 0.5) * A)
    k.text("No thanks", x + span - 50, y - 14, 28, INK, "hand", a=ap(k, tsa, 0.5) * A)
    row(k, x, y, span, (1, 1), TWO, h=h, a=ap(k, teq + 0.9, 0.5))
    k.tag("0.5 each", x + span / 2, y + h + 50, th, None, size=30, color=TOM)


def s52(k):                                         # P15 beat 4: 0.881 is the sigmoid of 2; softmax with two options; logistic regression, yes or no
    room(k)
    t8, t2, tso, tcu, tlo, ty_, tn = at(k, "0.881"), at(k, "2"), at(k, "softmax"), at(k, "curve"), at(k, "logistic"), at(k, "yes"), at(k, "no")
    lit = 0 if ty_ <= k.t < tn else 1 if tn <= k.t else None
    offer(k, 600, 210, 1.0, "cookie", lit=lit)
    x, y, span, h = 350, 400, 500, 90
    row(k, x, y, span, BUTTONS, TWO, h=h)
    ws = fit(BUTTONS, span)
    k.num("0.881", x + ws[0] / 2, y + h + 44, 40, t8)
    k.tag("THE SIGMOID OF 2", x + ws[0] / 2 - 140, y + h + 100, t2, tso - 0.2, size=30, color=TOM)
    k.tag("SOFTMAX, TWO OPTIONS", 600, y + h + 100, tso, tcu - 0.2, size=30)
    k.tag("LOGISTIC REGRESSION", 600, y + h + 100, tlo, None, size=30)
def made_up(k, t=None, clip5=None):
    """What the kitchen made up, each thing with a dashed chalk outline drawn round it as it is named (t: name -> time), the
    outlines joining into one. Drawn in the frame's own space; scenes 50 and 51 show it small, at the left."""
    T = lambda key: 1.0 if t is None else ap(k, t[key], 0.5)
    one = 1.0 if t is None else ap(k, t["made"], 0.6)
    boxes = {}
    k.rect(110, 128, 300, 70, WOOD, r=10, stroke=INK, sw=4)
    k.text("Le Last Slice", 260, 177, 40, INK, "head")
    boxes["le"] = (96, 114, 328, 98)
    for i, n in enumerate(NAMES):
        pic(k, n, 560 + i * 120, 162, 0.6)
        card(k, 190 + i * 150, 300, "blank", 0.7)
        card_arcs(k, 190 + i * 150, 300, SCORES[i], 0.7)
    boxes["items"] = (496, 108, 368, 108)
    boxes["scores"] = (104, 256, 472, 88)
    k.spr("card-clip", 700, 296, 1.1, anchor="c")
    if clip5 is not None:
        k.num("5", 700, 318, 32, clip5)
    boxes["friday"] = (646, 248, 108, 100)
    line_of(k, 800, 280, strip_lengths(STRIPS_CM, 2.2), NAMES, 40)
    boxes["strips"] = (786, 262, 340, 76)
    wheel(k, 330, 500, 105, ROW, NAMES, dial=dial_angle(1))
    boxes["spin"] = (176, 372, 308, 250)
    boxes["dial"] = (264, 434, 132, 132)
    k.who("menu-developer", 760, 630, 0.6)
    boxes["menu"] = (670, 384, 200, 250)
    for key, (x, y, w, h) in boxes.items():
        dashed(k, x, y, w, h, SOFT, T(key) * (1 - one), 3)
    dashed(k, 70, 96, 1080, 540, INK, one, 4)
def s53(k):                                         # P16 beat 1: OUT OF THE KITCHEN; a dashed chalk outline round each thing as it is named; MADE UP
    k.rect(-20, -20, 1240, 715, PAPER)
    t = {"le": at(k, "le"), "items": at(k, "items"), "scores": at(k, "scores"), "friday": at(k, "friday"), "strips": at(k, "strips"),
         "spin": at(k, "spin"), "menu": at(k, "menu"), "dial": at(k, "dial"), "made": at(k, "made")}
    made_up(k, t, at(k, "5"))
    k.tag("MADE UP", 1000, 560, t["made"], None, size=40, color=TOM)
    k.partcard("OUT OF THE KITCHEN", 0.1, t["le"] - 0.1, over=True)
PANELS = [(660, 120 + i * 134, 480, 120) for i in range(4)]       # the picture tags of what is real: left, top, width, height


def panel(k, i, t0):
    x, y, w, h = PANELS[i]
    a = ap(k, t0, 0.4)
    k.rect(x + (1 - a) * 40, y, w, h, PAPERL, r=12, a=a, stroke=INK, sw=3)
    return x + (1 - a) * 40, y, a


def real_side(k, times, spin_t=None):
    """The made up kitchen small at the left; outside it, to its right, a picture tag for each thing that is real."""
    k.rect(-20, -20, 1240, 715, PAPER)
    with k.cam(600 + 540, 337.5 - 40, 0.52):
        made_up(k)
    k.tag("MADE UP", 330, 560, -1.0, None, size=30, color=TOM)
    if times[0] is not None:                         # an offer card above a pay button
        x, y, a = panel(k, 0, times[0])
        k.spr("offer-card", x + 150, y + 50, 0.34, a, anchor="c")
        pic(k, "cookie", x + 125, y + 60, 0.2, a)
        k.rect(x + 100, y + 92, 100, 18, BASIL, r=8, a=a, stroke=INK, sw=2)
        k.spr("kiosk-checkout", x + 370, y + 112, 0.2, a)
    if times[1] is not None:                         # an item being chosen from a line of items, each with a scribbled score card
        x, y, a = panel(k, 1, times[1])
        for j, (n, face) in enumerate(zip(NAMES, ("long", "short", "minus"))):
            pic(k, n, x + 60 + j * 95, y + 40, 0.36, a)
            card(k, x + 60 + j * 95, y + 92, face, 0.36, a)
        k.rect(x + 28, y + 10, 64, 100, None, r=10, stroke=TOM, sw=3, a=a)
        arrow(k, (x + 320, y + 60), (x + 372, y + 60), INK, 3, a)
        k.spr("offer-card", x + 420, y + 60, 0.26, a, anchor="c")
    if times[2] is not None:                         # a menu with a scribbled score card beside every item
        x, y, a = panel(k, 2, times[2])
        k.rect(x + 40, y + 10, 180, 100, WHITE, r=6, a=a, stroke=INK, sw=2.5)
        for j in range(4):
            k.rect(x + 54, y + 20 + j * 23, 14, 14, CRUST, r=7, a=a)
            k.line([(x + 78, y + 28 + j * 23), (x + 200, y + 28 + j * 23)], SOFT, 2.5, a)
            card(k, x + 290 + (j % 2) * 96, y + 34 + (j // 2) * 52, ("long", "short", "minus", "short")[j], 0.4, a)
    if times[3] is not None:                         # a wheel with its dial, its pointer resting on a narrow wedge
        x, y, a = panel(k, 3, times[3])
        rot = spin(k, ROW, 2, spin_t, 1.5, 1) if spin_t is not None else 0.0
        wheel(k, x + 80, y + 67, 42, ROW, rot=rot, dial=dial_angle(2), a=a)
def s54(k):                                         # P16 beat 2: REAL: one last offer before you pay; a model can pick it; a platform scores every item on a menu
    real_side(k, (at(k, "offer"), at(k, "model"), at(k, "delivery"), None))
    k.tag("REAL", 900, 84, at(k, "real"), None, size=38, color=BASIL)
def s55(k):                                         # P16 beat 3: a lower score on purpose, to learn: RESEARCH ON LEARNING SYSTEMS
    real_side(k, (-9, -9, -9, 0.3), at(k, "lower"))
    k.tag("REAL", 900, 84, -1.0, None, size=38, color=BASIL)
    x, y, w, h = PANELS[3]
    k.text("RESEARCH ON", x + 300, y + 52, 26, INK, "head", a=ap(k, at(k, "research"), 0.3))
    k.text("LEARNING SYSTEMS", x + 300, y + 86, 26, INK, "head", a=ap(k, at(k, "research") + 0.2, 0.3))

def s56(k):                                         # R1: strips of rim, ring, wedges
    remember(k)
    lens = strip_lengths(STRIPS_CM, 3.2)
    join = eio(k.p(at(k, "then"), 1.0))
    x = 180
    for i, n in enumerate(NAMES):
        strip(k, x, 220, lens[i], n, 44)
        x += lens[i] + 16 * (1 - join)
    wheel(k, 860, 380, 150, ROW, NAMES, a=ap(k, at(k, "wedges"), 0.4))
    stand(k, 860, 380, 150, ap(k, at(k, "wedges"), 0.4))


def s57(k):                                         # R2: gaps on the rim; shares unchanged
    remember(k)
    sh = 10 * math.sin(k.p(0.5, 4.0) * 2 * math.pi)
    lens = [v + sh for v in strip_lengths(STRIPS_CM, 3.2)]
    x = 160
    for i, n in enumerate(NAMES):
        strip(k, x, 220, max(20, lens[i]), n, 44)
        x += max(20, lens[i])
    wheel(k, 860, 380, 150, ROW, NAMES)
    stand(k, 860, 380, 150)
    k.text("Friday", 160, 195, 24, SOFT, "hand", "l")
    k.text("today", 160, 405, 24, SOFT, "hand", "l")
    row(k, 160, 420, 460, ROW, h=70)


def s58(k):                                         # R3: the temperature dial at 1; flatten and sharpen
    remember(k)
    t1, ta, tb = at(k, "1"), at(k, "above"), at(k, "below")
    lnT = lerp(lerp(0.0, math.log(3.0), eio(k.p(ta, 0.9))), math.log(0.45), eio(k.p(tb, 0.9)))
    deg = lerp(lerp(0.0, dial_angle(3.0), eio(k.p(ta, 0.9))), dial_angle(0.45), eio(k.p(tb, 0.9)))
    cx, cy, r = 300, 370, 190
    sh = softmax(SCORES, math.exp(lnT))
    wheel(k, cx, cy, r, sh, NAMES, dial=deg)
    stand(k, cx, cy, r)
    x, y = dial_xy(cx, cy, r, 25, 1.45)                                  # by the dial ring, on the cookie side, clear of the salad sliver
    k.tag("1", x, y + 6, t1, None, size=26, color=TOM)
    row(k, 620, 325, 500, sh, h=90)


TEASE_W = (430, 300, 150)

def s59(k):                                         # P17 beat 1: COMING UP IN EPISODE 7; the wheel stops on the salad; it held only 0.090 of the row
    room(k)
    k.tag("COMING UP IN EPISODE 7", 600, 70, 0.2, None, size=36, color=TOM)
    cx, cy, r = TEASE_W
    tw = at(k, "wheel")
    rot = spin(k, ROW, 2, tw, 1.5)
    landed = k.t > tw + 1.5
    wheel(k, cx, cy, r, ROW, NAMES, rot=rot, lit=2, lit_a=ap(k, tw + 1.5, 0.3))
    kiosk(k, 900, 620, 0.72)
    gx, gy, gw, gh = kglass(900, 620, 0.72)
    offer(k, gx + gw / 2, gy + gh * 0.4, gw * 0.94 / 300, "salad" if landed else None, words=0.0)
    people(k, "customer-b", 1070, 620, 0.66, flip=True)
    x, y, span, h = 230, 530, 400, 70
    row(k, x, y, span, ROW, h=h)
    ws = fit(ROW, span)
    k.rect(x + ws[0] + ws[1] - 5, y - 5, ws[2] + 10, h + 10, None, r=8, stroke=TOM, sw=5, a=ap(k, at(k, "held"), 0.3))
    k.num("0.090", x + span + 60, y + 48, 36, at(k, "0.090"), color=TOM)

GAUGE = (180.0, 90.0, 45.0, 22.5, 11.25)         # the marks of episode 7's halving gauge: 1/2 to 1/32 of a turn, from the pointer


def gauge(k, cx, cy, r, a=1.0, lit=0.0):
    """The gauge of marks on the stand, outside the rim: five faint ticks, the two the salad's far spoke ends between lit."""
    if a <= 0.003:
        return
    far = wedge_turns(ROW)[2]
    for deg in GAUGE:
        on = deg in (45.0, 22.5) and lit > 0.003                       # the far spoke ends between these two marks
        x1, y1 = cx + math.sin(math.radians(deg)) * (r + 46), cy - math.cos(math.radians(deg)) * (r + 46)
        x2, y2 = cx + math.sin(math.radians(deg)) * (r + 72), cy - math.cos(math.radians(deg)) * (r + 72)
        k.line([(x1, y1), (x2, y2)], TOM if on else GREY, 5 if on else 3, a)
    ym = cy + r + 59                                                   # the 1/2 mark sits at the bottom, where the stand's post runs and hides it: lead it out beside the post (no numeral: none is spoken here)
    k.line([(cx + 8, ym), (cx + 50, ym)], GREY, 3, a)
    k.line([(cx + 50, ym - 10), (cx + 50, ym + 10)], GREY, 3, a)


def s60(k):                                         # P17 beat 2: SURPRISE; salad wedge laid from the pointer
    k.rect(-20, -20, 1240, 715, PAPER)
    k.tag("COMING UP IN EPISODE 7", 600, 70, -1.0, at(k, "surprise") - 0.1, size=36, color=TOM)
    k.keyword("SURPRISE", at(k, "surprise"), None)
    rot = -(wedge_turns(ROW)[0] + wedge_turns(ROW)[1])               # the salad's near spoke at the pointer
    wheel(k, 600, 340, 180, ROW, NAMES, rot=rot, lit=2, lit_a=1.0)
    stand(k, 600, 340, 180)
    lay = eio(k.p(at(k, "lay"), 1.0))
    far = wedge_turns(ROW)[2]
    arc = [(600 + math.sin(math.radians(far * j / 16)) * 200, 340 - math.cos(math.radians(far * j / 16)) * 200) for j in range(17)]
    gauge(k, 600, 340, 180, ap(k, at(k, "gauge"), 0.5), ap(k, at(k, "two"), 0.4))
    k.line(arc, TOM, 5, a=lay, p=lay)                                  # the arc outside the rim, to its far spoke


def s61(k):                                         # P17 beat 3: salad between 3 and 4 bits, about 2.41; cookie under 1 bit, about 0.41; the end card
    k.rect(-20, -20, 1240, 715, PAPER)
    k.keyword("SURPRISE", -1.0, at(k, "salad") - 0.1)
    rot = -(wedge_turns(ROW)[0] + wedge_turns(ROW)[1])               # keep scene 60's turn: the salad's near spoke at the pointer
    wheel(k, 250, 340, 160, ROW, NAMES, rot=rot, lit=2, lit_a=1.0)
    stand(k, 250, 340, 160)
    gauge(k, 250, 340, 160, 0.9, 1.0)
    pic(k, "salad", 520, 250, 0.5, ap(k, at(k, "salad"), 0.3))
    k.text("between", 600, 256, 30, INK, "hand", "l", a=ap(k, at(k, "between"), 0.3))
    k.num("3", 720, 256, 34, at(k, "3"))
    k.text("and", 760, 256, 30, INK, "hand", "l", a=ap(k, at(k, "and"), 0.3))
    k.num("4", 840, 256, 34, at(k, "4"))
    k.text("bits", 880, 256, 30, INK, "hand", "l", a=ap(k, at(k, "bits"), 0.3))
    k.tag("about 2.41 natural units", 600, 310, at(k, "2.41"), None, size=28, color=TOM, align="l")
    pic(k, "cookie", 520, 440, 0.5, ap(k, at(k, "cookie"), 0.3))
    k.text("under", 600, 446, 30, INK, "hand", "l", a=ap(k, at(k, "under"), 0.3))
    k.num("1", 700, 446, 34, at(k, "1"))
    k.text("bit", 730, 446, 30, INK, "hand", "l", a=ap(k, at(k, "bit"), 0.3))
    k.tag("about 0.41 natural units", 600, 500, at(k, "0.41"), None, size=28, color=TOM, align="l")
    end_card(k, eio(k.p(k.n1 + 2.0, 0.6)))


SCENES = {name: f for name, f in list(globals().items()) if len(name) == 3 and name[0] == "s" and name[1:].isdigit()}


def draw(k):
    SCENES[k.id](k)
