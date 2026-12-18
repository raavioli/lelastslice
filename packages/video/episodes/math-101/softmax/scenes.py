"""The 56 scenes of the Softmax video, staged from flow-plan.md (in this folder) "Sequence".

One function per row of the plan, s01 to s56: the objects its "The viewer sees" column lists, moved as its
"Motion, in order" column says, on the word each cue waits for (k.w) and at the plan's pace. Kit pieces
(kit/gen/ep6.mjs for the new ones) plus the pieces whose size is the lesson, which are drawn here at the size
a scene needs: the paper strip, the tile, the row frame and the wedges of the Order Wheel.

Rules the plan sets and this file keeps (flow-plan.md "Rules every row below obeys"):
- the number rule: a numeral is drawn only from the word that says it (k.num and k.tag on a spoken cue), and
  stays only inside its panel; a score that is not spoken shows as stride arcs (card_arcs);
- the one piece rule: an item keeps one colour (ITEM_COLOUR) as flag, strip and tile; the wedge is in cheese;
- the stride rule: a needle at score s stands s marks from the pin (tape_x); a mark is log2(e) bays (bay_of);
- the strip rule: a strip is as long as its size (strip_lengths), never as long as its needle's walk;
- the row rule: tiles edge to edge, each its share of the row, filling the frame exactly (fit, row); a line of
  strips shrinks as one piece, by one factor (shrink);
- the landing rule: a flag's foot stands on its tick; arrows lie in tiers clear of the tape, joined by plumb lines;
- the wheel rule: wedges from the row's shares, pictures outside the rim, and the dial drawn only by wheel(),
  so it is never apart from the wheel;
- the screen rule: chalk only on the dashed outline (scenes 49 to 51), hatching only past the large end (scene 25).
- the frame rules of frame fix round 1 (flow-plan.md, its note at the top; tests/test_softmax_frames1.py): no label
  over an item's picture and no two pictures stacked (spread), a sliver at least 2 pixels wide with a thin outline
  (strip, TIE_T), nobody before the first name card, nobody's feet below the frame, and a line of strips that is never
  a speck (follow).

Geometry the tests read (tests/test_softmax_geometry.py, tests/test_softmax_rules.py, tests/test_softmax_kit.py):
softmax, ROW, FLAT, SHARP, SIZES, fit, strip_lengths, tape_x, bay_of, ITEM_COLOUR, TAPE, FLAG, DIAL, wheel_disc.
"""
import math

from lls_video.engine import (BASIL, CHEESE, CRUST, INK, PAPER, PAPERL, SOFT, TOM, WHITE, WOOD,
                             clamp, eio, eo, back, lerp, walk)

FLOOR = 610            # where feet and stands rest
GREY = "#B4AEA2"       # a faint or hinted thing

# ---- mirrored from kit/gen/ep6.mjs (tests/test_softmax_kit.py reads both)
ITEM_COLOUR = {"cookie": "#F3DDAA", "dip": "#E9B8A5", "salad": "#BFD8A5", "add": "#7FB069", "no-thanks": "#E9E2D3", "plain": "#DCD5C6"}
TAPE = {"mark": 100, "n": 8, "m": 30, "h": 70, "top": 14, "bottom": 52}
FLAG = {"w": 110, "h": 150, "footX": 20, "footY": 144, "topY": 10}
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
TOTAL = sum(SIZES)                                  # about 11.107
SLIDE = math.log(TOTAL)                             # about 2.408 marks
ROW, FLAT, SHARP = softmax(SCORES), softmax(SCORES, 2), softmax(SCORES, 0.5)
BUTTONS = softmax((2, 0))                           # 0.881 and 0.119
# the word row of the still for P11, measured from it: "pepperoni" the widest, the others blank
WORD_ROW = (0.46, 0.24, 0.15, 0.08, 0.07)
WORD_TINT = ("#F3D3C9", "#E9E2D3", "#D3E4D6", "#F4E2BD", "#DCD5C6")

PIN, TY, MARK = 470, 330, 120                       # the tape of the trick: the pin's x, the tape's top edge, one mark


def fit(shares, span):
    """Widths that fill span exactly, in the proportions of shares (one next choice, edge to edge)."""
    tot = float(sum(shares))
    return [s / tot * span for s in shares]


def strip_lengths(sizes, unit):
    """A strip is as long as its size: unit long for a size of 1."""
    return [s * unit for s in sizes]


def tape_x(pin, mark, score):
    """Where a needle at a score stands: score marks of the natural tape from the pin."""
    return pin + score * mark


def bay_of(mark):
    """One bay of the pass (a halving) for a tape whose marks are mark apart: a mark is log2(e) bays."""
    return mark / math.log2(math.e)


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


# ---- small helpers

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
    """The prep table, seen from above: paper strips are cut and laid on it."""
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
        w, h = 150 * s, 62 * s
        k.rect(x - w / 2, y - h / 2, w, h, ITEM_COLOUR[name], r=h / 3, a=a, stroke=INK, sw=2)
        k.text("Add" if name == "add" else "No thanks", x, y + h * 0.2, h * 0.52, INK, "hand", a=a)


def card(k, x, y, face="blank", s=0.6, a=1.0):
    """A score card centred at (x, y): blank, or scribbled long, short or minus."""
    k.spr(f"score-card-{face}", x, y, s, a, anchor="c")


def hop_pts(x0, x1, y, h):
    return [(lerp(x0, x1, i / 16), y - h * math.sin(math.pi * i / 16)) for i in range(17)]


def hop(k, x0, x1, y, h=None, p=1.0, color=TOM, a=1.0, sw=4.0, head=True):
    """One stride arc from x0 to x1 over the line y, drawn on up to fraction p."""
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
    """A score shown as things to count: n stride arcs on a card centred at (x, y); a half arc for a half."""
    whole, half = int(n), n - int(n)
    count = whole + (1 if half > 0 else 0)
    w = min(34 * s, 150 * s / max(count, 1))
    x0 = x - count * w / 2
    for i in range(count):
        hop(k, x0 + i * w + 2, x0 + (i + 1) * w - 2, y + 14 * s, 24 * s, 1.0 if i < whole else 0.5, color, a, 3.5, head=False)


def tape(k, pin, y, mark, a=1.0, reveal=1.0, pinned=1.0):
    """The natural tape, its top edge at y and its middle mark at the pin; one mark is `mark` wide."""
    s = mark / TAPE["mark"]
    w = 2 * TAPE["m"] + 2 * TAPE["n"] * TAPE["mark"]
    k.spr("natural-tape", pin, y, s, a, anchor=(w / 2, TAPE["top"]), clip=None if reveal >= 1 else (0, 0, w * reveal, TAPE["h"]))
    k.spr("pin", pin, y + 30 * s, 0.85 * min(1.0, s), a * pinned, anchor="c")


def passbays(k, pin, y, bay, lo, hi, a=1.0, h=74, top=4, mark1=1.0):
    """The pass of pizzas: equal bays from lo to hi (bay 0 starts at the pin), each pizza half the size of the one to its right."""
    for i in range(lo, hi):
        x = pin + i * bay
        k.rect(x, y, bay, h, WHITE, a=a, stroke=CRUST, sw=2.5)
        r = min(bay, h) * 0.42 * 2.0 ** (i - top)
        if r >= 3:
            k.spr("strip-pizza-cut", x + bay / 2, y + h / 2, r / 104, a, anchor="c")
        else:
            d = max(1.6, r)
            k.rect(x + bay / 2 - d, y + h / 2 - d, 2 * d, 2 * d, CRUST, r=d, a=a)
    k.line([(pin, y - 5), (pin, y + h + 5)], TOM, 3.5, a * mark1)


PASS_DY = 62           # the pass's top edge, under the tape's top edge


def stage(k, a=1.0, lo=-7, hi=5, reveal=1.0, pinned=1.0, mark1=1.0, pass_a=1.0, pin=PIN, ty=TY, mark=MARK, top=4):
    """The pass of pizzas with the natural tape pinned along it, as the trick draws them."""
    passbays(k, pin, ty + PASS_DY, bay_of(mark), lo, hi, a * pass_a, mark1=mark1 * pinned, top=top)
    tape(k, pin, ty, mark, a, reveal, pinned)


def mark_tag(k, t0, t1=None, pin=PIN, y=TY + PASS_DY + 74 + 40):
    """The pin's tag, the still's words: under the pass at the pin, clear of the tape."""
    k.tag("mark 1", pin, y, t0, t1, size=26, color=TOM)


def needle(k, x, y, name=None, tier=0, a=1.0, s=1.0):
    """A needle with its point on the tape's edge at (x, y); its item's picture hangs over it, a tier up for each needle that shares a start."""
    k.spr("tape-needle", x, y, s, a, anchor=(20, 116))
    if name:
        py = y - 150 * s - 46 * tier
        k.line([(x, y - 110 * s), (x, py + 17)], SOFT, 2.0, a)
        pic(k, name, x, py, 0.27, a)


def flag(k, x, y, name, a=1.0, s=0.9, picture=True):
    """A flag whose foot stands at (x, y), in its item's colour and with its item's picture; returns its pole top."""
    k.spr(f"needle-flag-{name}", x, y, s, a, anchor=(FLAG["footX"], FLAG["footY"]))
    if picture and name != "plain":
        pic(k, name, x + 40 * s, y - 108 * s, 0.24 * s if name in NAMES else 0.3 * s, a)
    return y - (FLAG["footY"] - FLAG["topY"]) * s


def strip(k, x, y, w, name, h=54, a=1.0, picture=True, colour=None, sw=3.0):
    """One paper strip or tile of an item, its top left at (x, y), w long: one piece, one colour."""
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
    """The Order Wheel's face: one cheese disc, no crust and no topping."""
    k.rect(cx - r, cy - r, 2 * r, 2 * r, CHEESE, r=r, a=a, stroke=INK, sw=4)


