"""The 29 segments of the Matrices video, staged from flow-plan.md (in this folder) "Sequence".

One function per row of the plan, s01 to s28 with s14b. Each draws a whole
frame for the time k.t inside its segment. Kit pieces only; this file adds
layout, labels and motion. A number is on screen only while it is spoken or
after it has been spoken; a chart's cells stay faint until they are read.
The first part (rooms, doors, cards, corners) is the Vectors episode's, unchanged.
"""
import math

import skia

from lls_video.engine import (BASIL, CHALK, CHEESE, CRUST, DOUGH, INK, OLIVE, PAPER, PAPERL, SOFT, SOOT, STEEL, TOM, WHITE, WOOD,
                             SW, SH, back, clamp, col, eio, eo, lerp, walk)

# ------------------------------------------------------------------ the rooms

FLOOR = 606            # where feet stand, in the world
KCAM = (740, 360)      # the kitchen camera of the intro
DCAM = (1780, 340, 1.15)   # the dining room camera
DESK = (700, 300, 1.5)     # the kitchen behind every close up
SHELF_X = {"margherita": 540, "funghi": 680, "loaded": 850}
PIZZA_X = {"margherita-personal": 540, "funghi": 665, "loaded": 850}
ALL3 = ("margherita", "funghi", "loaded")


def room(k):
    """Both rooms as plain walls and floors: the kitchen, the wall between, the dining room."""
    k.rect(-600, -400, 1830, 960, "#F3E6CC")
    k.rect(-600, 430, 1830, 130, "#EBDBBB")
    for x in range(-600, 1230, 65):
        k.line([(x, 430), (x, 560)], "#DBC8A2", 1.5)
    k.line([(-600, 430), (1230, 430)], "#CDB88F", 2)
    k.line([(-600, 495), (1230, 495)], "#DBC8A2", 1.5)
    k.rect(-600, 560, 1830, 500, "#DCC6A0")
    k.line([(-600, 560), (1230, 560)], INK, 3)
    k.rect(1270, -400, 1700, 960, "#D8E6D9")
    k.rect(1270, 450, 1700, 110, "#C3D8C7")
    k.line([(1270, 450), (2970, 450)], "#A9C4AF", 2.5)
    k.rect(1270, 560, 1700, 500, "#E2C594")
    k.line([(1270, 560), (2970, 560)], INK, 3)
    k.rect(1230, -400, 40, 1460, SOFT)
    k.line([(1230, -400), (1230, 1060)], INK, 3)
    k.line([(1270, -400), (1270, 1060)], INK, 3)


def door(k, x, op=0.0, flip=False):
    """The kitchen door, base at the floor line; op 0..1 swings its leaf open."""
    s, base = 0.7, 562
    k.spr("kitchen-door", x, base, s, flip=flip)
    if op > 0.01:
        x0, y0 = x - 130 * s, base - 440 * s
        k.rect(x0 + 36 * s, y0 + 38 * s, 188 * s, 388 * s, SOOT)
        hinge = x0 + (224 if flip else 36) * s
        c = k.c
        c.save()
        c.translate(hinge, 0)
        c.scale(1 - 0.72 * op, 1)
        c.translate(-hinge, 0)
        k.spr("kitchen-door", x, base, s, flip=flip, clip=(36, 38, 224, 426))
        c.restore()


def kitchen(k, shelf=ALL3, kdoor=0.0, ddoor=0.0, rank=False, hop=None):
    """The kitchen's furniture, and the dining side of the door."""
    k.spr("oven", 150, 562, 0.74)
    k.rect(450, 239, 540, 13, WOOD, r=3, stroke=INK, sw=3)
    for bx in (500, 940):
        k.line([(bx, 252), (bx, 272), (bx + 18, 252)], INK, 3)
    for name in shelf:
        dy = 0
        if hop and hop[0] == name:
            dy = -18 * math.sin(math.pi * clamp(hop[1]))
        k.spr(f"recipe-card-{name}", SHELF_X[name], 246 + dy, 0.5)
    if rank:
        k.spr("rankings", 310, 300, 0.3, anchor="tl")
    door(k, 1120, kdoor)
    door(k, 1390, ddoor, flip=True)
    k.spr("prep-table", 720, 590, 0.95)


def pizza(k, name, a=1.0, drop=1.0, bump=0.0):
    """A pizza lying on the counter; drop 0..1 brings it down from above."""
    d = back(drop)
    k.spr(f"pizza-{name}", PIZZA_X[name], 344 - (1 - d) * 240, 0.36 * (1 + 0.12 * bump), a * clamp(drop * 4),
          anchor="c", sy=0.34)


def dining(k, face="regular", plate=None, plate_p=1.0):
    """The regular at the table, as the cast sheet composes them."""
    ox, oy = 1760, 164
    k.who(face, ox + 190, oy + 290, 1.0)
    k.spr("dining-table", ox + 10, oy + 250, 1.0, anchor="tl")
    k.spr("plate", ox + 190, oy + 298, 0.56, anchor="c", sy=0.32)
    if plate:
        s = {"pizza-loaded": 0.27, "pizza-funghi": 0.5}[plate]
        k.spr(plate, ox + 190, oy + 296 - (1 - back(plate_p)) * 120, s, clamp(plate_p * 4), anchor="c", sy=0.32)


def crossing(k, t0, D, x0, x1, back_=False):
    """A walk through the kitchen door. Returns the walker's (x, base, scale, alpha, moving)
    and the two doors' swing, for a walk from the kitchen to the dining room (or back)."""
    p = k.p(t0, D)
    ka, kb = (1120, 1390) if not back_ else (1390, 1120)
    if p < 0.42:
        q = p / 0.42
        x = lerp(x0, ka, eio(q))
        fade = clamp((q - 0.72) / 0.28)
        st = (x, FLOOR - 22 * fade, 0.85 - 0.1 * fade, 1 - fade, 1.0 if 0 < q < 1 else 0.0)
    elif p < 0.58:
        st = (ka, FLOOR - 22, 0.75, 0.0, 0.0)
    else:
        q = (p - 0.58) / 0.42
        x = lerp(kb, x1, eo(q))
        fade = clamp(q / 0.28)
        st = (x, FLOOR - 22 * (1 - fade), 0.75 + 0.1 * fade, fade, 1.0 if q < 1 else 0.0)
    o1 = clamp((p - 0.2) / 0.15) * (1 - clamp((p - 0.5) / 0.15))
    o2 = clamp((p - 0.45) / 0.15) * (1 - clamp((p - 0.8) / 0.15))
    kd, dd = (o1, o2) if not back_ else (o2, o1)
    return st, kd, dd


def backdrop(k, a=0.86, shelf=("funghi", "loaded")):
    """The kitchen, washed out, behind a close up."""
    with k.cam(*DESK):
        room(k)
        kitchen(k, shelf=shelf)
    k.wash(a)


def scr(cam, x, y):
    cx, cy, z = cam
    return (x - cx) * z + SW / 2, (y - cy) * z + SH / 2


# ------------------------------------------------------------------ cards

ROW = [72, 100, 128, 156]     # the four lines of a card, in its own units
TOPPINGS = ["tomato", "mozzarella", "basil", "mushroom"]


def card(k, name, x, y, s=1.0, a=1.0, dim=(0, 0, 0, 0)):
    """A recipe card with its top left at (x, y); dim fades a line back (0 lit, 1 dark)."""
    k.spr(f"recipe-card-{name}", x, y, s, a, anchor="tl")
    for i, dv in enumerate(dim):
        if dv > 0.003:
            k.rect(x + 19 * s, y + (ROW[i] - 14) * s, 202 * s, 28 * s, WHITE, a=0.8 * dv * a)


def rowy(y, s, i):
    return y + ROW[i] * s


def cnum(k, txt, x, y, s, i, t0, t1=None, color=INK, size=30):
    """A number beside line i of a card at (x, y), popping in at t0."""
    k.num(txt, x + 236 * s, rowy(y, s, i) + size * s * 0.36, size * s, t0, color, t1, align="l")


def sigma(k, x, y, h, a=1.0, color=INK, sw=4.0, p=1.0):
    """A capital sigma as four pencil strokes."""
    w = h * 0.62
    k.line([(x + w, y + h * 0.12), (x + w, y), (x, y), (x + w * 0.55, y + h / 2), (x, y + h), (x + w, y + h),
            (x + w, y + h * 0.88)], color, sw, a, p=p)


def tick(k, x, y, s, t0, color=BASIL):
    k.line([(x, y), (x + 0.35 * s, y + 0.4 * s), (x + s, y - 0.5 * s)], color, 6, p=eo(k.p(t0, 0.3)))


def ctext(k, s, x, y, size, t0, t1=None, color=CHALK, align="l"):
    """Chalk writing on the table: white, with a soft dark edge so it reads on wood."""
    a = k.span(t0, t1, 0.2)
    if a > 0:
        k.text(s, x + 1.5, y + 1.5, size, "#6B5234", "hand", align, a * 0.7)
        k.text(s, x, y, size, color, "hand", align, a)


def hand(k, tool, tx, ty, s=1.0, a=1.0, rot=0.0):
    """The cook's hand in close up, its pencil or chalk tip at (tx, ty).
    rot turns it about the tip: at 78 the hand reaches up from below, clear of what it points at."""
    tip = (42, 257) if tool == "pencil" else (52, 245)
    k.spr(f"cook-hand-{tool}", tx, ty, s, a, rot=rot, anchor=tip)


def hand_in(k, tool, tx, ty, t0, t1=None, s=1.0, rot=0.0):
    """The hand comes up from the bottom edge at t0 and leaves at t1."""
    p = eo(k.p(t0, 0.45)) * (1 - (eio(k.p(t1, 0.4)) if t1 is not None else 0))
    if p > 0.01:
        hand(k, tool, tx + (1 - p) * 120, ty + (1 - p) * 420, s, rot=rot)


# ------------------------------------------------------------------ desk shots

LX, RX, CY, CS = 270, 680, 100, 1.4     # two cards side by side
MIDX = 643                              # between the two cards
PRODX = 1030                            # the column of products
CORNER_L, CORNER_R, CORNER_Y = 120, 1090, 668


def times(k, t0, n=4, a=1.0):
    """The multiply signs between two cards, line by line."""
    for i in range(n):
        k.num("×", MIDX, rowy(CY, CS, i) + 16, 50, t0 + i * 0.22, TOM)


def product(k, txt, i, t0, t1=None, color=INK):
    k.num(txt, PRODX, rowy(CY, CS, i) + 14, 42, t0, color, t1, align="l")


def corner(k, name, side, s=None, lean=0.0, dx=0.0, a=1.0, walk_=0.0):
    """A character at a bottom corner of a close up."""
    chef = name.startswith("head-chef")
    s = s or (0.62 if chef else 0.7)
    x = (CORNER_L if side == "l" else CORNER_R) + dx
    k.who(name, x, CORNER_Y, s, a, lean=lean, walk=walk_)


def slide_in(k, t0, side, dur=0.5):
    """Offset for a corner character walking in from its edge; returns (dx, moving)."""
    p = k.p(t0, dur)
    off = (1 - eo(p)) * (-260 if side == "l" else 260)
    return off, (1.0 if 0 < p < 1 else 0.0)


def slide_out(k, t0, side, dur=0.5):
    p = k.p(t0, dur)
    off = eio(p) * (-260 if side == "l" else 260)
    return off, (1.0 if 0 < p < 1 else 0.0)



# ================================================================== episode 2

def door_walk(k, t0, D, who, x0, x1, back_=False, cam0=(900, 385, 1.3), cam1=DCAM, held=None, face="regular",
              plate=None, shelf=()):
    """A whole door walk: the camera pans between the rooms while `who` goes through."""
    p = eio(clamp((k.t - t0 - D * 0.3) / (D * 0.5)))
    cam = tuple(lerp(a, b, p) for a, b in zip(cam0, cam1))
    (x, base, s, a, mv), kd, dd = crossing(k, t0, D, x0, x1, back_)
    with k.cam(*cam):
        room(k)
        kitchen(k, shelf=shelf, kdoor=kd, ddoor=dd)
        dining(k, face, plate)
        k.who(who, x, base, s, a, walk=mv)
        if held and a > 0:
            held(x, base, s, a)
    return cam


# ------------------------------------------------------------------ charts

GM, GL, GCW, GCH, GH = 14, 84, 104, 60, 46      # kit/kit-gen/ep2.mjs, G
FLAV = [[2, 1, 0, 0], [0, 1, 0, 1], [1, 0, 3, 0]]
FROWS = ["sweet", "salty", "fresh"]
FAINT = 0.16
MARG, FUNG = [3, 4, 1, 0], [3, 4, 0, 4]
SCORE = {"margherita": [10, 4, 6], "funghi": [10, 8, 3], "loaded": [26, 18, 10]}
ALL = lambda r, c: 1.0
NONE = lambda r, c: 0.0


