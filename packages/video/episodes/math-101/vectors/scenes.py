"""The 31 segments of the Vectors video, staged from flow-plan.md section 2.

One function per segment, s01 to s30 with s15a. Each draws a whole frame
for the time k.t inside its segment. Kit pieces only; this file adds
layout, labels and motion. Numbers appear at the word that speaks them.
"""
import math

import skia

from lls_video.engine import (BASIL, CHALK, CHEESE, CRUST, INK, OLIVE, PAPER, PAPERL, SOFT, SOOT, STEEL, TOM, WHITE, WOOD,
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


# ------------------------------------------------------------------ the table from above

TX, TY, TS = 300, 45, 0.9
T0 = (TX + 30 * TS, TY + 600 * TS)     # the near left corner
TU = 64 * TS                            # one scoop
ZCAM = (T0[0] + 96, T0[1] - 62, 3.5)    # the close up on the corner


def tp(a, b):
    return T0[0] + a * TU, T0[1] - b * TU


def tabletop(k):
    k.wash(1.0, "#EFE3C8")
    k.rect(-600, 610, 3000, 400, "#E4D4B0")
    k.spr("prep-table-top", TX, TY, TS, anchor="tl")


def arrow(k, kind="tomato", p=1.0, mul=1.0, rot=0.0, tint=None, transpose=False, a=1.0, origin=None, unit=None,
          fat=None):
    """A kit chalk arrow from the table's corner, drawn on up to fraction p.
    kind tomato is the 3, 4 arrow; mul scales it; transpose swaps its two lines (4, 3)."""
    if p <= 0.003 or a <= 0.003:
        return
    name = f"chalk-arrow-{kind}"
    dx, dy = (3, 4) if kind == "tomato" else (10, 6)
    ox, oy = origin or T0
    u = unit or TU
    c = k.c
    c.save()
    c.translate(ox, oy)
    if rot:
        c.rotate(rot)
    if transpose:
        c.concat(skia.Matrix.MakeAll(0, -1, 0, -1, 0, 0, 0, 0, 1))
    ang = math.degrees(math.atan2(-dy, dx))
    c.rotate(ang)
    c.scale(mul, fat or mul)        # mul stretches the arrow along itself; fat sets how much thicker it gets
    if p < 1:
        ln = math.hypot(dx, dy) * u
        c.clipRect(skia.Rect.MakeLTRB(-40, -60, p * (ln + 30), 60), True)
    c.rotate(-ang)
    k.spr(name, 0, 0, u / 64, a, anchor=(24, dy * 64 + 24), tint=tint)
    c.restore()


def scoops(k, t_tom, t_moz, a=1.0):
    """3 scoops of tomato along the front edge, 4 of mozzarella up to the cross."""
    for i, t in enumerate(t_tom):
        p = k.p(t, 0.3)
        if p > 0:
            x, y = tp(i + 0.5, -0.05)
            k.spr("scoop-tomato", x, y + (1 - back(p)) * 60, 0.92, a * clamp(p * 3), anchor=(36, 36))
    for j, t in enumerate(t_moz):
        p = k.p(t, 0.3)
        if p > 0:
            x, y = tp(3.48, j + 0.5)
            k.spr("scoop-mozzarella", x + (1 - back(p)) * 60, y, 0.92, a * clamp(p * 3), anchor=(36, 36))


def cross(k, a_, b, t0, a=1.0):
    p = k.p(t0, 0.3)
    if p > 0:
        x, y = tp(a_, b)
        k.spr("chalk-cross", x, y, 0.95 * lerp(1.8, 1.0, back(p)), a * clamp(p * 3), anchor="c")


LC = (40, 110, 330)    # the left column: card x, first card y, second card y


def left_cards(k, second=None, dim1=(0, 0, 0, 0), dim2=(0, 0, 0, 0), p2=1.0, y1=None, x2mark=True):
    """The cards propped at the table's left edge."""
    card(k, "margherita", LC[0], LC[1] if y1 is None else y1, 1.0, dim=dim1)
    if second:
        x = LC[0] - (1 - eo(p2)) * 320
        card(k, second, x, LC[2], 1.0, dim=dim2)
        if second == "family" and x2mark:
            k.text("x 2", x + 150, LC[2] + 42, 24, SOFT, a=p2)


def right_chef(k, face, t_in=None, t_out=None, lean=0.0):
    """The Head Chef in the right column beside the table."""
    dx, mv = 0.0, 0.0
    if t_in is not None:
        dx, mv = slide_in(k, t_in, "r")
    if t_out is not None:
        d2, m2 = slide_out(k, t_out, "r")
        dx, mv = dx + d2, max(mv, m2)
    k.who(face, 1085 + dx, 662, 0.62, lean=lean, walk=mv)


# ------------------------------------------------------------------ 1: title

# The title card: its last line builds from TITLE_TEXT_AT for TITLE_TEXT_DUR, so the card is
# fully shown from TITLE_BUILT until it slides off at TITLE_HOLD (s01). The poster is drawn between.
# Every k.p(start, duration) in title_card must end by TITLE_BUILT; test_posters.py reads them.
TITLE_TEXT_AT, TITLE_TEXT_DUR = 1.5, 0.6
TITLE_BUILT = TITLE_TEXT_AT + TITLE_TEXT_DUR
TITLE_HOLD, TITLE_SLIDE = 5.0, 0.8


def title_card(k, dy=0.0):
    c = k.c
    c.save()
    c.translate(0, dy)
    k.rect(-20, -20, 1240, 715, PAPER)
    k.rect(40, 40, 1120, 595, None, r=26, stroke=INK, sw=4)
    k.rect(0, 675, 1200, 14, SOFT, a=0.35)
    a1, a2, a3 = eo(k.p(0.2, 0.5)), eo(k.p(0.7, 0.5)), eo(k.p(TITLE_TEXT_AT, TITLE_TEXT_DUR))
    k.text("MATH 101, episode 1", 600, 215 - (1 - a1) * 16, 50, SOFT, "head", a=a1)
    k.text("Vectors", 600, 372, 170, TOM, "head", a=a2, scale=lerp(0.85, 1.0, back(k.p(0.7, 0.5))))
    k.line([(380, 410), (820, 410)], INK, 5, p=eo(k.p(1.1, 0.6)))
    k.text("Vectors: lists of numbers, and similarity as direction", 600, 480 + (1 - a3) * 12, 34, INK, "hand", a=a3)
    c.restore()


def intro_kitchen(k, z, funghi=0.0, loaded=0.0, bump=0.0, cx=KCAM[0], cy=KCAM[1], chef="head-chef"):
    with k.cam(cx, cy, z):
        room(k)
        kitchen(k)
        pizza(k, "margherita-personal", bump=bump)
        if funghi > 0:
            pizza(k, "funghi", drop=funghi)
        if loaded > 0:
            pizza(k, "loaded", drop=loaded)
        k.who(chef, 190, FLOOR, 0.8)


def s01(k):
    intro_kitchen(k, 1.4)
    title_card(k, -720 * eio(k.p(TITLE_HOLD, TITLE_SLIDE)))


# ------------------------------------------------------------------ 2, 3: about

def learn_label(k, i, txt, t0, t1):
    """One of the three things to learn: slides in from the right, leaves to the left."""
    pin = eo(k.p(t0, 0.45))
    pout = eio(k.p(t1, 0.35)) if t1 is not None else 0.0
    if pin <= 0 or pout >= 1:
        return
    dx = (1 - pin) * 900 - pout * 900
    wd = k.tw(txt, 72, "head") + 150
    x = 600 - wd / 2 + dx
    k.rect(x, 262, wd, 124, PAPERL, r=22, stroke=INK, sw=4)
    k.rect(x + 22, 286, 76, 76, TOM, r=38, stroke=INK, sw=3)
    k.text(str(i), x + 60, 345, 54, WHITE, "head")
    k.text(txt, x + 118, 349, 72, INK, "head", "l")
    k.kw.append(txt)


def s02(k):
    z = lerp(1.4, 1.5, eio(k.t / k.T))
    tf, tl, tm = k.w("other"), k.w("pizza"), k.w("margherita")
    intro_kitchen(k, z, k.p(tf, 0.5), k.p(tl, 0.5), math.sin(math.pi * k.p(tm, 0.5)))
    k.keyword("MOST LIKE THE MARGHERITA?", k.w("most"), k.n1)
    k.wash(0.6 * eio(k.p(k.n1, 0.6)))
    learn_label(k, 1, "A VECTOR", k.n1 + 0.1, None)


def s03(k):
    turn = eio(k.p(k.n1, 0.8))      # the camera turns to the Head Chef
    intro_kitchen(k, 1.5, 1, 1, cx=lerp(KCAM[0], 230, turn), cy=lerp(KCAM[1], 400, turn))
    t2, t3, tm = k.w("dot") - 0.25, k.w("cosine") - 0.25, k.w("By") - 0.1
    out = k.n1
    po = eio(k.p(out, 0.8))
    k.wash(0.6 * (1 - po))
    learn_label(k, 1, "A VECTOR", -1, t2)
    learn_label(k, 2, "THE DOT PRODUCT", t2, t3)
    learn_label(k, 3, "COSINE", t3, tm)
    pm = eo(k.p(tm + 0.2, 0.6))
    if pm > 0:
        s = 2.2
        y = 350 + (1 - pm) * 640 + po * 700
        k.spr("menu", 600, y, s, anchor="c")
        gx, gy = 600 - 85 * s + 88 * s, y - 120 * s + 188 * s
        tg = k.w("names")
        pg = k.p(tg, 0.3)
        if pg > 0:
            pulse = 1 + 0.08 * math.sin((k.t - tg) * 6)
            c = k.c
            c.save()
            c.translate(gx + 21 * s, gy + 10 * s)
            c.scale(pulse, pulse)
            k.rect(-21 * s - 8, -10 * s - 8, 42 * s + 16, 20 * s + 16, None, r=10, stroke=TOM, sw=6, a=pg)
            c.restore()
    k.keyword("WHY AI CARES", k.w("why"), out)


# ------------------------------------------------------------------ 4, 5, 6: meet

def meet(k, cam, chef="head-chef", chef_lean=0.0, chef_hop=0.0, cook=None, shelf=ALL3):
    with k.cam(*cam):
        room(k)
        kitchen(k, shelf=shelf)
        pizza(k, "margherita-personal")
        pizza(k, "funghi")
        pizza(k, "loaded")
        k.who(chef, 190, FLOOR - chef_hop, 0.8, lean=chef_lean)
        if cook:
            k.who("new-cook", cook[0], FLOOR - cook[2], 0.85, walk=cook[1], lean=cook[3] if len(cook) > 3 else 0.0)


def s04(k):
    hop = 16 * math.sin(math.pi * k.p(k.w("robot"), 0.4))
    out = k.p(k.n1, 0.8)
    face = "head-chef" if k.t < k.w("sure") else "head-chef-proud"
    lean = 0.0
    if out > 0:
        face, lean = "head-chef-curious", 4 * math.sin(out * math.pi * 2)
    cam = (lerp(230, 330, eio(out)), 400, lerp(1.5, 1.4, eio(out)))
    meet(k, cam, face, lean, hop)
    k.namecard("THE HEAD CHEF", "the brilliant superstar", 700, 250, k.w("Head") - 0.15, k.n1)


def s05(k):
    x, mv = walk(k, 860, 440, 0.1, 1.5)
    hop = 14 * math.sin(math.pi * k.p(k.w("check"), 0.4))
    out = eio(k.p(k.n1, 0.8))
    cam = (lerp(330, DESK[0], out), lerp(400, DESK[1], out), lerp(1.4, DESK[2], out))
    face = "head-chef" if k.t < k.w("its") else "head-chef-proud"
    meet(k, cam, face, cook=(x, mv, hop, -3 * out))
    k.namecard("YOU", "the new cook", 900, 260, k.w("you"), k.n1)


def big_card(k, toppings, dim, nums=(), a=1.0):
    """The margherita card in close up, its topping pieces beside its lines."""
    x, y, s = 360, 140, 2.0
    card(k, "margherita", x, y, s, a, dim)
    for i, p in enumerate(toppings):
        if p > 0:
            k.spr(TOPPINGS[i], x - 62, rowy(y, s, i), 0.52 * lerp(0.5, 1.0, back(p)), a * clamp(p * 3), anchor="c")
    for i, (txt, t0) in enumerate(nums):
        cnum(k, txt, x, y, s, i, t0, size=30)


def s06(k):
    fly = eio(k.p(0.2, 0.8))
    with k.cam(*DESK):
        room(k)
        kitchen(k, shelf=ALL3 if fly <= 0 else ("funghi", "loaded"))
        pizza(k, "margherita-personal")
        pizza(k, "funghi")
        pizza(k, "loaded")
        k.who("new-cook", 440, FLOOR, 0.85, lean=-3)
    k.wash(0.86 * fly)
    cues = [k.w(t) for t in TOPPINGS]
    if fly < 1:
        x0, y0 = scr(DESK, SHELF_X["margherita"] - 60, 246 - 102)
        card(k, "margherita", lerp(x0, 360, fly), lerp(y0, 140, fly), lerp(0.75, 2.0, fly), dim=[fly] * 4)
    else:
        big_card(k, [k.p(c, 0.3) for c in cues], [1 - eo(k.p(c, 0.3)) for c in cues])
    k.namecard("THE RECIPE CARD", "one pizza, as numbers", 862, 170, k.w("recipe") - 0.1, k.w("scoops") - 0.1)
    k.partcard("FRIDAY, THE PROBLEM", k.n1 + 0.1, k.T - 0.3)


# ------------------------------------------------------------------ 7: panel 1

def tagline(k, x, y, t0, t1, a=1.0):
    """The menu's half written tagline, shown as the words are read."""
    s1 = "Love the margherita? Try the"
    wd = k.tw(s1, 36)
    p = clamp((k.t - t0) / max(0.1, t1 - t0))
    if p <= 0:
        return
    with k.layer(a):
        k.rect(x - wd / 2 - 70, y - 44, wd + 140, 64, PAPERL, r=12, stroke=INK, sw=3)
        k.c.save()
        k.c.clipRect(skia.Rect.MakeLTRB(x - wd / 2 - 50, y - 60, x - wd / 2 - 50 + (wd + 100) * p, y + 30), True)
        k.text(s1, x - 50, y, 36, INK)
        k.c.restore()
        if p >= 1:
            k.line([(x + wd / 2 - 38, y - 28), (x + wd / 2 + 48, y - 28), (x + wd / 2 + 48, y + 6),
                    (x + wd / 2 - 38, y + 6), (x + wd / 2 - 38, y - 28)], TOM, 3, dash=(8, 6))


def s07(k):
    backdrop(k)
    F = k.w("Friday")
    h0 = F - 2.2
    g = eio(k.p(h0, 0.7))                      # the card steps aside for the Maitre D'
    t_rows = k.w("one")
    dim = [0, 0, 0, 0]
    for i in range(4):                         # one line per topping: each line lights in turn
        q = (k.t - (t_rows + i * 0.3)) / 0.3
        if 0 <= (k.t - t_rows) < 1.2:
            dim[i] = 0.0 if 0 <= q < 1 else 0.75
    c = k.c
    c.save()
    c.translate(lerp(0, 40 - 270 * 0.5, g), lerp(0, 190 - 140 * 0.5, g))
    c.scale(lerp(1, 0.5, g), lerp(1, 0.5, g))
    big_card(k, [1] * 4, dim, [(n, k.w(n)) for n in ("3", "4", "1", "0")])
    c.restore()
    x, mv = walk(k, 1340, 850, h0 + 0.1, 0.9)
    tm = k.w("menu")
    pm = eo(k.p(tm - 0.1, 0.5))
    if k.t > h0:
        k.who("maitre-d", x, 668, 1.1, walk=mv)
    k.namecard("THE MAITRE D'", "wants the job done", 420, 150, h0 + 0.8, F - 0.12)
    k.keyword("FRIDAY", F, tm - 0.2)
    if pm > 0:
        hold = eio(k.p(k.n1 + 0.1, 0.8))
        s = lerp(1.75, 1.95, hold)
        y = 318 + (1 - pm) * 620
        k.spr("menu", 520, y, s, anchor="c")
        tagline(k, 520, 606, k.w("Love"), k.n1 - 0.2)
        if hold > 0:
            gx, gy = 520 - 85 * s + 109 * s, y - 120 * s + 198 * s
            pulse = 1 + 0.1 * math.sin((k.t - k.n1) * 7)
            c.save()
            c.translate(gx, gy)
            c.scale(pulse, pulse)
            k.rect(-21 * s - 8, -10 * s - 8, 42 * s + 16, 20 * s + 16, None, r=10, stroke=TOM, sw=6, a=hold)
            c.restore()


# ------------------------------------------------------------------ 8: bridge B1

CAM8 = (720, 330, 1.5)


def s08(k):
    tm, tf, tl = k.w("margherita"), k.w("funghi"), k.w("Loaded")
    out = eio(k.p(k.n1, 0.8))
    hop = None
    for name, t in (("funghi", tf), ("loaded", tl)):
        if 0 < k.p(t, 0.4) < 1:
            hop = (name, k.p(t, 0.4))
    with k.cam(*CAM8):
        room(k)
        kitchen(k, shelf=ALL3 if out <= 0 else ("funghi",), hop=hop)
        pizza(k, "margherita-personal", bump=math.sin(math.pi * k.p(tm, 0.5)))
        pizza(k, "funghi", drop=k.p(tf, 0.5))
        pizza(k, "loaded", drop=k.p(tl, 0.5))
    for name, key, t in (("THE MARGHERITA", "margherita-personal", tm), ("THE FUNGHI", "funghi", tf),
                         ("THE LOADED", "loaded", tl)):
        x, y = scr(CAM8, PIZZA_X[key], 344)
        k.tag(name, x, y + 96, t, k.n1, size=24)
    k.wash(0.86 * out)
    if out > 0:      # the Head Chef pulls the two cards together
        for name, tx in (("margherita", LX), ("loaded", RX)):
            x0, y0 = scr(CAM8, SHELF_X[name] - 60, 246 - 102)
            card(k, name, lerp(x0, tx, out), lerp(y0, CY, out), lerp(0.75, CS, out))
        dx, mv = slide_in(k, k.n1 + 0.1, "l")
        corner(k, "head-chef", "l", dx=dx, walk_=mv)


# ------------------------------------------------------------------ 9: panel 2

def door_walk(k, t0, D, who, x0, x1, back_=False, cam0=(900, 385, 1.3), cam1=DCAM, held=None, extra=None,
              rank=False, plate=None, face="regular"):
    """A whole door walk: the camera pans between the rooms while `who` goes through."""
    p = eio(clamp((k.t - t0 - D * 0.3) / (D * 0.5)))
    cam = tuple(lerp(a, b, p) for a, b in zip(cam0, cam1))
    (x, base, s, a, mv), kd, dd = crossing(k, t0, D, x0, x1, back_)
    with k.cam(*cam):
        room(k)
        kitchen(k, kdoor=kd, ddoor=dd, rank=rank)
        dining(k, face, plate)
        if extra:
            extra()
        k.who(who, x, base, s, a, walk=mv)
        if held and a > 0:
            held(x, base, s, a)
    return cam


def s09(k):
    t_x, t_add, t54 = k.w("multiply"), k.w("add"), k.w("54")
    tb, tmd, t200, ts = k.w("Bellissimo"), k.w("Maitre"), k.w("200"), k.w("Served")
    mix = k.p(k.n1 + 0.15, 0.4)
    if mix > 0:
        door_walk(k, k.n1 + 0.3, 1.9, "maitre-d", 1000, 1500)
    with k.layer(1 - mix):
        backdrop(k, shelf=("funghi",))
        card(k, "margherita", LX, CY, CS)
        card(k, "loaded", RX, CY, CS)
        times(k, t_x)
        pa = eo(k.p(t_add, 0.6))
        if pa > 0:
            k.line([(1046, rowy(CY, CS, 0) - 14), (1046, rowy(CY, CS, 3) + 30)], SOFT, 4, p=pa)
            k.line([(1034, rowy(CY, CS, 3) + 16), (1046, rowy(CY, CS, 3) + 32), (1058, rowy(CY, CS, 3) + 16)], SOFT, 4,
                   a=clamp(pa * 3 - 2))
            sigma(k, 1066, rowy(CY, CS, 1) - 6, 44, color=SOFT, p=pa)
        k.num("54", MIDX, 492, 100, t54, TOM, kind="head")
        k.keyword("MULTIPLY ACROSS", t_x, t_add - 0.1)
        k.keyword("ADD DOWN", t_add, t54 - 0.1)
        k.keyword("54, THE HIGHEST", k.w("highest"), tb - 0.15)
        corner(k, "head-chef-proud" if k.t > tb - 0.2 else "head-chef", "l")
        dx, mv = slide_in(k, 0.2, "r")
        corner(k, "maitre-d-triumphant" if k.t > ts - 0.15 else "maitre-d", "r", dx=dx, walk_=mv)
        p2 = k.p(t200 - 0.2, 0.35)
        if p2 > 0:
            k.spr("menu-stack", 900, 640 + (1 - back(p2)) * 80, 0.62, clamp(p2 * 3))
            k.num("200", 905, 470, 50, t200, INK, kind="head")
        k.bubble("Bellissimo!", 190, 396, tb - 0.1, tmd - 0.15, tail=0.2)
        k.bubble("Served!", 1040, 392, ts - 0.1, k.n1 + 0.3, tail=0.8)


# ------------------------------------------------------------------ 10: panel 3

def loaded_inset(k, p, a=1.0, dim=(0, 0, 0, 0), card_fly=0.0):
    """The Loaded from above, with its card: what the cook has just carried out."""
    if p <= 0 or a <= 0:
        return
    s = lerp(0.2, 0.56, back(p))
    with k.layer(a * clamp(p * 3)):
        k.rect(8, 96, 336, 560, PAPERL, r=18, stroke=INK, sw=4)
        k.spr("plate", 175, 285, s * 2.55, anchor="c")
        k.spr("pizza-loaded", 175, 285, s, anchor="c")
    if p >= 1:
        x, y = scr(DCAM, 1700, 430)
        card(k, "loaded", lerp(80, x - 60, card_fly), lerp(470, y - 50, card_fly), lerp(0.8, 0.5, card_fly),
             a=max(a, 1.0 if card_fly > 0 else a), dim=dim)


def s10(k):
    out0 = k.n1 + 0.5
    ty, t12, tm, tq, tw_, t54 = k.w("you"), k.w("12"), k.w("mushroom"), k.w("This"), k.w("What"), k.w("54")
    face = "regular" if k.t < tq - 0.15 else "regular-let-down"
    plate_p = k.p(t12 - 0.5, 0.4)
    fly = eio(k.p(k.n1 + 0.05, 0.45))

    def cook_card(x, base, s, a):
        k.spr("recipe-card-loaded", x, base - 150 * s / 0.85, 0.3 * s / 0.85, a, anchor="c")

    if k.t >= out0:
        door_walk(k, out0, 1.5, "new-cook", 1700, 700, back_=True, cam0=DCAM, cam1=(640, 385, 1.3),
                  held=cook_card, plate="pizza-loaded", face=face)
        return
    with k.cam(*DCAM):
        room(k)
        kitchen(k)
        mx, mmv = walk(k, 1500, 2520, 0.0, 1.4)       # the Maitre D' walks on, out of frame
        if mx < 2500:
            k.who("maitre-d", mx, FLOOR, 0.85, walk=mmv)
        dining(k, face, "pizza-loaded" if plate_p > 0 else None, plate_p)
        if k.t > ty - 0.4:
            (x, base, s, a, mv), _, _ = crossing(k, ty - 1.3, 2.4, 1000, 1700)
            k.who("new-cook-carrying" if plate_p <= 0 else "new-cook", x, base, s, a, walk=mv)
    k.namecard("THE REGULAR", "wants the margherita", 380, 150, 0.5, 1.9)
    pin = k.p(t12 - 0.3, 0.45)
    dim = [0.75, 0.75, 0.75, 0] if tm <= k.t < tq else ([0, 0, 0.75, 0] if k.t >= tq else [0] * 4)
    loaded_inset(k, pin, 1 - fly * 0.999 if fly < 1 else 0, dim, fly)
    k.keyword("12 MUSHROOM, NO BASIL", t12, tq - 0.2)
    k.bubble("This is not like the usual.", 800, 168, tq - 0.1, tw_ - 0.15, tail=0.7, maxw=380)
    k.keyword("WHAT DID MUSHROOM ADD?", tw_, k.n1 + 0.3)
    ps = k.p(t54 - 0.25, 0.3)
    if ps > 0 and fly < 1:
        k.spr("pinned-scrap", 1060, 330, 1.5 * lerp(0.6, 1, back(ps)), (1 - fly), anchor="c")
        k.num("54", 1060, 362, 60, t54, TOM, k.n1 + 0.05, kind="head")


# ------------------------------------------------------------------ 11: panel 4

def s11(k):
    backdrop(k, shelf=("funghi",))
    out = eio(k.p(k.n1, 0.8))
    t12, t0a, t0b, t30, t24, t54 = k.w("12"), k.w("0"), k.w("0", 2), k.w("30"), k.w("24"), k.w("54")
    tn, tt, ts = k.w("Nothing"), k.w("Tomato"), k.w("So")
    card(k, "margherita", LX, CY, CS)
    card(k, "loaded", RX + out * 700, CY, CS, dim=[0.7 if tn - 0.2 < k.t < tt and i != 3 else 0 for i in range(4)])
    if out > 0:
        card(k, "margherita", RX + (1 - out) * 700, CY, CS)
    with k.layer(1 - out):
        times(k, -5)
        k.num("12", PRODX, rowy(CY, CS, 3) + 14, 42, t12, INK, align="l")
        k.num("× 0", PRODX + 46, rowy(CY, CS, 3) + 14, 42, t0a, INK, align="l")
        k.num("= 0", PRODX + 108, rowy(CY, CS, 3) + 14, 42, t0b, TOM, align="l")
        product(k, "= 30", 0, t30, color=TOM)
        product(k, "= 24", 1, t24, color=TOM)
        bump = 1 + 0.25 * math.sin(math.pi * k.p(t54, 0.4))
        k.text("54", MIDX, 492, 100, TOM, "head", scale=bump)
    k.keyword("NOTHING: 12 × 0", t0b, tt - 0.1)
    k.keyword("AGAINST ITSELF?", k.w("against"), k.n1 + 0.5)
    lean = -7 * eo(k.p(tn, 0.4)) * (1 - eio(k.p(ts, 0.4)))
    corner(k, "head-chef-curious" if k.t < ts else "head-chef-uneasy", "r", lean=lean, dx=-14 * abs(lean) / 7)
    row = 3 if k.t < tt else (0 if k.t < t24 - 0.2 else 1)
    tap = -10 * abs(math.sin((k.t - tn) * 7)) if tn < k.t < tn + 0.9 else 0
    hand_in(k, "pencil", RX + 120 * CS, rowy(CY, CS, row) + 12 + tap, 0.15, ts - 0.2, s=0.8, rot=78)


# ------------------------------------------------------------------ 12: panel 5

QUOTE5 = "By your score, Chef, the Loaded is more like a margherita than the margherita is."


def fix_door(k, t0):
    """The Maitre D' frozen at the kitchen door, alone in the frame."""
    with k.cam(1040, 400, 1.75):
        room(k)
        kitchen(k)
        p = k.p(t0 - 0.1, 0.3)
        shake = 3 * math.sin((k.t - t0) * 38) * clamp(1 - (k.t - t0 - 0.3) / 0.5) if k.t > t0 + 0.2 else 0
        k.spr("maitre-d-alarmed", lerp(930, 985, eo(p)) + shake, FLOOR, 0.85)


def s12(k):
    t26, tq, tl, tth = k.w("26"), k.w("By"), k.w("Loaded"), k.w("than")
    cut = k.p(k.n1 - 0.05, 0.25)
    if cut > 0:
        fix_door(k, k.n1)
    if cut < 1:
        with k.layer(1 - cut):
            backdrop(k, shelf=("funghi",))
            card(k, "margherita", LX, CY, CS)
            card(k, "margherita", RX, CY, CS)
            times(k, -5)
            k.num("26", 600, 492, 100, t26, TOM, kind="head")
            for i, (txt, wd) in enumerate((("= 9", "9"), ("= 16", "16"), ("= 1", "1"), ("= 0", "0"))):
                product(k, txt, i, k.w(wd), color=TOM)
            k.keyword("ONLY 26", t26, tq - 0.2)
            ps = k.p(tl - 0.2, 0.3)
            if ps > 0:
                k.spr("pinned-scrap", 800, 444, 1.25 * lerp(0.6, 1, back(ps)), clamp(ps * 3), anchor="c")
                k.num("54", 800, 472, 50, tl, INK, kind="head")
            corner(k, "new-cook-speaking" if k.t > tq - 0.15 else "new-cook", "l")
            corner(k, "head-chef-caught-out" if k.t > tth else "head-chef-proud", "r")
            k.bubble(QUOTE5, 196, 474, tq - 0.1, k.n1 + 0.4, size=31, maxw=470, box=(250, 520))
    k.partcard("THE FIX", k.n1 + 1.0, k.T - 0.2, over=True)


# ------------------------------------------------------------------ 13: bridge B2

A14 = (150, 180, 1.15)     # the margherita card's place when cards add
B14 = (460, 180, 1.15)
C14 = (790, 180, 1.15)


def s13(k):
    backdrop(k, shelf=())
    tr, tw_, tt, tl = k.w("right"), k.w("wrong"), k.w("To"), k.w("look")
    mv = eio(k.p(tl, 0.7))
    out = eio(k.p(k.n1, 0.8))
    card(k, "margherita", lerp(LX, A14[0], mv), lerp(CY, A14[1], mv), lerp(CS, A14[2], mv))
    with k.layer(1 - mv):
        card(k, "margherita", RX + mv * 500, CY, CS)
        times(k, -5)
        for i, txt in enumerate(("= 9", "= 16", "= 1", "= 0")):
            product(k, txt, i, -5, color=TOM)
        k.text("26", 600, 492, 100, TOM, "head")
        tick(k, 680, 468, 44, tr)
        k.spr("pinned-scrap", 800 + 60 * eo(k.p(tr, 0.3)), 444, 1.25, anchor="c")
        k.text("54", 800 + 60 * eo(k.p(tr, 0.3)), 472, 50, INK, "head")
    k.keyword("THE SUM IS RIGHT", tr - 0.3, tw_ - 0.25)
    k.keyword("WRONG TEST OF ALIKE", tw_, tt - 0.1)
    k.keyword("WHAT A CARD DOES", tl, k.n1 + 0.2)
    corner(k, "new-cook", "l")
    if out > 0:
        card(k, "funghi", B14[0] + (1 - out) * 900, B14[1], B14[2])
        k.text("+", 443, 322, 70, INK, "head", a=out)


# ------------------------------------------------------------------ 14: panel 6

def s14(k):
    backdrop(k, shelf=())
    tp_ = k.w("prep")
    cues = [k.w(n) for n in ("6", "8", "1", "4")]
    out = eio(k.p(k.n1, 0.8))
    act = [1 if c <= k.t < c + 0.55 else 0 for c in cues]
    dimab = [0.7 if any(act) and not act[i] else 0 for i in range(4)]
    pc = eo(k.p(tp_ - 0.15, 0.45))
    card(k, "margherita", lerp(A14[0], 150, out), lerp(A14[1], 150, out), lerp(A14[2], 1.35, out), dim=dimab)
    with k.layer(1 - out):
        card(k, "funghi", B14[0], B14[1], B14[2], dim=dimab)
        k.text("+", 443, 322, 70, INK, "head")
        if pc > 0:
            k.text("=", 763, 322, 70, INK, "head", a=pc)
            card(k, "prep-list", C14[0], C14[1] + (1 - pc) * 60, C14[2], a=pc,
                 dim=[1 - eo(k.p(c, 0.25)) for c in cues])
            for i, n in enumerate(("6", "8", "1", "4")):
                cnum(k, n, C14[0], C14[1], C14[2], i, cues[i], color=TOM, size=34)
        k.tag("MARGHERITA", A14[0] + 138, 462, k.w("margherita"), None, size=26)
        k.tag("FUNGHI", B14[0] + 138, 462, k.w("funghi"), None, size=26)
        k.tag("PREP LIST", C14[0] + 138, 462, tp_, None, size=26)
    k.keyword("CARDS ADD", k.w("add"), k.w("one") - 0.1)
    k.keyword("LINE BY LINE", k.w("one"), tp_ - 0.1)
    dx, mv = slide_out(k, k.n1, "l", 0.7)
    corner(k, "new-cook", "l", dx=dx, walk_=mv)


# ------------------------------------------------------------------ 15: panel 7

M15 = (150, 150, 1.35)
F15 = (640, 150, 1.35)


def to_table(k, t0):
    """The cook carries the card to the prep table, and the view rises to look down on it."""
    rise = eio(k.p(t0 + 1.2, 0.8))
    x, mv = walk(k, 520, 700, t0 + 0.1, 1.1)
    cam = (lerp(640, 720, rise), lerp(385, 345, rise), lerp(1.3, 3.2, rise))
    with k.cam(*cam):
        room(k)
        kitchen(k, shelf=("funghi", "loaded"))
        k.who("new-cook", x, FLOOR, 0.85, walk=mv)
        k.spr("recipe-card-margherita", x, FLOOR - 158, 0.3, anchor="c")
    if rise > 0:
        with k.layer(rise):
            tabletop(k)
            left_cards(k)
    k.namecard("THE PREP TABLE", "seen from above", 660, 250, t0 + 1.9, t0 + 2.9)


def s15(k):
    tx, td, tf = k.w("x"), k.w("doubles"), k.w("family")
    cues = [k.w("6"), k.w("8"), k.w("2", 2), k.w("0")]
    out0 = k.n1
    mix = k.p(out0 + 0.05, 0.35)
    if mix > 0:
        to_table(k, out0)
    if mix >= 1:
        return
    with k.layer(1 - mix):
        backdrop(k, shelf=())
        card(k, "margherita", *M15)
        pw = clamp((k.t - tx) / 0.7)
        split = eio(k.p(td - 0.2, 0.7))
        cx, cy = M15[0] + 152 * 1.35, M15[1] + 44 * 1.35
        if split > 0:
            x = lerp(M15[0], F15[0], split)
            card(k, "margherita", x, F15[1], 1.35, a=1 - split)
            card(k, "family", x, F15[1], 1.35, a=split)
            for i, n in enumerate(("6", "8", "2", "0")):
                cnum(k, n, F15[0], F15[1], 1.35, i, cues[i], color=TOM, size=30)
            cx = x + 152 * 1.35
        if pw > 0:
            wd = k.tw("x 2", 34)
            k.c.save()
            k.c.clipRect(skia.Rect.MakeLTRB(cx - wd / 2 - 4, cy - 40, cx - wd / 2 + (wd + 8) * pw, cy + 14), True)
            k.text("x 2", cx, cy, 34, SOFT)
            k.c.restore()
        k.tag("MARGHERITA", M15[0] + 162, 462, 0.2, None, size=24)
        k.tag("FAMILY MARGHERITA", F15[0] + 162, 462, max(tf, td + 0.4), None, size=24)
        k.keyword("CARDS SCALE", k.w("scale"), k.w("The") - 0.1)
        k.keyword("EVERY LINE DOUBLES", td, k.n1 + 0.2)
        wd = k.tw("x 2", 34)
        hand_in(k, "pencil", M15[0] + 152 * 1.35 - wd / 2 + (wd + 8) * pw, M15[1] + 44 * 1.35 + 2, tx - 0.6, tx + 1.0)


# ------------------------------------------------------------------ 15a: bridge B5

def s15a(k):
    tabletop(k)
    tf = k.w("first")
    d = eo(k.p(tf, 0.4))
    left_cards(k, dim1=(0, 0, d, d))
    pulse = 0.5 + 0.5 * math.sin((k.t - tf) * 5)
    if d > 0:
        k.rect(LC[0] + 17, LC[1] + 58, 206, 56, None, r=8, stroke=TOM, sw=4, a=d * (0.55 + 0.45 * pulse))
    k.keyword("FIRST TWO LINES", tf, None)
    scoops(k, [k.n1 + 0.2], [])


# ------------------------------------------------------------------ 16: panel 8

def s16(k):
    tabletop(k)
    t3, t4, tc, ta, th, t7 = k.w("3"), k.w("4"), k.w("cross"), k.w("arrow"), k.w("How"), k.w("7")
    tcard = k.w("card's")
    flash = 0.5 + 0.5 * math.sin((k.t - tcard) * 6) if tcard < k.t < tcard + 1.6 else 0
    left_cards(k, dim1=(0, 0, 1, 1))
    k.rect(LC[0] + 17, LC[1] + 58, 206, 56, None, r=8, stroke=TOM, sw=4, a=0.55 + 0.45 * flash)
    scoops(k, [-5, t3 + 0.05, t3 + 0.3], [t4 + 0.05 + j * 0.18 for j in range(4)])
    ctext(k, "3", *tp(1.5, 0.62), 60, t3, align="c")
    ctext(k, "4", *tp(4.45, 1.75), 60, t4, align="c")
    cross(k, 3, 4, tc)
    pa = eio(k.p(ta, 1.0))
    arrow(k, p=pa)
    if 0 < pa < 1:
        x, y = tp(3 * pa, 4 * pa)
        hand(k, "chalk", x, y, 0.8, rot=78)
    k.keyword("3 ALONG, 4 UP", t4, tc - 0.1)
    k.keyword("THE CHALK ARROW", ta, th - 0.2)
    k.keyword("HOW LONG?", th, k.n1 + 0.4)
    right_chef(k, "head-chef-proud" if k.t > t7 - 0.2 else "head-chef", t_in=th - 0.6)
    k.bubble("7!", 1060, 384, t7 - 0.05, k.n1 + 0.35, tail=0.7, size=50)
    q = k.p(k.n1 + 0.3, 0.3)
    if q > 0:
        x, y = tp(0.75, 2.75)
        pulse = 1 + 0.12 * math.sin((k.t - k.n1) * 6)
        ctext(k, "?", x, y + 20, 80 * pulse, k.n1 + 0.3, align="c")


# ------------------------------------------------------------------ 17: panel 9

def triangle(k, t0, t1, a=1.0):
    k.line([tp(0, 0), tp(3, 0), tp(3, 4)], CHALK, 3.5, a=a * 0.9, p=eo(k.p(t0, 0.7)), dash=None)
    q = k.p(t1, 0.25)
    if q > 0:
        x, y = tp(3, 0)
        k.line([(x - 16, y), (x - 16, y - 16), (x, y - 16)], CHALK, 3.5, a=a * q)


def s17(k):
    tabletop(k)
    tn, t5, ttri, tra = k.w("No"), k.w("5"), k.w("triangle"), k.w("right")
    t9, t16, t25, troot, t5b, tlen = k.w("9"), k.w("16"), k.w("25"), k.w("root"), k.w("5", 2), k.w("length")
    tw_, tb, t26 = k.w("whole"), k.w("basil"), k.w("26")
    out = eio(k.p(k.n1, 0.8))
    d3 = 1 - eo(k.p(tb, 0.3))
    d4 = 1 - eo(k.p(tw_, 0.3))
    left_cards(k, second="family" if out > 0 else None, dim1=(0, 0, d3, d4), p2=out)
    two = 1 - eo(k.p(tw_, 0.3))
    k.rect(LC[0] + 17, LC[1] + 58, 206, 56, None, r=8, stroke=TOM, sw=4, a=0.55 * two)
    k.num("whole card: √26", LC[0] + 120, LC[1] + 226, 32, t26, TOM)
    scoops(k, [-5] * 3, [-5] * 4)
    ctext(k, "3", *tp(1.5, 0.62), 60, -5, align="c")
    ctext(k, "4", *tp(4.45, 1.75), 60, -5, align="c")
    triangle(k, ttri, tra)
    cross(k, 3, 4, -5)
    arrow(k)
    x, y = tp(0.75, 2.75)
    ctext(k, "?", x, y + 20, 80, -5, t5 - 0.05, align="c")
    bump = 1 + 0.3 * math.sin(math.pi * k.p(tlen, 0.5))
    if k.t >= t5:
        a = k.p(t5, 0.2)
        k.text("5", x + 2, y + 22, 80 * bump, "#6B5234", a=a * 0.7)
        k.text("5", x, y + 20, 80 * bump, CHALK, a=a)
    sx, sy = tp(4.9, 6.2)
    ctext(k, "9", sx, sy, 50, t9)
    ctext(k, "+ 16", sx + 36, sy, 50, t16)
    ctext(k, "= 25", sx + 136, sy, 50, t25)
    ctext(k, "√25", sx, sy + 64, 50, troot)
    ctext(k, "= 5", sx + 86, sy + 64, 50, t5b)
    k.keyword("NO: 5", t5, ttri - 0.1)
    k.keyword("A RIGHT ANGLE", tra - 0.2, t9 - 0.1)
    k.keyword("THE ARROW'S LENGTH", tlen - 0.2, tw_ - 0.2)
    k.keyword("THE WHOLE CARD", tw_, k.n1 + 0.2)
    right_chef(k, "head-chef-caught-out" if tn - 0.1 < k.t < ttri else "head-chef-curious")


# ------------------------------------------------------------------ 18: panel 10

def guides(k, a_, b, t0, a=1.0):
    k.line([tp(a_, 0), tp(a_, b)], CHALK, 2.5, a=0.7 * a, p=eo(k.p(t0, 0.5)))
    k.line([tp(0, b), tp(a_, b)], CHALK, 2.5, a=0.7 * a, p=eo(k.p(t0 + 0.3, 0.5)))


def two_arrows(k, p_red=1.0, rot=0.0, red_a=1.0, green=1.0):
    """The margherita's arrow as the fixed one (basil), the x 2 arrow under it (tomato)."""
    arrow(k, p=p_red, mul=2.0, fat=1.5, rot=rot, a=red_a)
    arrow(k, tint=BASIL, a=green)
    if green < 1:
        arrow(k, a=1 - green)


def s18(k):
    tabletop(k)
    t6, t8, ta, ttw, tdp, t25, t50 = k.w("6"), k.w("8"), k.w("arrow"), k.w("twice"), k.w("dot"), k.w("25"), k.w("50")
    left_cards(k, second="family")
    old = 1 - eo(k.p(0.2, 0.6))
    if old > 0:
        with k.layer(old):
            scoops(k, [-5] * 3, [-5] * 4)
            triangle(k, -5, -5)
            ctext(k, "3", *tp(1.5, 0.62), 60, -5, align="c")
            ctext(k, "4", *tp(4.45, 1.75), 60, -5, align="c")
            x, y = tp(0.75, 2.75)
            ctext(k, "5", x, y + 20, 80, -5, align="c")
            sx, sy = tp(4.9, 6.2)
            ctext(k, "9 + 16 = 25", sx, sy, 50, -5)
            ctext(k, "√25 = 5", sx, sy + 64, 50, -5)
    guides(k, 6, 8, t6)
    ctext(k, "6", *tp(6.35, 0.3), 60, t6, align="c")
    ctext(k, "8", *tp(0.35, 7.2), 60, t8, align="c")
    two_arrows(k, eio(k.p(ta, 1.0)), green=eo(k.p(0.3, 0.6)))
    cross(k, 3, 4, -5)
    cross(k, 6, 8, t8 + 0.3)
    k.keyword("6 ALONG, 8 UP", t8, ta - 0.1)
    k.keyword("TWICE AS LONG", ttw, k.w("Same") - 0.1)
    k.keyword("SAME PIZZA", k.w("Same"), tdp - 0.4)
    k.keyword("THE DOT PRODUCT", tdp - 0.2, None)
    right_chef(k, "head-chef-uneasy" if k.t > t50 else "head-chef-curious")
    k.num("25", 1085, 170, 84, t25, INK, kind="head")
    k.line([(1085, 190), (1085, 236)], SOFT, 5, p=eo(k.p(t50 - 0.3, 0.3)))
    k.line([(1071, 222), (1085, 238), (1099, 222)], SOFT, 5, a=k.p(t50 - 0.1, 0.2))
    hold = k.n1 + 0.2
    if k.t < hold:
        k.num("50", 1085, 322, 96, t50, TOM, kind="head")
    else:
        pulse = 1 + 0.07 * math.sin((k.t - hold) * 7)
        k.text("50?!", 1085, 322, 88, TOM, "head", scale=pulse)


# ------------------------------------------------------------------ 19: bridge B3

def table18(k, rot=0.0):
    """The table as panel 10 leaves it: both arrows, both crosses, both cards."""
    tabletop(k)
    left_cards(k, second="family")
    two_arrows(k, rot=rot)
    cross(k, 3, 4, -5)
    if not rot:
        cross(k, 6, 8, -5)
    else:
        r = math.radians(rot)
        x, y = 6 * TU, -8 * TU
        k.spr("chalk-cross", T0[0] + x * math.cos(r) - y * math.sin(r), T0[1] + x * math.sin(r) + y * math.cos(r),
              0.95, anchor="c")


def s19(k):
    table18(k)
    tl, tb = k.w("longest"), k.w("Big")
    off, mv = slide_out(k, 0.0, "r")
    if off < 259:
        k.who("head-chef-uneasy", 1085 + off, 662, 0.62, walk=mv)
        k.text("50?!", 1085 + off, 322, 88, TOM, "head")
    pd = k.p(0.35, 0.5)
    if pd > 0:
        k.spr("pizza-loaded", 1066, 196 - (1 - back(pd)) * 380, 0.4, anchor="c")
        lit = eo(k.p(tl, 0.3))
        mdim = 0.75 * (1 - lit) + 0.75 * eo(k.p(tb, 0.3))
        card(k, "loaded", 952 + (1 - eo(pd)) * 300, 336, 0.95, dim=[0.75 * (1 - lit), 0.75 * (1 - lit), 0.75, mdim])
    k.keyword("LONGEST BY FAR", tl, tb - 0.15)
    k.keyword("BIG LINES WON IT", tb, k.n1 + 0.3)
    hand_in(k, "pencil", 760, 560, k.n1 + 0.1, None, s=0.8, rot=78)


# ------------------------------------------------------------------ 20: panel 11

def fraction(k, cx, y, t_top, t_bar, t_bot, size=36):
    """The divide, chalked on the table: the dot product over both lengths."""
    ctext(k, "dot product", cx, y, size, t_top, None, CHALK, "c")
    k.line([(cx - 110, y + 14), (cx + 110, y + 14)], CHALK, 4, p=eo(k.p(t_bar, 0.4)))
    ctext(k, "length × length", cx, y + 14 + size, size, t_bot, None, CHALK, "c")


def s20(k):
    tt, tdv, tdp, tb, tc = k.w("take"), k.w("divide"), k.w("dot"), k.w("both"), k.w("cosine")
    t1, tls, tw_ = k.w("1"), k.w("less"), k.w("Which")
    rot = 20 * eio(k.p(tls, 0.9))
    table18(k, rot)
    off = eio(k.p(0.0, 0.5))
    if off < 1:
        k.spr("pizza-loaded", 1066 + off * 420, 196, 0.4, anchor="c")
        card(k, "loaded", 952 + off * 420, 336, 0.95, dim=[0, 0, 0.75, 0.75])
    fx, fy = tp(7.4, 2.6)
    fraction(k, fx, fy, tdp, tdv, tb)
    ctext(k, "= the cosine", fx, fy + 106, 40, tc, None, CHALK, "c")
    hp = k.p(tdv - 0.3, 0.4) * (1 - k.p(tc + 0.8, 0.4))
    wob = 6 * math.sin(k.t * 9)
    if k.t < tdv - 0.3:
        hand_in(k, "pencil", 760, 560, -5, None, s=0.8, rot=78)
    elif hp > 0:
        q = eo(k.p(tdv - 0.3, 0.4))
        hand(k, "pencil", lerp(760, fx + 60 + wob, q), lerp(560, fy + 122, q) + 420 * eio(k.p(tc + 0.8, 0.4)), 0.8, rot=78)
    k.keyword("TAKE THE SIZE OUT", tt, tdv - 0.1)
    k.keyword("THE COSINE", tc, k.w("On") - 0.1)
    k.keyword("WHICH CARD WINS NOW?", tw_, None)
    right_chef(k, "head-chef-determined", t_in=tt - 0.4, t_out=k.n1 + 0.1)
    if k.t < k.n1 + 0.1:
        k.num("cosine", 1085, 150, 44, t1 - 0.5, INK, kind="head")
        k.num("1", 1085, 250, 110, t1, BASIL, tls, kind="head")
        k.num("less", 1085, 240, 70, tls + 0.1, TOM, kind="head")


# ------------------------------------------------------------------ 21, 22: panel 12

RK = (274, 120, 1.45)
RKY = [26, 122, 218]


def rank_wall(k, right=(1, 1, 1), threads=1.0, vals=()):
    x, y, s = RK
    k.spr("rankings", x, y, s, anchor="tl", clip=(0, 0, 141, 320))
    for i, a in enumerate(right):
        if a > 0:
            k.spr("rankings", x + (1 - eo(a)) * 60, y, s, clamp(a * 2), anchor="tl", clip=(300, RKY[i] - 10, 450, RKY[i] + 84))
    k.spr("rankings", x, y, s, threads, anchor="tl", clip=(141, 0, 300, 320))
    k.tag("DOT PRODUCT", x + 79 * s, y - 14, -5, None, size=24)
    k.tag("COSINE", x + 371 * s, y - 14, -5, None, size=24)
    k.text("54", x + 4, y + (RKY[0] + 50) * s, 50, TOM, "head", "r")
    for i, (txt, t0) in enumerate(vals):
        k.num(txt, x + 440 * s, y + (RKY[i] + 48) * s, 40, t0, TOM if i == 2 else INK, align="l", kind="head")


def s21(k):
    tf, t1, tfu, t766, tl, t633, tlast = (k.w("family"), k.w("1"), k.w("funghi"), k.w("0.766"), k.w("Loaded"),
                                         k.w("0.633"), k.w("last"))
    tsame, tmenu, ttry = k.w("same"), k.w("menu"), k.w("Try")
    out0 = k.n1 + 0.1
    mix = k.p(out0, 0.3)

    if mix > 0:
        door_walk(k, out0 + 0.1, 1.8, "new-cook-carrying", 760, 1560, rank=True)
    if mix >= 1:
        return
    with k.layer(1 - mix):
        backdrop(k, shelf=())
        rank_wall(k, (k.p(tf - 0.2, 0.4), k.p(tfu - 0.2, 0.4), k.p(tl - 0.2, 0.4)), eo(k.p(tlast - 0.1, 0.7)),
                  (("1", t1), ("0.766", t766), ("0.633", t633)))
        k.keyword("THE LOADED: LAST", tlast, k.w("The", 4) - 0.2)
        k.keyword("THE SAME PIZZA", tsame - 0.3, tmenu - 0.4)
        k.keyword("TRY THE FUNGHI", ttry, None)
        corner(k, "new-cook", "l")
        dx, mv = slide_in(k, tmenu - 0.9, "r", 0.7)
        if k.t > tmenu - 0.9:
            corner(k, "maitre-d-triumphant" if k.t > ttry - 0.1 else "maitre-d", "r", dx=dx, walk_=mv)


def s22(k):
    tn = k.w("Nearly")
    A = k.n1 + 2.0
    face = "regular-pleased" if k.t > tn - 0.2 else "regular"
    set_p = k.p(0.55, 0.4)

    def funghi_card(x, base, s, a):
        if k.t > A + 2.05:
            k.spr("recipe-card-funghi", x, base - 158 * s / 0.85, 0.3 * s / 0.85, a, anchor="c")

    if k.t >= A:
        x1 = 420
        cam = door_walk(k, A, 1.9, "new-cook", 1700, x1, back_=True, cam0=DCAM, cam1=(640, 385, 1.3),
                        held=funghi_card, rank=True, plate="pizza-funghi", face=face)
        if k.t > A + 1.9:      # the card comes off the rankings, then on to the prep table
            x, mv = walk(k, x1, 640, A + 2.3, 0.7)
            with k.cam(*cam):
                room(k)
                kitchen(k, rank=True)
                k.who("new-cook", x, FLOOR, 0.85, walk=mv)
                fly = eo(k.p(A + 1.9, 0.3))
                k.spr("recipe-card-funghi", lerp(400, x, fly), lerp(350, FLOOR - 158, fly), lerp(0.12, 0.3, fly), anchor="c")
        k.partcard("ONE LOOSE END", A + 0.3, A + 2.8, over=True)
        return
    with k.cam(*DCAM):
        room(k)
        kitchen(k)
        dining(k, face, "pizza-funghi" if set_p > 0 else None, set_p)
        x, mv = walk(k, 1560, 1700, 0.0, 0.5)
        k.who("new-cook-carrying" if set_p <= 0 else "new-cook", x, FLOOR, 0.85, walk=mv)
    k.bubble("Nearly the usual.", 800, 168, tn - 0.1, k.n1 + 1.5, tail=0.7, maxw=380)


# ------------------------------------------------------------------ 23: panel 13

def table23(k, red=1.0, rings=(0, 0), d2=(0, 0, 0, 0), d1=(0, 0, 0, 0)):
    tabletop(k)
    left_cards(k, second="funghi", dim1=d1, dim2=d2)
    for j, p in enumerate(rings):
        if p > 0:
            y = LC[1 + j] + 86
            k.spr("chalk-ring", LC[0] + 120, y, 0.98, anchor="c", clip=(0, 0, 240 * p, 84))
    arrow(k, tint=BASIL)
    arrow(k, p=red)
    cross(k, 3, 4, -5)


def s23(k):
    t3, t4, ta, te, ty, tc, t766 = k.w("3"), k.w("4"), k.w("arrow"), k.w("exactly"), k.w("yet"), k.w("cosine"), k.w("0.766")
    to, tw_, th = k.w("only"), k.w("We"), k.w("hundreds")
    pr = eio(k.p(ta, 0.9))
    table23(k, pr, (eo(k.p(to, 0.5)), eo(k.p(to + 0.45, 0.5))))
    if 0 < pr < 1:
        x, y = tp(3 * pr, 4 * pr)
        hand(k, "chalk", x, y, 0.8, rot=78)
    k.num("3", LC[0] + 244, LC[2] + ROW[0] + 10, 30, t3, TOM, align="l")
    k.num("4", LC[0] + 244, LC[2] + ROW[1] + 10, 30, t4, TOM, align="l")
    k.keyword("ONE ARROW, TWO CARDS", te, ty - 0.1)
    ps = k.p(tc - 0.3, 0.3)
    if ps > 0:
        k.spr("pinned-scrap", 1085, 200, 1.5 * lerp(0.6, 1, back(ps)), clamp(ps * 3), anchor="c")
        k.tag("WHOLE CARDS", 1085, 110, tc - 0.2, None, size=22)
        k.num("0.766", 1085, 232, 44, t766, TOM, kind="head")
    k.keyword("ONLY TWO LINES", to, tw_ - 0.1)
    k.keyword("THOUSANDS OF LINES", th, k.n1 + 0.3)
    right_chef(k, "head-chef-puzzled" if k.t > ty else "head-chef-curious", t_in=0.2)
    hand_in(k, "chalk", 640, 560, k.n1 + 0.1, None, s=0.8, rot=78)


# ------------------------------------------------------------------ 24, 25: panels 14, 15

def corner_shot(k, z, arc=1.0, mark=0.0, red=0.0, second=0.0, mark2=0.0, with_hand=None):
    """The table's corner in close up: the arc one step out, the marks on it."""
    cam = (lerp(600, ZCAM[0], z), lerp(337.5, ZCAM[1], z), lerp(1.0, ZCAM[2], z))
    with k.cam(*cam):
        tabletop(k)
        with k.layer(1 - z):
            left_cards(k, second="funghi")
            k.spr("chalk-ring", LC[0] + 120, LC[1] + 86, 0.98, anchor="c")
            k.spr("chalk-ring", LC[0] + 120, LC[2] + 86, 0.98, anchor="c")
        if red > 0:
            arrow(k, p=red, mul=2.0, fat=1.5)
        arrow(k, tint=BASIL)
        if second > 0:
            arrow(k, p=second, tint=OLIVE, transpose=True)
        cross(k, 3, 4, -5)
        if arc > 0:
            c = k.c
            c.save()
            path = skia.Path()
            path.moveTo(*T0)
            path.arcTo(skia.Rect.MakeLTRB(T0[0] - 2 * TU, T0[1] - 2 * TU, T0[0] + 2 * TU, T0[1] + 2 * TU), 0, -90.5 * arc - 3, False)
            path.close()
            c.clipPath(path, True)
            k.spr("chalk-arc", T0[0], T0[1], TS, anchor=(10, 88))
            c.restore()
        for (a_, b), m in (((0.6, 0.8), mark), ((0.8, 0.6), mark2)):
            if m > 0:
                x, y = tp(a_, b)
                k.spr("chalk-mark", x, y, 0.6 * lerp(2.2, 1.0, back(m)), clamp(m * 3), anchor="c")
        if with_hand:
            hand(k, "chalk", with_hand[0], with_hand[1], 0.26, rot=78)
    return cam


def s24(k):
    tarc, tcr, t06, t08 = k.w("arc"), k.w("cross"), k.w("0.6"), k.w("0.8")
    tbo, tsz, tfi, tdir = k.w("Both"), k.w("size"), k.w("first"), k.w("direction")
    z = eio(k.p(0.1, 0.9))
    pa = eio(k.p(tarc - 0.2, 1.0))
    hd = None
    if 0 < pa < 1:
        ang = math.radians(90 * pa)
        hd = tp(math.cos(ang), math.sin(ang))
    cam = corner_shot(k, z, pa, k.p(tcr + 0.3, 0.3), eio(k.p(tbo, 0.9)), with_hand=hd if (hd and z >= 1) else None)
    if z < 1:
        hand(k, "chalk", 640, 560, 0.8, a=1 - z, rot=78)
    mx, my = scr(cam, *tp(0.6, 0.8))
    for txt, dx, t0 in (("(3, 4)", 70, k.w("4")), ("÷ 5", 196, k.w("5"))):
        a = k.span(t0, t06 - 0.1, 0.2)
        k.text(txt, mx + dx + 2, my + 26, 60, "#6B5234", align="l", a=a * 0.7)
        k.text(txt, mx + dx, my + 24, 60, CHALK, align="l", a=a)
    for txt, dx, t0 in (("0.6,", 70, t06), ("0.8", 176, t08)):
        a = k.p(t0, 0.2)
        if a > 0:
            k.text(txt, mx + dx + 2, my + 28, 72, "#6B5234", align="l", a=a * 0.7)
            k.text(txt, mx + dx, my + 26, 72, CHALK, align="l", a=a)
    k.keyword("ONE STEP OUT", tarc, tcr - 0.4)
    k.keyword("BOTH MARGHERITAS", tbo, tsz - 0.15)
    k.keyword("SIZE GONE", tsz, tfi - 0.1)
    k.keyword("DIRECTION KEPT", tdir - 0.3, k.n1 + 0.1)
    k.partcard("THE MATHS NAMES", k.n1 + 0.1, k.T - 0.3)


def ledger_shot(k, p, x=None, risers=0.0, query=None, outline=0.0):
    """The Pantry Ledger sliding in from the right over the washed kitchen."""
    backdrop(k, shelf=())
    lx = x if x is not None else lerp(1700, 600, eo(p))
    for rx in (555, 900):
        if risers > 0:
            top = lerp(352, 176, eo(risers))
            k.spr("ledger-card", lx - 800 + rx, top, 0.7, anchor="tl")
            if outline > 0:
                k.rect(lx - 800 + rx + 4, top + 4, 146, 168, None, r=10, stroke=TOM, sw=6, a=outline)
    k.spr("pantry-ledger", lx, 560, 1.4)


def s25(k):
    tv, te, tu, t2 = k.w("vector"), k.w("entry"), k.w("unit"), k.w("Two")
    h0 = t2 - 2.15
    out0 = k.n1
    mix = k.p(out0, 0.35)
    if mix > 0:
        ledger_shot(k, k.p(out0 + 0.1, 1.0))
    if mix < 1:
        with k.layer(1 - mix):
            p2 = eio(k.p(h0 + 1.0, 0.8))
            cam = corner_shot(k, 1.0, 1.0, 1.0, 1.0, p2, k.p(h0 + 0.8, 0.3))
            k.rect(8, 96, 272, 232, PAPER, r=14, a=0.85)
            card(k, "margherita", 24, 110, 1.0, dim=(0.75, 0, 0.75, 0.75) if te <= k.t < tu - 0.1 else (0, 0, 0, 0))
            pc = eo(k.p(h0 + 0.1, 0.6))
            if pc > 0:
                k.rect(8 - (1 - pc) * 320, 336, 272, 232, PAPER, r=14, a=0.85)
                card(k, "second", 24 - (1 - pc) * 320, 350, 1.0, dim=(0, 0, 1, 1))
            mx, my = scr(cam, *tp(0.6, 0.8))
            k.tag("VECTOR", 150, 100, tv, None, size=30, color=TOM)
            k.tag("ENTRY", 268, 110 + ROW[1] + 12, te, None, size=26, color=TOM, align="l")
            k.tag("UNIT VECTOR", mx + 60, my - 40, tu, t2 - 0.1, size=30, color=TOM, align="l")
            if k.t > t2:
                m2x, m2y = scr(cam, *tp(0.8, 0.6))
                pulse = 0.5 + 0.5 * math.sin((k.t - t2) * 6)
                for x, y in ((mx, my), (m2x, m2y)):
                    k.rect(x - 26, y - 26, 52, 52, None, r=26, stroke=CHALK, sw=4, a=0.4 + 0.6 * pulse)
            k.keyword("MATHS NAMES", k.w("maths"), tv - 0.2)
            k.keyword("ALREADY THEIR COSINE", k.w("already") - 0.2, out0 + 0.1)
    k.partcard("WHY AI CARES", out0 + 0.1, out0 + 1.5, over=True)
    k.namecard("THE PANTRY LEDGER", "files every card", 420, 60, out0 + 1.55, k.T - 0.05)


# ------------------------------------------------------------------ 26: panel 16

STRIP = (130, 130, 940, 240)


def strip(k, p):
    x, y, w, h = STRIP
    k.rect(x - (1 - eo(p)) * 1300, y, w, h, PAPERL, r=18, stroke=INK, sw=4)


def s26(k):
    tv, te, tsim, tpt, tnl, tto, tnr, tfi = (k.w("vector"), k.w("embedding"), k.w("similar"), k.w("point"), k.w("nearly"),
                                           k.w("To"), k.w("nearest"), k.w("files"))
    out = eio(k.p(k.n1, 0.8))
    lx = lerp(600, 800, eio(k.p(0.1, 0.6))) + out * 1100
    rise = k.p(tnr, 0.6)
    ledger_shot(k, 1, lx, rise, outline=k.p(tnr + 0.5, 0.3))
    k.tag("NEAREST", lx - 20, 160, tnr + 0.6, k.n1, size=28, color=TOM)
    pq = k.p(tv - 0.2, 0.4)
    if pq > 0:
        hx = lerp(80, 300, eio(k.p(tto, 0.7))) - out * 900
        k.spr("ledger-card", hx, 200 + (1 - back(pq)) * 80, 1.0, clamp(pq * 3), anchor="tl")
        k.tag("EMBEDDING", hx + 110, 190, te, k.n1, size=28, color=TOM)
    a2 = 1 - k.p(tto - 0.2, 0.3)
    if a2 > 0:
        o = (360, 520)
        arrow(k, p=eio(k.p(tsim, 0.6)), a=a2, origin=o, unit=44)
        arrow(k, p=eio(k.p(tpt, 0.6)), a=a2, origin=o, unit=44, rot=9, tint=OLIVE)
    k.keyword("NEARLY THE SAME WAY", tnl - 0.2, tto - 0.2)
    k.keyword("FILED BY COSINE", tfi, k.n1)
    if out > 0:
        strip(k, out)


# ------------------------------------------------------------------ 27: panel 17

def s27(k):
    backdrop(k, shelf=())
    tc, td, to, tb, td2, tsum, tsig, tpy, t633 = (k.w("cosine"), k.w("dot"), k.w("over"), k.w("both"), k.w("dot", 2),
                                                k.w("sums"), k.w("sigma"), k.w("Python"), k.w("0.633"))
    A = k.n1
    strip(k, 1)
    k.num("cosine  =", 330, 268, 60, tc, INK)
    k.num("dot product", 700, 222, 52, td, INK)
    k.line([(520, 244), (880, 244)], INK, 5, p=eo(k.p(to, 0.4)))
    k.num("length × length", 700, 306, 52, tb, INK)
    sigma(k, 900, 184, 44, color=TOM, sw=5, p=eo(k.p(td2, 0.4)))
    sigma(k, 900, 270, 44, color=TOM, sw=5, p=eo(k.p(tsum, 0.4)))
    k.keyword("ONE LINE", k.w("one"), tc - 0.2)
    k.keyword("SIGMA: ADD UP", tsig, tpy - 0.2)
    pp = eo(k.p(tpy - 0.1, 0.4))
    if pp > 0:
        code = "cosine(margherita, loaded)"
        f = skia.Font(skia.Typeface("Menlo"), 30)
        wd = f.measureText(code + "   # about 0.633")
        x0 = 600 - wd / 2
        k.rect(x0 - 26, 500 + (1 - pp) * 30, wd + 52, 62, "#34393B", r=12, a=pp)
        k.c.drawString(code, x0, 541, f, skia.Paint(AntiAlias=True, Color=col(WHITE, int(255 * pp))))
        a = k.p(t633, 0.2)
        k.c.drawString("# about 0.633", x0 + f.measureText(code + "   "), 541, f,
                       skia.Paint(AntiAlias=True, Color=col(CHEESE, int(255 * a))))
    wave = k.p(A + 0.1, 0.7)
    lean = 5 * math.sin(wave * math.pi * 2) if 0 < wave < 1 else 0
    chef = "head-chef-curious" if wave > 0 else ("head-chef-impressed" if k.t > t633 else "head-chef")
    corner(k, "new-cook", "l")
    corner(k, chef, "r", lean=lean)
    k.bubble("Bellissimo!", 1040, 452, t633 + 0.7, A + 0.05, box=(800, 392))
    k.partcard("OUT OF THE KITCHEN", A + 0.8, k.T - 0.3)


# ------------------------------------------------------------------ 28: panel 18

O28, U28 = (950, 345), 32


def s28(k):
    tout, tnev, tmod, tra, t0, top, tmin, tfor = (k.w("Out"), k.w("never"), k.w("model's"), k.w("right"), k.w("0"),
                                                 k.w("opposite"), k.w("minus"), k.w("forgets"))
    k.wash(1.0, PAPER)
    k.spr("chalk-outline-dashed", 30, 150, 0.85, anchor="tl")
    mt = (60, 215, 0.36)
    k.spr("prep-table-top", mt[0], mt[1], mt[2], anchor="tl")
    o = (mt[0] + 30 * mt[2], mt[1] + 600 * mt[2])
    arrow(k, origin=o, unit=64 * mt[2])
    k.who("head-chef", 452, 492, 0.42)
    x, mv = walk(k, 345, 660, tout, 1.3)
    k.who("new-cook", x, lerp(492, 540, eio(k.p(tout, 1.3))), lerp(0.5, 0.62, eio(k.p(tout, 1.3))), walk=mv)
    k.tag("THE KITCHEN", 285, 142, 0.2, None, size=24)
    pa = eo(k.p(tmod - 0.2, 0.7))
    ox, oy = O28
    k.line([(ox - 170 * pa, oy), (ox + 190 * pa, oy)], INK, 3.5, a=clamp(pa * 4))
    k.line([(ox, oy + 180 * pa), (ox, oy - 180 * pa)], INK, 3.5, a=clamp(pa * 4))
    if pa >= 1:
        k.line([(ox + 178, oy - 9), (ox + 190, oy), (ox + 178, oy + 9)], INK, 3.5)
        k.line([(ox - 9, oy - 168), (ox, oy - 180), (ox + 9, oy - 168)], INK, 3.5)
        k.text("0", ox - 16, oy + 28, 28, SOFT)
    arrow(k, p=eio(k.p(tmod + 0.5, 0.7)), origin=O28, unit=U28)
    arrow(k, p=eio(k.p(tra, 0.7)), origin=O28, unit=U28, rot=90, tint=BASIL)
    q = k.p(tra + 0.5, 0.25)
    if q > 0:
        k.line([(ox + 11, oy - 14), (ox + 25, oy - 3), (ox + 14, oy + 11)], INK, 3, a=q)
    arrow(k, p=eio(k.p(top, 0.7)), origin=O28, unit=U28, rot=180, tint=OLIVE)
    k.num("cosine 0", ox + 96, oy + 176, 36, t0, BASIL, kind="head")
    k.num("cosine -1", ox - 112, oy + 176, 36, tmin, OLIVE, kind="head")
    k.keyword("NO SCOOPS BELOW ZERO", tnev - 0.2, tmod - 0.3)
    k.keyword("A MODEL'S VECTORS DO", tmod - 0.1, k.w("A", 2) - 0.2)
    k.keyword("FORGETS SIZE", tfor, None)
    k.wash(eio(k.p(k.T - 0.8, 0.8)))


# ------------------------------------------------------------------ 29: recap

def tile(k, i, t0, t1, cap, sub, pic):
    a = k.p(t0, 0.35)
    if a <= 0:
        return
    dimmed = 0.55 * k.p(t1, 0.4) if t1 is not None else 0
    x, y, w, h = 60 + i * 370, 140, 340, 470
    dy = (1 - eo(a)) * 40
    with k.layer(a):
        k.c.save()
        k.c.translate(0, dy)
        k.rect(x, y, w, h, PAPERL, r=20, stroke=INK, sw=4)
        k.rect(x + 18, y + 18, 56, 56, TOM, r=28, stroke=INK, sw=3)
        k.text(str(i + 1), x + 46, y + 62, 40, WHITE, "head")
        pic(x + w / 2, y + 205)
        k.text(cap, x + w / 2, y + 392, 34, INK, "head")
        k.text(sub, x + w / 2, y + 436, 28, SOFT, "hand")
        k.rect(x, y, w, h, PAPERL, r=20, a=dimmed)
        k.c.restore()


def mini_table(k, cx, cy, extra):
    s = 0.36
    x, y = cx - 370 * s, cy - 325 * s
    k.spr("prep-table-top", x, y, s, anchor="tl")
    o = (x + 30 * s, y + 600 * s)
    extra(o, 64 * s)


def s29(k):
    backdrop(k, shelf=())
    t1, tl, t2, t3 = k.w("A"), k.w("Its"), k.w("Used"), k.w("Cosine")
    out = eio(k.p(k.n1, 0.8))
    k.keyword("THREE THINGS TO REMEMBER", k.w("Three"), k.n1)
    sw = eio(k.p(tl - 0.1, 0.5))

    def pic1(cx, cy):
        k.spr("recipe-card-margherita", cx, cy, 1.15, 1 - sw, anchor="c")
        if sw > 0:
            with k.layer(sw):
                mini_table(k, cx, cy + 10, lambda o, u: arrow(k, p=eio(k.p(tl + 0.2, 0.7)), origin=o, unit=u))

    def pic2(cx, cy):
        k.spr("pizza-loaded", cx, cy, 0.46, anchor="c")

    def pic3(cx, cy):
        def ex(o, u):
            arrow(k, mul=2.0, fat=1.5, origin=o, unit=u)
            arrow(k, tint=BASIL, origin=o, unit=u)
            k.spr("chalk-arc", o[0], o[1], u / 64 * 1.0, anchor=(10, 88))
        mini_table(k, cx, cy + 10, ex)

    with k.layer(1 - out):
        sub1 = "numbers in a fixed order" if k.t < tl else "its length: square, add, root"
        tile(k, 0, t1 - 0.2, t2 - 0.2, "A VECTOR", sub1, pic1)
        tile(k, 1, t2 - 0.2, t3 - 0.2, "THE DOT PRODUCT", "mixes length in", pic2)
        tile(k, 2, t3 - 0.2, None, "COSINE SIMILARITY", "divides the lengths out", pic3)
    coming(k, eo(k.p(k.n1 + 0.3, 0.45)))


# ------------------------------------------------------------------ 30: coming up

def coming(k, p):
    """The label COMING UP IN EPISODE 2, the spec's own wording for the tease."""
    if p <= 0:
        return
    s = "COMING UP IN EPISODE 2"
    wd = k.tw(s, 50, "head")
    y = 28 - (1 - p) * 120
    k.rect(600 - wd / 2 - 40, y, wd + 80, 84, TOM, r=18, stroke=INK, sw=4)
    k.text(s, 600, y + 60, 50, WHITE, "head")


def end_card(k, a):
    if a <= 0:
        return
    with k.layer(a):
        k.rect(-20, -20, 1240, 715, PAPER)
        k.rect(40, 40, 1120, 595, None, r=26, stroke=INK, sw=4)
        k.text("MATH 101, episode 1", 600, 235, 50, SOFT, "head")
        k.text("Vectors", 600, 372, 150, TOM, "head")
        k.line([(400, 410), (800, 410)], INK, 5)
        k.text("Next: episode 2", 600, 480, 40, INK, "hand")


def s30(k):
    backdrop(k, shelf=())
    tpin, tcard, tthree, tmul = k.w("pins"), k.w("card"), k.w("three"), k.w("multiply")
    x, mv = walk(k, 1350, 690, 0.15, 1.0)
    pc = eo(k.p(tpin, 0.6))
    if pc > 0:
        k.spr("blank-chart", 330, 150, 1.0, anchor="tl", clip=(0, 0, 300, 380 * pc))
    pk = k.p(tcard - 0.2, 0.4)
    if pk > 0:
        k.spr("recipe-card-margherita", 40 - (1 - eo(pk)) * 300, 250, 1.0, anchor="tl")
        k.line([(290, 352), (326, 352)], INK, 5, p=eo(k.p(tcard + 0.3, 0.3)))
        k.line([(314, 340), (328, 352), (314, 364)], INK, 5, a=k.p(tcard + 0.5, 0.2))
    ps = k.p(tthree - 0.2, 0.4)
    if ps > 0:
        k.spr("recipe-card", 880 + (1 - eo(ps)) * 400, 260, 1.15, anchor="tl")
        k.line([(826, 352), (868, 352)], INK, 5, p=eo(k.p(tthree + 0.3, 0.3)))
        k.line([(856, 340), (870, 352), (856, 364)], INK, 5, a=k.p(tthree + 0.5, 0.2))
        k.tag("3 FLAVOUR SCORES", 1006, 250, tthree, None, size=24)
    k.who("overseer", x, 668, 1.0, walk=mv)
    k.namecard("THE OVERSEER", "pins up the charts", 850, 200, 0.9, 1.92)
    k.tag("MULTIPLY ACROSS, ADD DOWN", 600, 640, tmul, k.n1 + 1.9, size=30)
    coming(k, 1.0)
    end_card(k, eio(k.p(k.n1 + 2.0, 0.6)))


SCENES = {f.__name__: f for f in (s01, s02, s03, s04, s05, s06, s07, s08, s09, s10, s11, s12, s13, s14, s15, s15a,
                                  s16, s17, s18, s19, s20, s21, s22, s23, s24, s25, s26, s27, s28, s29, s30)}


def draw(k):
    SCENES[k.id](k)