def wheel(k, cx, cy, r, shares, names=None, rot=0.0, dial=None, a=1.0, pointer=True, lit=None, lit_a=0.0, words=None, dial_a=1.0):
    """The Order Wheel: one cheese wedge for each tile of the row, as wide as its share, a pointer at the top, the
    item pictures outside the rim. dial: the angle of the temperature dial's pointer; the dial is drawn here and
    nowhere else, so it is never apart from the wheel."""
    if a <= 0.003:
        return
    wheel_disc(k, cx, cy, r, a)
    ang = rot
    P = lambda deg, rad: (cx + math.sin(math.radians(deg)) * rad, cy - math.cos(math.radians(deg)) * rad)
    turns = wedge_turns(shares)
    ps = max(0.6, min(1.0, r / 110))                 # the pictures' scale, and how far outside the rim they stand
    pr = r + 16 + 20 * ps
    at_ = spread([rot + sum(turns[:i]) + t / 2 for i, t in enumerate(turns)], math.degrees(2 * math.asin(min(1.0, (0.34 * ps * 130 / 2 + 5) / pr))))
    for i, turn in enumerate(turns):
        k.line([(cx, cy), P(ang, r)], INK, 3, a)
        mid = ang + turn / 2
        if lit == i and lit_a > 0.003:
            n = max(2, int(turn / 6))
            k.line([(cx, cy)] + [P(ang + turn * j / n, r) for j in range(n + 1)] + [(cx, cy)], TOM, 6, a * lit_a)
        if names and names[i]:
            pic(k, names[i], *P(at_[i], pr), 0.34 * ps, a)
        if words and words[i]:
            wx, wy = P(mid, r + 34)
            k.text(words[i], wx, wy + 6, 22, INK, "hand", "l" if math.sin(math.radians(mid)) > 0.3 else "r" if math.sin(math.radians(mid)) < -0.3 else "c", a=a)
        ang += turn
    k.rect(cx - 9, cy - 9, 18, 18, PAPERL, r=9, a=a, stroke=INK, sw=3)
    if pointer:
        k.spr("wheel-pointer", cx, cy - r + 8, 0.62 * max(0.6, min(1.0, r / 120)), a, anchor=(22, 42))
    if dial is not None and dial_a > 0.003:
        a = a * dial_a
        sd = r * 0.6 / (DIAL["size"] / 2)
        k.spr("wheel-dial", cx, cy, sd, a, anchor="c")
        tip = (cx + math.sin(math.radians(dial)) * (DIAL["r"] - 4) * sd, cy - math.cos(math.radians(dial)) * (DIAL["r"] - 4) * sd)
        k.line([(cx, cy), tip], PAPERL, 7 * max(0.6, sd), a)
        k.line([(cx, cy), tip], TOM, 4 * max(0.6, sd), a)


def dial_xy(cx, cy, r, deg, out=1.0):
    """A point just outside the dial's scale on a wheel of radius r, at the pointer angle deg: where a tag for the setting sits."""
    rad = r * 0.6 * DIAL["r"] / (DIAL["size"] / 2) * out
    return cx + math.sin(math.radians(deg)) * rad, cy - math.cos(math.radians(deg)) * rad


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
    """The move marker: two small picture pegs in the top right corner, a needle on the first and a shrinking strip on
    the second, with no word and no numeral. lit is 1 or 2."""
    for i, x in enumerate((1066, 1124)):
        on = lit == i + 1
        k.rect(x, 26, 48, 48, "#F7E3A1" if on else PAPERL, r=10, a=1.0 if on else 0.55, stroke=INK, sw=3 if on else 2)
        al = 1.0 if on else 0.45
        if i == 0:
            k.line([(x + 24, 36), (x + 24, 60)], INK, 3, al)
            k.line([(x + 18, 56), (x + 24, 66), (x + 30, 56)], INK, 3, al)
            k.line([(x + 10, 66), (x + 38, 66)], SOFT, 2, al)
        else:
            k.line([(x + 8, 40), (x + 40, 40)], INK, 6, al)
            k.line([(x + 14, 58), (x + 34, 58)], INK, 6, al)
            k.line([(x + 24, 45), (x + 24, 52)], SOFT, 2, al)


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


def mini_tape(k, pin, y, mark, scores, a=1.0, shift=0.0, brackets=False, flags=False, lo=-2.4, hi=3.4):
    """A small tape with one needle for each score, each with its item's picture; brackets between neighbours."""
    k.rect(pin + lo * mark, y, (hi - lo) * mark, 16, "#E9D3A6", a=a, stroke=INK, sw=2.5)
    for i in range(math.ceil(lo), math.floor(hi) + 1):
        k.line([(pin + i * mark, y), (pin + i * mark, y + (10 if i else 16))], INK, 2.5, a)
    xs = [tape_x(pin, mark, s + shift) for s in scores]
    for x, n in zip(xs, NAMES):
        k.line([(x, y - 46), (x, y)], INK, 3.5, a)
        k.line([(x - 5, y - 9), (x, y), (x + 5, y - 9)], INK, 3.5, a)
        pic(k, n, x, y - 62, 0.24, a)
        if flags:
            k.rect(x + 2, y - 46, 22, 14, ITEM_COLOUR[n], a=a, stroke=INK, sw=2)
    if brackets:
        for x0, x1 in zip(sorted(xs), sorted(xs)[1:]):
            bracket(k, x0 + 4, x1 - 4, y + 34, a=a, up=True, tick=8)
    return xs


def s03(k):                                         # N2: three labels, one at a time, each over a small picture from the episode
    k.rect(-20, -20, 1240, 715, PAPER)
    t1, t2, t3 = at(k, "two"), at(k, "why"), at(k, "temperature")
    a1, a2, a3 = k.span(t1 - 0.5, t2 - 0.2), k.span(t2, t3 - 0.2), k.span(t3, None)
    k.keyword("SOFTMAX: TWO MOVES", t1, t2 - 0.2)
    k.keyword("ONLY THE GAPS COUNT", t2, t3 - 0.2)
    k.keyword("TEMPERATURE", t3, None)
    with k.layer(a1), k.cam(600, 400, 1.5):         # the needles stride, then the strips shrink into the row
        go = eio(k.p(t1, 0.9))
        mini_tape(k, 500, 330, 110, [s * go for s in SCORES])
        p = eio(k.p(at(k, "softmax"), 1.0))
        frame_of(k, 450, 470, 300, 60, ap(k, t1 + 0.9, 0.3), sw=2.0)
        shrink(k, p, (270, 395, 660, 36), (450, 470, 300, 60), SIZES, a=ap(k, t1 + 0.9, 0.3), sw=2.0)
    with k.layer(a2), k.cam(600, 360, 1.5):         # the three needles shift together; the brackets do not change
        sh = 1.4 * math.sin(k.p(t2 + 0.2, 2.4) * math.pi)
        mini_tape(k, 500, 360, 110, SCORES, shift=sh, brackets=True)
    with k.layer(a3):                               # the dial on the small wheel turns; the row evens out, then sharpens
        tf, tsh = at(k, "flattens"), at(k, "sharpens")
        T = lerp(lerp(1.0, 2.0, eio(k.p(tf, 0.7))), 0.5, eio(k.p(tsh, 0.7)))
        sh = softmax(SCORES, T)
        wheel(k, 330, 380, 170, sh, NAMES, dial=dial_angle(T))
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


def s04(k):                                         # N3: the sentence and its slot, scribbled cards become one row of word tiles; the dial, then one spin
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
    wheel(k, 920, 330, 160, sh, rot=rot, dial=dial_angle(T), a=ra)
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

def s11(k):                                         # P3 beat 1: a score to a size; the pass, one stride of one bay; the natural tape, pinned at the mark 1
    k.rect(-20, -20, 1240, 715, PAPER)
    marker(k, 1)
    tr, ts, tl, tp, t1 = at(k, "remember"), at(k, "stride"), at(k, "lays"), at(k, "pinned"), at(k, "1")
    card(k, 150, 130, "long", 0.62, ap(k, 0.3))
    arrow(k, (225, 130), (300, 130), INK, 4, ap(k, 0.9, 0.2), eo(k.p(0.9, 0.5)))
    dashed(k, 318, 102, 120, 56, SOFT, ap(k, 1.2))
    bay = bay_of(MARK)
    passbays(k, PIN, TY + PASS_DY, bay, -7, 5, ap(k, tr, 0.7), mark1=ap(k, tp, 0.3))
    hop(k, PIN, PIN + bay, TY + PASS_DY - 4, 46, eo(k.p(ts, 0.6)), a=k.span(ts, tl - 0.3))      # the pass's own stride: one bay, before any tape
    people(k, "head-chef", 105, 664, 0.42, at(k, "head") - 0.4, -150, 1.2)
    tape(k, PIN, TY, MARK, reveal=eio(k.p(tl, 1.5)), pinned=ap(k, tp, 0.3))
    mark_tag(k, t1)


def s12(k):                                         # P3 beat 2: NATURAL TAPE; one mark right, times e; one mark left, divide by e; A COUNT OF STRIDES
    k.rect(-20, -20, 1240, 715, PAPER)
    marker(k, 1)
    stage(k)
    mark_tag(k, 0.0)
    tn, tr, te, tl, td, tc = at(k, "natural"), at(k, "right"), at(k, "e"), at(k, "left"), at(k, "divides"), at(k, "count")
    clear = at(k, "score") - 0.4
    k.tag("NATURAL TAPE", 150, TY - 40, tn, clear, size=26)
    hop(k, PIN, PIN + MARK, TY - 6, 48, eo(k.p(tr, 0.6)), a=k.span(tr, clear))
    k.tag("times e", PIN + 72, TY - 84, te, clear, size=26, color=TOM)
    hop(k, PIN, PIN - MARK, TY - 6, 48, eo(k.p(tl, 0.6)), a=k.span(tl, clear))
    k.tag("divide by e", PIN - 96, TY - 84, td, clear, size=26, color=TOM)
    card(k, PIN - 110, TY - 150, "long", 0.6, ap(k, clear + 0.3, 0.3))             # a scribbled card: its score is a count of strides
    for i in range(2):
        hop(k, PIN + i * MARK, PIN + (i + 1) * MARK, TY - 6, 48, eo(k.p(tc + 0.55 * i, 0.5)))
    k.keyword("A COUNT OF STRIDES", tc, None)


CARD_COL = ((74, 164), (110, 170, 230))             # the score cards beside the needles: picture x, card x; a row for each item


def card_column(k, nums=None, arcs=None, a=1.0, faces=None):
    for i, n in enumerate(NAMES):
        pic(k, n, CARD_COL[0][0], CARD_COL[1][i], 0.3, a)
        card(k, CARD_COL[0][1], CARD_COL[1][i], "blank", 0.55, a)
        if nums:
            k.num(nums[i][0], CARD_COL[0][1], CARD_COL[1][i] + 11, 34, nums[i][1])
        if arcs:
            card_arcs(k, CARD_COL[0][1], CARD_COL[1][i], arcs[i], 0.55, a)