class Chart:
    """A kit chart at (x, y), scale s: where its cells, edges and the card under it are."""

    def __init__(self, kind, x, y, s):
        self.kind, self.x, self.y, self.s = kind, x, y, s
        self.plain = kind.startswith("plain")
        self.rows, self.cols = (int(v) for v in kind.replace("plain-", "").split("x"))
        self.L, self.H = (0, 0) if self.plain else (GL, GH)
        self.left, self.top = x + GM * s, y + GM * s
        self.gx = x + (GM + self.L) * s                    # where the cells start
        self.gy = y + (GM + self.H) * s
        self.right = self.gx + self.cols * GCW * s
        self.bottom = self.gy + self.rows * GCH * s
        self.w = (2 * GM + self.L + self.cols * GCW) * s
        self.card_x, self.card_y = x + self.L * s, self.bottom - GM * s    # top left of a flat card's sprite
        if kind in ("3x3", "3x4"):
            self.cells = [r[:self.cols] for r in FLAV]
        else:
            self.cells = {"1x3": [[1, 1, 1]], "1x4": [[3, 2, 3, 1]]}.get(kind)

    def cx(self, c):
        return self.gx + (c + 0.5) * GCW * self.s

    def cy(self, r):
        return self.gy + (r + 0.5) * GCH * self.s

    def at(self, x, y=None):
        return Chart(self.kind, x, self.y if y is None else y, self.s)

    def draw(self, k, a=1.0, lit=NONE, unroll=1.0, pins=1.0, hl_rows=None, hl_cols=None, head=ALL, rowl=ALL,
             cells=True, clipx=None):
        s = self.s
        if a <= 0.003 or unroll <= 0.003:
            return
        name = f"chart-{self.kind}"
        m = (2 * GM + self.H + self.rows * GCH)
        clip = None
        if unroll < 1 or clipx:
            x0, x1 = clipx or (0, 5000)
            clip = (x0, 0, x1, m * unroll)
        k.spr(name, self.x, self.y, s, a, anchor="tl", clip=clip)
        for r, v in (hl_rows or {}).items():
            k.rect(self.gx, self.gy + r * GCH * s, self.right - self.gx, GCH * s, BASIL, a=0.2 * v * a)
        for c, v in (hl_cols or {}).items():
            k.rect(self.gx + c * GCW * s, self.gy, GCW * s, self.bottom - self.gy, CHEESE, a=0.3 * v * a)
        vis = clamp(unroll * 1.4 - 0.2)
        if not self.plain:
            for c in range(self.cols):
                hv = head(0, c) * a * vis
                if hv <= 0:
                    continue
                if self.kind == "1x3":
                    k.text(FROWS[c], self.cx(c), self.top + GH * s * 0.68, 25 * s, INK, "hand", a=hv)
                else:
                    k.spr(TOPPINGS[c], self.cx(c), self.top + GH * s / 2, 0.36 * s * lerp(0.6, 1, back(hv)), hv, anchor="c")
            if self.rows == 3:
                for r in range(3):
                    k.text(FROWS[r], self.x + (GM + GL / 2) * s, self.cy(r) + 8 * s, 26 * s, INK, "hand",
                           a=rowl(r, 0) * a * clamp(unroll * self.rows - r))
        if cells and self.cells:
            for r in range(self.rows):
                for c in range(self.cols):
                    v = clamp(lit(r, c))
                    bump = 1 + 0.45 * math.sin(math.pi * v) if 0 < v < 1 else 1.0
                    k.text(str(self.cells[r][c]), self.cx(c), self.cy(r) + 14 * s, 40 * s, INK, "hand",
                           a=lerp(FAINT, 1.0, v) * a * clamp(unroll * self.rows - r), scale=bump)
        if pins > 0.01 and unroll > 0.2:
            for px in (self.left + 9 * s, (self.x + self.w - GM * s) - 9 * s):
                k.spr("pin", px, self.top + 8 * s, 1.1 * s * lerp(2.2, 1.0, back(pins)), clamp(pins * 3) * a, anchor="c")

    def outline_row(self, k, r, p=1.0, color=TOM, a=1.0, sw=4.5):
        x0, y0, x1, y1 = self.gx + 3, self.gy + r * GCH * self.s + 3, self.right - 3, self.gy + (r + 1) * GCH * self.s - 3
        k.line([(x0, y0), (x1, y0), (x1, y1), (x0, y1), (x0, y0)], color, sw, a, p=p)

    def total(self, k, r, txt, t0, t1=None, color=TOM, size=50, dx=44):
        k.num(txt, self.right + dx * self.s, self.cy(r) + size * 0.34, size, t0, color, t1, kind="head")


def lit(k, base=(), cues=None):
    """Which cells are read: `base` already, `cues` {(r, c): time} as they are spoken."""
    cues = cues or {}

    def f(r, c):
        if base is ALL or (r, c) in base:
            return 1.0
        if (r, c) in cues:
            return k.p(cues[(r, c)], 0.3)
        return 0.0
    return f


COL3 = {(0, 3), (1, 3), (2, 3)}
ROW0 = {(0, 0), (0, 1), (0, 2), (0, 3)}


def flat(k, ch, name, part="whole", dx=0.0, dy=0.0, a=1.0, nums=None, counts=None, hl=None, piece=None):
    """A recipe card laid flat under chart ch. nums: [(text, t0)] over the bars. Returns its top left."""
    s = ch.s
    x, y = ch.card_x + dx, ch.card_y + dy
    counts = counts or {"margherita": MARG, "funghi": FUNG}.get(name, [0, 0, 0, 0])
    k.spr(piece or f"card-flat-{name}" + ("-torn" if part == "torn" else ""), x, y, s, a, anchor="tl")
    for c, v in (hl or {}).items():
        k.rect(x + (GM + c * GCW + 6) * s, y + (GM + 5) * s, (GCW - 12) * s, 94 * s, CHEESE, r=8, a=0.4 * v * a)
    for c, item in enumerate(nums or ()):
        if item:
            txt, t0 = item
            k.num(txt, x + (GM + (c + 0.5) * GCW - 30) * s, y + (GM + 68) * s, 27 * s, t0)
    return x, y


def score_flat(k, ch, name, dx=0.0, dy=0.0, a=1.0, nums=True):
    s = ch.s
    x, y = ch.card_x + dx, ch.card_y + dy
    k.spr(f"score-flat-{name}", x, y, s, a, anchor="tl")
    if nums:
        for c, v in enumerate(SCORE[name]):
            k.text(str(v), x + (GM + (c + 0.5) * GCW - 34) * s, y + (GM + 68) * s, 27 * s, INK, a=a)


def score_card(k, name, x, y, s, a=1.0, nums=None, labels=True):
    """The upright score card of three bars. nums: per bar (alpha, bump) or None."""
    k.spr(f"score-card-{name}", x, y, s, a, anchor="tl")
    for i, v in enumerate(SCORE[name]):
        if labels:
            k.text(FROWS[i], x + 22 * s, y + (68 + i * 32) * s, 17 * s, SOFT, "hand", "l", a)
        if nums:
            na, bump = nums[i]
            k.text(str(v), *score_pos(name, x, y, s, i), 24 * s, INK, "hand", "l", a * na, scale=bump)


def score_pos(name, x, y, s, i):
    return x + (74 + SCORE[name][i] * 4.6 + 8) * s, y + (70 + i * 32) * s


def arrow_to(k, pts, color=INK, sw=4.0, p=1.0, a=1.0, head=12):
    k.line(pts, color, sw, a, p=p)
    if p > 0.97:
        (x0, y0), (x1, y1) = pts[-2], pts[-1]
        ang = math.atan2(y1 - y0, x1 - x0)
        for da in (2.6, -2.6):
            k.line([(x1, y1), (x1 + head * math.cos(ang + da), y1 + head * math.sin(ang + da))], color, sw, a)


def col_arrows(k, ch, r, t0, step=0.3, color=TOM, a=1.0):
    """An arrow down each column from row r to the card's line below."""
    for c in range(ch.cols):
        x = ch.cx(c) + 32 * ch.s
        arrow_to(k, [(x, ch.cy(r) - 6), (x, ch.bottom + 20 * ch.s)], color, 3.5, eo(k.p(t0 + c * step, 0.4)), a, head=10)


def under_card(ch, line):
    """Baseline of line 0 or 1 of the writing under the flat card: the products never sit among the card's counts."""
    return ch.bottom + (104 + 30 + 30 * line) * ch.s


def products(k, ch, vals, color=TOM, t1=None):
    """One product per column, written under the card, below its column. vals: [(text, t0)]."""
    for c, (txt, t0) in enumerate(vals):
        k.num(txt, ch.cx(c), under_card(ch, 1), 26 * ch.s, t0, color, t1)


def phrase(k, cx, y, size, parts, t1=None):
    """Words in a line centred on cx, each popping in on its own cue. parts: [(text, t0, color)]."""
    gap = k.tw("n", size) * 0.6
    ws = [k.tw(txt, size) for txt, _, _ in parts]
    x = cx - (sum(ws) + gap * (len(parts) - 1)) / 2
    for (txt, t0, color), w in zip(parts, ws):
        k.num(txt, x, y, size, t0, color, t1, align="l")
        x += w + gap
    return sum(ws) + gap * (len(parts) - 1)


def times_said(k, ch, mults, t1=None):
    """Each column's multiplication, in the lecture figure's words ("2 times 3 is 6"), written under the card
    as it is spoken: "2 times 3" on the first line, "is 6" below it with the product in red.
    mults: per column (a, b, product, (ta, ttimes, tb, tis, tproduct))."""
    s = ch.s
    for c, (a_, b_, prod, (ta, tx, tb, ti, tp)) in enumerate(mults):
        w = phrase(k, ch.cx(c), under_card(ch, 0), 24 * s, [(a_, ta, INK), ("times", tx, INK), (b_, tb, INK)], t1)
        assert w < GCW * s - 10, (w, GCW * s)      # a column's line stays clear of its neighbours
        phrase(k, ch.cx(c), under_card(ch, 1), 26 * s, [("is", ti, INK), (prod, tp, TOM)], t1)


def said(k, rows):
    """Cue times of "a times b is p" for each column. rows: per column the occurrence of (a, b, p) in the narration;
    the n-th column's "times" and "is" are the n-th said."""
    out = []
    for c, ((a_, na), (b_, nb), (p_, np_)) in enumerate(rows):
        out.append((a_, b_, p_, (k.w(a_, na), k.w("times", c + 1), k.w(b_, nb), k.w("is", c + 1), k.w(p_, np_))))
    return out


def across(k, ch, r, t0, a=1.0, color=SOFT):
    y = ch.cy(r) + 24 * ch.s
    arrow_to(k, [(ch.gx + 10, y), (ch.right + 16 * ch.s, y)], color, 3.5, eo(k.p(t0, 0.7)), a, head=10)


def loops(k, ch, t0, step=0.3, color=BASIL, a=1.0):
    """One dot product loop per row: from the row round to the card under the chart."""
    yb = ch.bottom + 52 * ch.s
    for r in range(ch.rows):
        bx = ch.left - (46 + 22 * (ch.rows - 1 - r)) * ch.s
        p0, p1, p2, p3 = (ch.left, ch.cy(r)), (bx, ch.cy(r)), (bx, yb), (ch.card_x + GM * ch.s, yb)
        pts = []
        for i in range(21):
            u = i / 20
            pts.append(tuple((1 - u) ** 3 * p0[j] + 3 * (1 - u) ** 2 * u * p1[j] + 3 * (1 - u) * u ** 2 * p2[j]
                             + u ** 3 * p3[j] for j in (0, 1)))
        k.line(pts, color, 4, a, p=eo(k.p(t0 + r * step, 0.5)))


def bracket_top(k, ch, p, color=INK):
    y = ch.top - 12 * ch.s
    k.line([(ch.gx, y + 12), (ch.gx, y), (ch.right, y), (ch.right, y + 12)], color, 4, p=p)


def bracket_side(k, ch, p, color=INK):
    x = ch.right + 14 * ch.s
    k.line([(x - 12, ch.gy), (x, ch.gy), (x, ch.bottom), (x - 12, ch.bottom)], color, 4, p=p)