def s13(k):                                         # P3 beat 3: three needles start at the pin; 0, it stays; 1, one stride; 2, two strides; bare flags
    k.rect(-20, -20, 1240, 715, PAPER)
    marker(k, 1)
    stage(k)
    mark_tag(k, 0.0)
    t1, tone, ttwo, tst = at(k, "1"), at(k, "one"), at(k, "two"), at(k, "stops")
    k.rect(PIN - 62, TY + PASS_DY + 86, 124, 44, None, r=12, stroke=TOM, sw=4, a=pulse(k, t1, 1.0))      # the 1 of "mark 1" lights on its word
    card_column(k, (("2", at(k, "2")), ("1", at(k, "1", 2)), ("0", at(k, "0"))))
    d = eio(k.p(tone, 0.7))
    c1, c2 = eio(k.p(ttwo, 0.6)), eio(k.p(ttwo + 0.75, 0.6))
    hop(k, PIN, PIN + MARK, TY - 6, 44, k.p(tone, 0.7))
    hop(k, PIN, PIN + MARK, TY - 6, 60, k.p(ttwo, 0.6), color=CRUST)
    hop(k, PIN + MARK, PIN + 2 * MARK, TY - 6, 60, k.p(ttwo + 0.75, 0.6), color=CRUST)
    fa = ap(k, tst, 0.4)
    for score, tier, n in ((c1 + c2, 2, "cookie"), (d, 1, "dip"), (0.0, 0, "salad")):
        x = tape_x(PIN, MARK, score)
        flag(k, x, TY, n, fa, picture=False)
        needle(k, x, TY, n, tier)


def flags3(k, a=1.0, picture=True):
    """The three flags where the three needles stopped: feet on the pin's tick, one mark right and two marks right."""
    return [flag(k, tape_x(PIN, MARK, s), TY, n, a, picture=picture) for s, n in zip(SCORES, NAMES)]


def s14(k):                                         # P4 beat 1: e is about 2.718; a number tag on each flag in turn
    k.rect(-20, -20, 1240, 715, PAPER)
    marker(k, 1)
    stage(k)
    te1, te2, te3 = at(k, "e"), at(k, "e", 2), at(k, "e", 3)
    flags3(k)
    hop(k, PIN, PIN + MARK, TY - 6, 44, eo(k.p(te1, 0.5)))
    k.tag("times e", PIN - 150, TY - 76, te1, None, size=26, color=TOM)
    k.tag("about 2.718", PIN - 150, TY - 26, at(k, "2.718"), None, size=24, color=TOM)
    hop(k, PIN, PIN + MARK, TY - 6, 60, eo(k.p(te2, 0.35)), color=CRUST)
    hop(k, PIN + MARK, PIN + 2 * MARK, TY - 6, 60, eo(k.p(te3, 0.35)), color=CRUST)
    k.tag("1", PIN + 44, TY - 160, at(k, "1"), None, size=28)
    k.tag("about 2.718", PIN + MARK + 50, TY - 204, at(k, "2.718", 2), None, size=28)
    k.line([(PIN + MARK + 30, TY - 190), (PIN + MARK + 30, TY - 126)], SOFT, 2, a=ap(k, at(k, "2.718", 2)))
    k.tag("about 7.389", PIN + 2 * MARK + 116, TY - 160, at(k, "7.389"), None, size=28)


def s15(k):                                         # P4 beat 2: tomorrow's minus 2: two strides left, divide by e twice; STILL ABOVE ZERO
    k.rect(-20, -20, 1240, 715, PAPER)
    marker(k, 1)
    stage(k)
    flags3(k, 0.35)
    t2, ttwo, td, tsm = at(k, "2"), at(k, "two"), at(k, "divide"), at(k, "small")
    k.text("tomorrow", 860, 126, 26, SOFT, "hand", "l")
    pic(k, "salad", 880, 170, 0.34)
    card(k, 980, 170, "blank", 0.62)
    k.num("minus 2", 980, 181, 30, t2)
    go = eio(k.p(ttwo, 0.6)) + eio(k.p(ttwo + 0.7, 0.6))
    for i in range(2):
        hop(k, PIN - i * MARK, PIN - (i + 1) * MARK, TY - 6, 46, k.p(ttwo + 0.7 * i, 0.6))
        k.tag("divide by e", PIN - 60 - i * 150, TY + PASS_DY + 74 + 40, td + 0.25 * i, None, size=22, color=TOM)
    x = tape_x(PIN, MARK, -go)
    needle(k, x, TY, "salad", 1, 0.75)
    flag(k, tape_x(PIN, MARK, -2), TY, "salad", ap(k, tsm, 0.4), s=0.62)
    k.keyword("STILL ABOVE ZERO", at(k, "still"), None)


def s16(k):                                         # P4 beat 3: stride after stride left, the size bar shorter each time and never gone; EVERY SIZE ABOVE ZERO
    td, tn, te = at(k, "dividing"), at(k, "never"), at(k, "every")
    n = sum(eio(k.p(td + 0.75 * i, 0.6)) for i in range(3))
    x = tape_x(PIN, MARK, -2 - n)
    bar = 96 * math.exp(-n)
    by = TY + PASS_DY + 74 + 34
    back_ = eio(k.p(te, 0.8))
    zi = eio(k.p(tn - 0.2, 0.6)) * (1 - back_)
    pan = eio(n / 3) * (1 - back_)
    with k.cam(lerp(lerp(600, x + 260, pan), x, zi), lerp(337.5, by + 4, zi), lerp(1.0, 5.0, zi)):
        k.rect(-2000, -2000, 5000, 5000, PAPER)
        passbays(k, PIN, TY + PASS_DY, bay_of(MARK), -15, 5)
        tape(k, PIN, TY, MARK)
        flags3(k)
        flag(k, tape_x(PIN, MARK, -2), TY, "salad", s=0.62)
        for i in range(3):
            hop(k, PIN - (2 + i) * MARK, PIN - (3 + i) * MARK, TY - 6, 46, k.p(td + 0.75 * i, 0.6), color=SOFT)
        needle(k, x, TY, None)
        k.rect(x - bar / 2, by, bar, 12, TOM, r=min(3.0, bar / 3), stroke=INK, sw=min(2.0, bar / 4))
    marker(k, 1)
    k.keyword("EVERY SIZE ABOVE ZERO", at(k, "size", 2), None)


STRIP_U = 70                                         # the length of a strip of size 1 on the prep table
LINE_X = 600 - TOTAL * STRIP_U / 2                   # the line of three strips, centred
ROW_BOX = (350, 390, 500, 96)                        # the card's row on the prep table: left, top, width (1 wide), height


def s17(k):                                         # P5 beat 1: each flag is cut a strip as long as its size; the three end to end; about 11.107 long
    table(k)
    marker(k, 2)
    tc, ts, te, tl = at(k, "cut"), at(k, "strip"), at(k, "end"), at(k, "line")
    lens = strip_lengths(SIZES, STRIP_U)
    join = eio(k.p(te, 0.8))
    down = eio(k.p(tc, 0.8))
    y = 300
    for i, n in enumerate(NAMES):
        x = LINE_X + sum(lens[:i]) + (i - 1) * 34 * (1 - join)
        grow = eio(k.p(ts + 0.35 * i, 0.7))
        strip(k, x, y, lens[i] * grow, n, 54, picture=grow > 0.9)
        fx = lerp(tape_x(480, 120, SCORES[i]), x + 2, down)
        flag(k, fx, lerp(190, y, down), n, 1 - 0.65 * ap(k, te + 0.6, 0.5), s=0.62)
    bracket(k, LINE_X, LINE_X + TOTAL * STRIP_U, y + 54 + 22, a=ap(k, tl, 0.2), p=eo(k.p(tl, 0.6)), up=True)
    k.tag("about 11.107 long", 600, y + 54 + 76, at(k, "11.107"), None, size=30)


def row_numbers(k, times, y=None, shares=ROW, box=ROW_BOX, size=32, texts=("0.665", "0.245", "0.090")):
    """Each tile's share over it, on its word."""
    x, by, span, h = box
    ws = fit(shares, span)
    for i, t0 in enumerate(times):
        k.num(texts[i], x + sum(ws[:i]) + ws[i] / 2, (by - 14) if y is None else y, size, t0)


ROW_Z = ROW_BOX[2] / STRIP_U                         # the push in that brings the row, 1 wide, up to ROW_BOX
WROW = (600 - STRIP_U / 2, 420, STRIP_U, ROW_BOX[3] / ROW_Z)      # the row at the strips' own scale: left, top, width, height
ROW_CAM = (600, WROW[1] + WROW[3] / 2 - (ROW_BOX[1] + ROW_BOX[3] / 2 - 337.5) / ROW_Z)   # the camera centre that lands WROW on ROW_BOX


def fit_cam(k, p, z0=1.0, c0=(600, 337.5)):
    """The camera of a shrink to fit: from (c0, z0) it pushes in until the row, 1 wide, fills ROW_BOX."""
    return k.cam(lerp(c0[0], ROW_CAM[0], p), lerp(c0[1], ROW_CAM[1], p), lerp(z0, ROW_Z, p))


def one_wide(k, t0, t1=None):
    """The row's bracket and its tag, "1 wide", under ROW_BOX."""
    x, y, span, h = ROW_BOX
    a = k.span(t0, t1)
    bracket(k, x, x + span, y + h + 18, a=a, p=eo(k.p(t0, 0.5)), up=True)
    k.tag("1 wide", x + span / 2, y + h + 66, t0, t1, size=28)


def s18(k):                                         # P5 beat 2: the row is 1 wide; the whole line shrinks to fit, by one factor; the frame pushes in; 0.665, 0.245, 0.090
    t1, tsh, tz = at(k, "1"), at(k, "shrink"), at(k, "each")
    p, z = eio(k.p(tsh, 2.0)), eio(k.p(tz, 1.6))
    zz = lerp(1.0, ROW_Z, z)
    wx, wy, ww, wh = WROW
    with fit_cam(k, z):
        k.rect(-2000, -2000, 5000, 5000, PAPER)
        k.spr("prep-table-top", 600, 337, 1.95, 0.8, anchor="c")
        frame_of(k, wx, wy, ww, wh, ap(k, 0.2), sw=3.0 / zz)
        shrink(k, p, (LINE_X, 300, TOTAL * STRIP_U, 54), WROW, SIZES, sw=3.0 / zz)
        if p >= 1:
            k.rect(wx, wy, ww, wh, None, r=6 / zz, stroke=INK, sw=5.0 / zz)
        bracket(k, wx, wx + ww, wy + wh + 14, a=k.span(t1 - 0.3, tz - 0.2), up=True, tick=8)
    marker(k, 2)
    k.tag("1 wide", 600, wy + wh + 62, t1, tz - 0.2, size=28)
    one_wide(k, tz + 1.5)
    row_numbers(k, (at(k, "0.665"), at(k, "0.245"), at(k, "0.090")))


def s19(k):                                         # P5 beat 3: the row is full; the cards over their tiles as arcs; one divider nudges; SOFTMAX
    table(k)
    marker(k, 2)
    x, y, span, h = ROW_BOX
    tf, tb, tsa, tw = at(k, "full"), at(k, "bigger"), at(k, "salad"), at(k, "widen")
    d = 22 * math.sin(math.pi * k.p(tw, 2.0)) / span
    sh = [ROW[0] + d, ROW[1] - d, ROW[2]]
    row(k, x, y, span, sh, h=h)
    row_numbers(k, (0.0, 0.0, 0.0))
    one_wide(k, -1.0, 0.3)
    for ex in (x, x + span):                         # the row's two ends, where they meet the frame
        k.line([(ex, y - 12), (ex, y + h + 12)], TOM, 6, a=pulse(k, tf, 1.2))
    ws = fit(ROW, span)
    for i, n in enumerate(SCORES):
        cx = x + sum(ws[:i]) + ws[i] / 2
        a = ap(k, tb + 0.2 * i, 0.3)
        cx += (0, -22, 34)[i]
        card(k, cx, y - 96 + (1 - a) * -20, "blank", 0.5, a)
        card_arcs(k, cx, y - 96, n, 0.5, a)
    k.rect(x + ws[0] + ws[1] - 5, y - 5, ws[2] + 10, h + 10, None, r=8, stroke=TOM, sw=5, a=pulse(k, tsa, 1.1))
    k.keyword("SOFTMAX", at(k, "softmax"), None)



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


def s20(k):                                         # P6 beat 1: the row bends into a ring: the Order Wheel; one spin per customer; the widest wedge
    room(k)
    cx, cy, r = WHEEL_AT
    tb, tw, tsp, tc, twi = at(k, "bend"), at(k, "wheel"), at(k, "spin"), at(k, "customer", 2), at(k, "widest")
    pb = eio(k.p(tb, 1.5))
    wa = ap(k, tb + 1.5, 0.6)
    plan = ((0, tsp, 0.9), (2, tsp + 1.0, 0.9), (0, tsp + 2.0, 0.9))
    rot = spins(k, ROW, plan)
    wheel(k, cx, cy, r, ROW, NAMES, rot=rot, a=wa, pointer=k.t > tw, lit=0, lit_a=pulse(k, twi, 1.2))
    if wa < 1:
        if pb <= 0:
            row(k, cx - 220, 130, 440, ROW, h=70)
        else:
            rad = bent(k, cx, lerp(130, cy - 70, pb), 440, ROW, pb, lerp(70, 44, pb), 1 - wa)
    k.tag("THE ORDER WHEEL", cx, 96, at(k, "order"), None, size=28)          # above the picture at the top of the rim
    landed = [k.t > t0 + d for _, t0, d in plan]
    kiosk_line(k, ["cookie" if landed[0] else None, "salad" if landed[1] else None, "cookie" if landed[2] else None],
               (1, ap(k, tc - 0.4), ap(k, tc - 0.2)))


def s21(k):                                         # P6 beat 2: a wheel that is all cookie, the salad unseen; the real wheel lands on the salad; three tags
    room(k)
    cx, cy, r = WHEEL_AT
    tal, tn, tth, tr, to = at(k, "always"), at(k, "never"), at(k, "that"), at(k, "research"), at(k, "our")
    fa = k.span(tal - 0.3, tth - 0.2)
    rot = spins(k, ROW, ((2, tth + 0.2, 1.4),))
    wheel(k, cx, cy, r, ROW, NAMES, rot=rot)
    wheel(k, 690, 160, 70, (1,), ("cookie",), rot=-720 * eo(k.p(tal, 1.6)), a=fa * 0.55)       # faint: a wheel that is all cookie
    real = k.t > tth + 1.6
    kiosk_line(k, ["salad" if real else "cookie", "cookie", "cookie"])
    pic(k, "salad", 700, 560, 0.6, k.span(tal, tth + 1.4))                                   # the salad stands off the card, unseen
    k.rect(645, 618, 110, 6, SOFT, r=3, a=k.span(tal, tth + 1.4) * 0.35)
    k.tag("NEVER SHOWN, NEVER LEARNED", 600, 70, tn, tth - 0.2, size=30, color=TOM)
    k.tag("RESEARCH, NOT A CHAIN", 600, 70, tr, to - 0.2, size=30)
    k.tag("OUR SHOP BORROWS IT", 600, 70, to, None, size=30)


STRIDE_DT = 0.32                                     # scene 22: the time from one of the five strides to the next
FRI = (170, 500, 92)                                 # Friday's wide tape: pin x, top edge, one mark


def s22(k):                                         # P7 beat 1: FRIDAY; a clip of 5 on every card; 7, 6 and 5; every needle takes five more strides
    k.rect(-20, -20, 1240, 715, PAPER)
    pin, ty, mark = FRI
    t5, t7, t6, t5b, tf = at(k, "5"), at(k, "7"), at(k, "6"), at(k, "5", 2), at(k, "takes")      # the five strides start on "takes", so the fifth lands before the scene ends
    k.keyword("FRIDAY", 0.1, at(k, "so"))
    k.rect(30, 236, 400, 6, CRUST, a=0.6)             # the counter, a crowd at the kiosks
    for i, (x, who) in enumerate(((70, "customer-a"), (150, "customer-b"), (300, "customer-a"), (385, "customer-b"), (215, "customer-b"))):
        k.who(who, x, 240, 0.34, t_off=i * 0.3, flip=i % 2 == 1)
    for x in (110, 345):
        kiosk(k, x, 240, 0.34)
    for i, n in enumerate(NAMES):
        x, y = 720 + i * 170, 186
        pic(k, n, x, y - 45 * 0.72 - 30, 0.4)       # its item's picture sits on the card's top edge, centred, left of the clip
        card(k, x, y, "blank", 0.72)
        turned = (t7, t6, t5b)[i]
        card_arcs(k, x, y, SCORES[i], 0.72, 1 - ap(k, turned - 0.25, 0.2))
        k.num(("7", "6", "5")[i], x, y + 14, 42, turned)
        ca = ap(k, at(k, "reads") + 0.12 * i, 0.3)
        k.spr("card-clip", x + 58, y - 38 - (1 - ca) * 30, 0.62, ca, anchor="c")
        k.num("5", x + 58, y - 20, 24, t5)
    stage(k, lo=-2, hi=14, pin=pin, ty=ty, mark=mark, top=13)
    for j, (n, h, col_) in enumerate(zip(NAMES, (62, 46, 30), (CRUST, TOM, BASIL))):
        steps = [eio(k.p(tf + STRIDE_DT * i, 0.3)) for i in range(5)]
        for i in range(5):                           # five arcs, counted
            hop(k, tape_x(pin, mark, SCORES[j] + i), tape_x(pin, mark, SCORES[j] + i + 1), ty - 6, h, k.p(tf + STRIDE_DT * i, 0.3), col_, sw=3, head=False)
        needle(k, tape_x(pin, mark, SCORES[j] + sum(steps)), ty, n, 2 - j, s=0.85)


def follow(z0, length, p, y):
    """The camera of scene 23's shrink: from the pull back (zoom z0, the line `length` long and at height y in the table's
    space) it pushes in as the line shrinks, so that on screen the line only ever shrinks, from its pulled back width to
    ROW_BOX's, and is never a speck. Returns (centre x, centre y, zoom); at p = 1 it is ROW_CAM at ROW_Z."""
    zz = lerp(length[0] * z0, ROW_BOX[2], p) / length[1]
    sy = lerp(337.5 + (y[0] - 337.5) * z0, ROW_BOX[1] + ROW_BOX[3] / 2, p)
    return 600, y[1] - (sy - 337.5) / zz, zz


def s23(k):                                         # P7 beat 2: the strips stretch together off the frame; pulled back, the line shrinks to the same row
    tm, tl, tsh = at(k, "multiplied"), at(k, "longer"), at(k, "shrink")
    g = lerp(1.0, 2.7, eio(k.p(tm, 2.2)))
    out = eio(k.p(tl + 0.3, 1.1))
    p = eio(k.p(tsh, 2.0))
    wx, wy, ww, wh = WROW
    L = TOTAL * STRIP_U * g
    # the line's length and its middle's height, before the shrink and now: the frame pushes in with the shrink
    cx, cy, zz = follow(lerp(1.0, 0.5, out), (L, lerp(L, ww, p)), p, (300 + 27, lerp(300 + 27, wy + wh / 2, p)))
    with k.cam(cx, cy, zz):
        k.rect(-3000, -3000, 7000, 7000, PAPER)
        k.spr("prep-table-top", 600, 337, 3.6, 0.8, anchor="c")
        frame_of(k, wx, wy, ww, wh, sw=3.0 / zz)
        shrink(k, p, (600 - L / 2, 300, L, 54), WROW, SIZES, sw=3.0 / zz)
        outline_of(k, wx, wy, ww, ROW, wh, 0.9, sw=3.0 / zz)
        if p >= 1:
            k.rect(wx, wy, ww, wh, None, r=6 / zz, stroke=INK, sw=5.0 / zz)
    row_numbers(k, (at(k, "0.665"), at(k, "0.245"), at(k, "0.090")))


TIERS = ((485, (0, -1, -2)), (345, (2, 1, 0)), (205, (7, 6, 5)))      # scene 24: a tier line for each set of needles, tomorrow's the lowest
GAPS = (330, 575, 88)                                                 # its one tape: pin x, top edge, one mark


def s24(k):                                         # P7 beat 3: tomorrow's line shrinks to the same row; three sets on three tiers; ONLY THE GAPS COUNT
    k.rect(-20, -20, 1240, 715, PAPER)
    t0, t1, t2, tg, tad, to = at(k, "0"), at(k, "1"), at(k, "2"), at(k, "give"), at(k, "adding"), at(k, "only")
    A = 1 - eio(k.p(tad - 0.4, 0.5))
    if A > 0:
        with k.layer(A):
            sizes = [math.exp(s) for s in (0, -1, -2)]
            p, z = eio(k.p(tg - 0.6, 1.0)), eio(k.p(tg + 0.5, 1.0))
            zz = lerp(3.3, ROW_Z, z)
            wx, wy, ww, wh = WROW
            L = sum(sizes) * STRIP_U                # shorter than today's line, and still longer than the row
            with fit_cam(k, z, 3.3, (600, 385)):
                k.rect(-2000, -2000, 5000, 5000, PAPER)
                k.spr("prep-table-top", 600, 337, 1.95, 0.8, anchor="c")
                frame_of(k, wx, wy, ww, wh, sw=3.0 / zz)
                shrink(k, p, (600 - L / 2, 360, L, 20), WROW, sizes, sw=3.0 / zz)
                outline_of(k, wx, wy, ww, ROW, wh, 0.9, sw=3.0 / zz)
            k.rect(30, 30, 330, 180, PAPERL, r=12, a=0.92, stroke=INK, sw=2)
            k.text("tomorrow", 50, 62, 26, SOFT, "hand", "l")
            for i, n in enumerate(NAMES):
                pic(k, n, 90 + i * 105, 100, 0.3)
                card(k, 90 + i * 105, 160, "blank", 0.5)
                k.num(("0", "minus 1", "minus 2")[i], 90 + i * 105, 169, 24, (t0, t1, t2)[i])
            k.rect(840, 30, 330, 180, PAPERL, r=12, a=0.92, stroke=INK, sw=2)
            mini_tape(k, 1090, 170, 80, (0, -1, -2), lo=-2.8, hi=0.8)
    B = eio(k.p(tad - 0.1, 0.6))
    if B > 0:
        with k.layer(B):
            pin, ty, mark = GAPS
            tape(k, pin, ty, mark)
            k.line([(pin, ty), (pin, TIERS[2][0] - 110)], SOFT, 2, 0.7, dash=(6, 6))      # one faint line rising from the pin through all three
            for j, (y, scores) in enumerate(TIERS):
                a = ap(k, tad + 0.3 + 0.5 * (2 - j) if j != 0 else tad, 0.4)
                k.line([(pin - 2.6 * mark, y), (pin + 7.8 * mark, y)], INK, 2.5, a)
                for m in range(-2, 8):
                    k.line([(pin + m * mark, y), (pin + m * mark, y + 9)], INK, 2.5, a)
                xs = [tape_x(pin, mark, s) for s in scores]
                for x, n in zip(xs, NAMES):
                    k.spr("tape-needle", x, y, 0.55, a, anchor=(20, 116))
                    pic(k, n, x, y - 82, 0.2, a)
                for x0, x1 in zip(xs[1:], xs):       # each bracket on its set's own tier, between two needles of that set: one length
                    bracket(k, x0 + 5, x1 - 5, y + 30, a=a * ap(k, to - 0.5, 0.4), up=True, tick=9)
    k.keyword("ONLY THE GAPS COUNT", to, None)