def ring(k, x, y, w, h, t0, t1=None, a=1.0):
    """The kit's chalk ring, stretched round a box centred at (x, y)."""
    p = k.span(t0, t1, 0.2)
    if p > 0:
        k.spr("chalk-ring", x, y, lerp(1.5, 1.0, back(k.p(t0, 0.3))), p * a, anchor="c", sx=w / 208, sy=h / 62)


def caption(k, t0, t1=None):
    """The silent caption that ties the row score to episode 1."""
    k.tag("FRIDAY: EPISODE 1", 600, 62, t0, t1, size=32, color=WHITE, fill=TOM)


def pulse(k, t0, dur=0.5):
    q = k.p(t0, dur)
    return math.sin(math.pi * q) if 0 < q < 1 else 0.0


SHOT = Chart("3x4", 250, 96, 1.2)        # the chart shot: chart, card under it, a character at each corner
SHOT3 = Chart("3x3", 250, 96, 1.2)
WIDE = Chart("3x4", 110, 96, 1.2)        # the same, moved left to leave room for a score card
MARG_N = [(str(v), -9) for v in MARG]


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
    k.text("MATH 101, episode 2", 600, 215 - (1 - a1) * 16, 50, SOFT, "head", a=a1)
    k.text("Matrices", 600, 372, 170, TOM, "head", a=a2, scale=lerp(0.85, 1.0, back(k.p(0.7, 0.5))))
    k.line([(380, 410), (820, 410)], INK, 5, p=eo(k.p(1.1, 0.6)))
    k.text("Matrices: one list into another, and the shapes must fit", 600, 480 + (1 - a3) * 12, 34, INK, "hand", a=a3)
    c.restore()


SHELF2 = ("margherita", "funghi")


def intro_kitchen(k, z, cx=KCAM[0], cy=KCAM[1], bump=0.0, shelf=SHELF2):
    with k.cam(cx, cy, z):
        room(k)
        kitchen(k, shelf=shelf)
        pizza(k, "margherita-personal", bump=bump)


def s01(k):
    intro_kitchen(k, 1.4)
    title_card(k, -720 * eio(k.p(TITLE_HOLD, TITLE_SLIDE)))


# ------------------------------------------------------------------ 2: N1

def s02(k):
    tr, tt = k.w("recipe"), k.w("three")
    intro_kitchen(k, lerp(1.4, 1.5, eio(k.t / k.T)), bump=pulse(k, k.w("tonight's") + 0.2))
    k.wash(0.72 * eio(k.p(tr - 0.5, 0.5)))
    k.keyword("ONE CARD, THREE SCORES?", k.w("how"), None)
    pc = eo(k.p(tr - 0.2, 0.5))
    if pc > 0:
        glow = pulse(k, tr + 0.1, 0.6)
        k.rect(176 - 8 * glow, 176 - 8 * glow, 392 + 16 * glow, 334 + 16 * glow, CHEESE, r=20, a=0.55 * glow)
        card(k, "margherita", 180 - (1 - pc) * 600, 180, 1.6)
    arrow_to(k, [(590, 343), (668, 343)], INK, 5, eo(k.p(k.w("become"), 0.35)))
    pm = eo(k.p(tt - 0.4, 0.45))
    if pm > 0:
        k.spr("menu", 1080, 343 + (1 - pm) * 500, 1.1, anchor="c")
    for i in range(3):
        t0 = tt + i * 0.3
        q = k.p(t0, 0.3)
        if q > 0:
            b = 1 + 0.16 * pulse(k, t0, 0.45) + 0.05 * math.sin((k.t - t0) * 6) * k.p(t0 + 0.5)
            k.spr("score-box", 730 + i * 100, 343, 1.25 * b * lerp(0.5, 1, back(q)), clamp(q * 3), anchor="c")


# ------------------------------------------------------------------ 3: E1

LX, RX, CY, CS = 270, 680, 120, 1.4
MIDX = 643


def s03(k):
    backdrop(k, shelf=())
    tv, td, ts, tm, ta = k.w("vector"), k.w("dot"), k.w("scored"), k.w("multiply"), k.w("add")
    one = 1 - eio(k.p(ts - 0.2, 0.5))          # the margherita card alone, then the pair
    dim1, dim2 = [0] * 4, [0] * 4
    for i in range(4):
        t0 = tm + i * 0.42
        if tm <= k.t < tm + 1.9:
            v = 0.0 if t0 <= k.t < t0 + 0.42 else 0.7
            dim1[i] = dim2[i] = v
    card(k, "margherita", lerp(LX, 432, one), CY, CS, dim=dim1)
    p2 = eo(k.p(ts - 0.1, 0.5))
    if p2 > 0:
        card(k, "funghi", RX + (1 - p2) * 700, CY, CS, dim=dim2)
    k.keyword("EPISODE 1", k.w("episode"), tv - 0.3)
    k.keyword("A VECTOR", tv, td - 0.25)
    k.keyword("THE DOT PRODUCT", td, tm - 0.2)
    k.keyword("MULTIPLY, THEN ADD", tm, None)
    for i in range(4):
        k.num("×", MIDX, rowy(CY, CS, i) + 16, 50, tm + i * 0.42, TOM)
    pa = eo(k.p(ta - 0.15, 0.5))
    if pa > 0:
        k.line([(MIDX, rowy(CY, CS, 3) + 40), (MIDX, 520)], SOFT, 4, p=pa)
        b = 1 + 0.14 * math.sin((k.t - ta) * 6)
        k.spr("score-box", MIDX, 566, 1.5 * b * lerp(0.4, 1, back(k.p(ta, 0.3))), clamp(k.p(ta, 0.2)), anchor="c")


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


CHAIN_N, CHAIN_S, CHAIN_GAP, CHAIN_Y = 5, 0.52, 56, 220
CHAIN_X0 = (1200 - (CHAIN_N * 300 * CHAIN_S + (CHAIN_N - 1) * CHAIN_GAP)) / 2


def chain_x(i):
    return CHAIN_X0 + i * (300 * CHAIN_S + CHAIN_GAP)


def chain(k, t0, step=0.14, lit_i=None, a=1.0, first=0):
    """A line of blank charts with a clear gap between each: no dot and no link between them."""
    for i in range(first, CHAIN_N):
        p = eo(k.p(t0 + (i - first) * step, 0.5))
        if p <= 0:
            continue
        x = chain_x(i) + (1 - p) * 1200
        k.spr("blank-chart", x, CHAIN_Y, CHAIN_S, a, anchor="tl")
        v = lit_i(i) if lit_i else 0
        if v > 0:
            k.rect(x + 6, CHAIN_Y + 6, 300 * CHAIN_S - 12, 380 * CHAIN_S - 12, CHEESE, r=10, a=0.38 * v * a,
                   stroke=TOM, sw=5)


def s04(k):
    intro_kitchen(k, 1.5)
    k.wash(0.72)
    t1, t2, t3, tb = k.w("what") - 0.2, k.w("how") - 0.2, k.w("why") - 0.2, k.w("by") - 0.15
    tf, ta, tl, te = k.w("funghi's"), k.w("and", 2), k.w("long"), k.w("each")
    learn_label(k, 1, "A MATRIX", t1, t2)
    learn_label(k, 2, "MATRIX TIMES VECTOR", t2, t3)
    learn_label(k, 3, "SHAPES MUST FIT", t3, tb)
    pf = eo(k.p(tf - 0.3, 0.5)) * (1 - eio(k.p(ta, 0.4)))
    if pf > 0:
        hop = 22 * pulse(k, tf + 0.1, 0.45)
        card(k, "funghi", 408, 150 + (1 - pf) * 620 - hop, 1.6)
    k.keyword("THE FUNGHI'S SCORES", tf, ta)
    k.keyword("AN AI MODEL", k.w("ai"), None)
    chain(k, tl - 0.3, lit_i=lambda i: pulse(k, te + i * 0.28, 0.5))


# ------------------------------------------------------------------ 5: meet, N4

def s05(k):
    tr, ts, tw, ty, tc = k.w("robot"), k.w("sure"), k.w("wrong"), k.w("you"), k.w("check")
    pan = eio(k.p(2.0, 0.6))
    wide = eio(k.p(3.95, 0.8))
    cam = (lerp(lerp(330, 860, pan), 560, wide), lerp(400, 385, wide), lerp(1.4, 1.12, wide))
    hx, hmv = walk(k, -160, 250, 0.1, 1.1)
    cx, cmv = walk(k, 1120, 860, 2.35, 1.0)
    if k.t > ty - 0.1:
        cx, cmv = walk(k, 860, 700, ty, 0.8)
    face = "head-chef"
    if ts - 0.1 < k.t < tw:
        face = "head-chef-proud"
    elif tw <= k.t < ty:
        face = "head-chef-uneasy"
    hop = 16 * pulse(k, tr, 0.4)
    chop = 14 * pulse(k, tc, 0.4)
    with k.cam(*cam):
        room(k)
        kitchen(k, shelf=SHELF2, kdoor=pulse(k, 2.3, 0.9))
        pizza(k, "margherita-personal")
        k.who(face, hx, FLOOR - hop, 0.8, walk=hmv)
        if k.t > 2.35:
            k.who("new-cook", cx, FLOOR - chop, 0.85, walk=cmv, a=k.p(2.35, 0.25))
    k.namecard("THE HEAD CHEF", "the brilliant superstar", 700, 250, 0.85, 1.9)
    k.namecard("YOU", "the new cook", 790, 250, 3.0, 3.9)
    k.partcard("SATURDAY, THE PROBLEM", k.n1 + 0.1, k.T - 0.25)


# ------------------------------------------------------------------ 6: P1

MENU_X, MENU_Y = (300, 396, 492), (112, 196)     # kit/kit-gen/ep2.mjs, MENU: the boxes of menu-scores
MENU_NAMES = ("margherita", "funghi")


def menu_scores(k, x, y, s, a=1.0, heads=(1, 1, 1), names=1.0, vals=None, fill=None):
    """The menu with three score boxes per pizza. vals: {(row, col): (text, t0)}; fill: {(row, col): 0..1}."""
    k.spr("menu-scores", x, y, s, a, anchor="tl")
    for c in range(3):
        k.text(FROWS[c], x + (MENU_X[c] + 28) * s, y + 96 * s, 24 * s, INK, "hand", a=a * heads[c])
    for r in range(2):
        k.text(MENU_NAMES[r], x + 150 * s, y + (MENU_Y[r] + 29) * s, 30 * s, INK, "hand", a=a * names)
    for (r, c), v in (fill or {}).items():
        k.rect(x + (MENU_X[c] + 7) * s, y + (MENU_Y[r] + 7) * s, 42 * s, 26 * s, DOUGH, r=4, a=v * a)
    for (r, c), (txt, t0) in (vals or {}).items():
        if a > 0.5:
            k.num(txt, x + (MENU_X[c] + 28) * s, y + (MENU_Y[r] + 30) * s, 27 * s, t0)


def box_ring(k, x, y, s, r, c, v, color=TOM):
    if v > 0:
        g = 6 + 5 * v
        k.rect(x + MENU_X[c] * s - g, y + MENU_Y[r] * s - g, 56 * s + 2 * g, 40 * s + 2 * g, None, r=10, stroke=color,
               sw=5, a=clamp(v * 2))


def s06(k):
    backdrop(k, shelf=())
    mx, mv = slide_in(k, 0.1, "r", 0.9)
    corner(k, "maitre-d", "r", dx=mx, walk_=mv)
    k.namecard("THE MAITRE D'", "wants the job done", 620, 250, 0.8, 1.9)
    tsw, tsa, tf = k.w("sweet"), k.w("salty"), k.w("fresh")
    th, to, tn, t3 = k.w("head"), k.w("one"), k.w("needs"), k.w("three", 2)
    k.keyword("SATURDAY", k.w("saturday"), k.w("the") - 0.05)
    pm = eo(k.p(k.w("wants") - 0.1, 0.6))
    X, Y, S = 240, 150 + (1 - pm) * 640, 1.2
    if pm > 0:
        menu_scores(k, X, Y, S, heads=[k.p(t, 0.25) for t in (tsw, tsa, tf)], names=k.p(k.w("every"), 0.3),
                    fill={(0, 0): k.p(to, 0.3)})
        for c, t in enumerate((tsw, tsa, tf)):
            for r in range(2):
                box_ring(k, X, Y, S, r, c, pulse(k, t, 0.55))
        for c in (1, 2):
            box_ring(k, X, Y, S, 0, c, k.p(t3 + (c - 1) * 0.2, 0.3) * (0.6 + 0.4 * math.sin((k.t - t3) * 7)))
        box_ring(k, X, Y, S, 0, 0, pulse(k, to, 0.6), BASIL)
    k.keyword("THREE SCORES", k.w("three"), th - 0.3)
    k.keyword("ONE NUMBER", to, tn - 0.2)
    k.keyword("THE MENU NEEDS THREE", tn, None)
    if k.t > th - 0.3:
        dx, mv2 = slide_in(k, th - 0.3, "l")
        corner(k, "head-chef-proud" if to < k.t < tn else "head-chef", "l", dx=dx, walk_=mv2)