BIG = (300, 330, 92)                                 # scene 25: pin x, tape top, one mark


def s25(k):                                         # P8 beat 1: 1000, 999 and 998; the needles run off the large end into the hatch; OVERFLOW; EPISODE 3
    k.rect(-20, -20, 1240, 715, PAPER)
    pin, ty, mark = BIG
    bay = bay_of(mark)
    tt, tov = at(k, "thousand"), at(k, "overflow")
    card_column(k, (("1000", at(k, "1000")), ("999", at(k, "999")), ("998", at(k, "998"))))
    end = 840
    k.spr("overflow-hatch", end - 6, ty - 70, 1.25, anchor="tl")                             # past the large end: what is lost
    passbays(k, pin, ty + PASS_DY, bay, -1, 3, top=6)
    for i in range(4):                               # the large end: the last bays, where the bays stop
        x = end - (4 - i) * bay
        k.rect(x, ty + PASS_DY, bay, 74, WHITE, stroke=CRUST, sw=2.5)
        k.spr("strip-pizza-cut", x + bay / 2, ty + PASS_DY + 37, 0.3 * 2.0 ** (i - 3) * 0.98, anchor="c")
    k.spr("natural-tape", pin, ty, mark / 100, anchor=(830, TAPE["top"]), clip=(600, 0, 830 + (end - pin) / (mark / 100), TAPE["h"]))
    k.spr("pin", pin, ty + 27, 0.8, anchor="c")
    bx = pin + 3 * bay + 34
    k.rect(bx - 22, ty - 10, 44, 160, PAPER)
    k.spr("pass-break", bx, ty + 64, 1.0, anchor="c")
    run = eio(k.p(tt, 2.4))
    for j, n in enumerate(NAMES):
        needle(k, lerp(pin, end + 190 - 62 * j, run), ty, n, 2 - j, s=0.85)
    k.tag("OVERFLOW", end + 150, ty + 205, tov, None, size=30, color=TOM)
    k.tag("EPISODE 3", end + 150, ty + 258, at(k, "3"), None, size=22)


def below_rows(k, t_line, sizes, shares, y_line, y_row, names=NAMES, x_row=350, span=500, h=70, long=760, outline=None, dur=1.4, colours=None):
    """Under a tape: the strips of the needles above, end to end, shrink as one piece into the row."""
    a = ap(k, t_line, 0.3)
    frame_of(k, x_row, y_row, span, h, a)
    if outline:
        outline_of(k, x_row, y_row, span, outline, h, a)
    p = eio(k.p(t_line + 0.5, dur))
    shrink(k, p, (600 - long / 2, y_line, long, 34), (x_row, y_row, span, h), sizes, names, a, colours=colours)
    if p >= 1:
        k.rect(x_row, y_row, span, h, None, r=6, stroke=INK, sw=5.0)


def s26(k):                                         # P8 beat 2: take the top score off all three: 0, minus 1, minus 2; no needle right of the pin; the same row
    k.rect(-20, -20, 1240, 715, PAPER)
    ttop, t0, t1, t2, trow = at(k, "top"), at(k, "0"), at(k, "1"), at(k, "2"), at(k, "row")
    lift = eio(k.p(ttop, 0.9))
    for i, n in enumerate(NAMES):
        pic(k, n, CARD_COL[0][0], CARD_COL[1][i], 0.3)
        card(k, CARD_COL[0][1], CARD_COL[1][i], "blank", 0.55)
        k.text(("1000", "999", "998")[i], CARD_COL[0][1], CARD_COL[1][i] + 11 - 26 * lift, 34, INK, "hand", a=1 - lift)   # lifted off all three at once
        k.num(("0", "minus 1", "minus 2")[i], CARD_COL[0][1], CARD_COL[1][i] + 9, 26, (t0, t1, t2)[i])
    ty, pin = 290, 600
    stage(k, ty=ty, pin=pin, lo=-7, hi=5)
    go = (0.0, eio(k.p(t1, 0.6)), 2 * eio(k.p(t2, 0.7)))
    for j, n in enumerate(NAMES):
        needle(k, tape_x(pin, MARK, -go[j]), ty, n, 2 - j)
    below_rows(k, trow - 1.2, [math.exp(-s) for s in (0, 1, 2)], ROW, 462, 520, outline=ROW)
    k.tag("HOW COMPUTERS DO IT", 600, 640, at(k, "computers"), None, size=28)


TRAY = (-900, 1.5)                                   # scene 27: the crumb tray's left edge in the pass's own space, and its scale


def s27(k):                                         # P8 beat 3: the pass pans left to the crumb tray; 32 BIT; a landing snaps to 0; the needle of the maths does not
    t32, tl, tsn, t0, tm = at(k, "32"), at(k, "landing"), at(k, "snaps"), at(k, "0"), at(k, "maths")
    pan = eio(k.p(0.3, 2.4))
    tx, ts = TRAY
    bay = bay_of(MARK)
    y = TY + PASS_DY
    end_x = tx + 10 * ts                             # the tray's end: its first ruled mark, at the far left
    with k.cam(lerp(600, tx + 330, pan), 337.5, 1.0):
        k.rect(-3000, -2000, 6000, 5000, PAPER)
        passbays(k, PIN, y, bay, -6, 5)
        tape(k, PIN, TY, MARK)
        bx = PIN - 6 * bay - 30                      # a second break: many bays left out
        k.spr("pass-break", bx, TY + 64, 1.0, anchor="c")
        last = tx + 160 * ts                         # the last bays, then the tray left of the last bay
        for i in range(3):
            k.rect(last + i * bay, y, bay, 74, WHITE, stroke=CRUST, sw=2.5)
            k.rect(last + i * bay + bay / 2 - 2, y + 35, 4, 4, CRUST, r=2)
        k.spr("natural-tape", last + 3 * bay, TY, MARK / 100, anchor=(830 + 3 * 100, TAPE["top"]), clip=(830 - 250, 0, 830 + 300, TAPE["h"]))
        k.spr("strip-tray", tx, y - 62 * ts + 74, ts, anchor="tl")
        lx = end_x + 20 * ts * 0.45                  # a landing under half a ruled step
        drop = eo(k.p(tl, 0.5))
        snap = eio(k.p(tsn, 0.3))
        needle(k, lerp(lx, end_x, snap), y + 74 - 62 * ts + 62 * ts - 26 + (1 - drop) * -260, None, a=clamp(drop * 3))
        ma = ap(k, tm, 0.4) * 0.55                   # faint, beside it: the needle of the maths does not snap; its size bar is short and still there
        needle(k, lx + 0.5, y + 74 - 26, None, a=ma)
        k.rect(lx - 3, y + 74 + 34, 7, 10, TOM, r=2, a=ma / 0.55, stroke=INK, sw=1.5)
        k.tag("32 BIT", tx + 120, TY - 60, t32, None, size=28)
        k.tag("0", end_x - 4, y + 74 + 90, t0, None, size=30, color=TOM)          # under the faint needle's size bar, clear of it


BIGW = (740, 345, 180)                               # the Order Wheel of scenes 28: centre and radius


def s28(k):                                         # P9 beat 1: [meet] the menu developer; GIVE THE NEW ONE A GO; she turns the dial on the wheel to 2
    room(k, "office")
    cx, cy, r = BIGW
    tg, td, tt, t2 = at(k, "give"), at(k, "dial"), at(k, "turns"), at(k, "2")
    people(k, "menu-developer", 250, 625, 0.8, 0.1, -180, 1.5)
    k.namecard("THE MENU DEVELOPER", "wants her salad seen", 30, 30, 0.2, 2.2)
    deg = lerp(dial_angle(1), dial_angle(2), eio(k.p(tt, 1.2)))
    wheel(k, cx, cy, r, ROW, NAMES, dial=deg, dial_a=ap(k, td - 0.6, 0.5), lit=2, lit_a=pulse(k, at(k, "salad"), 1.2))
    k.bubble("GIVE THE NEW ONE A GO", 300, 300, tg, tt - 0.1, size=30, maxw=260)
    x, y = dial_xy(cx, cy, r, dial_angle(2), 1.45)
    k.tag("2", x, y + 10, t2, None, size=30, color=TOM)


def big_cards(k, xs, y, t_note, note, n_from, n_to, t_change, nums, s=1.0, a=1.0):
    """Three score cards showing stride arcs; a pencilled note lands on each; the arcs change; the cards read their numbers on their words."""
    for i, n in enumerate(NAMES):
        x = xs[i]
        pic(k, n, x - 150 * s * 0.5 - 6, y - 70 * s, 0.4 * s, a)
        card(k, x, y, "blank", 1.15 * s, a)
        ch = eio(k.p(t_change + 0.15 * i, 0.5))
        card_arcs(k, x - 40 * s, y - 6 * s, n_from[i], 0.9 * s, a * (1 - ch))
        card_arcs(k, x - 40 * s, y - 6 * s, n_to[i], 0.9 * s, a * ch)
        k.text(note, x, y + 74 * s, 24 * s, SOFT, "hand", a=a * ap(k, t_note + 0.12 * i, 0.3))
        k.num(nums[i][0], x + 62 * s, y + 14 * s, 40 * s, nums[i][1])


def s29(k):                                         # P9 beat 2: THE DIAL DIVIDES; "divided by 2" on each card; the arcs halve; 1, 0.5 and 0
    room(k, "office")
    wheel(k, 1050, 170, 105, ROW, NAMES, dial=dial_angle(2))
    k.keyword("THE DIAL DIVIDES", at(k, "divides"), None)
    big_cards(k, (220, 500, 780), 400, at(k, "2"), "divided by 2", SCORES, (1, 0.5, 0), at(k, "act"),
              (("1", at(k, "1")), ("0.5", at(k, "0.5")), ("0", at(k, "0"))))


def land(k, pin, ty, mark, old, new, t_move, dur=0.9, names=NAMES):
    """Needles at their old landings, faint, and moving to their new ones."""
    go = eio(k.p(t_move, dur))
    for j, n in enumerate(names):
        needle(k, tape_x(pin, mark, old[j]), ty, None, a=0.3)
        needle(k, tape_x(pin, mark, lerp(old[j], new[j], go)), ty, n, (2 - j) * 0.5)


def s30(k):                                         # P9 beat 3: the needles land closer; 0.506, 0.307 and 0.186; A FLATTER ROW; the salad shows more often
    k.rect(-20, -20, 1240, 715, PAPER)
    pin, ty = 200, 270
    tc, tt, tm = at(k, "closer"), at(k, "tiles"), at(k, "more")
    stage(k, pin=pin, ty=ty, lo=-3, hi=5)
    land(k, pin, ty, MARK, SCORES, (1, 0.5, 0), tc)
    x, span = 150, 500
    row(k, x, 432, span, ROW, h=50, a=0.35, picture=False)                    # the old row, faint, no numbers
    below_rows(k, tt - 0.6, [math.exp(s) for s in (1, 0.5, 0)], FLAT, 500, 560, x_row=x, span=span, long=680)
    row_numbers(k, (at(k, "0.506"), at(k, "0.307"), at(k, "0.186")), y=664, shares=FLAT, box=(x, 560, span, 70), texts=("0.506", "0.307", "0.186"))
    k.keyword("A FLATTER ROW", at(k, "flatter"), None)
    f = eio(k.p(tt + 1.4, 1.0))
    sh = [lerp(a, b, f) for a, b in zip(ROW, FLAT)]
    pu = pulse(k, tm, 1.3)
    wheel(k, 960, 330, 150, sh, NAMES, dial=dial_angle(2), lit=2, lit_a=pu)
    ws = fit(FLAT, span)
    k.rect(x + ws[0] + ws[1] - 5, 555, ws[2] + 10, 80, None, r=8, stroke=TOM, sw=5, a=pu)


def s31(k):                                         # P10 beat 1: [meet] the analyst turns it to 0.5; "divided by 0.5"; the arcs double; 4, 2 and 0
    room(k, "office")
    k.spr("wall-screen", 200, 300, 1.0, anchor="bc")
    k.spr("head-office-analyst-seated", 210, 640, 1.0, ap(k, 0.1, 0.5))
    k.namecard("THE HEAD OFFICE ANALYST", "turns the dial", 30, 30, 0.2, 2.2)
    t5 = at(k, "0.5")
    deg = lerp(dial_angle(2), dial_angle(0.5), eio(k.p(at(k, "turns"), 1.2)))
    wheel(k, 560, 250, 140, ROW, NAMES, dial=deg)
    x, y = dial_xy(560, 250, 140, dial_angle(0.5), 1.5)
    k.tag("0.5", x - 6, y + 10, t5, None, size=28, color=TOM)
    big_cards(k, (560, 800, 1040), 530, at(k, "dividing"), "divided by 0.5", SCORES, (4, 2, 0), at(k, "doubles"),
              (("4", at(k, "4")), ("2", at(k, "2")), ("0", at(k, "0"))), s=0.82)


def s32(k):                                         # P10 beat 2: the needles land further apart; 0.867, 0.117 and 0.016; A SHARPER ROW
    k.rect(-20, -20, 1240, 715, PAPER)
    pin, ty = 190, 300
    tf = at(k, "further")
    stage(k, pin=pin, ty=ty, lo=-2, hi=9, top=8)
    land(k, pin, ty, MARK, SCORES, (4, 2, 0), tf, 1.3)
    x, span = 350, 500
    below_rows(k, tf + 0.9, [math.exp(s) for s in (4, 2, 0)], SHARP, 470, 540, x_row=x, span=span, long=900, dur=1.2)
    ws = fit(SHARP, span)
    for i, (txt, dx) in enumerate((("0.867", 0), ("0.117", 0), ("0.016", 40))):
        k.num(txt, x + sum(ws[:i]) + ws[i] / 2 + dx, 650, 32, at(k, txt))
    k.keyword("A SHARPER ROW", at(k, "sharper"), None, y=56)                 # clear of the cookie's picture over its needle


def s33(k):                                         # P10 beat 3: adding keeps the gaps, dividing changes them; the cookie leads at every setting; 100; TEMPERATURE
    k.rect(-20, -20, 1240, 715, PAPER)
    to, tco, tev, t100, tte = at(k, "order"), at(k, "cookie"), at(k, "every"), at(k, "100"), at(k, "temperature")
    A = k.span(0.0, to - 0.3)
    if A > 0:
        with k.layer(A):                             # two small tapes side by side: Friday's needles, and the dial's
            sh = 1.2 * math.sin(k.p(0.3, 2.2) * math.pi)
            mini_tape(k, 150, 300, 92, SCORES, shift=sh, brackets=True, lo=-1.2, hi=4.4)
            T = math.exp(0.7 * math.sin(k.p(at(k, "dividing"), 2.6) * 2 * math.pi))
            mini_tape(k, 730, 300, 92, [s / T for s in SCORES], brackets=True, lo=-1.2, hi=4.4)
            wheel(k, 900, 500, 90, softmax(SCORES, T), NAMES, dial=dial_angle(T))
    B = ap(k, to - 0.2, 0.5)
    if B > 0:
        with k.layer(B):
            stops = ((0.5, to), (1.0, tco), (2.0, tev), (100.0, t100))
            deg = dial_angle(0.5)
            T = 0.5
            for (Ta, ta), (Tb, tb) in zip(stops, stops[1:]):
                q = eio(k.p(tb, 0.9))
                deg = lerp(deg, dial_angle(Tb), q)
                T = math.exp(lerp(math.log(T), math.log(Tb), q))
            wheel(k, 300, 340, 190, softmax(SCORES, T), NAMES, dial=deg)
            for i, (Ts, ts) in enumerate(stops[:3]):       # a faint copy of the row at each stop, no numbers
                row(k, 640, 150 + i * 78, 460, softmax(SCORES, Ts), h=44, a=0.4 * ap(k, stops[i + 1][1], 0.4), picture=False)
            row(k, 640, 430, 460, softmax(SCORES, T), h=90)
            x, y = dial_xy(300, 340, 190, dial_angle(100), 1.4)
            k.tag("100", x + 18, y + 22, t100, None, size=28, color=TOM)
            k.tag("TEMPERATURE", 150, 84, tte, None, size=32)                 # up and left of the wheel: at 100 a picture stands under it, and one each side
            k.line([(176, 101), dial_xy(300, 340, 190, -45)], SOFT, 2.5, a=ap(k, tte, 0.3))      # its pin, to the dial's scale


# ---- the names, P11 and P12

def s34(k):                                         # P11 beat 1: THE NAMES; LOGITS on the score cards; SOFTMAX beside the arrow; JOHN BRIDLE, 1989
    k.rect(-20, -20, 1240, 715, PAPER)
    tl, tst, tso = at(k, "logits"), at(k, "strides"), at(k, "softmax")
    for i, face in enumerate(("long", "short", "minus")):
        card(k, 150, 260 + i * 72, face, 0.6)
    arrow(k, (245, 332), (345, 332), INK, 5)
    row(k, 370, 290, 400, ROW, h=84)
    wheel(k, 980, 332, 140, ROW, NAMES, dial=dial_angle(1))
    k.tag("LOGITS", 150, 200, tl, tst - 0.2, size=32, color=TOM)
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


def s35(k):                                         # P11 beat 2: A LANGUAGE MODEL; a card for every next token; one row of word tiles; one spin; the token rides back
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
    wheel(k, 930, 450, 118, WORD_ROW, rot=rot, a=wa, words=["pepperoni"] + [None] * 4 if ride <= 0 else None)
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


def s36(k):                                         # P11 beat 3: low keeps to the likeliest token, high lets the others in; one spin at each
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
    wheel(k, cx, cy, r, sh, rot=rot, dial=deg, words=["pepperoni"] + [None] * 4)
    for word, d in (("low", dial_angle(0.3)), ("high", dial_angle(20))):
        x, y = dial_xy(cx, cy, r, d, 1.66)          # outside the scale's arc and past the pointer's tip
        k.tag(word, x, y + 8, 0.3, None, size=22)
    word_row(k, 640, 220, 480, sh, h=84)
    k.text("two large", 650, 470, 44, INK, "hand", "l")
    slot_box(k, 830, 430, 170, 58)
    k.keyword("TEMPERATURE", 0.2, None)


LOG = (560, 400, 120)                                # the tape of P12: pin x, top edge, one mark
TIER_Y = (LOG[1] - 210, LOG[1] - 172, LOG[1] - 134)  # the three tiers the arrows lie in, clear of the tape and of the flags


def s37(k):                                         # P12 beat 1: THE LOG UNDOES E; the line shrinks into the row once more: divided by the total, about 11.107
    k.rect(-20, -20, 1240, 715, PAPER)
    pin, ty, mark = 420, 230, MARK
    tsh, td = at(k, "shrinking"), at(k, "divided")
    k.keyword("THE LOG UNDOES E", 0.3, None)
    stage(k, pin=pin, ty=ty, lo=-5, hi=5)
    for s, n in zip(SCORES, NAMES):
        flag(k, tape_x(pin, mark, s), ty, n)
    p = eio(k.p(tsh + 0.4, 1.8))
    x, y, span, h = 400, 560, 400, 64
    frame_of(k, x, y, span, h)
    src = (160, 452, 760, 40)
    dashed(k, *src, SOFT, 0.8 * p)                   # where the line lay, 11.107 long: its bracket stays over it
    shrink(k, p, src, (x, y, span, h), SIZES)
    bracket(k, src[0], src[0] + src[2], src[1] - 14, a=ap(k, 0.3))
    lens = fit(SIZES, lerp(src[2], span, p))
    lx = lerp(src[0], x, p)
    for i in range(3):                               # a small divide sign and the total by each strip as it shrinks
        cx = lx + sum(lens[:i]) + lens[i] / 2
        divide(k, cx, lerp(src[1], y, p) - 20, 8, TOM, 3.5, a=k.span(td + 0.12 * i, k.n1 + 0.6))
    mx = src[0] + src[2] / 2
    k.tag("about 11.107", mx, src[1] - 34, at(k, "11.107"), None, size=28, color=TOM)      # the bracket's tag, on its word
    divide(k, mx - 126, src[1] - 44, 9, TOM, 4, a=ap(k, at(k, "11.107"), 0.3))            # every size was divided by it