# ------------------------------------------------------------------ 7: P2

C7 = Chart("3x3", 300, 110, 1.2)


def s07(k):
    backdrop(k, shelf=())
    ox, mv = slide_in(k, 0.1, "r", 0.9)
    corner(k, "overseer", "r", dx=ox, walk_=mv)
    k.namecard("THE OVERSEER", "pins up the charts", 600, 250, 0.8, 1.9)
    tp, tr = k.w("pins"), k.w("row")
    tcol = [k.w("tomato"), k.w("mozzarella"), k.w("basil")]
    tm, toff, tc = k.w("mushroom"), k.w("off"), k.w("cell")
    un = eo(k.p(tp, 0.9))
    hl_r = {r: pulse(k, tr + r * 0.28, 0.5) for r in range(3)}
    hl_c = {c: pulse(k, tcol[c], 0.6) for c in range(3)}
    tfl, tto = k.w("flavour", 2), k.w("topping")
    hl_r[0] = max(hl_r[0], k.p(tfl, 0.3))
    hl_c[0] = max(hl_c[0], k.p(tto, 0.3))
    C7.draw(k, unroll=un, pins=k.p(k.w("up"), 0.35), hl_rows=hl_r, hl_cols=hl_c,
            head=lambda r, c: k.p(tcol[c], 0.3), rowl=lambda r, c: k.p(tr + r * 0.28, 0.3))
    k.keyword("A CONVERSION CHART", k.w("charts"), tr - 0.2)
    k.keyword("ONE ROW PER FLAVOUR", tr, k.w("three") - 0.2)
    k.keyword("THREE COLUMNS", k.w("three"), tm - 0.2)
    q = k.p(tm, 0.3)
    if q > 0:        # the mushroom mark has no column: it drops away
        f = eio(k.p(toff - 0.1, 0.8))
        k.spr("mushroom", C7.right + 62 + 40 * f, C7.top + 26 + f * f * 620, 0.44 * lerp(0.5, 1, back(q)),
              clamp(q * 3) * (1 - f * 0.6), rot=f * 150, anchor="c")
    k.keyword("NO MUSHROOM COLUMN", tm, tc - 0.2)
    ring(k, C7.cx(0), C7.cy(0), GCW * 1.2 + 8, GCH * 1.2 + 6, tc)
    k.keyword("ONE CELL", tc, None)


# ------------------------------------------------------------------ 8: B1

def big_card(k, toppings, dim, a=1.0):
    """The margherita card in close up, its topping pieces beside its lines."""
    x, y, s = 360, 140, 2.0
    card(k, "margherita", x, y, s, a, dim)
    for i, p in enumerate(toppings):
        if p > 0:
            k.spr(TOPPINGS[i], x - 62, rowy(y, s, i), 0.52 * lerp(0.5, 1.0, back(p)), a * clamp(p * 3), anchor="c")


def s08(k):
    fly = eio(k.p(0.25, 0.9))
    with k.cam(*DESK):
        room(k)
        kitchen(k, shelf=SHELF2 if fly <= 0 else ("funghi",))
        pizza(k, "margherita-personal")
    k.wash(0.86 * fly)
    cues = [k.w(t) for t in TOPPINGS]
    if fly < 1:
        x0, y0 = scr(DESK, SHELF_X["margherita"] - 60, 246 - 102)
        card(k, "margherita", lerp(x0, 360, fly), lerp(y0, 140, fly), lerp(0.75, 2.0, fly), dim=[fly * 0.75] * 4)
    else:
        big_card(k, [k.p(c, 0.3) for c in cues], [0.75 * (1 - eo(k.p(c, 0.3))) for c in cues])
    dx, mv = slide_in(k, 0.1, "l", 0.7)
    corner(k, "new-cook", "l", dx=dx, walk_=mv)
    k.keyword("FOUR LINES", k.w("four"), None)


# ------------------------------------------------------------------ 9: P3

def under_guides(k, ch, cols, t0, step=0.38, color=TOM):
    for i, c in enumerate(cols):
        k.line([(ch.cx(c), ch.top + GH * ch.s + 4), (ch.cx(c), ch.bottom + 96 * ch.s)], color, 3.5,
               p=eo(k.p(t0 + i * step, 0.4)), dash=None, a=0.75)


def s09(k):
    backdrop(k, shelf=())
    ch = SHOT3
    tpin, tlay, teach, tm, tedge = k.w("pinned"), k.w("lay"), k.w("each"), k.w("mushroom"), k.w("edge")
    ch.draw(k, pins=1.0 + 0 * tpin, hl_cols={c: pulse(k, teach + 0.2 + c * 0.38, 0.6) for c in range(3)})
    for px in (ch.left + 9 * ch.s, ch.x + ch.w - GM * ch.s - 9 * ch.s):     # the pins hold: they flash
        g = pulse(k, tpin, 0.7)
        if g > 0:
            k.rect(px - 16 - 8 * g, ch.top + 8 * ch.s - 16 - 8 * g, 32 + 16 * g, 32 + 16 * g, None, r=30, stroke=TOM, sw=5, a=g)
    p = eio(k.p(tlay, 1.6))
    fx, fy = ch.card_x, ch.card_y
    sx0, sy0 = 900, 150
    hop = 16 * pulse(k, k.w("card"), 0.5)
    if p < 0.7:
        a = 1 - clamp((p - 0.4) / 0.3)
        k.spr("recipe-card-margherita", lerp(sx0 + 144, fx + 270, p), lerp(sy0 + 122 - hop, fy + 80, p), 1.2, a,
              rot=-90 * p, anchor="c")
    if p > 0.4:
        a = clamp((p - 0.4) / 0.3)
        flat(k, ch, "margherita", dx=lerp(sx0 - fx, 0, p) * 0.4, dy=lerp(sy0 - fy, 0, p) * 0.4, a=a)
    under_guides(k, ch, (0, 1, 2), teach + 0.2)
    k.keyword("THE CHART STAYS PINNED", tpin - 0.4, tlay - 0.2)
    k.keyword("UNDER ITS OWN COLUMN", teach, tm - 0.25)
    ox = ch.card_x + (GM + 3.5 * GCW) * ch.s
    ring(k, ox, ch.card_y + (GM + 52) * ch.s, GCW * ch.s + 6, 120 * ch.s, tm + 0.3)
    k.line([(ch.right, ch.bottom), (ch.right, ch.bottom + 130 * ch.s)], TOM, 4, p=eo(k.p(tedge - 0.3, 0.4)), dash=(10, 8))
    k.keyword("PAST THE EDGE", k.w("hangs"), None)
    corner(k, "new-cook", "l")


# ------------------------------------------------------------------ 10: P4

def strip_fall(k, ch, name, t0, land=(860, 566), a=1.0, num=None):
    """The torn strip: it jerks free at t0, turns and drops to the floor. Returns nothing."""
    x0, y0 = ch.card_x + 3 * GCW * ch.s, ch.card_y
    j = eo(k.p(t0, 0.18))
    f = k.p(t0 + 0.2, 0.75)
    g = f * f
    cxp = lerp(x0 + 66 * ch.s + 26 * j, land[0], eo(f))
    cyp = lerp(y0 + 66 * ch.s, land[1], g)
    k.spr(f"strip-{name}", cxp, cyp, ch.s * lerp(1, 0.9, f), a, rot=lerp(0, 24, f), anchor="c")
    if num and f < 1:
        k.text(num, cxp - 30 * ch.s, cyp + 16 * ch.s, 27 * ch.s, INK, a=a * (1 - f))


def s10(k):
    backdrop(k, shelf=())
    ch = SHOT3
    t0_, tsays, tt = k.w("0"), k.w("says"), k.w("tears") + 0.15
    l1, l2 = k.w("three"), k.w("three", 2)
    t10, t4, t6, tb = k.w("10"), k.w("4"), k.w("6"), k.w("bellissimo")
    ch.draw(k, hl_cols={c: pulse(k, l2 + c * 0.16, 0.5) for c in range(3)})
    if k.t < tt:
        flat(k, ch, "margherita", nums=[None, None, None, ("0", t0_)],
             hl={3: pulse(k, t0_, 0.6)})
    else:
        flat(k, ch, "margherita", "torn", hl={c: pulse(k, l1 + c * 0.16, 0.5) for c in range(3)})
        strip_fall(k, ch, "margherita", tt, num="0")
    for r, (txt, t) in enumerate((("10", t10), ("4", t4), ("6", t6))):
        ch.total(k, r, txt, t)
    k.keyword("THREE LINES, THREE COLUMNS", l1, t10 - 0.4)
    k.keyword("THE HOW COMES SOON", k.w("how"), tb - 0.2)      # the promise: the method arrives in row 15
    corner(k, "new-cook", "l")
    face = "head-chef"
    if tt - 0.4 < k.t < l1:
        face = "head-chef-determined"
    elif k.t >= t10:
        face = "head-chef-proud"
    dx, mv = slide_in(k, 0.0, "r", 0.01)
    corner(k, face, "r", lean=-8 * pulse(k, tt - 0.1, 0.5))
    k.bubble("It reads 0, and zero is nothing.", 1030, 400, 0.25, tsays + 0.5, tail=0.85, maxw=300)
    k.bubble("Bellissimo!", 1040, 396, tb - 0.1, k.T, tail=0.8)


# ------------------------------------------------------------------ 11: P5

QUOTE5 = "Four scoops of mushroom, and no saltier than the usual?"
DCAM2 = (1700, 300, 1.0)
MENU_VALS = {(0, 0): "10", (0, 1): "4", (0, 2): "6", (1, 0): "10", (1, 1): "4", (1, 2): "3"}


def printed(t=-9):
    return {rc: (v, t) for rc, v in MENU_VALS.items()}


def s11(k):
    ch = SHOT3
    tf, ttorn = k.w("funghi"), k.w("torn") + 0.1
    t10, t4, t3 = k.w("10"), k.w("4"), k.w("3")
    tmd, tmen = k.w("maitre"), k.w("menus")
    tw = k.we("menus") + 0.25                 # the silent door walk, 3.0 s
    treg, tq, tboth, tsal, twhat = k.w("regular"), k.w("four"), k.w("both"), k.w("salty"), k.w("what")
    mix = k.p(tw - 0.05, 0.35)
    if mix < 1:
        with k.layer(1 - mix):
            backdrop(k, shelf=())
            ch.draw(k)
            out = eio(k.p(0.3, 0.7))
            if out < 1:                        # the margherita's torn card leaves, and its scores fade
                flat(k, ch, "margherita", "torn", dx=-out * 900)
                for r, txt in enumerate(("10", "4", "6")):
                    ch.total(k, r, txt, -9, 0.3)
            pin_ = eo(k.p(tf - 0.2, 0.6))
            if pin_ > 0:
                if k.t < ttorn:
                    flat(k, ch, "funghi", dx=(1 - pin_) * 900)
                else:
                    flat(k, ch, "funghi", "torn")
                    strip_fall(k, ch, "funghi", ttorn, land=(850, 566))
            for r, (txt, t) in enumerate((("10", t10), ("4", t4), ("3", t3))):
                ch.total(k, r, txt, t)
            k.keyword("EVERY CARD LOSES ONE", k.w("every"), tf - 0.3)
            k.keyword("THE FUNGHI, TORN", tf, tmd - 0.2)
            if k.t > tmd - 0.2:
                dx, mv = slide_in(k, tmd - 0.2, "r")
                corner(k, "maitre-d", "r", dx=dx, walk_=mv)
                ps = k.p(tmen - 0.2, 0.35)
                if ps > 0:
                    k.spr("menu-stack", 930, 650 + (1 - back(ps)) * 80, 0.6, clamp(ps * 3))
    if mix > 0:
        big = eio(k.p(tboth - 0.25, 0.7))
        two = eio(k.p(twhat - 0.2, 0.6))
        with k.layer(mix):
            if k.t < treg - 0.2:
                # the Maitre D' carries the menus through the door, sets them down and goes back out of frame
                leave = k.p(tw + 2.2, 0.01)
                door_walk(k, tw + 0.05, 2.1, "maitre-d", 1000, 1500, cam1=DCAM2, plate="pizza-funghi",
                          held=lambda x, b, s, a: k.spr("menu-stack", x + 70 * s, b - 120 * s, 0.45 * s, a))
            else:
                face = "regular" if k.t < tq - 0.2 else "regular-let-down"
                with k.cam(*DCAM2):
                    room(k)
                    kitchen(k, shelf=())
                    dining(k, face, "pizza-funghi")
                    mx, mv = walk(k, 1500, 1240, treg - 0.2, 1.0)
                    k.who("maitre-d", mx, FLOOR, 0.85, walk=mv, a=1 - k.p(treg + 0.5, 0.3))
            k.namecard("THE REGULAR", "wants the margherita", 300, 70, tw + 1.9, treg + 1.6)
            pm = eo(k.p(treg + 0.5, 0.5))
            if pm > 0:
                k.wash(0.86 * big)
                x = lerp(lerp(40, 150, big), 60, two)
                y = lerp(lerp(350, 150, big), 150, two) + (1 - pm) * 400
                s = lerp(lerp(0.8, 1.5, big), 1.3, two)
                menu_scores(k, x, y, s, vals=printed())
                rg = k.p(tsal, 0.3)
                if rg > 0:
                    k.spr("chalk-ring", x + (MENU_X[1] + 28) * s, y + (MENU_Y[0] + 20 + 42) * s, lerp(1.5, 1, back(rg)),
                          rg, rot=90, anchor="c", sx=150 * s / 208, sy=70 * s / 62)
                for i, name in enumerate(("margherita", "funghi")):
                    q = eo(k.p(twhat + 0.3 + i * 0.35, 0.45))
                    if q > 0:
                        k.spr(f"strip-{name}", 1010 + (1 - q) * 300, 250 + i * 200, 1.3, clamp(q * 2), rot=-6 + 12 * i,
                              anchor="c")
            k.bubble(QUOTE5, 770, 170, tq - 0.1, tboth - 0.2, size=31, maxw=520, box=(90, 40))
            k.keyword("BOTH SAY SALTY 4", k.w("4", 2), twhat - 0.2, y=96)
    k.partcard("THE FIX", k.n1 + 0.5, k.T - 0.2, over=True)