def slid(k, i, t0, dur=1.1):
    """How far flag i has slid left by now, in marks: all the way is the natural log of the total, about 2.408."""
    return SLIDE * eio(k.p(t0, dur))


def log_flags(k, slides, arrows, plumbs, pin=LOG[0], ty=LOG[1], mark=LOG[2], solid=(1.0, 1.0, 1.0)):
    """The tape of P12: a faint flag at each landing a flag has left, the solid flags where they have slid to, an arrow
    for each in its own tier above the flags, and plumb lines that stop at the pole tops. arrows[i]: 0 to 1, how much of
    arrow i is drawn; plumbs[i]: (tail, tip) alphas; solid[i]: how much of flag i is there at all."""
    tape(k, pin, ty, mark)
    fs = 0.6                                         # small flags: a slid flag stands 0.408 of a mark from its neighbour
    top = ty - (FLAG["footY"] - FLAG["topY"]) * fs
    for i, (s, n) in enumerate(zip(SCORES, NAMES)):
        x0, x1 = tape_x(pin, mark, s), tape_x(pin, mark, s - slides[i])
        if slides[i] > 0:
            flag(k, x0, ty, n, 0.3, s=fs)            # a faint copy where it stood
        flag(k, x1, ty, n, solid[i], s=fs)                 # its foot on the tape all the way
        if arrows[i] > 0:
            y = TIER_Y[i]
            xe = tape_x(pin, mark, s - SLIDE)
            arrow(k, (x0, y), (xe, y), TOM, 4.5, 1.0, arrows[i])
            pic(k, n, (x0 + xe) / 2, y - 20, 0.22, clamp(arrows[i] * 3))
            k.line([(x0, y), (x0, top)], SOFT, 2.5, plumbs[i][0], dash=(5, 5))       # from its tail to the top of the faint flag's pole
            k.line([(xe, y), (xe, top)], SOFT, 2.5, plumbs[i][1], dash=(5, 5))       # from its tip to the top of the solid flag's pole


def s38(k):                                         # P12 beat 2: dividing is a slide left: the natural log of 11.107, about 2.408 marks
    k.rect(-20, -20, 1240, 715, PAPER)
    tsl, t11, t24 = at(k, "slide"), at(k, "11.107"), at(k, "2.408")
    sc = slid(k, 0, tsl)
    grow = eo(k.p(tsl + 1.1, 0.8))
    back = eio(k.p(k.T - 0.38, 0.34))                # the plan's row 38 shows the cookie's flag alone; the other two stand again as scene 39 opens
    log_flags(k, (sc, 0, 0), (grow, 0, 0), ((clamp(grow * 4), clamp(grow * 4 - 3)), (0, 0), (0, 0)), solid=(1.0, back, back))
    xm = tape_x(LOG[0], LOG[2], 2 - SLIDE / 2)
    k.tag("natural log of 11.107", xm, TIER_Y[0] - 104, t11, None, size=26)
    k.tag("about 2.408 marks", xm, TIER_Y[0] - 58, t24, None, size=26, color=TOM)


def s39(k):                                         # P12 beat 3: the dip's flag, then the salad's, slide the same way; three equal arrows in three tiers; 1 apart
    k.rect(-20, -20, 1240, 715, PAPER)
    td, ts, t1 = at(k, "natural"), at(k, "shares"), at(k, "1")
    sd, ss = slid(k, 1, td), slid(k, 2, ts)
    gd, gs = eo(k.p(td + 1.1, 0.7)), eo(k.p(ts + 1.1, 0.7))
    up_c, up_d = 1 - ap(k, td - 0.1, 0.3), 1 - ap(k, ts - 0.1, 0.3)       # a tip's plumb line is taken up before the arrow under it grows
    log_flags(k, (SLIDE, sd, ss), (1.0, gd, gs),
              ((1.0, up_c), (clamp(gd * 4), clamp(gd * 4 - 3) * up_d), (clamp(gs * 4), clamp(gs * 4 - 3))))
    pin, ty, mark = LOG
    ba = ap(k, at(k, "still"), 0.4)
    for base in (0.0, -SLIDE):                       # a bracket between neighbouring solid flags, and the same between the faint ones
        for j in range(2):
            bracket(k, tape_x(pin, mark, base + j) + 6, tape_x(pin, mark, base + j + 1) - 6, ty + 62, a=ba, up=True)
    k.tag("1 apart", tape_x(pin, mark, -SLIDE + 0.5), ty + 116, t1, None, size=26, color=TOM)



# ---- the formula, P13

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
    k.text("shrink to fit", 430, 486, 22, SOFT, "hand", "r", a=a * P("fit"))
    return p1, p2


def s40(k):                                         # P13 beat 1: the formula, built as spoken; "a stride count", "shrink to fit"; with a dial, the score over T
    k.rect(-20, -20, 1240, 715, PAPER)
    tsh, te1, tdv, tto, tdl, tte = at(k, "share"), at(k, "e"), at(k, "divided"), at(k, "total"), at(k, "dial"), at(k, "temperature")
    mini_tape(k, 230, 190, 70, SCORES, lo=-1.2, hi=2.8)                    # above, small: the needles on the tape, the strips shrinking into the row
    row(k, 470, 150, 260, ROW, h=44)
    arrow(k, (420, 172), (458, 172), SOFT, 3)
    p1, p2 = formula(k, {"share": tsh, "top": te1, "line": tdv, "bottom": tto, "fit": tdv + 0.5, "T": tte})
    ta = at(k, "score") + 0.3
    k.tag("a stride count", 980, 400, ta, None, size=24, color=TOM)        # clear to the side, a short pin to each power
    for px, py in (p1, p2):
        k.line([(px + 8, py), (880, 392)], SOFT, 2, a=ap(k, ta if (px, py) == p1 else at(k, "score", 2), 0.3), dash=(5, 5))
    wa = ap(k, tdl, 0.5)
    wheel(k, 1040, 170, 100, ROW, NAMES, dial=dial_angle(1), a=wa)
    x, y = dial_xy(1040, 170, 100, 60, 1.5)
    k.tag("T", x + 4, y, tte, None, size=26, color=TOM)


def s41(k):                                         # P13 beat 2: IN CODE; three scores in; the printed line 0.665 0.245 0.090; the row; adding to 1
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


# ---- the catch, P14 to P16

def small_formula(k, cx, cy, z, tT=None, flash=0.0, cond=None):
    """The formula of scene 40, small, with the score over T in each power; cond: when "when T > 0" is written beside it."""
    with k.cam(600 - (cx - 600) / z, 337.5 - (cy - 337.5) / z + 60, z):
        formula(k, {"share": -9, "top": -9, "line": -9, "bottom": -9, "T": -9}, flash=flash)
        if cond is not None:
            k.text("when T > 0", 820, 392, 34, TOM, "hand", "l", a=ap(k, cond, 0.3))


def s42(k):                                         # P14 beat 1: THE CATCH; the dial to 0: no row at all; near 0 is fine; at 0.1 the cookie holds about 0.99995
    k.rect(-20, -20, 1240, 715, PAPER)
    tt, t0, tz, tno, t01, t99 = at(k, "turn"), at(k, "0"), at(k, "zero"), at(k, "no"), at(k, "0.1"), at(k, "0.99995")
    cx, cy, r = 280, 370, 200
    q0, q1 = eio(k.p(tt, t0 - tt + 0.2)), eio(k.p(t01 - 0.6, 0.7))
    deg = lerp(lerp(dial_angle(1), DIAL["zero"], q0), dial_angle(0.1), q1)
    gone = ap(k, tno, 0.4) * (1 - ap(k, t01, 0.4))
    sh = softmax(SCORES, 0.1) if k.t > t01 else softmax(SCORES, lerp(1.0, 0.25, q0))
    wheel(k, cx, cy, r, sh if gone < 0.5 else (1,), NAMES if gone < 0.5 else None, dial=deg)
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


TIE_TINT = ("#E9E2D3", "#E9E2D3", "#DCD5C6")
TIE_T = 0.5            # how near 0 scene 43's row is drawn: the third tile, as wide as its share, is still a hairline the frame can show


def s43(k):                                         # P14 beat 2: two cards tied at the top, 2, 2 and 0: near 0 they hold about 0.5 each; the third is a sliver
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
    x, y = dial_xy(cx, cy, r, DIAL["zero"], 1.42)
    k.tag("0", x - 4, y + 16, t0b, None, size=28, color=TOM)
    bx, by, span, h = 540, 400, 560, 90
    k.rect(bx, by, span, h, None, r=6, stroke=INK, sw=5.0)
    ws = fit(sh, span)
    line_of(k, bx, by, ws, None, h, colours=TIE_TINT, picture=False)
    bracket(k, bx + 4, bx + ws[0] + ws[1] - 4, by - 18, a=ap(k, t5 - 0.3, 0.2), p=eo(k.p(t5 - 0.3, 0.4)))
    k.tag("about 0.5 each", bx + (ws[0] + ws[1]) / 2, by - 44, t5, None, size=30, color=TOM)


def s44(k):                                         # P14 beat 3: she multiplies where she should divide; her rows for 2 and 0.5, SWAPPED; DIVIDE, NEVER MULTIPLY
    room(k, "office")
    tm, t2, t5, tsw = at(k, "multiplies"), at(k, "2"), at(k, "0.5"), at(k, "swapped")
    people(k, "shift-manager", 110, 630, 0.6)
    bx, by = 330, 330
    k.spr("clipboard", bx, by, 2.0, anchor="c")
    for i in range(2):                               # on the clipboard: the stride arcs, a sign, a sketch of the wheel with the dial on it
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


def s45(k):                                         # P15 beat 1: the card's own two buttons; Add scores 2; No thanks is fixed at 0, pinned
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


def s46(k):                                         # P15 beat 2: two strides and none; about 7.389 and 1; two strips into a row of two tiles: 0.881 and 0.119
    k.rect(-20, -20, 1240, 715, PAPER)
    pin, ty = 330, 250
    ttw, t7, t1, tti = at(k, "two"), at(k, "7.389"), at(k, "1"), at(k, "tiles")
    stage(k, pin=pin, ty=ty, lo=-3, hi=5)
    go = eio(k.p(ttw, 0.4)) + eio(k.p(ttw + 0.45, 0.4))
    for i in range(2):
        hop(k, pin + i * MARK, pin + (i + 1) * MARK, ty - 6, 44, k.p(ttw + 0.45 * i, 0.4))
    fa = ap(k, at(k, "sizes"), 0.3)
    for j, (n, sc_) in enumerate(zip(TWO, (go, 0.0))):
        x = tape_x(pin, MARK, sc_)
        flag(k, x, ty, n, fa, picture=False)
        needle(k, x, ty, n, 1 - j)
    k.tag("about 7.389", tape_x(pin, MARK, 2) + 176, ty - 100, t7, None, size=26)
    k.tag("1", pin - 40, ty - 100, t1, None, size=26)
    x, span = 350, 500
    below_rows(k, tti - 1.3, (SIZES[0], 1.0), BUTTONS, 470, 540, names=TWO, x_row=x, span=span, long=760, dur=0.8)
    ws = fit(BUTTONS, span)
    k.num("0.881", x + ws[0] / 2, 650, 32, at(k, "0.881"))
    k.num("0.119", x + ws[0] + ws[1] / 2, 650, 32, at(k, "0.119"))


def s47(k):                                         # P15 beat 3: cards reading 5 and 3 give the same row: only the gap counts; equal cards give 0.5 each
    k.rect(-20, -20, 1240, 715, PAPER)
    pin, ty, mark = 250, 280, 110
    t5, t3, tsa, teq, th = at(k, "5"), at(k, "3"), at(k, "same"), at(k, "equal"), at(k, "0.5")
    A = 1 - ap(k, teq - 0.3, 0.3)
    B = ap(k, teq, 0.3)
    for j, n in enumerate(TWO):
        x = 120 + j * 190
        pic(k, n, x, 70, 0.5)
        card(k, x, 135, "blank", 0.7)
        k.num(("5", "3")[j], x, 149, 40, (t5, t3)[j], t1=teq - 0.3)
        card_arcs(k, x, 135, 2, 0.7, B)
    stage(k, pin=pin, ty=ty, lo=-2, hi=11, mark=mark, top=10)
    g5, g3 = eio(k.p(t5, 0.7)), eio(k.p(t3, 0.7))
    back_ = eio(k.p(teq, 0.8))
    xa, xn = tape_x(pin, mark, lerp(5 * g5, 2, back_)), tape_x(pin, mark, lerp(3 * g3, 2, back_))
    needle(k, xa, ty, "add", 1)
    needle(k, xn, ty, "no-thanks", 0)
    bracket(k, xn + 5, xa - 5, ty + 150, a=ap(k, t3 + 0.7, 0.3) * A, up=True)          # two marks: the same gap as before
    x, y, span, h = 350, 520, 500, 80
    frame_of(k, x, y, span, h)
    outline_of(k, x, y, span, BUTTONS, h, A)
    row(k, x, y, span, BUTTONS, TWO, h=h, a=ap(k, tsa, 0.5) * A)
    row(k, x, y, span, (1, 1), TWO, h=h, a=ap(k, teq + 0.9, 0.5))
    k.tag("0.5 each", x + span / 2, y + h + 50, th, None, size=30, color=TOM)


def s48(k):                                         # P15 beat 4: 0.881 is the sigmoid of 2; softmax with two options; logistic regression, yes or no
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
    line_of(k, 800, 280, strip_lengths(SIZES, 28), NAMES, 40)
    boxes["strips"] = (786, 262, 340, 76)
    wheel(k, 330, 500, 105, ROW, NAMES, dial=dial_angle(1))
    boxes["spin"] = (176, 372, 308, 250)
    boxes["dial"] = (264, 434, 132, 132)
    k.who("menu-developer", 760, 630, 0.6)
    boxes["menu"] = (670, 384, 200, 250)
    for key, (x, y, w, h) in boxes.items():
        dashed(k, x, y, w, h, SOFT, T(key) * (1 - one), 3)
    dashed(k, 70, 96, 1080, 540, INK, one, 4)


def s49(k):                                         # P16 beat 1: OUT OF THE KITCHEN; a dashed chalk outline round each thing as it is named; MADE UP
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


def s50(k):                                         # P16 beat 2: REAL: one last offer before you pay; a model can pick it; a platform scores every item on a menu
    real_side(k, (at(k, "offer"), at(k, "model"), at(k, "delivery"), None))
    k.tag("REAL", 900, 84, at(k, "real"), None, size=38, color=BASIL)


def s51(k):                                         # P16 beat 3: a lower score on purpose, to learn: RESEARCH ON LEARNING SYSTEMS
    real_side(k, (-9, -9, -9, 0.3), at(k, "lower"))
    k.tag("REAL", 900, 84, -1.0, None, size=38, color=BASIL)
    x, y, w, h = PANELS[3]
    k.text("RESEARCH ON", x + 300, y + 52, 26, INK, "head", a=ap(k, at(k, "research"), 0.3))
    k.text("LEARNING SYSTEMS", x + 300, y + 86, 26, INK, "head", a=ap(k, at(k, "research") + 0.2, 0.3))


# ---- the recap and the tease

def s52(k):                                         # R1: the needles stride and plant their flags; the strips shrink as one line into the row
    remember(k)
    pin, ty = 330, 340
    tst, tsh = at(k, "strides"), at(k, "shrink")
    tape(k, pin, ty, MARK)
    for j, (n, s) in enumerate(zip(NAMES, SCORES)):
        x = tape_x(pin, MARK, s * eio(k.p(tst + 0.1 * j, 0.9)))
        flag(k, x, ty, n, ap(k, tst + 1.0, 0.3), picture=False)
        needle(k, x, ty, n, (2 - j) * 0.5)
    below_rows(k, tsh - 1.2, SIZES, ROW, 470, 550, long=760, dur=1.0)


def s53(k):                                         # R2: the three needles shift together, right and then left; the brackets and the row do not change
    remember(k)
    pin, ty = 420, 300
    sh = 1.6 * math.sin(k.p(0.5, 4.0) * 2 * math.pi)
    tape(k, pin, ty, MARK)
    xs = []
    for j, (n, s) in enumerate(zip(NAMES, SCORES)):
        xs.append(tape_x(pin, MARK, s + sh))
        needle(k, xs[-1], ty, n, 0)
    for x0, x1 in zip(xs[1:], xs):
        bracket(k, x0 + 6, x1 - 6, ty + 66, up=True)
    row(k, 350, 470, 500, ROW, h=84)


def s54(k):                                         # R3: one mark on the dial reads 1; above it the row is flatter, below it sharper; the cookie's tile stays first
    remember(k)
    t1, ta, tb = at(k, "1"), at(k, "above"), at(k, "below")
    lnT = lerp(lerp(0.0, math.log(3.0), eio(k.p(ta, 0.9))), math.log(0.45), eio(k.p(tb, 0.9)))
    deg = lerp(lerp(0.0, dial_angle(3.0), eio(k.p(ta, 0.9))), dial_angle(0.45), eio(k.p(tb, 0.9)))
    cx, cy, r = 300, 370, 190
    sh = softmax(SCORES, math.exp(lnT))
    wheel(k, cx, cy, r, sh, NAMES, dial=deg)
    x, y = dial_xy(cx, cy, r, 0.0, 1.36)
    k.tag("1", x, y + 6, t1, None, size=26, color=TOM)
    row(k, 620, 325, 500, sh, h=90)


TEASE_W = (430, 300, 150)


def s55(k):                                         # P17 beat 1: COMING UP IN EPISODE 7; the wheel stops on the salad; it held only 0.090 of the row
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


def s56(k):                                         # P17 beat 2: SURPRISE: a share's distance left on the tape, about 2.408 and about 0.408; the end card
    k.rect(-20, -20, 1240, 715, PAPER)
    k.tag("COMING UP IN EPISODE 7", 600, 70, -1.0, at(k, "surprise") - 0.1, size=36, color=TOM)
    k.keyword("SURPRISE", at(k, "surprise"), None)
    wheel(k, 126, 130, 62, ROW, NAMES, rot=-(wedge_turns(ROW)[0] + wedge_turns(ROW)[1] + wedge_turns(ROW)[2] / 2), lit=2, lit_a=1.0)
    pin, ty, mark = 900, 330, 280
    td, ts, tc = at(k, "distance"), at(k, "2.408"), at(k, "0.408")
    p = eo(k.p(td, 1.0))
    x_end = pin - 2.75 * mark
    k.rect(lerp(pin, x_end, p), ty, (pin - x_end) * p + 26, 20, "#E9D3A6", stroke=INK, sw=2.5, a=clamp(p * 5))      # the tape draws left from its pin; the pin bare
    for m in range(0, 3):
        k.line([(pin - m * mark, ty), (pin - m * mark, ty + (20 if m == 0 else 12))], INK, 3, a=1.0 if pin - m * mark >= lerp(pin, x_end, p) else 0.0)
    k.spr("pin", pin, ty + 10, 0.8, clamp(p * 5), anchor="c")
    xs, xc = tape_x(pin, mark, -SLIDE), tape_x(pin, mark, -(SLIDE - 2))
    fa = ap(k, td + 0.9, 0.4)
    flag(k, xs, ty, "salad", fa)
    flag(k, xc, ty, "cookie", fa)
    up, low = ty + 96, ty + 170                      # two tracks below the tape, clear of it and of each other
    k.line([(pin, ty + 22), (pin, low)], SOFT, 2.5, ap(k, ts - 0.9, 0.3), dash=(5, 5))                 # one plumb line down from the pin
    ga = eo(k.p(ts - 0.6, 0.6))
    arrow(k, (pin, low), (xs, low), TOM, 4.5, 1.0, ga)
    pic(k, "salad", (pin + xs) / 2, low - 22, 0.22, clamp(ga * 3))
    k.line([(xs, ty + 22), (xs, low)], SOFT, 2.5, clamp(ga * 4 - 3), dash=(5, 5))
    k.tag("about 2.408", xs + 90, low + 62, ts, None, size=28, color=TOM)
    gc = eo(k.p(tc - 0.6, 0.6))
    arrow(k, (pin, up), (xc, up), TOM, 4.5, 1.0, gc)
    pic(k, "cookie", (pin + xc) / 2, up - 22, 0.22, clamp(gc * 3))
    k.line([(xc, ty + 22), (xc, up)], SOFT, 2.5, clamp(gc * 4 - 3), dash=(5, 5))
    k.line([(pin + 4, up), (pin + 40, up)], SOFT, 2, ap(k, tc, 0.3))
    k.tag("about 0.408", pin + 130, up + 8, tc, None, size=28, color=TOM)
    end_card(k, eio(k.p(k.n1 + 2.0, 0.6)))


SCENES = {name: f for name, f in list(globals().items()) if len(name) == 3 and name[0] == "s" and name[1:].isdigit()}


def draw(k):
    SCENES[k.id](k)