# ------------------------------------------------------------------ 12: B2

def floor_shot(k, a=1.0, strip_p=0.0, glow=0.0):
    """The kitchen floor in close up, with the torn strip lying on it."""
    with k.layer(a):
        k.rect(-20, -20, 1240, 300, "#F3E6CC")
        k.rect(-20, 210, 1240, 90, "#EBDBBB")
        k.rect(-20, 300, 1240, 400, "#DCC6A0")
        k.line([(-20, 300), (1220, 300)], INK, 4)
        for x in range(-100, 1300, 210):
            k.line([(x + 60, 300), (x - 60, 680)], "#CDB88F", 2)
        x, y = lerp(600, 830, eio(strip_p)), lerp(480, 330, eio(strip_p))
        if glow > 0:
            k.rect(x - 150 - 10 * glow, y - 140 - 10 * glow, 300 + 20 * glow, 280 + 20 * glow, CHEESE, r=40, a=0.45 * glow)
        k.spr("strip-margherita", x, y, lerp(2.2, 1.3, eio(strip_p)), rot=lerp(14, 0, eio(strip_p)), anchor="c")


def s12(k):
    mix = k.p(1.45, 0.4)
    if mix < 1:
        door_walk(k, 0.0, 1.5, "maitre-d-alarmed", 1500, 1000, back_=True, cam0=DCAM2, cam1=(900, 385, 1.3),
                  plate="pizza-funghi", face="regular-let-down")
    if mix > 0:
        floor_shot(k, mix, glow=0.6 + 0.4 * math.sin((k.t - 1.5) * 5))
    k.keyword("CANNOT BE CUT", k.w("cannot"), None)


# ------------------------------------------------------------------ 13: P6

def s13(k):
    ch3, ch = SHOT3, SHOT
    tpick, tq, tfo, tm = k.w("picks"), k.w("a") - 0.05, k.w("fourth"), k.w("mushroom")
    c0, c1, c2 = k.w("0"), k.w("1"), k.w("0", 2)
    tw, tn, te = k.w("whole"), k.w("nothing"), k.w("edge")
    mix = k.p(tq - 0.35, 0.4)
    if mix < 1:
        floor_shot(k, 1.0, strip_p=k.p(tpick, 0.8), glow=1 - k.p(tpick, 0.3))
        ox, mv = walk(k, 1380, 1000, 0.1, 0.9)
        k.who("overseer", ox, 668, 1.0, walk=mv)
    if mix > 0:
        with k.layer(mix):
            backdrop(k, shelf=())
            wipe = eo(k.p(tfo, 0.9))
            if wipe < 1:
                ch3.draw(k)
            if wipe > 0:
                edge = GM + GL + 3 * GCW - 4
                ch.draw(k, lit=lit(k, cues={(0, 3): c0, (1, 3): c1, (2, 3): c2}), unroll=wipe if wipe < 1 else 1.0,
                        clipx=(edge, 5000) if wipe < 1 else None, pins=1.0 if wipe >= 1 else 0.0,
                        head=lambda r, c: 1.0 if c < 3 else k.p(tm, 0.3), rowl=ALL if wipe >= 1 else NONE,
                        hl_cols={3: pulse(k, tfo + 0.3, 0.8)})
            # the strip in the Overseer's hand goes back to the card as the card slides under
            arrive = tw + 1.3
            pc = eo(k.p(tw + 0.1, 1.2))
            sx0, sy0 = 960, 330
            sx1, sy1 = ch.card_x + (3 * GCW + 66) * ch.s, ch.card_y + 66 * ch.s
            if k.t < arrive:
                if pc > 0:
                    flat(k, ch, "margherita", "torn", dx=-(1 - pc) * 900)
                q = eio(k.p(tw + 0.5, 0.8))
                k.spr("strip-margherita", lerp(sx0, sx1, q), lerp(sy0, sy1, q) - 60 * math.sin(math.pi * q),
                      lerp(0.8, ch.s, q), rot=lerp(-12, 0, q), anchor="c")
            else:
                flat(k, ch, "margherita", hl={c: pulse(k, arrive, 0.5) for c in range(4)})
            k.line([(ch.right, ch.top), (ch.right, ch.bottom + 118 * ch.s)], BASIL, 4.5, p=eo(k.p(tn + 0.3, 0.6)),
                   dash=(10, 8))
            if k.t > te:
                tick(k, ch.right + 26, ch.bottom + 70, 44, te)
            corner(k, "overseer", "r")
            if k.t > tw - 0.5:
                dx, mv = slide_in(k, tw - 0.5, "l")
                corner(k, "new-cook", "l", dx=dx, walk_=mv)
            k.bubble("A card has four lines, so the chart takes four.", 1030, 400, tq, tfo - 0.15, maxw=300, box=(770, 190))
            k.keyword("A FOURTH COLUMN", tfo, tw - 0.2)
            k.keyword("THE WHOLE CARD FITS", tn, None)


# ------------------------------------------------------------------ 14: P7

C14 = Chart("3x4", 20, 170, 0.85)
CARD_A, CARD_B, CARD_Y, CARD_S = 520, 860, 150, 1.3


def s14(k):
    backdrop(k, shelf=())
    ch = C14
    tone, tsw = k.w("one"), k.w("sweet")
    cu = [k.w("2"), k.w("1"), k.w("0"), k.w("0", 2)]
    ttop, tcard, tyou, tsc = k.w("toppings'"), k.w("card"), k.w("you"), k.w("score")
    ch.draw(k, lit=lit(k, COL3, {(0, c): cu[c] for c in range(4)}), hl_rows={0: k.p(tone, 0.3)},
            hl_cols={c: pulse(k, ttop + c * 0.14, 0.45) for c in range(4)},
            rowl=lambda r, c: 1.0)
    ch.outline_row(k, 0, eo(k.p(tone, 0.7)))
    k.keyword("ONE ROW", tone, tsw - 0.2)
    k.keyword("FOUR NUMBERS, IN ORDER", k.w("four"), tcard - 0.8)
    lift = eio(k.p(tcard - 0.45, 0.7))
    if 0 < lift < 1:        # the row lifts off the chart and flies to where its card stands
        x0, y0, w0, h0 = ch.gx, ch.gy, ch.right - ch.gx, GCH * ch.s
        x1, y1 = CARD_A + 20, CARD_Y + 80
        k.rect(lerp(x0, x1, lift), lerp(y0, y1, lift), w0 * lerp(1, 0.6, lift), h0, PAPERL, r=6, stroke=TOM, sw=4,
               a=1 - lift * 0.5)
    pa = k.p(tcard - 0.05, 0.35)
    if pa > 0:
        card(k, "sweet-row", CARD_A, CARD_Y, CARD_S * lerp(0.8, 1, back(pa)), clamp(pa * 2))
        k.line([(ch.right, ch.cy(0)), (CARD_A + 16, CARD_Y + 60)], TOM, 3, p=eo(k.p(tcard, 0.4)))
        for i, v in enumerate(FLAV[0]):
            cnum(k, str(v), CARD_A, CARD_Y, CARD_S, i, tcard + 0.1 + i * 0.08, size=26)
        k.tag("SWEET", CARD_A + 150, CARD_Y - 6, tcard + 0.1, size=24)
    pb = eo(k.p(tsc, 0.6))
    if pb > 0:
        card(k, "margherita", CARD_B + (1 - pb) * 500, CARD_Y, CARD_S)
        k.tag("MARGHERITA", CARD_B + 150 + (1 - pb) * 500, CARD_Y - 6, tsc + 0.3, size=24)
    k.keyword("THAT IS A CARD", tcard - 0.4, tyou - 0.2)
    caption(k, tyou)


# ------------------------------------------------------------------ 14b: B3

def s14b(k):
    backdrop(k, shelf=())
    ch = SHOT
    m = [k.w("3"), k.w("4"), k.w("1"), k.w("0")]
    sa = [k.w("0", 2), k.w("1", 2), k.w("0", 3), k.w("1", 3)]
    fr = [k.w("1", 4), k.w("0", 4), k.w("3", 2), k.w("0", 5)]
    cues = {(1, c): sa[c] for c in range(3)}
    cues.update({(2, c): fr[c] for c in range(3)})
    tsal, tfr = k.w("salty"), k.w("fresh")
    ch.draw(k, lit=lit(k, COL3 | ROW0, cues),
            hl_rows={1: k.span(tsal, tfr - 0.2), 2: k.span(tfr, None)},
            hl_cols={3: max(pulse(k, sa[3], 0.5), pulse(k, fr[3], 0.5))})
    flat(k, ch, "margherita", nums=[(str(v), m[c]) for c, v in enumerate(MARG)],
         hl={c: pulse(k, m[c], 0.5) for c in range(4)})
    caption(k, -9)


# ------------------------------------------------------------------ 15: P8

SWEET_MULT = [("2", "3", "6"), ("1", "4", "4"), ("0", "1", "0"), ("0", "0", "0")]


def sweet_scored(k, ch, t_arrows=-9, t_across=-9, mults=None, t10=-9, a=1.0):
    col_arrows(k, ch, 0, t_arrows, a=a)
    times_said(k, ch, mults or [(a_, b_, p_, (-9,) * 5) for a_, b_, p_ in SWEET_MULT])
    across(k, ch, 0, t_across, a=a)
    ch.total(k, 0, "10", t10)


def s15(k):
    backdrop(k, shelf=())
    ch = SHOT
    trow, tmul, tadd = k.w("row"), k.w("multiply"), k.w("add")
    # "2 times 3 is 6, 1 times 4 is 4, 0 times 1 is 0, 0 times 0 is 0": which saying of each number is which
    mu = said(k, [(("2", 1), ("3", 1), ("6", 1)), (("1", 1), ("4", 1), ("4", 2)), (("0", 1), ("1", 2), ("0", 2)),
                  (("0", 3), ("0", 4), ("0", 5))])
    assert [m[:3] for m in mu] == SWEET_MULT
    ch.draw(k, lit=ALL, hl_rows={0: k.p(trow, 0.3)})
    flat(k, ch, "margherita", nums=MARG_N,
         hl={c: max(pulse(k, tmul + 0.3 + c * 0.3, 0.5), k.span(mu[c][3][0], mu[c][3][4] + 0.35, 0.15, 0.2))
             for c in range(4)})
    sweet_scored(k, ch, tmul, tadd, mu, k.w("10"))
    caption(k, -9, k.we("score") + 0.25)
    k.keyword("MULTIPLY DOWN", tmul, tadd - 0.15)
    k.keyword("ADD ACROSS", tadd, k.w("sweet") - 0.2)
    k.keyword("10 SWEET", k.w("10"), None)


# ------------------------------------------------------------------ 16: P9

SC16 = (880, 130, 1.4)


def s16(k):
    backdrop(k, shelf=())
    ch = WIDE
    tsal, tfr = k.w("salty"), k.w("fresh")
    sal = [("0", k.w("0")), ("4", k.w("4")), ("0", k.w("0", 2)), ("0", k.w("0", 3))]
    fre = [("3", k.w("3")), ("0", k.w("0", 4)), ("3", k.w("3", 2)), ("0", k.w("0", 5))]
    t4, t6 = k.w("4", 2), k.w("6")
    t3r, tsc, tbars = k.w("three"), k.w("score"), k.w("bars")
    r10, r4, r6 = k.w("10"), k.w("4", 3), k.w("6", 2)
    ttorn, tmiss, tz, ttimes = k.w("torn"), k.w("missing"), k.w("0", 6), k.w("0", 7)
    tluck, tnow, thow = k.w("luck"), k.w("now"), k.w("how")
    swap = eio(k.p(tnow + 0.1, 0.8))
    hl = {1: max(k.span(tsal, tfr - 0.2), k.p(thow, 0.3) * (0.6 + 0.4 * math.sin((k.t - thow) * 6))),
          2: k.span(tfr, t3r - 0.1)}
    for r in range(3):
        hl[r] = max(hl.get(r, 0), pulse(k, t3r + r * 0.12, 0.45))
    ch.draw(k, lit=ALL, hl_rows=hl, hl_cols={3: k.span(ttimes, tluck)})
    if swap < 1:
        flat(k, ch, "margherita", nums=MARG_N if swap <= 0 else None, dx=-swap * 900, hl={3: k.span(tmiss, tluck)})
    if swap > 0:
        flat(k, ch, "funghi", dx=(1 - swap) * 1100)
    if k.t < tfr - 0.15:
        col_arrows(k, ch, 1, tsal + 0.3, 0.2)
        products(k, ch, sal, t1=tfr - 0.3)
    elif k.t < t3r:
        col_arrows(k, ch, 2, tfr + 0.3, 0.2)
        products(k, ch, fre, t1=t3r - 0.2)
    # the totals at the row ends move into the score card
    X, Y, S = SC16
    psc = eo(k.p(tsc - 0.1, 0.6))
    gone = k.p(tnow, 0.4)
    fly = eio(k.p(tbars - 0.2, 0.8))
    if psc > 0 and gone < 1:
        score_card(k, "margherita", X + (1 - psc) * 500, Y, S, a=1 - gone)
    tot = (("10", -9), ("4", t4), ("6", t6))
    for r, (txt, t0) in enumerate(tot):
        a = k.p(t0, 0.18) * (1 - gone)
        if a <= 0:
            continue
        x0, y0 = ch.right + 44 * ch.s, ch.cy(r) + 17
        x1, y1 = score_pos("margherita", X, Y, S, r)
        tr = (r10, r4, r6)[r]
        bump = 1 + 0.5 * pulse(k, tr, 0.45) + (0.35 * math.sin(math.pi * k.p(t0, 0.3)) if 0 < k.p(t0, 0.3) < 1 else 0)
        k.text(txt, lerp(x0, x1 + 16, fly), lerp(y0, y1 + 4, fly), lerp(50, 36, fly), TOM, "head", a=a, scale=bump)
    k.keyword("THE SAME, EACH ROW", k.w("same"), tsal + 0.6)
    k.keyword("THREE ROWS, THREE SCORES", t3r, tsc - 0.1)
    k.keyword("A SCORE CARD", tsc, r10 - 0.2)
    pt = k.span(ttorn - 0.1, tmiss - 0.2, 0.25)
    if pt > 0:
        k.spr("card-flat-margherita-torn", 1020, 520, 0.72 * (1 + 0.08 * pulse(k, ttorn + 0.2, 0.5)), pt, rot=-4,
              anchor="c")
    k.keyword("ZERO ADDS NOTHING", ttimes, tluck - 0.15)
    k.keyword("LUCK, NOT A RULE", tluck, tnow - 0.1)
    k.keyword("THE FUNGHI, WHOLE", tnow + 0.2, None)


# ------------------------------------------------------------------ 17: P10

def s17(k):
    ch = WIDE
    t8, tnot, tmu, t1 = k.w("8"), k.w("4"), k.w("mushroom"), k.w("1")
    tsc, tadd = k.w("4", 2), k.w("4", 3)
    g10, g8, g3 = k.w("10"), k.w("8", 2), k.w("3")
    tw = k.we("3") + 0.2                       # the door, 1.5 s
    tnod, tq = k.w("nods"), k.w("saltier")
    mix = k.p(tw, 0.3)
    if mix < 1:
        backdrop(k, shelf=())
        ch.draw(k, lit=ALL, hl_rows={1: 1.0}, hl_cols={3: k.span(tmu, g10 - 0.3)})
        flat(k, ch, "funghi", nums=[None, None, None, ("4", tsc)], hl={3: pulse(k, tsc, 0.6)})
        ring(k, ch.cx(3), ch.cy(1), GCW * ch.s + 6, GCH * ch.s + 4, t1, g10 - 0.3)
        # the two 4s: the mozzarella's, which the torn card kept, and the mushroom's, which it lost; they meet in the 8
        go = eio(k.p(tadd + 0.5, 0.8))
        for c, t0 in ((1, tnot), (3, tadd)):
            a = k.p(t0, 0.2) * (1 - k.p(tadd + 1.2, 0.2))
            if a > 0:
                x0, y0 = ch.cx(c) + 32 * ch.s, ch.bottom + 52 * ch.s
                k.text("4", lerp(x0, ch.right + 44 * ch.s, go), lerp(y0, ch.cy(1) + 14, go), 36, TOM, "head", a=a)
        bump = 1 + 0.4 * pulse(k, tadd + 1.2, 0.45) + 0.4 * pulse(k, g8, 0.45)
        k.text("8", ch.right + 44 * ch.s, ch.cy(1) + 17, 50, TOM, "head", a=k.p(t8, 0.18), scale=bump)
        ch.total(k, 0, "10", g10)
        ch.total(k, 2, "3", g3)
        # the scrap with the torn card's scores
        sx, sy = 1000, 200
        k.spr("pinned-scrap", sx, sy, 2.0, anchor="c")
        k.text("10  4  3", sx - 4, sy + 16, 34, INK)
        ring(k, sx - 6, sy + 4, 46, 50, tnot, tmu - 0.2)
        k.line([(sx - 76, sy + 6), (sx + 70, sy + 2)], TOM, 5, p=eo(k.p(g3 + 0.25, 0.3)))
        k.keyword("8, NOT 4", tnot, tmu - 0.2)
        k.keyword("4 SCOOPS, 4 SALTY", tadd, g10 - 0.3)
    if mix > 0:
        with k.layer(mix):
            tback = k.n1 + 0.15
            face = "regular" if k.t < tnod - 0.3 else "regular-pleased"
            if k.t < tback:
                door_walk(k, tw + 0.05, 1.5, "maitre-d", 1000, 1500, cam1=DCAM2, plate="pizza-funghi", face=face)
            else:
                door_walk(k, tback, 2.3, "maitre-d-triumphant", 1500, 1000, back_=True, cam0=DCAM2,
                          cam1=(900, 385, 1.3), plate="pizza-funghi", face=face)
            k.bubble("Saltier than the usual.", 770, 170, tq - 0.1, k.n1 + 0.3, size=34, maxw=420, box=(300, 50))


# ------------------------------------------------------------------ 18: P11

C18 = Chart("3x4", 230, 170, 1.1)


def in_out(k, ch, t_top, t_in, t_four, t_side, t_out, t_three, size=26):
    bracket_top(k, ch, eo(k.p(t_top, 0.6)))
    mid = (ch.gx + ch.right) / 2
    k.tag("IN", mid, ch.top - 30 * ch.s, t_in, t_four, size=size)
    k.tag("IN: 4 LINES", mid, ch.top - 30 * ch.s, t_four, None, size=size)
    bracket_side(k, ch, eo(k.p(t_side, 0.6)))
    k.tag("OUT", ch.right + 30 * ch.s, (ch.gy + ch.bottom) / 2 + 8, t_out, t_three, size=size, align="l")
    k.tag("OUT: 3 SCORES", ch.right + 30 * ch.s, (ch.gy + ch.bottom) / 2 + 8, t_three, None, size=size, align="l")


def s18(k):
    backdrop(k, shelf=())
    ch = C18
    tcol, tin, tfour = k.w("columns"), k.w("in"), k.w("four")
    trow, tout, tthree = k.w("rows"), k.w("out"), k.w("three")
    tcount, tslide = k.w("columns", 2), k.w("slide")
    hc = {c: max(pulse(k, tfour + c * 0.16, 0.5), pulse(k, tcount + c * 0.2, 0.5)) for c in range(4)}
    hr = {r: pulse(k, tthree + r * 0.16, 0.5) for r in range(3)}
    ch.draw(k, lit=ALL, hl_cols=hc, hl_rows=hr)
    out = eio(k.p(tcol - 0.9, 0.7))
    back_in = eo(k.p(tslide, 0.8))
    if out < 1:
        flat(k, ch, "funghi", dy=out * 420)
    elif back_in > 0:
        flat(k, ch, "margherita", dy=(1 - back_in) * 420)
    in_out(k, ch, tcol, tin, tfour, trow, tout, tthree)
    k.keyword("THE WHOLE RULE", k.w("whole"), tcol - 0.2)
    k.keyword("COUNT THE COLUMNS", k.w("count"), None)


# ------------------------------------------------------------------ 19: P12

F19 = Chart("3x4", 14, 130, 0.62)
M19 = Chart("1x3", 596, 120, 1.15)
SC19 = (364, 150, 0.9)


def s19(k):
    backdrop(k, shelf=())
    f, m = F19, M19
    tone, tover, tsec, taft = k.w("one"), k.w("overseer"), k.w("second"), k.w("after")
    trow = k.w("row")
    c1 = [k.w("1"), k.w("1", 2), k.w("1", 3)]
    tadds, t20, tfu, t21 = k.w("adds"), k.w("20"), k.w("funghi"), k.w("21")
    f.draw(k, lit=ALL)
    flat(k, f, "margherita", nums=MARG_N)
    un = eo(k.p(tsec, 0.7))
    m.draw(k, lit=lit(k, cues={(0, c): c1[c] for c in range(3)}), unroll=un, pins=k.p(tsec + 0.6, 0.35),
           hl_rows={0: pulse(k, trow, 0.7)}, hl_cols={c: pulse(k, tadds + 1.4 + c * 0.15, 0.5) for c in range(3)})
    arrow_to(k, [(566, 215), (606, 215)], INK, 5, eo(k.p(taft, 0.4)))
    X, Y, S = SC19
    carry = eio(k.p(tadds + 0.2, 1.1))
    fx, fy = m.card_x, m.card_y
    if carry < 0.6:
        a = 1 - clamp((carry - 0.3) / 0.3)
        score_card(k, "margherita", lerp(X, fx + 60, carry), lerp(Y, fy, carry), S, a=a,
                   nums=[(1, 1)] * 3)
    swap = eio(k.p(tfu - 0.35, 0.6))
    if carry > 0.3 and swap < 1:
        a = clamp((carry - 0.3) / 0.3)
        score_flat(k, m, "margherita", dx=lerp(X - fx, 0, carry) * 0.5, dy=lerp(Y - fy, 0, carry) * 0.5 + swap * 420, a=a)
        k.tag("MARGHERITA", fx + 185 * m.s, fy + 150 * m.s + swap * 420, tadds + 1.2, tfu - 0.4, size=22)
    if swap > 0:
        score_flat(k, m, "funghi", dx=-(1 - swap) * 1000)
        k.tag("FUNGHI", fx + 185 * m.s, fy + 150 * m.s, tfu, None, size=22)
    m.total(k, 0, "20", t20, tfu - 0.3, dx=38)
    m.total(k, 0, "21", t21, dx=38)
    k.keyword("ONE NUMBER", tone, tover - 0.3)
    k.keyword("A SECOND CHART", tsec, tadds - 0.2)
    if k.t < tover:
        dx, mv = slide_in(k, 0.2, "l")
        d2, m2 = slide_out(k, tover - 0.6, "l")
        corner(k, "maitre-d", "l", dx=dx + d2, walk_=max(mv, m2))
    else:
        dx, mv = slide_in(k, tover, "r")
        corner(k, "overseer", "r", s=0.6, dx=dx, walk_=mv)


# ------------------------------------------------------------------ 20: P13

F20 = Chart("3x4", 250, 14, 0.5)
M20 = Chart("1x3", 548, 44, 0.5)
J20 = Chart("1x4", 250, 230, 1.2)


def s20(k):
    backdrop(k, shelf=())
    f, m, j = F20, M20, J20
    tact, there, tadd = k.w("act"), k.w("here"), k.w("add")
    sums = [k.w("3"), k.w("2"), k.w("3", 2), k.w("1")]
    tsl = k.w("slide")
    # "3 times 3 is 9, 2 times 4 is 8, 3 times 1 is 3, 1 times 0 is 0", after the sums "3, 2, 3, 1"
    mu = said(k, [(("3", 3), ("3", 4), ("9", 1)), (("2", 2), ("4", 1), ("8", 1)), (("3", 5), ("1", 2), ("3", 6)),
                  (("1", 3), ("0", 1), ("0", 2))])
    assert all(int(a_) == j.cells[0][c] and int(b_) == MARG[c] and int(a_) * int(b_) == int(p_)
               for c, (a_, b_, p_, _) in enumerate(mu))
    t20, tstep = k.w("20"), k.w("one", 3)
    top = 1 - 0.75 * k.p(k.n1 + 0.4, 0.3)
    with k.layer(top):
        f.draw(k, lit=ALL, hl_cols={c: k.span(sums[c] - 0.25, sums[c] + 0.45, 0.15, 0.2) for c in range(4)})
        m.draw(k, lit=ALL)
        arrow_to(k, [(516, 80), (546, 80)], INK, 3, 1.0, head=7)
        y = 176
        k.line([(f.left, y - 12), (f.left + 8, y), ((f.left + m.right) / 2 - 12, y), ((f.left + m.right) / 2, y + 14),
                ((f.left + m.right) / 2 + 12, y), (m.right - 8, y), (m.right, y - 12)], INK, 4, p=eo(k.p(tact, 0.7)))
    un = eo(k.p(there, 0.6))
    j.draw(k, lit=NONE, unroll=un, pins=k.p(there + 0.5, 0.3), cells=False)
    for c in range(4):      # each column of the first chart adds up, and its sum drops into the one row
        q = eio(k.p(sums[c], 0.4))
        a = k.p(sums[c], 0.15)
        if a > 0:
            k.text(str(j.cells[0][c]), lerp(f.cx(c), j.cx(c), q), lerp(f.bottom + 20, j.cy(0) + 17, q), lerp(26, 48, q),
                   INK, "hand", a=a)
    slide = eo(k.p(tsl, 1.0))
    if slide > 0:
        flat(k, j, "margherita", nums=MARG_N, dx=-(1 - slide) * 1000,
             hl={c: k.span(mu[c][3][0], mu[c][3][4] + 0.35, 0.15, 0.2) for c in range(4)})
    times_said(k, j, mu)
    across(k, j, 0, k.w("add", 2))          # "Add them": the arrow across the row to the 20, as in row 15
    j.total(k, 0, "20", t20)
    k.keyword("TWO CHARTS, ONE CHART", tact, tadd - 0.3, y=640)
    k.keyword("ONE STEP", tstep, k.n1 + 0.4, y=640)
    k.partcard("THE MATHS NAMES", k.n1 + 0.5, k.T - 0.2, over=True)


# ------------------------------------------------------------------ 21: P14

C21 = Chart("3x4", 270, 120, 1.05)
SC21 = (890, 190, 1.2)


def names(k, ch, t_m, t3, tby, t4, t_rows=None, x3=150, y3=190):
    mid = (ch.gx + ch.right) / 2
    k.tag("MATRIX", mid - 40, ch.top - 14, t_m, None, size=30, color=WHITE, fill=TOM)
    k.num("3", x3 - 46, y3, 60, t3, INK, kind="head")
    k.num("by", x3, y3 - 4, 40, tby, SOFT)
    k.num("4", x3 + 46, y3, 60, t4, INK, kind="head")


def s21(k):
    backdrop(k, shelf=())
    ch = C21
    tm, t3, tby, t4, trows = k.w("matrix"), k.w("3"), k.w("by"), k.w("4"), k.w("rows")
    tv, tmtv, tone, tdot = k.w("vector"), k.w("matrix", 2), k.w("one"), k.w("dot")
    hr = {r: max(pulse(k, t3 + r * 0.09, 0.4), pulse(k, trows + r * 0.14, 0.5)) for r in range(3)}
    hc = {c: pulse(k, t4 + c * 0.09, 0.4) for c in range(4)}
    ch.draw(k, lit=ALL, hl_rows=hr, hl_cols=hc)
    flat(k, ch, "margherita", nums=MARG_N, hl={c: pulse(k, tv, 0.6) for c in range(4)})
    score_card(k, "margherita", *SC21)
    names(k, ch, tm, t3, tby, t4)
    k.tag("VECTOR", (ch.gx + ch.right) / 2, ch.bottom + 148 * ch.s, tv, None, size=30, color=WHITE, fill=TOM)
    k.keyword("MATHS NAMES", k.w("maths"), tm - 0.3)
    k.keyword("MATRIX TIMES VECTOR", tmtv, None)
    loops(k, ch, tone)
    k.tag("DOT PRODUCT", 118, 330, tdot, None, size=24, color=BASIL)


# ------------------------------------------------------------------ 22: P15

C22 = Chart("3x4", 345, 110, 0.9)
IN22 = [("margherita", 130), ("funghi", 290), ("loaded", 450)]


def s22(k):
    backdrop(k, shelf=())
    ch = C22
    tfix = k.w("fixed")
    starts = [k.w("any") - 0.1, k.w("four") + 0.75, k.w("exactly") + 0.95]
    ch.draw(k, lit=ALL, hl_cols={c: max(pulse(k, t + 0.5, 0.6) for t in starts) for c in range(4)})
    for px in (ch.left + 9 * ch.s, ch.x + ch.w - GM * ch.s - 9 * ch.s):
        g = pulse(k, tfix, 0.7)
        if g > 0:
            k.rect(px - 14 - 8 * g, ch.top + 8 * ch.s - 14 - 8 * g, 28 + 16 * g, 28 + 16 * g, None, r=30, stroke=TOM, sw=5, a=g)
    ux, uy = 524, ch.bottom + 14           # under the chart
    for i, (name, y) in enumerate(IN22):
        t0 = starts[i]
        go = eio(k.p(t0, 0.5))
        home = eio(k.p(t0 + 1.1, 0.45))
        p = go * (1 - home)
        k.spr(f"recipe-card-{name}", lerp(40, ux, p), lerp(y - 60, uy, p), lerp(0.55, 0.62, p), anchor="tl")
        out = eo(k.p(t0 + 0.6, 0.6))
        if out > 0:
            k.spr(f"score-card-{name}", lerp(ux + 30, 1010, out), lerp(uy + 10, y - 50, out), 0.66, clamp(out * 3), anchor="tl")
    k.keyword("A FUNCTION", k.w("function"), tfix - 0.4)
    k.keyword("ONE FIXED RULE", tfix - 0.3, None)


# ------------------------------------------------------------------ 23: P16

def s23(k):
    backdrop(k, shelf=())
    tl, teach, tlong, tsmall, tshape = k.w("layer"), k.w("each"), k.w("long"), k.w("small"), k.w("shapes")
    k.keyword("WHY AI CARES", k.w("why"), tl - 0.1)
    k.keyword("A LAYER, A CHART", tl, teach - 0.2)
    k.keyword("ONE ROW, ONE OUTPUT", teach, tlong - 0.6)
    k.keyword("A LONG LINE", tlong, tsmall - 0.2)
    k.keyword("SHAPES MUST FIT", tshape, None)
    back_ = eio(k.p(tlong - 0.6, 0.8))        # the camera pulls back: the one chart is the first of a line
    pin_ = eo(k.p(tl - 0.1, 0.5))
    if pin_ > 0:
        s = lerp(1.15, CHAIN_S, back_)
        x, y = lerp(427, chain_x(0), back_), lerp(120, CHAIN_Y, back_) + (1 - pin_) * 600
        k.spr("blank-chart", x, y, s, anchor="tl")
        rv = k.span(teach + 0.3, tlong - 0.6, 0.3)
        if rv > 0:
            k.rect(x + 25 * s, y + (77 + 47) * s, 250 * s, 47 * s, BASIL, a=0.3 * rv, stroke=BASIL, sw=4)
        step = lambda i: k.span(tsmall + i * 0.42, tsmall + (i + 1) * 0.42, 0.12, 0.2)
        if step(0) > 0:
            k.rect(x + 6, y + 6, 300 * s - 12, 380 * s - 12, CHEESE, r=10, a=0.38 * step(0), stroke=TOM, sw=5)
        chain(k, tlong - 0.2, lit_i=step, first=1)
        fit = k.p(tshape, 0.3)
        if fit > 0:      # the facing edges of each pair of neighbours; nothing is drawn across the gap
            g = 0.6 + 0.4 * math.sin((k.t - tshape) * 6)
            for i in range(CHAIN_N - 1):
                on = k.p(tshape + 0.3 + i * 0.3, 0.25)
                xr, xl = chain_x(i) + 300 * CHAIN_S - 12, chain_x(i + 1) + 12
                for xx in (xr, xl):
                    k.line([(xx, CHAIN_Y + 30), (xx, CHAIN_Y + 380 * CHAIN_S - 10)], BASIL, 7, a=on * g)


# ------------------------------------------------------------------ 24: P17

C24 = Chart("3x4", 76, 140, 0.9)
SUMS = [("6 + 4 + 0 + 0 =", "10"), ("0 + 4 + 0 + 0 =", "4"), ("3 + 0 + 3 + 0 =", "6")]


def formula(k, x, y, a=1.0, t0=0.0):
    """Entry i of A x: the sum over j of A i j times x j, written as the lecture's formula."""
    def sub(s, xx, yy):
        k.text(s, xx, yy + 16, 34, SOFT, "hand", "l", a)
    p = eo(k.p(t0, 0.5))
    a = a * p
    k.text("(A x)", x, y, 68, INK, "hand", "l", a)
    w1 = k.tw("(A x)", 68)
    sub("i", x + w1 + 4, y)
    k.text("=", x + w1 + 34, y, 68, INK, "hand", "l", a)
    sx = x + w1 + 92
    sigma(k, sx, y - 52, 62, a, INK, 5, p=p)
    sub("j", sx + 14, y + 26)
    k.text("A", sx + 62, y, 68, INK, "hand", "l", a)
    sub("i j", sx + 62 + k.tw("A", 68) + 3, y)
    k.text("x", sx + 150, y, 68, INK, "hand", "l", a)
    sub("j", sx + 150 + k.tw("x", 68) + 3, y)


def s24(k):
    backdrop(k, shelf=())
    ch = C24
    te, trow, tcard, tpy, tone = k.w("entry"), k.w("row"), k.w("card"), k.w("in", 2), k.w("one", 2)
    ans = [k.w("10"), k.w("4"), k.w("6")]
    hr = {r: k.span(trow + r * 0.42, trow + (r + 1) * 0.42, 0.12, 0.2) for r in range(3)}
    for r in range(3):
        hr[r] = max(hr[r], pulse(k, ans[r], 0.6))
    ch.draw(k, lit=ALL, hl_rows=hr)
    flat(k, ch, "margherita", nums=MARG_N, hl={c: pulse(k, tcard, 0.8) for c in range(4)})
    k.rect(600, 120, 560, 150, PAPERL, r=18, stroke=INK, sw=3, a=0.9 * k.p(te, 0.3))
    formula(k, 660, 222, t0=te)
    loops(k, ch, tone)
    for r, (lhs, rhs) in enumerate(SUMS):      # the sums come in faint and stay faint; only the answers light
        y = 345 + r * 70
        k.text(lhs, 660, y, 46, INK, "hand", "l", 0.24 * k.p(tpy + r * 0.2, 0.4))
        k.num(rhs, 660 + k.tw("6 + 4 + 0 + 0 = ", 46) + 30, y, 52, ans[r], TOM, kind="head")
    k.keyword("THE EVENING, ONE LINE", k.w("evening"), None)


# ------------------------------------------------------------------ 25: P18

K25 = Chart("3x4", 46, 176, 0.62)
P25 = Chart("plain-3x4", 720, 190, 1.0)
MINUS = [(0, 1), (1, 0), (1, 3), (2, 2)]


def s25(k):
    k.wash(1.0, PAPER)
    tout, tk, tcell, tsc, tbel, tscoop, tcan = (k.w("out"), k.w("kitchen"), k.w("cell"), k.w("scoops"),
                                                 k.w("below"), k.w("scoop"), k.w("cannot"))
    K25.draw(k, lit=ALL)
    po = eo(k.p(tout, 1.0))
    k.spr("chalk-outline-dashed", 16, 130, 0.86, anchor="tl", clip=(0, 0, 600 * po, 420))
    k.tag("THE KITCHEN", 270, 478, tk + 0.4, None, size=24)
    pp = eo(k.p(tcell - 0.5, 0.6))
    if pp > 0:
        P25.draw(k, a=pp, pins=0)
        g = pulse(k, tcell, 0.8)
        if g > 0:
            k.rect(P25.gx + GCW + 4, P25.gy + GCH + 4, GCW - 8, GCH - 8, None, stroke=TOM, sw=5, a=g)
        for i, (r, c) in enumerate(MINUS):
            q = k.p(tbel + i * 0.22, 0.3)
            if q > 0:
                k.spr("minus-cell", P25.cx(c), P25.cy(r), lerp(0.5, 1.0, back(q)), clamp(q * 2), anchor="c")
        k.tag("A MATRIX", (P25.gx + P25.right) / 2, 172, tcell, None, size=24)
        k.tag("BELOW ZERO", (P25.gx + P25.right) / 2, 450, k.w("zero"), None, size=28, color=WHITE, fill=TOM)
    q = k.p(tsc - 0.3, 0.3)
    if q > 0:
        k.spr("scoop-tomato", 200, 400, 1.0 * lerp(0.5, 1, back(q)), clamp(q * 3), anchor="c")
        pc = eo(k.p(tcan, 0.35))
        k.line([(172, 372), (228, 428)], TOM, 7, p=pc)
        k.line([(228, 372), (172, 428)], TOM, 7, p=eo(k.p(tcan + 0.2, 0.35)))
    x, mv = walk(k, 452, 632, tk - 0.2, 1.3)
    k.who("new-cook", x, 480, 0.6, walk=mv)
    k.keyword("OUT OF THE KITCHEN", tout, tcell - 0.3)
    k.keyword("A CELL, A NUMBER", tcell, tscoop - 0.2)
    k.keyword("NO SCOOP SUBTRACTS", tscoop, None)


# ------------------------------------------------------------------ 26: P19

M26 = Chart("1x3", 30, 215, 0.8)
F26 = Chart("3x4", 520, 215, 0.95)
F26B = 30                                  # after the swap: the flavour chart first
M26B = 30 + F26.w + 150


def s26(k):
    k.wash(1.0, PAPER)
    tmenu, tfl, taft = k.w("menu"), k.w("flavour"), k.w("after")
    tgoes, tone, tfour, tline = k.w("goes"), k.w("one"), k.w("four"), k.w("one", 2)
    tthree, tfor = k.w("three"), k.w("for")
    trows, tfeed, tcols = k.w("rows"), k.w("feed"), k.w("columns", 3)
    sw = eio(k.p(tfor + 0.2, 1.3))
    arc = math.sin(math.pi * sw) * 130
    gone = 1 - k.p(tfor - 0.1, 0.3)
    m = M26.at(lerp(M26.x, M26B, sw), M26.y - arc)
    f = F26.at(lerp(F26.x, F26B, sw), F26.y + arc * 0.6)
    fade = 1 - 0.0
    f.draw(k, cells=False, unroll=eo(k.p(tfl, 0.7)), pins=k.p(tfl + 0.6, 0.3),
           hl_cols={c: k.span(tfour + c * 0.18, tfor - 0.2) for c in range(4)},
           hl_rows={r: k.p(trows + r * 0.18, 0.3) for r in range(3)})
    m.draw(k, cells=False, unroll=eo(k.p(tmenu, 0.6)), pins=k.p(tmenu + 0.5, 0.3),
           hl_cols={c: k.p(tcols + c * 0.18, 0.3) for c in range(3)})
    if gone > 0:
        arrow_to(k, [(m.right + 20, m.cy(0)), (f.left - 14, m.cy(0))], INK, 5, eo(k.p(taft, 0.4)), gone)
        pg = eo(k.p(tgoes, 0.6))
        if pg > 0:
            score_flat(k, m, "margherita", dy=(1 - pg) * 500, a=gone, nums=False)
        q = k.p(tone, 0.3)
        if q > 0:      # the one number out: a card of a single bar, which then goes under the flavour chart
            go = eio(k.p(tline, 0.9))
            x0, y0 = m.right + 18, m.bottom + 14
            x1, y1 = f.card_x, f.card_y
            s = lerp(0.8, f.s, go)
            k.spr("single-bar-card", lerp(x0, x1, go), lerp(y0, y1, go), s * lerp(0.6, 1, back(q)), clamp(q * 3) * gone,
                  anchor="tl")
        for i in range(3):
            e = k.p(tthree + i * 0.25, 0.3)
            if e > 0:
                x = f.card_x + (GM + (i + 1) * GCW + 8) * f.s
                y = f.card_y + (GM + 6) * f.s
                wd, hh = (GCW - 16) * f.s, 92 * f.s
                k.line([(x, y), (x + wd, y), (x + wd, y + hh), (x, y + hh), (x, y)], TOM, 4, a=e * gone, dash=(10, 8))
        tx = k.w("empty") + 0.4
        cxm, cym = 600, 420
        k.line([(cxm - 60, cym - 60), (cxm + 60, cym + 60)], TOM, 12, a=gone * 0.9, p=eo(k.p(tx, 0.25)))
        k.line([(cxm + 60, cym - 60), (cxm - 60, cym + 60)], TOM, 12, a=gone * 0.9, p=eo(k.p(tx + 0.2, 0.25)))
    if sw > 0.99:
        arrow_to(k, [(f.right + 24, f.cy(1)), (m.left - 14, f.cy(1))], INK, 5, eo(k.p(tfeed, 0.5)))
        m2 = m
        if k.t > tcols + 0.7:
            tick(k, m2.right - 60, m2.bottom + 90, 70, tcols + 0.7)
    k.keyword("ORDER", k.w("order"), tgoes - 0.2)
    k.keyword("ONE NUMBER OUT", tone, tfour - 0.2)
    k.keyword("FOUR COLUMNS TO FILL", tfour, tthree - 0.2)
    k.keyword("THREE LEFT EMPTY", tthree, tfor - 0.1)
    k.keyword("ONLY ONE ORDER FITS", k.w("only"), trows - 0.4)
    k.keyword("ROWS FEED COLUMNS", trows, None)
    k.wash(eio(k.p(k.T - 0.5, 0.45)))


# ------------------------------------------------------------------ 27: recap

C27 = Chart("3x4", 300, 150, 1.0)


def band(k, s, p):
    if p <= 0:
        return
    wd = k.tw(s, 50, "head")
    y = 20 - (1 - p) * 120
    k.rect(600 - wd / 2 - 40, y, wd + 80, 84, TOM, r=18, stroke=INK, sw=4)
    k.text(s, 600, y + 60, 50, WHITE, "head")


def s27(k):
    backdrop(k, shelf=())
    ch = C27
    t3, tby, t4, trows = k.w("3"), k.w("by"), k.w("4"), k.w("rows")
    t2, tone = k.w("matrix", 2), k.w("one")
    tc, tin, tout = k.w("columns"), k.w("in"), k.w("out")
    a1 = 1 - k.p(t2 - 0.45, 0.3)
    a2 = k.p(t2 - 0.15, 0.3) * (1 - k.p(tc - 0.45, 0.3))
    a3 = k.p(tc - 0.15, 0.3)
    if a1 > 0:
        with k.layer(a1):
            ch.draw(k, lit=ALL, hl_rows={r: max(pulse(k, trows + r * 0.14, 0.5), pulse(k, t3 + r * 0.09, 0.4)) for r in range(3)},
                    hl_cols={c: pulse(k, t4 + c * 0.09, 0.4) for c in range(4)})
            names(k, ch, k.w("matrix") , t3, tby, t4, x3=1010, y3=290)
    if a2 > 0:
        with k.layer(a2):
            ch.draw(k, lit=ALL, hl_rows={0: 1.0})
            flat(k, ch, "margherita", nums=MARG_N)
            sweet_scored(k, ch, tone, tone + 0.9,
                         [(a_, b_, p_, (tone + 0.5 + i * 0.12,) * 5) for i, (a_, b_, p_) in enumerate(SWEET_MULT)],
                         k.w("row") - 0.2)
    if a3 > 0:
        with k.layer(a3):
            ch.draw(k, lit=ALL, hl_cols={c: pulse(k, tin + c * 0.1, 0.5) for c in range(4)},
                    hl_rows={r: pulse(k, tout + r * 0.1, 0.5) for r in range(3)})
            bracket_top(k, ch, eo(k.p(tc, 0.5)))
            k.tag("IN", (ch.gx + ch.right) / 2, ch.top - 30, tin, None, size=28)
            bracket_side(k, ch, eo(k.p(k.w("rows", 2), 0.5)))
            k.tag("OUT", ch.right + 34, (ch.gy + ch.bottom) / 2 + 8, tout, None, size=28, align="l")
            flat(k, ch, "margherita", nums=MARG_N, dy=(1 - eo(k.p(k.w("shapes"), 0.6))) * 420)
    band(k, "REMEMBER", eo(k.p(0.05, 0.4)))


# ------------------------------------------------------------------ 28: coming up

def end_card(k, a):
    if a <= 0:
        return
    with k.layer(a):
        k.rect(-20, -20, 1240, 715, PAPER)
        k.rect(40, 40, 1120, 595, None, r=26, stroke=INK, sw=4)
        k.text("MATH 101, episode 2", 600, 235, 50, SOFT, "head")
        k.text("Matrices", 600, 372, 150, TOM, "head")
        k.line([(400, 410), (800, 410)], INK, 5)
        k.text("Next: episode 3", 600, 480, 40, INK, "hand")


C28 = Chart("3x4", 560, 190, 1.1)


def s28(k):
    backdrop(k, shelf=())
    tsw, tco, tcell, tl, tb = k.w("swaps"), k.w("coarse"), k.w("cell"), k.w("lands"), k.w("between")
    sx, mv = slide_in(k, 0.2, "r", 0.9)
    corner(k, "space-saver", "r", dx=sx, walk_=mv)
    k.namecard("THE SPACE SAVER", "wants everything smaller", 560, 250, 0.9, 1.95)
    sw = eio(k.p(tsw, 0.7))
    cin = eo(k.p(tco - 0.3, 0.6))
    bx, by, bs = 290, 610, 1.35
    if sw < 1:
        k.spr("scale-fine", bx - sw * 700, by, bs)
    if cin > 0:
        nb = k.p(tb, 0.35)
        if nb < 1:
            k.spr("scale-coarse", bx, by + (1 - cin) * -700, bs)
        if nb > 0:
            k.spr("scale-coarse-between", bx, by, bs, nb)
    pc = eo(k.p(tcell - 0.5, 0.6))
    if pc > 0:
        ch = C28
        clipw = GM + GL + 2 * GCW + 8
        k.spr("chart-3x4", ch.x + (1 - pc) * 700, ch.y, ch.s, anchor="tl", clip=(0, 0, clipw, GM + GH + 2 * GCH + 8))
        if pc >= 1:
            k.spr("pin", ch.left + 9 * ch.s, ch.top + 8 * ch.s, 1.1 * ch.s, anchor="c")
            g = k.p(tcell, 0.3)
            x0, y0 = ch.gx + 4, ch.gy + 4
            wd, hh = GCW * ch.s - 8, GCH * ch.s - 8
            k.line([(x0, y0), (x0 + wd, y0), (x0 + wd, y0 + hh), (x0, y0 + hh), (x0, y0)], TOM, 5, p=eo(g))
            # the chart's corner is pinned to the scale's pan: a thread and two pins, no digit
            pan = (bx + 60 * bs, by - 175 * bs)
            pl = eo(k.p(tl, 0.6))
            k.line([(x0, y0 + hh / 2), pan], INK, 3, p=pl)
            if pl > 0.98:
                k.spr("pin", pan[0], pan[1], 1.2, anchor="c")
    k.keyword("A COARSE SCALE", tco, tl - 0.2, y=150)
    k.keyword("BETWEEN TWO CUT LINES", tb, k.n1 + 1.9, y=150)
    band(k, "COMING UP IN EPISODE 3", eo(k.p(0.1, 0.4)))
    end_card(k, eio(k.p(k.n1 + 2.0, 0.6)))


SCENES = {f.__name__: f for f in (s01, s02, s03, s04, s05, s06, s07, s08, s09, s10, s11, s12, s13, s14, s14b, s15,
                                  s16, s17, s18, s19, s20, s21, s22, s23, s24, s25, s26, s27, s28)}


def draw(k):
    SCENES[k.id](k)
