"""The 59 scenes of the Sequences video, staged from flow-plan.md (in this folder) "Sequence".

One function per row of the plan, s01 to s59: the objects its "The viewer sees" column lists, moved as its
"Motion, in order" column says, on the word each cue waits for (k.w) and at the plan's pace. Kit pieces only
(kit/gen/ep5.mjs for the new ones); this file adds layout, motion, and the labels and numerals the plan names.
Rules the plan sets and this file keeps: a numeral shows only on the word that says it; a row of shares is the
suggestion row, each tile as wide as its share (share_row), with gaps; one next choice fills exactly one row,
edge to edge (next_row); the dashboard is a screen with a bezel and a glow, and chalk shows only on the tally
board and the dashed outline; no phone is drawn; keywords are four words at most, one at a time.

Geometry the tests read (tests/test_sequences_scenes.py, tests/test_sequences_geometry.py): ROWU, share_row,
next_row and NEXT_ROWS, lined_row, nested_boxes and LEVELS, halvings, halving_marks, kept_edges and PILE_U.

Tiles are vector shapes (K.tile in lls_video/engine.py, via tile and item_tile here), so a border keeps its width at
any tile width; item_tile lays the item's picture centred in the oval (flow-plan.md "Frame rules applied, round 4";
tests/test_sequences_round4.py).

Frame rules (flow-plan.md "Frame rules applied, round 1"; tests/test_sequences_frames.py and
tests/test_sequences_findings.py): nothing on a bezel, no label over a label, a word or a screen, a times sign in a
gap, no box edge through a basket, a keyword stays up to the end of its scene.
"""
import math

from lls_video.engine import (BASIL, CHEESE, CRUST, DOUGH, INK, PAPER, PAPERL, SOFT, TOM, WHITE, WOOD,
                             SW, SH, clamp, eio, eo, back, lerp)

FH_SCENE = 675          # the frame's height in scene units
FLOOR = 610            # where feet and stands rest
GREY = "#B4AEA2"       # a faint, struck or hinted thing

# ---- the geometry mirrored from kit/gen/ep5.mjs (tests/test_ep5_kit.py reads both)
RULER = {"w": 700, "left": 30, "right": 670}
TILE_W, TILE_H, TILE_M = 240, 96, 8
# one next choice: the six tiles of next-scores-into-one-row.svg, edge to edge, filling their row exactly
ROW_WIDTHS = [200, 150, 130, 100, 80, 60]
ROW_W = 720
ROW_SHARES = [w / ROW_W for w in ROW_WIDTHS]
BASKET_W, BASKET_H = 70, 64

ROWU = 500             # the width of a whole, 1.0, in every row of shares that is drawn at full size
NEXT_ROWS = {"s04": 560, "s32": 560, "s35": 560, "s36": 150, "s45": 560, "s46": 560, "s47": 560, "s50": 540, "s58": ROW_W, "s59": ROW_W}   # scene -> the width its next choice row fills
LEVELS = (20, 10, 4, 1)                                  # the nested boxes of scene 24: baskets in each
LAND_W = 60                                            # a tile that has landed on its box, in scene 24
PILE_N = 20                                              # the pile of the lesson
PILE_U = 680                                             # the width of the whole pile in its row, in scene units
KEPT = (10, 4, 1)                                        # baskets left after the pizza, the garlic bread, the cola
MEAL_CHANCES = (0.5, 0.4, 0.25)                         # the tiles whose losses are the three counts
MEAL_ICONS = ("pepperoni-large", "garlic-bread", "cola")

# ---- the title card

# The title card: its last line builds from TITLE_TEXT_AT for TITLE_TEXT_DUR, so the card is
# fully shown from TITLE_BUILT until it slides off at TITLE_HOLD (s01). The poster is drawn between.
# Every k.p(start, duration) in title_card must end by TITLE_BUILT; test_posters.py reads them.
TITLE_TEXT_AT, TITLE_TEXT_DUR = 1.5, 0.6
TITLE_BUILT = TITLE_TEXT_AT + TITLE_TEXT_DUR
TITLE_HOLD, TITLE_SLIDE = 3.6, 0.75      # the lift ends at 4.35 s; the segment is 5.0 s and a still is pulled at 4.55 s


def title_card(k, dy=0.0):
    c = k.c
    c.save()
    c.translate(0, dy)
    k.rect(-20, -20, 1240, 715, PAPER)
    k.rect(40, 40, 1120, 595, None, r=26, stroke=INK, sw=4)
    k.rect(0, 675, 1200, 14, SOFT, a=0.35)
    a1, a2, a3 = eo(k.p(0.2, 0.5)), eo(k.p(0.7, 0.5)), eo(k.p(TITLE_TEXT_AT, TITLE_TEXT_DUR))
    k.text("MATH 101, episode 5", 600, 215 - (1 - a1) * 16, 50, SOFT, "head", a=a1)
    k.text("Because You Added That", 600, 352, 100, TOM, "head", a=a2, scale=lerp(0.85, 1.0, back(k.p(0.7, 0.5))))
    k.line([(300, 400), (900, 400)], INK, 5, p=eo(k.p(1.1, 0.6)))
    k.text("Sequences: multiply each chance given what came before", 600, 480 + (1 - a3) * 12, 34, INK, "hand", a=a3)
    c.restore()


# ---- geometry the tests read

def fit(shares, span):
    """Widths that fill span exactly, in the proportions of shares (one next choice, edge to edge)."""
    tot = float(sum(shares))
    return [s / tot * span for s in shares]


def share_widths(shares, unit=ROWU):
    """A row of shares: each tile as wide as its share of the whole, which is unit."""
    return [s * unit for s in shares]


def lined_row(x0, n, unit=ROWU):
    """n baskets lined up edge to edge over a row unit wide: the scale of a basket and the left edge of each."""
    step = unit / n
    return step / BASKET_W, [x0 + i * step for i in range(n)]


def halvings(chances=MEAL_CHANCES):
    """What each item adds to page two: minus the log to base 2 of its chance."""
    return [-math.log2(p) for p in chances]


def halving_marks(n=5, unit=PILE_U):
    """Where each halving of the pile ends, from the row's left end: unit / 2, unit / 4, ..."""
    return [unit / 2 ** j for j in range(1, n + 1)]


def kept_edges(kept=KEPT, unit=PILE_U, pile=PILE_N):
    """Where each item's kept baskets end, from the row's left end."""
    return [unit * c / pile for c in kept]


def nested_boxes(x, y, s=0.62, gap=12):
    """Four nested boxes of baskets, left edges in line: all 20 baskets, the 10 with a pizza, the 4 with garlic
    bread too, the 1 with a cola too. Returns the boxes (x, y, w, h) outermost first, and every basket's centre
    with the number of the innermost box it sits in (0 is only the outermost). A box edge runs through the middle
    of a gap between two baskets, never through a basket, so counting the baskets inside a box gives 20, 10, 4 and 1
    and no box cuts a column or a row."""
    cw, ch = BASKET_W * s + gap, BASKET_H * s + gap
    cols = [(10, 2), (5, 2), (2, 2), (1, 1)]
    left, tops = [18, 14, 10, 6], [60, 40, 20, 6]            # nothing lies left of or above the baskets, so these only step the boxes apart
    right, bottom = [18, gap / 2, gap / 2, gap / 2], [18, 14, 10, gap / 2]      # a basket lies right of boxes 2 to 4 and under box 4: stop mid gap
    boxes = [(x - left[i], y - tops[i], cols[i][0] * cw - gap + left[i] + right[i], cols[i][1] * ch - gap + tops[i] + bottom[i]) for i in range(4)]
    cells = []
    for r in range(2):
        for c in range(10):
            lvl = 3 if (c, r) == (0, 0) else 2 if (c < 2) else 1 if (c < 5) else 0
            cells.append((x + c * cw + BASKET_W * s / 2, y + r * ch + BASKET_H * s / 2, lvl))
    return boxes, cells


# ---- small drawing helpers

def room(k, kind="shop"):
    """The wall and the floor of a room: the shop counter, or the back office."""
    k.rect(-20, -20, 1240, 715, PAPER if kind == "shop" else PAPERL)
    k.rect(-20, 470 if kind == "shop" else 500, 1240, 215, WOOD if kind == "shop" else "#E9E2D3", a=0.55)
    k.rect(-20, 466 if kind == "shop" else 496, 1240, 8, CRUST, a=0.6)


def at(k, word, n=1, off=0.0):
    """The time a spoken word starts."""
    return k.w(word, n, off)


def ap(k, t0, d=0.4):
    return eo(k.p(t0, d))


def pulse(k, t0, d=0.6):
    p = k.p(t0, d)
    return math.sin(math.pi * p) if 0 < p < 1 else 0.0


def mixl(a, b, p):
    return [lerp(x, y, p) for x, y in zip(a, b)]


def tile(k, x, y, w, face="item", h=TILE_H, a=1.0, outline=False):
    """One tile with its top left at (x, y), w wide: its width is its share."""
    if a <= 0.003 or w <= 1:
        return
    k.tile(x, y, w, h, face, a)
    if outline:
        k.rect(x - 4, y - 4, w + 8, h + 8, None, r=18, stroke=TOM, sw=4, a=a)


def pic_scale(w, h):
    """The scale of an item picture laid on a tile w wide and h tall: it sits inside the tile's oval at any width."""
    return min(h * 0.78, w * 0.8) / 130


def item_tile(k, name, x, y, w, h, a=1.0, outline=False):
    """A tile of an item, its top left at (x, y), with the item's picture centred in its oval."""
    tile(k, x, y, w, "item", h, a, outline)
    if a > 0.003 and w > 1:
        item(k, name, x + w / 2, y + h / 2, pic_scale(w, h), a)


def row_gaps(k, x, y, widths, faces=None, gap=10, h=TILE_H, a=1.0, outline=None, names=None):
    """A suggestion row: tiles with gaps, the row not filled; with names an item picture lies on each tile. A tile
    that has shrunk away (1 px or less) leaves no gap. Returns its right end."""
    for i, w in enumerate(widths):
        if w <= 1:
            continue
        tile(k, x, y, w, (faces or ["item"] * len(widths))[i], h, a, outline == i)
        if names and a > 0.003:
            item(k, names[i], x + w / 2, y + h / 2, pic_scale(w, h), a)
        x += w + gap
    return x - gap


def share_row(k, x, y, shares, unit=ROWU, faces=None, gap=10, h=TILE_H, a=1.0, outline=None, names=None):
    """A row of shares: each tile as wide as its share of unit, gaps kept, the row not filled."""
    return row_gaps(k, x, y, share_widths(shares, unit), faces, gap, h, a, outline, names)


def row_edge(k, x, y, widths, faces=None, h=TILE_H, a=1.0):
    """Tiles edge to edge, no gaps. Returns the right end."""
    for i, w in enumerate(widths):
        tile(k, x, y, w, (faces or ["word"] * len(widths))[i], h, a)
        x += w
    return x


def next_row(k, sid, x, y, shares, faces=None, h=TILE_H, a=1.0, span=None):
    """One next choice: its tiles edge to edge, filling the row NEXT_ROWS names for the scene, whatever the shares."""
    span = span or NEXT_ROWS[sid]
    row_edge(k, x, y, fit(shares, span), faces, h, a)
    k.rect(x - 3, y - 3, span + 6, h + 6, None, r=14, stroke=INK, sw=2.5, a=a * 0.8)


def basket_px(s):
    return BASKET_W * s, BASKET_H * s


def pile(k, x, y, states, cols=5, s=0.8, a=1.0):
    """Baskets in a grid from (x, y), one state each: lit, plain, faint or struck. Returns each basket's centre."""
    out = []
    for i, st in enumerate(states):
        cx, cy = x + (i % cols) * (BASKET_W * s + 6), y + (i // cols) * (BASKET_H * s + 4)
        k.spr(f"basket-small-{st}", cx, cy, s, a, anchor="tl")
        out.append((cx + BASKET_W * s / 2, cy + BASKET_H * s / 2))
    return out


def cell_xy(i, x, y, cols=5, s=0.8):
    """The top left of grid cell i, as pile() lays it."""
    return x + (i % cols) * (BASKET_W * s + 6), y + (i // cols) * (BASKET_H * s + 4)


def item(k, name, x, y, s=0.5, a=1.0, rot=0.0):
    k.spr(f"item-{name}", x, y, s, a, anchor="c", rot=rot)


def cross(k, x, y, r=9, color=INK, sw=4.0, a=1.0):
    """A times sign."""
    k.line([(x - r, y - r), (x + r, y + r)], color, sw, a)
    k.line([(x - r, y + r), (x + r, y - r)], color, sw, a)


def plus(k, x, y, r=9, color=INK, sw=4.0, a=1.0):
    k.line([(x - r, y), (x + r, y)], color, sw, a)
    k.line([(x, y - r), (x, y + r)], color, sw, a)


def arrow(k, a, b, color=INK, sw=4.0, al=1.0, p=1.0):
    """An arrow from a to b, drawn on up to fraction p of its length."""
    if p <= 0 or al <= 0.003:
        return
    q = (lerp(a[0], b[0], p), lerp(a[1], b[1], p))
    k.line([a, q], color, sw, al)
    if p < 0.999:
        return
    ang = math.atan2(b[1] - a[1], b[0] - a[0])
    for d in (0.5, -0.5):
        k.line([b, (b[0] - 16 * math.cos(ang + d), b[1] - 16 * math.sin(ang + d))], color, sw, al)


def carrow(k, a, b, bulge, color=INK, sw=4.0, al=1.0, p=1.0):
    """A curved arrow from a to b, bowed sideways by bulge (a quadratic curve), drawn on up to fraction p of its length."""
    if p <= 0 or al <= 0.003:
        return
    mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
    dx, dy = b[0] - a[0], b[1] - a[1]
    n = math.hypot(dx, dy) or 1.0
    c = (mx - dy / n * bulge, my + dx / n * bulge)
    pts = [((1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]) for t in [i / 16 for i in range(17)]]
    k.line(pts[:max(2, int(round(p * 16)) + 1)], color, sw, al)
    if p < 0.999:
        return
    ang = math.atan2(b[1] - c[1], b[0] - c[0])
    for d in (0.5, -0.5):
        k.line([b, (b[0] - 12 * math.cos(ang + d), b[1] - 12 * math.sin(ang + d))], color, sw, al)


def bracket(k, x0, x1, y, color=TOM, a=1.0, p=1.0):
    k.line([(x0, y + 10), (x0, y), (x0 + (x1 - x0) * p, y)] + ([(x1, y), (x1, y + 10)] if p >= 1 else []), color, 4, a)


def dashed(k, x, y, w, h, color=SOFT, a=1.0):
    k.line([(x, y), (x + w, y), (x + w, y + h), (x, y + h), (x, y)], color, 3, a, dash=(10, 8))


def ring(k, x, y, w, h, a, color=TOM):
    k.rect(x, y, w, h, None, r=min(w, h) / 2.5, stroke=color, sw=4, a=a)


DASH_Y = 90            # the dashboard's top: its bezel starts at 100, so a keyword or tag above it (y 64) never touches the bezel


def dashboard(k, x=220, y=DASH_Y, s=1.0):
    """The head office screen, its top left at (x, y); returns the inner area's top left and width."""
    k.spr("dashboard", x, y, s, anchor="tl")
    return x + 36 * s, y + 90 * s, 688 * s


def head_text(k, s, iy, a=1.0):
    """A heading in the dashboard's header strip, whose inner area starts at iy: on the strip, clear of the bezel."""
    k.text(s, 460, iy - 22, 26, INK, "head", "l", a=a)          # right of the squiggle the screen carries on its strip (x 280 to 440)


def kiosk(k, x, base=FLOOR, s=0.9, menu=False):
    k.spr("kiosk-menu" if menu else "kiosk", x, base, s)


def kscreen(x, base=FLOOR, s=0.9):
    """Where the kiosk screen's basket area and suggestion band start, for a kiosk drawn at (x, base, s)."""
    x0, y0 = x - 180 * s, base - 520 * s
    return (x0 + 76 * s, y0 + 56 * s, 208 * s, 164 * s), (x0 + 76 * s, y0 + 236 * s, 208 * s, 90 * s)


def band_row(k, x, base, s, shares, faces=None, a=1.0, outline=None):
    """A suggestion row on a kiosk's band: tiles as wide as their shares of the band, gaps kept."""
    _, (bx, by, bw, bh) = kscreen(x, base, s)
    unit = bw - 8 * (len(shares) - 1)
    th = bh * 0.7
    return row_gaps(k, bx, by + (bh - th) / 2, share_widths(shares, unit), faces, 8, th, a, outline)


def basket_with(k, x, base, s, names, times=None, k_=None):
    """A basket on a kiosk's basket area; item i drops in at times[i] (all in place when times is None)."""
    (bx, by, bw, bh), _ = kscreen(x, base, s)
    k.spr("basket", bx + bw / 2, by + bh - 6, s * 0.75)
    for i, n in enumerate(names):
        p = 1.0 if times is None else k.p(times[i], 0.45)
        if p > 0:
            item(k, n, bx + bw * (0.3 + 0.2 * i), by + bh * 0.45 - (1 - eo(p)) * 70 * s, 0.45 * s, clamp(p * 3))


def eq(n):
    return [1.0 / n] * n


def cap_label(k, s, x, y, size=26, t0=0.0, t1=None):
    k.tag(s, x, y, t0, t1, size=size)


def tagged(k, s, x, y, t0, t1=None, size=24):
    k.tag(s, x, y, t0, t1, size=size)


def namecards(k, cards, t0, t1, x=30, y=30):
    for i, (name, tag) in enumerate(cards):
        k.namecard(name, tag, x, y + i * 108, t0 + 0.1 * i, t1)


def trail(k, t0, t1=None, fin=0.3):
    return k.span(t0, t1, fin)


def lit_glow(k, x, y, w, h, a):
    k.rect(x, y, w, h, CHEESE, r=18, a=a * 0.55)


def wp(k, v0, steps, d=0.5):
    """A value that moves to each target in turn: steps is [(time, target)], the times in order."""
    v = v0
    for t, x in steps:
        v = lerp(v, x, eio(k.p(t, d)))
    return v


def frac(k, f):
    """A time a fraction of the way through the narration."""
    return k.n0 + f * (k.n1 - k.n0)


def band_row(k, x, base, s, shares, names=None, a=1.0, outline=None, deal=None, pul=None):
    """A suggestion row on a kiosk's band: tiles as wide as their shares of the band, gaps kept. With deal
    (a time) the tiles are dealt one after another; with names an item picture lies on each tile."""
    _, (bx, by, bw, bh) = kscreen(x, base, s)
    unit = bw - 8 * (sum(1 for sh in shares if sh > 0.005) - 1)
    th = bh * 0.7
    xx, y = bx, by + (bh - th) / 2
    for i, w in enumerate(share_widths(shares, unit)):
        if w <= 1:
            continue
        ta = a if deal is None else a * ap(k, deal + 0.25 * i, 0.3)
        grow = 1 + 0.14 * (pul or {}).get(i, 0.0)
        tile(k, xx - (grow - 1) * w / 2, y - (grow - 1) * th / 2, w * grow, "item", th * grow, ta, outline == i)
        if names and ta > 0:
            item(k, names[i], xx + w / 2, y + th / 2, pic_scale(w, th) * grow, ta)
        xx += w + 8
    return xx - 8


def stage_kiosk(k, x, items, shares, names=None, deal=None, times=None, s=0.78, base=FLOOR, a=1.0, pul=None, outline=None):
    kiosk(k, x, base, s)
    basket_with(k, x, base, s, items, times)
    if shares:
        band_row(k, x, base, s, shares, names, a, outline, deal, pul)


# ================================================================= opening

def s01(k):
    room(k)
    kiosk(k, 900, FLOOR, 0.8)
    title_card(k, -720 * eio(k.p(TITLE_HOLD, TITLE_SLIDE)))


def s02(k):                                         # N1: a kiosk close up; three items land one at a time; the row reshuffles after each
    room(k)
    ts = [at(k, "how"), at(k, "whole"), at(k, "item")]
    held = ["pepperoni-large", "garlic-bread", "cola"]
    menu = held + ["wings", "ice-cream", "side"]
    n = sum(1 for t in ts if k.t >= t)                    # items dropped so far: each one leaves the offered row as it drops
    left = [m for m in menu if m not in held[:n]]
    left = (left[n:] + left[:n])[:5]                      # the row reshuffles after each item; no item in the basket is offered
    stage_kiosk(k, 600, held, eq(len(left)), left, times=ts, s=1.15, base=700)       # equal tiles


def s03(k):                                         # N2: three labels, one at a time, each over a small picture from the episode
    room(k)
    ts = [at(k, "given"), at(k, "multiplied"), at(k, "plain")]
    xs, y0 = (220, 600, 980), 250
    a0, a1, a2 = (ap(k, t - 0.3, 0.5) for t in ts)
    with k.layer(a0):
        faint = k.p(ts[0] + 0.7, 0.5)
        pile(k, 130, y0 + 10, ["plain", "plain", "plain", "faint" if faint > 0 else "plain", "struck" if faint > 0.5 else "plain", "faint" if faint > 0 else "plain"], cols=3, s=1.0)
    with k.layer(a1):
        tx = 410
        for i, w in enumerate([140, 100, 80]):
            item_tile(k, ["pepperoni-large", "garlic-bread", "cola"][i], tx, y0 + 20, w, 80, a=ap(k, ts[1] + 0.3 * i, 0.3))
            if i < 2:
                cross(k, tx + w + 18, y0 + 60, 9, a=ap(k, ts[1] + 0.3 * i + 0.15, 0.3))
            tx += w + 36
    with k.layer(a2):
        for r in range(3):
            row_gaps(k, 840, y0 + r * 70, [70, 50, 50], None, 8, 52, a=ap(k, ts[2] + 0.2 * r, 0.3), names=["garlic-bread", "cola", "wings"])
    for i, lab in enumerate(["GIVEN", "MULTIPLY THE CHANCES", "WHEN PLAIN WORKS"]):
        k.tag(lab, xs[i], 170, ts[i] - 0.1, ts[i + 1] - 0.1 if i < 2 else None, size=30)


def s04(k):                                         # N3: a strip of token tiles, one empty slot, one row over it; the widest tile drops in
    room(k)
    tl, ta, td = at(k, "matters"), at(k, "tokens"), at(k, "before") - 0.3
    k.tag("WHY AI CARES", 600, 120, tl, None, size=36)
    s0, s1 = [.30, .22, .18, .14, .10, .06], [.17, .31, .14, .2, .1, .08]
    sh = mixl(s0, s1, eio(k.p(ta, 0.9)))
    nslot = 5 if k.t >= ta else 4
    for i in range(nslot):
        tile(k, 120 + i * 150, 440, 130, "word", 80, a=ap(k, 0.2 + 0.25 * i, 0.3) if i < 4 else ap(k, ta, 0.4))
    sx = 120 + nslot * 150
    dashed(k, sx, 440, 130, 80, a=ap(k, 0.4, 0.4))
    a = ap(k, tl + 0.3, 0.5)
    next_row(k, "s04", 320, 290, sh, a=a)
    p = eio(k.p(td, 0.7))                                   # the widest tile of the row drops into the slot
    if p > 0:
        ws = fit(s1, NEXT_ROWS["s04"])
        i = s1.index(max(s1))
        x0 = 320 + sum(ws[:i])
        tile(k, lerp(x0, sx, p), lerp(290, 440, p), lerp(ws[i], 130, p), "word", lerp(TILE_H, 80, p), a=1.0, outline=True)


# ================================================================= cold open, P1 and P2

def s05(k):                                         # P1 beat 1: push in from the counter to the screen; the row lights; the garlic bread tile pulses
    tz = eio(k.p(0.2, 3.0))
    with k.cam(600, lerp(337.5, 285, tz), lerp(1.0, 1.5, tz)):        # the kiosk screen (y 106 to 456) stays whole in the frame
        room(k)
        kiosk(k, 600, FLOOR, 1.0)
        (bx, by, bw, bh), (rx, ry, rw, rh) = kscreen(600, FLOOR, 1.0)
        k.spr("basket", bx + bw / 2, by + bh - 6, 0.78)
        k.text("Add to your order", rx + rw / 2, ry - 6, 11, INK, "head", a=ap(k, 2.5, 0.5))
        tr, tg = at(k, "row"), at(k, "garlic")
        lit_glow(k, rx - 6, ry - 2, rw + 12, rh + 4, ap(k, tr, 0.3) * (1 - ap(k, tr + 1.6, 0.4)))
        band_row(k, 600, FLOOR, 1.0, [.25, .25, .25, .25], ["garlic-bread", "cola", "wings", "ice-cream"], outline=0, pul={0: pulse(k, tg, 0.7)})


def s06(k):                                         # P1 beat 2: [meet] two customers walk to two kiosks; then the left customer's basket and row
    room(k)
    for x in (330, 870):
        kiosk(k, x, FLOOR, 0.78)
    x1, m1 = _walk(k, -120, 150, 0.1, 1.7)
    x2, m2 = _walk(k, 1320, 1050, 0.1, 1.7)
    k.who("customer-a", x1, FLOOR, 0.85, walk=m1)
    k.who("customer-b", x2, FLOOR, 0.85, flip=True, walk=m2)
    k.namecard("THE CUSTOMERS", "building their baskets", 30, 30, 0.1, k.n0 + 0.4)
    tp, to = at(k, "pepperoni"), at(k, "offers")
    stage_kiosk(k, 330, ["pepperoni-large"], [.4, .3, .3], ["garlic-bread", "cola", "wings"], deal=to, times=[tp])


def _walk(k, x0, x1, t0, dur):
    from lls_video.engine import walk
    return walk(k, x0, x1, t0, dur)


def s07(k):                                         # P1 beat 3: the right kiosk takes ice cream; two screens, two rows; the thin lines
    room(k)
    ti, to, ts, tr = at(k, "ice"), at(k, "offers"), at(k, "same"), at(k, "read")
    stage_kiosk(k, 330, ["pepperoni-large"], [.4, .3, .3], ["garlic-bread", "cola", "wings"])
    stage_kiosk(k, 870, ["ice-cream"], [.25, .4, .35], ["cola", "wings", "garlic-bread"], deal=to + 0.2, times=[ti])
    k.who("customer-a", 150, FLOOR, 0.85)
    k.who("customer-b", 1050, FLOOR, 0.85, flip=True)
    a = ap(k, ts, 0.4)
    bracket(k, 330, 870, 150, a=a, p=ap(k, ts, 0.6))
    k.tag("SAME SCREEN, TWO ROWS", 600, 112, ts, None, size=30)
    for x, side in ((330, 1), (870, -1)):                  # each line leaves the basket area on the side facing the bracket, runs down over the bezel and ends at its row: never over a tile
        (bx, by, bw, bh), (rx, ry, rw, rh) = kscreen(x, FLOOR, 0.78)
        ex = bx + bw if side > 0 else bx
        y0, y1, p = by + bh * 0.75, ry + rh / 2, ap(k, tr, 0.8)
        k.line([(ex - side * 8, y0), (ex + side * 14, y0)], TOM, 3.5, p=p)
        k.line([(ex + side * 14, y0), (ex + side * 14, y1)], TOM, 3.5, p=p)
        k.line([(ex + side * 14, y1), (ex + side * 5, y1)], TOM, 3.5, p=p)


def s08(k):                                         # P2 beat 1: a line of word tiles standing apart, each lit in turn, nothing near it moving
    room(k)
    for i in range(5):
        x = 85 + i * 220
        t = frac(k, (i + 0.4) / 5)
        lit_glow(k, x - 12, 278, 174, 124, pulse(k, t, 0.9))
        tile(k, x, 290, 150, "word", 100)


def s09(k):                                         # P2 beat 2: widths move with no numeral; then the basket and its curved arrows
    room(k)
    tg, tp, ti, tw, tt, tn, tl = at(k, "garlic"), at(k, "pizza"), at(k, "ice"), at(k, "pepperoni"), at(k, "two"), at(k, "good"), at(k, "leans")
    item(k, "pepperoni-large", 110, 150, 0.7, ap(k, tg - 0.3, 0.4))
    item(k, "ice-cream", 570, 150, 0.7, ap(k, tg - 0.3, 0.4))
    x = wp(k, 280, [(tp, 190), (ti + 0.2, 440)])
    w = wp(k, 120, [(tp, 190), (ti + 0.2, 60)])
    tile(k, x, 110, w, "item", 90, ap(k, tg, 0.4))
    item(k, "garlic-bread", x + w / 2, 155, min(0.5, (w - 12) / 130), ap(k, tg, 0.4))
    k.text("two large", 130, 305, 28, INK, "hand", a=ap(k, tw - 0.3, 0.4))
    k.text("good night", 600, 305, 28, INK, "hand", a=ap(k, tw - 0.3, 0.4))
    x = wp(k, 280, [(tt, 190), (tn + 0.1, 440)])
    w = wp(k, 120, [(tt, 190), (tn + 0.1, 60)])
    tile(k, x, 270, w, "word", 90, ap(k, tw, 0.4))
    k.text("pepperoni", x + w / 2, 392, 26, TOM, "hand", a=ap(k, tw, 0.4))
    ta = ap(k, tl - 1.2, 0.6)
    with k.layer(ta):
        kiosk(k, 920, FLOOR, 0.78)
    (bx, by, bw, bh), _ = kscreen(920, FLOOR, 0.78)
    cx = bx + bw / 2
    for i, n in enumerate(["pepperoni-large", "garlic-bread", "cola"]):        # three items one under the other, inside the basket area (164 tall)
        item(k, n, cx - 28, by + 24 + i * 40, 0.26, ap(k, tl - 1.0 + 0.2 * i, 0.4))
    carrow(k, (cx - 2, by + 32), (cx - 2, by + 56), 18, TOM, 3.5, p=ap(k, tl, 0.5))                 # pizza to bread
    carrow(k, (cx - 2, by + 72), (cx - 2, by + 96), 18, TOM, 3.5, p=ap(k, tl + 0.3, 0.5))           # bread to cola
    carrow(k, (cx + 8, by + 26), (cx + 8, by + 102), 44, TOM, 3.5, p=ap(k, tl + 0.3, 0.6))          # pizza and bread to cola


def s10(k):                                         # P2 beat 3: [meets] the Shift Manager, then the line cook; the three items light as named; THE TRICK
    room(k, "office")
    k.spr("prep-table", 430, FLOOR, 0.8)
    xm, mm = _walk(k, 1320, 700, 0.1, 1.9)
    k.who("shift-manager", xm, FLOOR, 0.85, walk=mm)
    kiosk(k, 960, FLOOR, 0.78)
    ts = [at(k, "pepperoni"), at(k, "garlic"), at(k, "cola")]
    basket_with(k, 960, FLOOR, 0.78, ["pepperoni-large", "garlic-bread", "cola"], [-9, -9, -9])
    (bx, by, bw, bh), _ = kscreen(960, FLOOR, 0.78)
    for i, t in enumerate(ts):
        lit_glow(k, bx + bw * (0.3 + 0.2 * i) - 24, by + bh * 0.45 - 24, 48, 48, pulse(k, t, 1.2))
    a = ap(k, 2.0, 0.4)
    k.who("line-cook", 190, FLOOR, 0.85, a=a)
    k.namecard("THE SHIFT MANAGER", "plans tonight's prep", 30, 30, 0.1, 2.1)
    k.namecard("THE LINE COOK", "waits on the answer", 30, 30, 2.0, k.n0 + 0.3)
    k.text("?", xm, 510, 34, TOM, "head", a=ap(k, at(k, "question"), 0.4))               # on the clipboard the Shift Manager holds
    k.partcard("THE TRICK", k.n1 + 0.05, k.T, over=True)            # the part label comes after the join, like every silent part card


# ================================================================= the trick, P3 to P8

def s11(k):                                         # P3 beat 1: the dashboard alone; shop fronts; baskets stream in and settle; [meet] the analyst steps in
    room(k, "office")
    x, y, w = dashboard(k)
    head_text(k, "baskets counted", y)
    for i in range(5):
        k.rect(x + 40 + i * 130, y - 4, 70, 36, WOOD, r=4, stroke=INK, sw=2.5)
    order = [2, 9] + [j for j in range(14) if j not in (2, 9)]        # the two that glow together arrive first
    gap = (k.T - 0.55 - 0.9 - 0.3) / 13                                # the stream runs through the scene and the last basket settles 0.55 s before it ends
    for j, slot in enumerate(order):
        p = eio(k.p(0.3 + j * gap, 0.9))
        if p <= 0:
            continue
        sx, sy = x + 75 + (j % 5) * 130, y + 20
        dx, dy = x + 50 + (slot % 7) * 90, y + 90 + (slot // 7) * 80 + (slot % 3) * 14
        k.spr("basket-small-plain", lerp(sx, dx, p), lerp(sy, dy, p), 0.5, anchor="tl")
    tt = at(k, "together")
    dx, dy = x + 50 + 2 * 90, y + 90 + 2 * 14                 # basket 2 holds two items, which glow together from "together" to the scene's end
    g = eio(k.p(tt, 0.5)) * eio(k.p(1.2, 0.3))
    lit_glow(k, dx - 12, dy - 10, 60, 56, g * (0.85 + 0.15 * math.sin(3 * k.t)))
    for nm, off in (("pepperoni-large", 11), ("garlic-bread", 25)):
        item(k, nm, dx + off, dy + 14, 0.13, eio(k.p(1.2, 0.3)))
    te = k.we("is") + 0.5
    xa, ma = _walk(k, 1320, 1060, te, 1.3)
    k.who("head-office-analyst", xa, FLOOR, 0.85, flip=True, walk=ma, a=ap(k, te, 0.2))
    k.namecard("THE HEAD OFFICE ANALYST", "counts the chain's baskets", 30, 565, te + 0.2, te + 2.3)


GX_OFF, GY_OFF, GS = 30, 16, 0.85                    # the 20 baskets' grid on the dashboard, and its scale: one object from scene 12 to 16
ROW_X_OFF, ROW_Y_OFF = 94, 14                       # the lined up row of the pizza baskets
SEP = 14


def grid_xy(i, x, y, sep=0.0):
    cx, cy = cell_xy(i, x + GX_OFF, y + GY_OFF, 5, GS)
    return cx, cy + (-sep if i < 10 else sep)


def draw_grid(k, x, y, states, sep=0.0, a=1.0, drop=None):
    """The 20 baskets of the grid on the dashboard, one state each; drop is the time the first one lands."""
    for i, st in enumerate(states):
        cx, cy = grid_xy(i, x, y, sep)
        al = a
        if drop is not None:
            p = k.p(drop + 0.05 * i, 0.5)
            cy -= (1 - eo(p)) * 70
            al = a * clamp(p * 3)
        k.spr(f"basket-small-{st}", cx, cy, GS, al, anchor="tl")


def s12(k):                                         # P3 beat 2: 20 baskets, ten light, 10 out of 20, the halves part, 0.5
    room(k, "office")
    x, y, w = dashboard(k)
    t20, t10, tb, tc, th, t5 = at(k, "20"), at(k, "10"), at(k, "10", 2), at(k, "20", 2), at(k, "half"), at(k, "0.5")
    sep = SEP * eio(k.p(th, 0.8))
    states = ["lit" if (i < 10 and k.t >= t10) else "plain" for i in range(20)]
    draw_grid(k, x, y, states, sep, drop=t20 - 1.4)
    gx = x + GX_OFF + 400
    k.num("20", gx, y + 60, 60, t20, TOM)
    k.num("10", gx, y + 130, 60, t10, INK)
    k.text("10 out of 20", gx - 50, y + 215, 38, INK, "hand", "l", a=ap(k, tb, 0.3))
    k.num("0.5", gx, y + 290, 66, t5, TOM)
    k.who("head-office-analyst", 1090, FLOOR, 0.85, flip=True)


def s13(k):                                         # P3 beat 3: CHANCE: A SHARE; the ruler, 0 never, 1 always; the lit half drops onto it as a mark at its middle
    room(k, "office")
    x, y, w = dashboard(k)
    t0, t1, tn, ta = at(k, "chance"), at(k, "means"), at(k, "never"), at(k, "always")
    draw_grid(k, x, y, ["lit"] * 10 + ["plain"] * 10, SEP)
    rs, rcx, rb = 0.45, x + w / 2 + 170, y + 200         # the ruler stands right of the grid, wholly on the glass: its foot at rb
    k.spr("ruler-0-1", rcx, rb, rs, ap(k, t0 + 0.4, 0.5), anchor="bc")
    x0 = rcx - RULER["w"] * rs / 2 + RULER["left"] * rs
    x1 = rcx - RULER["w"] * rs / 2 + RULER["right"] * rs
    k.text("never", x0, rb - 90 * rs - 6, 24, INK, "hand", "c", a=ap(k, tn, 0.3))
    k.text("always", x1, rb - 90 * rs - 6, 24, INK, "hand", "c", a=ap(k, ta, 0.3))
    k.num("0", x0, rb + 30, 26, tn, INK)
    k.num("1", x1, rb + 30, 26, ta, INK)
    tm = ta                                              # it drops as 'always' is said, and is on the 0.5 tick well before the last frame build.final() pulls
    p = eio(k.p(tm, 0.6))
    if p > 0:                                            # the lit half drops onto the ruler as a mark at its middle
        mx = (x0 + x1) / 2
        k.spr("basket-small-lit", lerp(x + GX_OFF + 90, mx - BASKET_W * 0.5 / 2, p), lerp(y + GY_OFF + 30, rb - 34, p), lerp(0.85, 0.5, p), anchor="tl")
    k.keyword("CHANCE: A SHARE", t0, None)


def row10(x, y):
    """Where the ten pizza baskets lie, edge to edge, once they have lined up: scale and the top left of each."""
    s, xs = lined_row(x + ROW_X_OFF, 10)
    return s, xs, y + ROW_Y_OFF


def struck_xy(i, x, y, w):
    """The ten thrown away baskets, small, in the lower right corner of the dashboard, two rows of five."""
    return x + w - 200 + (i % 5) * 40, y + 226 + (i // 5) * 38


def s14(k):                                         # P4 beat 1: those 10; the ones without the pizza go faint, are struck, the ones left line up; GIVEN
    room(k, "office")
    x, y, w = dashboard(k)
    t10, tg, ta, tl, tt = at(k, "10"), at(k, "given"), at(k, "away"), at(k, "left"), at(k, "throw")
    s_row, xs, ry = row10(x, y)
    pm = eio(k.p(tl, 1.0))
    for i in range(20):
        if i < 10:
            gx, gy = grid_xy(i, x, y, SEP)
            px, py, sc = lerp(gx, xs[i], pm), lerp(gy, ry, pm), lerp(GS, s_row, pm)
            k.spr("basket-small-lit", px, py, sc, anchor="tl")
        else:
            gx, gy = grid_xy(i, x, y, SEP)
            sx_, sy_ = struck_xy(i - 10, x, y, w)
            px, py, sc = lerp(gx, sx_, pm), lerp(gy, sy_, pm), lerp(GS, 0.5, pm)
            st = "struck" if k.t >= ta else "faint" if k.t >= tt else "plain"
            k.spr(f"basket-small-{st}", px, py, sc, anchor="tl")
    k.num("10", x + 560, y + 60, 54, t10, INK, tl)
    k.keyword("GIVEN", tg, None)


def s15(k):                                         # P4 beat 2: garlic bread in some, they gather at one end; a bracket; a tile 0.4 of the row
    room(k, "office")
    x, y, w = dashboard(k)
    ti, tg, t4, tb, t04, tp = at(k, "also"), at(k, "contain") + 0.1, at(k, "4", 2), at(k, "out", 1), at(k, "0.4"), at(k, "pizza")
    s_row, xs, ry = row10(x, y)
    holders = [1, 3, 4, 8]
    others = [i for i in range(10) if i not in holders]
    order = {b: n for n, b in enumerate(holders + others)}   # slot of each basket once the bread ones have gathered
    pg = eio(k.p(tg, 1.0))
    bw = BASKET_W * s_row
    for b in range(10):
        px = lerp(xs[b], xs[order[b]], pg)
        k.spr("basket-small-lit", px, ry, s_row, anchor="tl")
        if b in holders:
            item(k, "garlic-bread", px + bw / 2, ry + BASKET_H * s_row * 0.55, 0.26, ap(k, ti, 0.4))
    for i in range(10):
        sx_, sy_ = struck_xy(i, x, y, w)
        k.spr("basket-small-struck", sx_, sy_, 0.5, anchor="tl")
    L = 4 * bw
    by = ry + BASKET_H * s_row + 8 + 26                  # the count sits above the bracket, 26 below the rims so it touches no basket
    bracket(k, xs[0], xs[0] + L, by, p=ap(k, t4, 0.5))
    k.text("4 out of 10", xs[0] + L + 16, by + 14, 28, INK, "hand", "l", a=ap(k, t4, 0.3))
    k.num("4", xs[0] + L / 2, by - 12, 26, t4, TOM)
    p = ap(k, t04, 0.5)
    item_tile(k, "garlic-bread", xs[0], by + 30 + (1 - p) * -14, L, 54, a=p, outline=True)
    k.num("0.4", xs[0] + L + 80, by + 70, 44, t04, TOM)
    k.tag("GIVEN THE PIZZA", xs[0] + L + 230, by + 94, tp, None, size=22)


def s16(k):                                         # P4 beat 3: those 4; the ones without bread go faint and struck; a cola in one; 1 out of 4 is 0.25; the pile, thinned twice
    room(k, "office")
    t4, t1, tc, tb, t025, tg = at(k, "4"), at(k, "1"), at(k, "cola"), at(k, "out"), at(k, "0.25"), at(k, "given")
    tz = at(k, "both") + 0.4
    z = lerp(1.14, 1.0, eio(k.p(tz, 1.2)))
    with k.cam(220 + 36 + 344, DASH_Y + 90 + 170, z):       # the screen goes with the camera, so what is on it stays on it
        x, y, w = dashboard(k)
        s_row, xs, ry = row10(x, y)
        bw = BASKET_W * s_row
        holders = list(range(4))                          # the four that held bread now stand in slots 0 to 3
        s4, xs4 = lined_row(xs[0], 4)
        pm = eio(k.p(t4 + 0.4, 1.0))
        for b in range(10):
            if b < 4:
                bx, by, sc = lerp(xs[b], xs4[b], pm), lerp(ry, ry + 74, pm), lerp(s_row, s4, pm)
                k.spr("basket-small-lit", bx, by, sc, anchor="tl")
                item(k, "garlic-bread", bx + BASKET_W * sc / 2, by + BASKET_H * sc * 0.6, lerp(0.26, 0.5, pm))
            else:
                k.spr("basket-small-struck" if k.t >= t4 + 0.3 else "basket-small-lit", xs[b], ry, s_row, anchor="tl")
        item(k, "cola", xs4[0] + BASKET_W * s4 / 2 + 24, ry + 74 + BASKET_H * s4 * 0.5, 0.42, ap(k, tc, 0.4) * pm)
        for i in range(10):
            sx_, sy_ = struck_xy(i, x, y, w)
            k.spr("basket-small-struck", sx_, sy_, 0.5, anchor="tl")
        L = BASKET_W * s4
        by = ry + 74 + BASKET_H * s4 + 8 + 26             # the count sits above the bracket, 26 below the rims so it touches no basket
        bracket(k, xs4[0], xs4[0] + L, by, p=ap(k, tb, 0.5))
        k.text("1 out of 4", xs4[0] + L + 16, by + 14, 28, INK, "hand", "l", a=ap(k, tb, 0.3))
        k.num("1", xs4[0] + L / 2, by - 12, 26, t1, TOM)
        p = ap(k, t025, 0.5)
        item_tile(k, "cola", xs4[0], by + 30, L, 54, a=p, outline=True)
        k.num("0.25", xs4[0] + L + 70, by + 66, 44, t025, TOM)
        k.tag("GIVEN BOTH", xs4[0] + L + 197, by + 72, tg, None, size=20)


PAGE_BG = "#FAF6EF"


def book(k, cx, cy, s=1.0, lines=(), page=1, head=None, a=1.0, crumbs=()):
    """The order book, its right page cleared for what the scene writes: lines is [(text, start time, pulse time or None)].
    Page one holds the running product; page two is headed and lists what each item adds."""
    k.spr("order-book", cx, cy, s, a, anchor="c")
    x0, y0 = cx - 150 * s, cy - 110 * s
    if page == 2:                                         # page two needs the top of the paper for a readable heading
        k.rect(x0 + 164 * s, y0 + 42 * s, 120 * s, 148 * s, PAGE_BG, r=4 * s, a=a)
    else:
        k.rect(x0 + 164 * s, y0 + 50 * s, 120 * s, 136 * s, PAGE_BG, r=4 * s, a=a)
    if head:
        k.text(head, x0 + 222 * s, y0 + 66 * s, 11 * s * 1.6, SOFT, "hand", a=a)
    for i, (ln, t0) in enumerate(crumbs):                 # a line of crumbs for each step: its length is the chance, never longer than the last
        k.line([(x0 + 176 * s, y0 + (70 + i * 28) * s), (x0 + (176 + ln * 0.8) * s, y0 + (70 + i * 28) * s)], TOM, 5 * s, a=ap(k, t0, 0.4) * a)
    for i, (txt, t0, tp) in enumerate(lines):
        sz = (25 if page == 2 else 28) * s * (1 + 0.25 * (pulse(k, tp, 0.7) if tp is not None else 0.0))
        y = page_two_line_y(cy, s, i) if page == 2 else y0 + (96 + i * 30) * s
        k.num(txt, x0 + (230 if page == 2 else 216) * s, y, sz, t0, TOM if page == 1 else INK)


def table(k, x, y, w, t_rows=None, t_cols=None, t_dots=None, lit=None, dots=True, rows_n=4, rowh=50, top=None):
    """The bought together table on a screen: rows labelled by small pictures of a basket so far, columns headed by item pictures."""
    cols = ["garlic-bread", "cola", "wings", "ice-cream"]
    rows = [["pepperoni-large"], ["pepperoni-large", "garlic-bread"], ["ice-cream"], ["wings"], ["cola"], ["garlic-bread"], ["pepperoni-large", "cola"], ["wings", "cola"]][:rows_n]
    cw = (w - 150) / len(cols)
    k.line([(x, y + 48), (x + w, y + 48)], INK, 2.5, a=1.0 if t_cols is None else ap(k, t_cols, 0.4))
    for j, c in enumerate(cols):
        item(k, c, x + 150 + cw * (j + 0.5), y + 22, 0.3, 1.0 if t_cols is None else ap(k, t_cols + 0.25 * j, 0.35))
    for i, r in enumerate(rows):
        yy = y + 50 + i * rowh
        ar = 1.0 if t_rows is None else ap(k, t_rows + 0.25 * i, 0.35)
        if lit == i:
            k.rect(x, yy, w, rowh, CHEESE, r=6, a=0.45 * ar)
        for q, n in enumerate(r):
            item(k, n, x + 28 + q * 44, yy + rowh / 2, 0.26, ar)
        k.line([(x, yy + rowh), (x + w, yy + rowh)], GREY, 1.5, a=ar)
        if dots:
            for j in range(len(cols)):
                ad = 1.0 if t_dots is None else ap(k, t_dots + 0.04 * (i * len(cols) + j), 0.3)
                k.rect(x + 150 + cw * (j + 0.5) - 5, yy + rowh / 2 - 5, 10, 10, INK, r=5, a=ad * ar)
    k.line([(x + 140, max(y, top or y)), (x + 140, y + 50 + rowh * len(rows))], GREY, 2, a=1.0 if t_cols is None else ap(k, t_cols, 0.4))


PIZZA_ROW = [.4, .3, .2, .1]          # the pizza's row of the table, as shares: garlic bread 0.4, then three more
PIZZA_ITEMS = ["garlic-bread", "cola", "wings", "ice-cream"]     # the items of those four tiles, in order; the pizza is in the basket, so it is not offered


def s17(k):                                         # P5 beat 1: the table draws: rows, then columns, then a dot in each cell
    room(k, "office")
    x, y, w = dashboard(k)
    head_text(k, "bought together", y)
    table(k, x + 20, y - 10, w - 40, at(k, "row"), at(k, "column"), at(k, "count"), top=DASH_Y + 84)


def s18(k):                                         # P5 beat 2: the pizza's row lit, 10 and 4; copied under the table as a row of shares; 0.4
    room(k, "office")
    x, y, w = dashboard(k)
    tr, t10, t4, td, t04 = at(k, "pizza's"), at(k, "10"), at(k, "4"), at(k, "divide"), at(k, "0.4")
    table(k, x + 20, y - 20, w - 40, lit=0 if k.t >= tr else None, dots=False, top=DASH_Y + 84)         # the divider starts below the header strip (it ends at DASH_Y + 84)
    cw = (w - 40 - 150) / 4
    k.num("10", x + 20 + 100, y - 20 + 50 + 25 + 18, 34, t10, TOM)
    k.num("4", x + 20 + 150 + cw * 0.5, y - 20 + 50 + 25 + 18, 34, t4, TOM)
    p = eio(k.p(td + 0.2, 0.9))
    if p > 0:                                            # a copy of the row travels down to become a row of shares
        ry = lerp(y - 20 + 50 + 4, y + 250, p)
        share_row(k, x + 120, ry, PIZZA_ROW, 380, None, 10, lerp(40, 60, p), a=clamp(p * 4), names=PIZZA_ITEMS)
    k.num("0.4", x + 120 + 27, y + 250 + 40, 30, t04, TOM)          # on the garlic bread tile, left of its picture


def s19(k):                                         # P5 beat 3: your basket picks the row; the row of shares becomes the suggestion row; a new row
    room(k, "office")
    x, y, w = dashboard(k, 70, DASH_Y, 0.8)
    tb, ts, tw, tg, tn = at(k, "basket"), at(k, "suggestion"), at(k, "wide"), at(k, "garlic"), at(k, "new")
    pr = 0 if k.t < tg + 0.9 else 1                      # the row the pointer rests on: pizza, then pizza and garlic bread
    table(k, x + 10, y - 10, w - 20, lit=pr, dots=False, rowh=40)
    new = [0, .45, .25, .2]                              # the row after garlic bread: garlic bread is in the basket, so it is not offered
    names = ["garlic-bread", "cola", "wings", "ice-cream"]
    share_row(k, x + 120, y + 208, mixl(PIZZA_ROW, new, eio(k.p(tn, 0.8))), 300, None, 8, 34, names=names)      # the second row lands under the table when the new row lands
    stage_kiosk(k, 1010, ["pepperoni-large"] + (["garlic-bread"] if k.t >= tg else []), None, times=[-9, tg + 0.2], s=0.78)
    cur = mixl([.25] * 4, PIZZA_ROW, eio(k.p(tw, 0.8)))
    cur[0] *= 1 - eio(k.p(tg - 0.05, 0.25))               # garlic bread leaves the offered row before it drops into the basket (at tg + 0.2)
    cur = mixl(cur, new, eio(k.p(tn, 0.8)))
    band_row(k, 1010, FLOOR, 0.78, cur, names, a=ap(k, ts, 0.5))
    row_y = y - 10 + 50 + pr * 40 + 20
    arrow(k, (880, 300), (x + w - 30, row_y), TOM, p=ap(k, tb, 0.7))
    pt = eio(k.p(ts - 0.4, 1.0)) * (1 - ap(k, ts + 0.8, 0.3))   # the row of shares travels to the kiosk
    if pt > 0:
        share_row(k, lerp(x + 120, 840, pt), lerp(y + 208, 360, pt), PIZZA_ROW, 300 * lerp(1, 0.5, pt), None, 8, 34, a=1 - pt * 0.5, names=names)


def s20(k):                                         # P6 beat 1: the grid, every basket at full strength; the one basket holding all three glows; 1 in 20; 0.05
    room(k, "office")
    x, y, w = dashboard(k)
    tc, t1, tb, t20, t05 = at(k, "count"), at(k, "1"), at(k, "basket"), at(k, "20"), at(k, "0.05")
    draw_grid(k, x, y, ["plain"] * 20, 0.0)
    gx, gy = grid_xy(19, x, y)
    lit_glow(k, gx - 10, gy - 10, BASKET_W * GS + 20, BASKET_H * GS + 20, ap(k, t1, 0.4) * (0.7 + 0.3 * math.sin(k.t * 5)))
    k.spr("basket-small-lit", gx, gy, GS, ap(k, t1, 0.4), anchor="tl")
    for i, n in enumerate(["pepperoni-large", "garlic-bread", "cola"]):
        item(k, n, gx + 14 + i * 16, gy + 26, 0.2, ap(k, t1, 0.4))
    k.num("1", x + 440, y + 60, 60, t1, TOM, align="c")
    k.text("basket in", x + 520, y + 60, 40, INK, "hand", a=ap(k, tb, 0.3))
    k.num("20", x + 620, y + 60, 60, t20, INK)
    k.num("0.05", x + 520, y + 160, 80, t05, TOM)
    k.who("head-office-analyst", 1090, FLOOR, 0.85, flip=True)


def s21(k):                                         # P6 beat 2: three tiles multiplied; the running product on page one; the same number
    room(k, "office")
    t05a, ttim, t04, t02a, t02b, ttim2, t025, t005, tsame, tsh, tleft = (
        at(k, "0.5"), at(k, "times"), at(k, "0.4"), at(k, "0.2"), at(k, "0.2", 2), at(k, "times", 2), at(k, "0.25"), at(k, "0.05"),
        at(k, "same"), at(k, "share"), at(k, "left"))
    rows = [[.5, .2, .2, .1], [.4, .3, .2, .1], [.25, .4, .35]]       # row three: after the pizza and the garlic bread only three items are left
    row_names = [["pepperoni-large", "garlic-bread", "cola", "wings"], ["garlic-bread", "cola", "wings", "ice-cream"], ["cola", "wings", "ice-cream"]]
    for r, ts in enumerate([at(k, "0.5"), at(k, "0.4"), at(k, "0.25")]):
        a = ap(k, ts - 0.6, 0.5)
        share_row(k, 40, 80 + r * 120, rows[r], 300, None, 8, 64, a=a, outline=0, names=row_names[r])
        k.num(["0.5", "0.4", "0.25"][r], 40 + rows[r][0] * 300 / 2, 80 + r * 120 + 100, 30, ts, TOM)
    for r, t in enumerate([ttim, ttim2]):
        cross(k, 40 + rows[r][0] * 300 / 2 + 50, 80 + r * 120 + 92, 9, a=ap(k, t, 0.3))
    k.who("head-office-analyst", 690, FLOOR, 0.85)
    book(k, 880, 430, 0.9, lines=[("0.5", t05a, None), ("0.2", t02a, None), ("0.05", t005, pulse(k, tsame, 0.8))])
    gx, gy = 980, 70
    s_ = 0.5
    st = ["plain"] * 20
    if k.t >= tsh:                                       # the replay: half kept, then the bracket of scene 15, then the one basket
        q = (k.t - tsh) / max(0.1, tleft + 0.5 - tsh)
        st = ["plain" if i < 10 else "faint" for i in range(20)] if q < 0.4 else ["lit" if i < 4 else "faint" for i in range(20)] if q < 0.75 else ["lit" if i == 0 else "faint" for i in range(20)]
    pile(k, gx, gy, st, 5, s_)
    k.num("0.05", gx + 85, gy + 170, 34 * (1 + 0.25 * pulse(k, tsame, 0.8)), t005, TOM)


def s22(k):                                         # P6 beat 3: backwards; arrows up page one; the tiles pulse
    room(k, "office")
    t02, t05, t04, t005, t02b, t025 = at(k, "0.2"), at(k, "0.5"), at(k, "0.4"), at(k, "0.05"), at(k, "0.2", 2), at(k, "0.25")
    bx, by, bs = 800, 400, 1.7
    book(k, bx, by, bs, lines=[("0.5", -9, pulse(k, t05, 0.7)), ("0.2", -9, pulse(k, t02, 0.7)), ("0.05", -9, pulse(k, t005, 0.7))])
    x0 = bx - 150 * bs + 216 * bs
    for i, (t, ya, yb) in enumerate([(t02, 1, 0), (t005, 2, 1)]):
        ay, by_ = by - 110 * bs + (96 + ya * 30) * bs, by - 110 * bs + (96 + yb * 30) * bs
        arrow(k, (x0 + 70 * bs / 1.7, ay - 22), (x0 + 70 * bs / 1.7, by_ + 8), TOM, p=ap(k, t, 0.6))
    for i, (w, t, n, num) in enumerate([(150, t05, "pepperoni-large", "0.5"), (120, t04, "garlic-bread", "0.4"), (75, t025, "cola", "0.25")]):
        y = 80 + i * 120                                  # the three outlined tiles of scene 21, in its order, at its widths
        item_tile(k, n, 40, y, w, 64, outline=True)
        lit_glow(k, 32, y - 8, w + 16, 80, pulse(k, t, 0.9))
        k.num(num, 40 + w + 50, y + 44, 40, t, TOM)


def s23(k):                                         # P7 beat 1: the Shift Manager adds the three tiles; 1.15; the mark runs past the end of the ruler
    room(k, "office")
    tt, t115, tm = at(k, "three"), at(k, "1.15"), at(k, "more")
    k.who("shift-manager", 190, FLOOR, 0.9)
    k.spr("clipboard", 520, 300, 1.5, anchor="c")
    for i in range(3):
        p = k.p(tt + 0.35 * i, 0.5)
        item_tile(k, ["pepperoni-large", "garlic-bread", "cola"][i], 440, 190 + i * 62 - (1 - eo(p)) * 60, 160, 46, a=clamp(p * 3))
        if i < 2:
            plus(k, 520, 190 + i * 62 + 54, 8, a=ap(k, tt + 0.35 * i + 0.4, 0.3))
    ring(k, 462, 375, 120, 46, ap(k, t115, 0.3))
    k.num("1.15", 522, 410, 36, t115, TOM)
    rs, rx, ry = 0.8, 780, 600
    k.spr("ruler-0-1", rx, ry, rs, anchor="bc")
    x0 = rx - 350 * rs + RULER["left"] * rs
    x1 = rx - 350 * rs + RULER["right"] * rs
    mx = lerp(x0, x0 + 1.15 * (x1 - x0), eio(k.p(t115 + 0.2, 1.0)))
    k.spr("basket-small-lit", mx - 18, ry - 74, 0.5, ap(k, t115, 0.3), anchor="tl")
    k.bubble("More than every basket there is?", 215, 300, tm, None, box=(30, 90))


LABELS_24 = ["all baskets", "with a pizza", "and garlic bread", "and a cola"]


def s24(k):                                         # P7 beat 2: a video call; OUT OF HOW MANY?; four nested boxes; each tile flies to its box; the plus signs fall off
    room(k, "office")
    to, tsh, tsm, tad = at(k, "out"), at(k, "share"), at(k, "smaller"), at(k, "added")
    k.spr("dashboard", 300, 10, 0.62, anchor="tl")                       # glass x 322 to 749, y 31 to 268
    k.spr("video-call-window", 460, 46, 0.6, anchor="tl")                # the call, on the screen; the analyst sits inside it
    k.who("head-office-analyst-seated", 568, 196, 0.28)
    k.bubble("OUT OF HOW MANY?", 690, 130, to, to + 2.4, box=(790, 60))
    boxes, cells = nested_boxes(330, 470, 0.62)
    for i, b in enumerate(boxes):
        dashed(k, *b, [SOFT, TOM, BASIL, CRUST][i], a=ap(k, tsh - 1.0 + 0.3 * i, 0.4))
    for cx, cy, lvl in cells:
        k.spr("basket-small-plain", cx, cy, 0.62, ap(k, tsh - 1.2, 0.5), anchor="c")
    cbx, cby = 140, 230                                                  # the clipboard, clear of the screen
    k.spr("clipboard", cbx, cby, 1.2, anchor="c")
    fall = eio(k.p(tad, 0.8))
    for i in range(3):                                    # the clipboard keeps its three tile pictures; the flying tiles are copies; the plus signs fall
        ty = cby - 75 + i * 56
        item_tile(k, ["pepperoni-large", "garlic-bread", "cola"][i], cbx - 55, ty, 110, 38)
        if i < 2:
            plus(k, cbx, ty + 47 + fall * 220, 7, a=1 - fall)
    for i, lab in enumerate(LABELS_24):                   # each box named, at the left, with a leader to its edge
        bx, by = boxes[i][0], boxes[i][1]
        k.text(lab, 255, by + 14, 15, INK, "hand", "r", a=ap(k, tsh - 1.0 + 0.3 * i, 0.4))
        k.line([(260, by + 9), (bx, by + 9)], GREY, 1.5, a=ap(k, tsh - 1.0 + 0.3 * i, 0.4))
    for i in range(3):                                    # each tile flies to the top edge of the box it is a share of
        p = eio(k.p(tsh + 0.5 * i, 1.0))
        bx, by = boxes[i][0] + boxes[i][2] - 90, boxes[i][1] - 11
        fx, fy = cbx - 40, cby - 66 + i * 56
        x, y = lerp(fx, bx, p), lerp(fy, by, p)
        item_tile(k, ["pepperoni-large", "garlic-bread", "cola"][i], x, y, lerp(70, LAND_W, p), lerp(30, 22, p), a=clamp(p * 4))


def s25(k):                                         # P7 beat 3: a pile only shrinks; an item can keep or drop baskets, never add; the bar over the growing meal
    room(k, "office")
    tm, tk, ta, tl, tm2, tlk, tb = at(k, "more"), at(k, "keep"), at(k, "away"), at(k, "never"), at(k, "meal"), at(k, "likelier"), at(k, "beginning")
    boxes, cells = nested_boxes(420, 90, 0.8)
    pizza_box = boxes[1]
    dashed(k, *pizza_box, TOM)
    dashed(k, *boxes[0], SOFT)
    item(k, "garlic-bread", 300, 170, 0.5, ap(k, tm - 0.3, 0.4) * (1 - ap(k, tk + 2.0, 0.4)))
    clear = boxes[0][1] + boxes[0][3] + 14 + BASKET_H * 0.8 / 2 - cells[0][1]       # far enough that the top row of dropped baskets lies wholly below the outer box's bottom edge
    for cx, cy, lvl in cells:
        drop = eio(k.p(tm + 0.6, 0.9)) if lvl == 1 else 0.0          # the baskets that lack the item drop out of the box
        k.spr("basket-small-plain" if lvl >= 1 else "basket-small-faint", cx, cy + clear * drop, 0.8, 1 - drop * 0.7, anchor="c")
    p = k.p(tl, 1.6)                                     # a basket from outside tries the edge and is turned back
    bounce = math.sin(math.pi * clamp(p)) if p < 1 else 0.0
    k.spr("basket-small-plain", 130 + bounce * 150, 200, 0.8, ap(k, tl - 0.4, 0.4), anchor="c")
    steps = [440, 440, 340, 230]
    n = sum(1 for t in (tm2, tm2 + 0.9, tlk, tb) if k.t >= t)
    names = ["pepperoni-large", "garlic-bread", "cola", "wings"]
    for i in range(4):
        item(k, names[i], 470 + i * 110, 530, 0.5, ap(k, (tm2, tm2 + 0.9, tlk, tb)[i], 0.4))
    cur = steps[0]
    for i, t in enumerate((tm2, tm2 + 0.9, tlk, tb)):
        cur = lerp(cur, steps[i], eio(k.p(t + 0.3, 0.5)))
    if n:
        k.line([(430, 460), (430 + cur, 460)], TOM, 9, a=ap(k, tm2, 0.3))


def s26(k):                                         # P8 beat 1: which extra gets the first tile; two tiles tried and set aside; a side worth 6; half the baskets add it
    room(k)
    td, tl, ts, t6, th = at(k, "dearest"), at(k, "likeliest"), at(k, "side"), at(k, "6"), at(k, "half")
    kiosk(k, 300, FLOOR, 0.9)
    _, (bx, by, bw, bh) = kscreen(300, FLOOR, 0.9)
    dashed(k, bx, by + 8, 64, 58)
    p1, p2 = k.p(td, 1.8), k.p(tl, 1.8)
    for p, x0, w, lab in ((p1, 640, 120, True), (p2, 800, 230, False)):
        if p <= 0:
            continue
        q = math.sin(math.pi * clamp(p / 1.0)) if p < 1 else 0.0                  # goes to the first place, then is set aside
        x = lerp(x0, bx, q) if p < 1 else x0
        y = lerp(150, by + 8, q)
        item_tile(k, "wings" if lab else "ice-cream", x, y, lerp(w, 64, q * 0.8), lerp(96, 58, q * 0.6), a=clamp(p * 4))
        if lab:
            k.spr("price-label-blank", x + 20, y - 94, 1.0, clamp(p * 4), anchor="tl")      # above the tile, clear of its picture
    a = ap(k, ts, 0.4)
    item(k, "side", 700, 330, 0.8, a)
    k.spr("price-label-blank", 760, 280, 0.8, a, anchor="tl")
    k.num("6", 810, 335, 40, t6, TOM)
    for i in range(6):
        x = 520 + i * 80
        st = "lit" if (i % 2 == 0 and k.t >= th) else "plain"
        k.spr(f"basket-small-{st}", x, 480, 0.9, ap(k, ts + 0.5, 0.4), anchor="tl")
        if st == "lit":
            e = eo(k.p(th + 0.15 * (i // 2), 0.5))
            item(k, "side", lerp(700, x + 31, e), lerp(330, 500, e), lerp(0.8, 0.3, e), 1 - e * 0.1)


def s27(k):                                         # P8 beat 2: 0.5 times 6, plus 0.5 times nothing: 3; nobody pays 3; the average over many showings
    room(k)
    t = [at(k, "0.5"), at(k, "times"), at(k, "6"), at(k, "plus"), at(k, "0.5", 2), at(k, "times", 2), at(k, "nothing"), at(k, "3"), at(k, "customer"), at(k, "many"), at(k, "chance")]
    for i in range(6):
        k.spr("basket-small-lit" if i % 2 == 0 else "basket-small-plain", 40 + i * 62, 60, 0.8, anchor="tl")
        if i % 2 == 0:
            item(k, "side", 40 + i * 62 + 28, 84, 0.22)
    x = 60
    for txt, ti, sz in (("0.5", t[0], 46), ("times", t[1], 34), ("6", t[2], 46), ("plus", t[3], 34), ("0.5", t[4], 46), ("times", t[5], 34)):
        k.num(txt, x + k.tw(txt, sz) / 2, 210, sz, ti, TOM if txt[0] in "06" else INK)
        x += k.tw(txt, sz) + 18
    a = ap(k, t[6], 0.4)
    k.spr("basket-small-plain", x + 4, 170, 0.8, a, anchor="tl")
    item(k, "cola", x + 4 + 28, 200, 0.2, a)
    k.num(": 3", x + 120, 210, 52, t[7], TOM)
    kiosk(k, 940, FLOOR, 0.78)                                # the screen's bezel starts at x 828, clear of the item the customer holds out
    k.who("customer-a", 650, FLOOR, 0.85)
    pay = math.sin(k.t * 2.2) > 0
    if k.t >= t[8]:
        item(k, "side" if pay else "cola", 790, 440, 0.3, 0.9)
    y0 = 420                                           # the worth hangs between what is paid and nothing, with nobody under it
    k.rect(110, y0, 340, 14, DOUGH, r=7, stroke=INK, sw=2.5)
    k.spr("price-label-blank", 450, y0 - 70, 0.5, anchor="tl", a=ap(k, t[2], 0.4))       # the label of what is paid, 6
    k.num("6", 482, y0 - 36, 30, t[2], TOM)
    k.spr("basket-small-plain", 70, y0 - 60, 0.7, anchor="tl", a=ap(k, t[7], 0.4))
    k.line([(280, y0 - 26), (280, y0)], INK, 3, a=ap(k, t[7], 0.4))
    k.num("3", 280, y0 - 36, 36, t[7], TOM)
    p = ap(k, t[9], 0.5)
    k.rect(110, 560, 340, 22, WHITE, r=8, stroke=INK, sw=2.5, a=p)
    wob = 0.35 * math.sin(k.t * 9) * (1 - eio(k.p(t[10], 0.8))) if k.t >= t[9] else 0.0
    k.rect(112, 562, 336 * clamp(0.5 + wob), 18, TOM, r=7, a=p)
    for j in range(6):                                  # many showings flick past
        if k.t >= t[9]:
            f = (k.t * 4 + j * 0.37) % 1
            item(k, "side" if (j % 2) else "cola", 500 + f * 80, 500 + j * 10, 0.16, (1 - f) * 0.7)


def s28(k):                                         # P8 beat 3: the plain average, (6 + 0) / 2, 3; EQUAL CHANCES; a second kiosk, one basket in six; 1; the 3 struck
    room(k)
    tav, t3, te, tw, t1, tn = at(k, "average"), at(k, "3"), at(k, "equal"), at(k, "where"), at(k, "worth"), at(k, "not")
    k.text("(6 + 0) / 2", 480, 170, 52, INK, "hand", a=ap(k, tav, 0.4))
    k.text("=", 690, 170, 52, TOM, "hand", "l", a=ap(k, t3, 0.3))
    x3 = 690 + k.tw("= ", 52)
    k.text("3", x3, 170, 52, TOM, "hand", "l", a=ap(k, t3, 0.3))
    k.line([(x3 - 4, 152), (x3 + k.tw("3", 52) + 4, 152)], TOM, 7, p=ap(k, tn, 0.4))       # the strike runs through the 3 only
    kiosk(k, 330, FLOOR, 0.7)
    kiosk(k, 870, FLOOR, 0.7)
    a = ap(k, tw, 0.5)
    for pl, sts, al in ((460, ["lit", "lit", "lit", "plain", "plain", "plain"], ap(k, te - 0.3, 0.4)), (1000, ["lit", "plain", "plain", "plain", "plain", "plain"], a)):
        for (cx, cy), st in zip(pile(k, pl, 520, sts, 3, 0.5, al), sts):      # each kiosk's six baskets stand beside it, clear of the stand
            if st == "lit":
                item(k, "side", cx, cy + 2, 0.14, al)                          # fries in the highlighted ones, as in scenes 26 and 27
    k.keyword("EQUAL CHANCES", te, None, y=96)
    k.num("1", 1061, 505, 56, t1, TOM)


def s29(k):                                         # P8 beat 4: head office ranks the row by that number; the list sorts; THE MATHS NAMES
    room(k)
    tr, ti, tp = at(k, "ranks"), at(k, "idea"), at(k, "published")
    kiosk(k, 150, FLOOR, 0.62)
    kiosk(k, 1050, FLOOR, 0.62)
    x, y, w = dashboard(k, 280, 170, 0.64)                 # below the part card's band (y 48 to 144)
    names = ["side", "wings", "cola", "garlic-bread"]
    lens = [320, 250, 200, 150]
    start = [2, 0, 3, 1]                                  # each bar's place before the list sorts itself
    ps = eio(k.p(tr + 0.2, 1.0))
    for i in range(4):
        slot = lerp(start[i], i, ps)
        yy = y + 8 + slot * 52
        item(k, names[i], x + 40, yy + 14, 0.3)
        k.rect(x + 70, yy, lens[i] * 0.8, 24, TOM if i == 0 else DOUGH, r=6, stroke=INK, sw=2)
    for xx in (150, 1050):
        band_row(k, xx, FLOOR, 0.62, [.4, .3, .3], ["side", "wings", "cola"], outline=0 if k.t >= tr + 1.2 else None)
    k.tag("OUR STORY'S RANKING", 480, 100, tr, k.n1 - 0.2, size=24)        # both tags stay to the join and are gone before the part card comes
    k.tag("PUBLISHED RESEARCH", 740, 100, tp, k.n1 - 0.2, size=18)
    k.partcard("THE MATHS NAMES", k.n1 + 0.05, k.T, over=True)             # the part label comes after the join


def s30(k):                                         # P9 beat 1: two groups lit inside the one grid, a tile for each as its share of the whole grid, one over the other; the tile of scene 15 named
    room(k, "office")
    x, y, w = dashboard(k)
    tc, tb, tf, td = at(k, "conditional"), at(k, "both"), at(k, "first"), at(k, "divided")
    fade = eio(k.p(tf + 0.2, 0.5))                           # the rest fades once the first tile is drawn, in time to be seen at the end
    gw = 5 * BASKET_W * GS + 4 * 6                       # the drawn width of the whole grid (five baskets, four gaps) is the unit of both new tiles
    for i in range(20):
        gx, gy = grid_xy(i, x, y)
        grp = 2 if i < 4 else 1 if i < 10 else 0
        st = "lit" if (i < 4 and k.t >= tb) or (4 <= i < 10 and k.t >= tf) else "plain"
        k.spr(f"basket-small-{st}", gx, gy, GS, 1 - (fade * 0.85 if grp == 0 else 0.0), anchor="tl")
    gx0, gy0 = grid_xy(0, x, y)
    ring(k, gx0 - 3, gy0 - 2.5, 4 * BASKET_W * GS + 3 * 6 + 6, BASKET_H * GS + 5, ap(k, tb, 0.3), TOM)       # the four bread baskets, 3 px to spare, 3 px clear of the fifth
    ring(k, gx0 - 10, gy0 - 10, gw + 20, 2 * (BASKET_H * GS + 4) + 14, ap(k, tf, 0.3), BASIL)
    tx = x + 390
    item_tile(k, "garlic-bread", tx, y + 40, 4 / 20 * gw, 50, a=ap(k, tb + 0.3, 0.4))
    item_tile(k, "pepperoni-large", tx, y + 130, 10 / 20 * gw, 50, a=ap(k, tf + 0.3, 0.4))
    k.line([(tx - 10, y + 106), (tx + 10 / 20 * gw + 10, y + 106)], INK, 4, p=ap(k, td, 0.5))
    tx2, ty2 = tx, y + 210
    item_tile(k, "garlic-bread", tx2, ty2, 0.4 * ROWU * 0.5, 50, a=ap(k, tc, 0.4), outline=True)
    k.tag("CONDITIONAL PROBABILITY", tx2 + 50, ty2 + 80, tc, None, size=20)


def s31(k):                                         # P9 beat 2: tile times tile times tile, THE CHAIN RULE; then the side and the settled bar, EXPECTED VALUE
    room(k)
    tt, tch, ts, t3, te = at(k, "tile"), at(k, "chain"), at(k, "side's"), at(k, "3"), at(k, "expected")
    gone = 1 - ap(k, ts - 0.2, 0.4)
    for i, w in enumerate([150, 100, 80]):
        tile(k, 160 + i * 220, 190, w, "item", 80, outline=True, a=ap(k, tt + 0.25 * i, 0.3) * gone)
        item(k, ["pepperoni-large", "garlic-bread", "cola"][i], 160 + i * 220 + w / 2, 230, 0.4, ap(k, tt + 0.25 * i, 0.3) * gone)
        if i < 2:
            cross(k, 160 + i * 220 + w + 36, 230, 10, a=ap(k, tt + 0.25 * i + 0.2, 0.3) * gone)
    k.tag("THE CHAIN RULE", 400, 130, tch, ts - 0.2, size=30)
    a = ap(k, ts, 0.5)
    item(k, "side", 330, 380, 0.8, a)
    k.spr("price-label-blank", 390, 330, 0.8, a, anchor="tl")
    k.rect(560, 380, 330, 34, DOUGH, r=10, stroke=INK, sw=3, a=a)
    k.rect(562, 382, 166 * ap(k, t3, 0.5), 30, TOM, r=8, a=a)
    k.num("3", 728, 365, 44, t3, TOM)
    k.tag("EXPECTED VALUE", 725, 470, te, None, size=26)


def strip_pair(k, y, kind, labels, t0=0.0):
    """A strip of two items or words and an empty slot, drawn to match the other."""
    for i, lab in enumerate(labels):
        if kind == "item":
            item_tile(k, ["pepperoni-large", "garlic-bread"][i], 130 + i * 150, y, 130, 80, a=ap(k, t0, 0.4))
        else:
            tile(k, 130 + i * 150, y, 130, kind, 80, a=ap(k, t0, 0.4))
        k.text(lab, 130 + i * 150 + 65, y + 80 + 24, 24, INK, "hand", "c", a=ap(k, t0, 0.4))      # under the tile, never over its face
    dashed(k, 130 + 2 * 150, y, 130, 80, a=ap(k, t0, 0.4))


def s32(k):                                         # P9 beat 3: two strips, a row with gaps over the basket's slot, a word row edge to edge over the sentence's slot
    room(k)
    ti, tw_, ts, tl = at(k, "item"), at(k, "word"), at(k, "same"), at(k, "language")
    strip_pair(k, 190, "item", ["pizza", "bread"], ti - 0.8)
    row_gaps(k, 400, 60, [100, 70, 50], ["item"] * 3, 10, 76, a=ap(k, ti, 0.4), names=["cola", "wings", "ice-cream"])
    strip_pair(k, 480, "word", ["two", "large"], tw_ - 0.8)
    sh = [.34, .2, .16, .12, .1, .08]
    next_row(k, "s32", 400 - 0, 360, sh, None, h=76, a=ap(k, tw_, 0.4))
    k.text("pepperoni", 400 + fit(sh, NEXT_ROWS["s32"])[0] / 2, 360 + 76 + 24, 24, INK, "hand", a=ap(k, tw_ + 0.3, 0.4))
    a = ap(k, ts, 0.4)
    k.line([(985, 120), (1015, 120), (1015, 520), (985, 520)], TOM, 5, a=a, p=ap(k, ts, 0.8))
    k.tag("THE SAME JOB", 1098, 330, ts, None, size=24)
    k.keyword("A LANGUAGE MODEL", tl, None, y=640, size=44)


def page(k, x, y, s=1.0, a=1.0):
    """A page of text: white and opaque, shrinking to nothing at the board (never faded, which would turn it grey)."""
    if s <= 0.02:
        return
    x, y = x + 35 * (1 - s), y + 45 * (1 - s)
    k.rect(x, y, 70 * s, 90 * s, WHITE, r=4, stroke=INK, sw=2.5, a=a)
    for i in range(4):
        k.line([(x + 10 * s, y + (18 + i * 17) * s), (x + (50 - 8 * (i % 2)) * s, y + (18 + i * 17) * s)], SOFT, 2.5, a=a)


def s33(k):                                         # P10 beat 1: baskets flow into the dashboard; pages of text flow toward the blank tally board
    room(k, "office")
    tt, tb = at(k, "text"), at(k, "baskets")
    x, y, w = dashboard(k, 30, 90, 0.6)
    for j in range(10):
        t0 = 0.2 + j * 0.45
        p = eio(k.p(t0, 1.0))
        if p > 0:
            k.spr("basket-small-plain", lerp(x + 40 + (j % 4) * 90, x + 30 + (j % 5) * 60, p), lerp(y - 70, y + 40 + (j // 5) * 70, p), 0.5, anchor="tl")
    board(k, 850, 300, 1.7, ap(k, tt - 0.4, 0.5))
    k.tag("THE TALLY BOARD", 850, 66, tt, None, size=28)
    for j in range(4):
        p = eio(((k.t - (tt + j * 0.7)) / 1.8))
        if 0 < p < 1:
            page(k, lerp(520, 700, p), lerp(480 - j * 20, 330, p), 1.0 if p < 0.85 else (1 - p) / 0.15)      # white all the way, then it shrinks into the board


def board(k, cx, cy, s=1.0, a=1.0):
    """The tally board with its slate cleared: the printed tally marks are covered so the board starts blank. Returns the slate (x, y, w, h)."""
    k.spr("tally-board", cx, cy, s, a, anchor="c")
    x0, y0 = cx - 160 * s, cy - 120 * s
    k.rect(x0 + 46 * s, y0 + 50 * s, 229 * s, 145 * s, "#34383A", r=4 * s, a=a)
    return x0 + 46 * s, y0 + 50 * s, 229 * s, 145 * s


def s34(k):                                         # P10 beat 2: three sentences chalked; every I ringed; arrows to the am; am after I, 2 of 3; the entry in the order book
    room(k, "office")
    t3, ti, tf, t2, tn = at(k, "three"), at(k, "i"), at(k, "follows"), at(k, "2"), at(k, "3")
    sx, sy, sw, sh = board(k, 350, 350, 2.1)
    size = 38
    sents = [["I", "am", "Sam"], ["Sam", "I", "am"], ["I", "do", "not", "like", "green", "eggs", "and", "ham"]]
    pos = []
    for r, ws in enumerate(sents):
        yy = sy + 62 + r * 66
        xx = sx + 22
        row = []
        for wd in ws:
            row.append((xx, k.tw(wd, size), yy, wd))
            xx += k.tw(wd + " ", size)
        pos.append(row)
        ar = ap(k, t3 + 0.3 * r, 0.4)
        for (px, pw, py, wd) in row:
            k.text(wd, px, py, size, "#FFFDF8", "hand", "l", a=ar)
    rings = [pos[0][0], pos[1][1], pos[2][0]]
    for (px, pw, py, wd) in rings:
        ring(k, px - 8, py - size + 4, pw + 16, size + 12, ap(k, ti, 0.4), CHEESE)
    arr = [(pos[0][0], pos[0][1]), (pos[1][1], pos[1][2])]
    for i, (a_, b_) in enumerate(arr):
        arrow(k, (a_[0] + a_[1] / 2, a_[2] + 12), (b_[0] + b_[1] / 2, b_[2] + 12), CHEESE, 3.5, p=ap(k, tf + 0.3 * i, 0.5))
    k.text("am after I:", sx + 22, sy + sh - 18, 34, "#FFFDF8", "hand", "l", a=ap(k, tf + 0.6, 0.4))
    k.num("2", sx + 22 + k.tw("am after I: ", 34) + 8, sy + sh - 18, 34, t2, CHEESE, align="l")
    k.text("out of", sx + 22 + k.tw("am after I: 2 ", 34) + 16, sy + sh - 18, 34, "#FFFDF8", "hand", "l", a=ap(k, tn - 0.5, 0.4))
    k.num("3", sx + 22 + k.tw("am after I: 2 out of ", 34) + 26, sy + sh - 18, 34, tn, CHEESE, align="l")
    p = eio(k.p(t2 + 0.2, 1.0))                              # cued on "2", so the entry is in the book before the narration ends
    book(k, 960, 400, 1.2, lines=[("am | I", t2 + 0.9, None)])
    arrow(k, (sx + sw - 10, sy + sh - 30), (lerp(sx + sw - 10, 810, p), lerp(sy + sh - 30, 420, p)), SOFT, p=p)


def s35(k):                                         # P10 beat 3: [meet] the Head Chef; a strip of tokens and a row over the empty slot; TRAINED, NOT COUNTED
    room(k)
    tt, te, tk = at(k, "trained"), at(k, "every"), at(k, "token")
    out = eio(k.p(0.1, 1.0))
    if out < 1:
        board(k, lerp(350, -260, out), 350, 2.1)
    xh, mh = _walk(k, 1320, 1020, 0.2, 1.7)
    k.who("head-chef", xh, FLOOR, 0.75, walk=mh)
    k.namecard("THE HEAD CHEF", "the brilliant superstar", 30, 30, 0.2, k.n0 + 0.3)
    for i in range(4):
        tile(k, 60 + i * 140, 470, 120, "word", 80)
    dashed(k, 60 + 4 * 140, 470, 120, 80)
    next_row(k, "s35", 330, 290, [.3, .22, .18, .14, .1, .06], h=90, a=ap(k, te, 0.6))
    k.keyword("TRAINED, NOT COUNTED", tt, None, y=120)


def s36(k):                                         # P10 beat 4: the strip grows; one tile taken from each row; times signs; page one with a line of crumbs for each step
    room(k)
    tc, tw_, tm = at(k, "chance"), at(k, "whole"), at(k, "multiplied")
    k.who("head-chef", 1070, FLOOR, 0.7)
    rows = [[.5, .3, .2], [.3, .5, .2], [.4, .4, .2]]
    pick = [0, 1, 0]
    ts = [tc, tw_ + 0.3, tm - 0.5]
    for i in range(3):
        a = ap(k, ts[i], 0.4)
        x0 = 70 + i * 230
        tile(k, x0, 220, 150, "word", 80, a=a)
        next_row(k, "s36", x0, 340, rows[i], None, h=70, a=a)
        xi = x0 + sum(fit(rows[i], 150)[:pick[i]])
        tile(k, xi, 340, fit(rows[i], 150)[pick[i]], "word", 70, a=a, outline=True)
        if i < 2:
            cross(k, x0 + 190, 262, 10, a=ap(k, ts[i + 1], 0.3))
    lens = [90, 70, 70]
    book(k, 560, 540, 0.9, crumbs=[(lens[i], ts[i] + 0.3) for i in range(3)])


def meal_dash(k):
    """The back office dashboard of P11, moved left, headed baskets counted."""
    room(k, "office")
    x, y, w = dashboard(k, x=40)
    k.text("baskets counted", 40 + 240, y - 22, 26, INK, "head", "l")
    return x, y, w


def meal_row(k, x, y):
    """The pile row on the glass: scale, left edges, top, basket height, rule y."""
    s20, xs = lined_row(x + 4, PILE_N, PILE_U)
    ry = y + 130
    bh = BASKET_H * s20
    return s20, xs, ry, bh, ry - 26


BOOK_X = 955                                             # the order book of P11, left enough for the LOSS tags to stand just off its right edge, level with page two
HALVING_LEFT = (10, 5, 2.5, 1.25, 0.625)                 # baskets left after each halving of the pile of 20


def draw_pile_baskets(k, xs, ry, s20, lit_n, cola=0.0):
    """n baskets from the left stay lit; the rest go faint. Lit baskets hold the meal the figures show."""
    n_lit = int(round(lit_n))
    bw, bh = BASKET_W * s20, BASKET_H * s20
    cy = ry + bh * 0.58
    for i, px in enumerate(xs):
        st = "lit" if i < n_lit else "faint"
        k.spr(f"basket-small-{st}", px, ry, s20, anchor="tl")
        if i >= n_lit:
            continue
        if i == 0:
            item(k, "pepperoni-large", px + bw * 0.28, cy, 0.11)
            item(k, "garlic-bread", px + bw * 0.52, cy, 0.10)
            item(k, "cola", px + bw * 0.76, cy, 0.11)
        elif i < 4:
            item(k, "pepperoni-large", px + bw * 0.36, cy, 0.13)
            item(k, "garlic-bread", px + bw * 0.68, cy, 0.12)
        elif i < 10:
            item(k, "pepperoni-large", px + bw * 0.50, cy, 0.16)


def draw_rule(k, x0, rule_y, marks_on, labels=()):
    """The rule the length of the pile, with a tick at each mark the scene has reached; only the marks in labels carry their basket count."""
    k.line([(x0, rule_y), (x0 + PILE_U, rule_y)], INK, 3)
    marks = halving_marks()
    for i, on in enumerate(marks_on):
        if on <= 0.003:
            continue
        tx = x0 + marks[i]
        k.line([(tx, rule_y - 12), (tx, rule_y + 12)], INK, 3, a=on)
        if i not in labels:
            continue
        lift = 22
        n = HALVING_LEFT[i]
        label = str(int(n)) if n == int(n) else str(n)
        k.text(label, tx, rule_y - lift, 26, INK, "hand", a=on)


def draw_kept_brackets(k, x0, by0, edges_on, pulses=(0.0, 0.0, 0.0)):
    """Brackets from the row's left end to each kept edge, stacked 26 apart."""
    edges = kept_edges()
    for i, on in enumerate(edges_on):
        if on <= 0.003:
            continue
        y = by0 + i * 26 - pulses[i] * 4
        bracket(k, x0, x0 + edges[i], y, a=on, p=1.0)
        if pulses[i] > 0:
            k.line([(x0 + edges[i], y - 8), (x0 + edges[i], y + 8)], TOM, 5, a=pulses[i])


def book_line_y(cy, s, i):
    y0 = cy - 110 * s
    return y0 + (96 + i * 30) * s


def page_two_line_y(cy, s, i):
    """Page two numbers sit below the two line heading."""
    y0 = cy - 110 * s
    return y0 + (106 + i * 22) * s


def draw_page_icons(k, cx, cy, s, ons):
    x0 = cx - 150 * s
    for i, on in enumerate(ons):
        if on > 0.003:
            item(k, MEAL_ICONS[i], x0 + 168 * s + 12, page_two_line_y(cy, s, i), 0.14 * s, on)


def page_two_head(k, cx, cy, s, a=1.0):
    """The page two heading, readable at 960 px, wrapped to sit on the right page."""
    x0, y0 = cx - 150 * s, cy - 110 * s
    x = x0 + 168 * s + 8
    k.text("halvings each", x, y0 + 60 * s, 22, SOFT, "hand", "l", a=a)
    k.text("item adds", x, y0 + 80 * s, 22, SOFT, "hand", "l", a=a)


def s37(k):                                         # P11 beat 1: crumbs shorten; the lit run thins; page two; the first tick
    x, y, w = meal_dash(k)
    ts, th, tp, tv = at(k, "shrinks"), at(k, "heads"), at(k, "page"), at(k, "halvings")
    s20, xs, ry, bh, rule_y = meal_row(k, x, y)
    x0 = xs[0]
    draw_rule(k, x0, rule_y, [ap(k, tv, 0.4), 0, 0, 0, 0])
    if k.t < th:
        lit = 20
    elif k.t < tv:
        lit = wp(k, 20, [(th, 10), (th + 1.3, 4), (th + 2.6, 1)], d=1.0)
    else:
        lit = 20
    draw_pile_baskets(k, xs, ry, s20, lit)
    grow = eio(k.p(th, 4.0))
    k.spr("order-ticket-long", BOOK_X - 17, 468, 0.32, anchor="tl", clip=(0, 0, 220, 90 + 430 * grow))
    crumbs = [(100 - 14 * i - 18 * i * eio(k.p(ts + 0.4 * i, 0.5)), -9) for i in range(3)] if k.t < tp else []
    book(k, BOOK_X, 292, 1.05, crumbs=crumbs, page=1 if k.t < tp else 2)
    if k.t >= tp:
        page_two_head(k, BOOK_X, 292, 1.05)


def s38(k):                                         # P11 beat 2: brackets, ticks and page two as each count is spoken
    x, y, w = meal_dash(k)
    t10, t20, t1 = at(k, "10"), at(k, "20"), at(k, "1")
    t4, t10b, t5 = at(k, "4"), at(k, "10", 2), at(k, "5")
    t25, tb, t132 = at(k, "2.5"), at(k, "between"), at(k, "1.32")
    s20, xs, ry, bh, rule_y = meal_row(k, x, y)
    x0 = xs[0]
    by0 = ry + bh + 40
    edges = kept_edges()
    marks = halving_marks()
    lit = 20
    if k.t >= t4:
        lit = 4
    elif k.t >= t10:
        lit = 10
    draw_rule(k, x0, rule_y, [ap(k, t1, 0.35), ap(k, t5, 0.35), ap(k, t25, 0.35), 0, 0], labels=(1, 2))
    draw_pile_baskets(k, xs, ry, s20, lit)
    draw_kept_brackets(k, x0, by0, [ap(k, t10, 0.45), ap(k, t4, 0.45), 0],
                       pulses=(pulse(k, t10b, 0.6), pulse(k, tb, 0.6), 0.0))
    k.num("10", x0 + edges[0] + 14, by0 + 7, 26, t10, TOM, align="l")
    k.num("20", x0 + PILE_U - 8, rule_y - 12, 26, t20, INK, align="r")
    k.num("4", x0 + edges[1] + 8, by0 + 26 + 7, 26, t4, TOM, align="l")
    k.tag("BETWEEN", x0 + edges[1] + 38, by0 + 26 + 7, tb, None, size=16, align="l")
    lines = [("1", t1, None), ("+ 1.32", t132, None)]
    book(k, BOOK_X, 292, 1.05, page=2, lines=lines)
    page_two_head(k, BOOK_X, 292, 1.05)
    draw_page_icons(k, BOOK_X, 292, 1.05, [ap(k, t1, 0.3), ap(k, t132, 0.3), 0])


def s39(k):                                         # P11 beat 3: the cola, two halvings, the total, the log note, LOSS
    x, y, w = meal_dash(k)
    t1, t4, t2 = at(k, "1"), at(k, "4"), at(k, "2")
    t432, t005, tc = at(k, "4.32"), at(k, "0.05"), at(k, "bits")
    tm, te, ts, tl = at(k, "minus"), at(k, "each"), at(k, "halvings", 3), at(k, "loss")
    s20, xs, ry, bh, rule_y = meal_row(k, x, y)
    x0 = xs[0]
    by0 = ry + bh + 40
    edges = kept_edges()
    marks = halving_marks()
    lit = 4
    if k.t >= t2 + 0.4:
        lit = 1
    elif k.t >= t2:
        lit = 2
    draw_rule(k, x0, rule_y, [1, 1, 1, ap(k, t432, 0.35), ap(k, t432, 0.35)])
    draw_pile_baskets(k, xs, ry, s20, lit, cola=ap(k, t1, 0.35))
    draw_kept_brackets(k, x0, by0, [1, 1, ap(k, t2, 0.45)],
                       pulses=(0.0, pulse(k, t4, 0.6), pulse(k, t432, 0.6)))
    k.num("1", x0 + edges[2] + 10, by0 + 52 + 7, 26, t1, TOM, align="l")
    k.num("4", x0 + edges[1] + 8, by0 + 26 + 7, 26, t4, TOM, align="l")
    k.num("0.05", xs[0] + 4, ry + bh + 25, 26, t005, TOM, align="l")
    k.tag("HALVINGS COUNT BITS", 420, 64, tc - 0.2, None, size=24)
    lines = [("1", -9, None), ("+ 1.32", -9, None), ("+ 2", t2, None)]
    book(k, BOOK_X, 292, 1.05, page=2, lines=lines)
    page_two_head(k, BOOK_X, 292, 1.05)
    if k.t >= t432:
        right = BOOK_X - 150 * 1.05 + 276 * 1.05
        k.line([(BOOK_X - 150 * 1.05 + 204, page_two_line_y(292, 1.05, 2) + 9),
                (right, page_two_line_y(292, 1.05, 2) + 9)], INK, 3, a=ap(k, t432, 0.3))
        k.num("4.32", right, page_two_line_y(292, 1.05, 3) + 9, 25 * 1.05, t432, INK, align="r")
        k.num("about", right - k.tw("4.32", 25 * 1.05) - 8, page_two_line_y(292, 1.05, 3) + 9, 18, t432, SOFT, align="r")
    draw_page_icons(k, BOOK_X, 292, 1.05, [1, 1, ap(k, t2, 0.3)])
    na = ap(k, t005, 0.4)
    nx, ny = BOOK_X + 53, 500
    k.line([(BOOK_X - 150 * 1.05 + 248 * 1.05, page_two_line_y(292, 1.05, 3) + 16), (nx + 44, ny + 4)], INK, 3, na)
    k.spr("log-note", nx, ny, 0.5, na, anchor="tl")
    k.line([(nx + 26, ny + 36), (nx + 44, ny + 36)], TOM, 4, p=ap(k, tm, 0.4))
    loss_t = [te, ts, tl - 0.2]
    loss_end = [ts, tl - 0.2, None]
    for i, t in enumerate(loss_t):
        k.tag("LOSS", BOOK_X + 172, page_two_line_y(292, 1.05, i) - 6, t, loss_end[i], size=16, align="l")


def s40(k):                                         # P12 beat 1: the formula builds under three tiles, "given" under each upright bar
    room(k)
    tc, tp, tb, tl, tg1, tg2 = at(k, "chance"), at(k, "pizza", 2), at(k, "bread", 2), at(k, "cola", 2), at(k, "given"), at(k, "given", 2)
    for i, w in enumerate([150, 100, 80]):
        tile(k, 160 + i * 260, 120, w, "item", 80, outline=True)
        item(k, ["pepperoni-large", "garlic-bread", "cola"][i], 160 + i * 260 + w / 2, 160, 0.4)
        if i < 2:
            cross(k, 160 + i * 260 + w + 50, 160, 12)
    size = 34
    parts = [("P(pizza, bread, cola)", tc, None), ("=", tp - 0.5, None), ("P(pizza)", tp, None), ("x", tb - 0.3, None),
             ("P(bread | pizza)", tb, 0), ("x", tl - 0.3, None), ("P(cola | pizza, bread)", tl, 1)]
    total = sum(k.tw(p[0] + "  ", size) for p in parts)
    x = 600 - total / 2
    for txt, t, bar in parts:
        a = ap(k, t, 0.3)
        if txt == "x":
            cross(k, x + 8, 400 - 10, 8, a=a)
        else:
            k.text(txt, x, 400, size, INK, "hand", "l", a=a)
            if bar is not None:
                pre = txt.split("|")[0]
                bx = x + (k.tw(pre + "|", size) + k.tw(pre, size)) / 2            # the middle of the upright bar itself
                k.text("given", bx, 446, 22, SOFT, "hand", "c", a=ap(k, (tg1, tg2)[bar], 0.3))
        x += k.tw(txt + "  ", size)


def code_line(k, s, y, a=1.0):
    k.rect(80, y - 40, 1040, 62, "#34393B", r=8, a=a)
    k.text(s, 110, y, 30, WHITE, "hand", "l", a=a)


def s41(k):                                         # P12 beat 2: IN CODE; the tiles drop onto the names; the two lines of the lecture's code; the tags; THE CATCH
    room(k)
    tc, tm, t05, tl, tn, t2, tlog = at(k, "code"), at(k, "multiplied"), at(k, "0.05"), at(k, "logs"), at(k, "natural"), at(k, "2.995732"), at(k, "log")
    gone = k.n1 - 0.2                                     # every tag clears before the part card comes in, as in scene 29
    k.tag("IN CODE", 160, 80, tc, gone, size=30)
    l1 = "meal = pizza * bread * cola"
    l2 = "nats = math.log(pizza) + math.log(bread) + math.log(cola)"
    code_line(k, l1, 270, ap(k, tc + 0.3, 0.4))
    x1 = 110
    nm = [("pizza", "pizza"), ("bread", "bread"), ("cola", "cola")]
    for i, (n, _) in enumerate(nm):
        nx = x1 + k.tw(l1.split(n)[0], 30)
        tx = nx + k.tw(n, 30) / 2
        p = eio(k.p(tc + 0.3 + 0.3 * i, 0.8))
        tile(k, lerp(300 + i * 250 - 40, tx - 30, p), lerp(100, 206, p), lerp(80, 60, p), "item", lerp(60, 36, p), outline=True)
        item(k, ["pepperoni-large", "garlic-bread", "cola"][i], lerp(300 + i * 250, tx, p), lerp(130, 224, p), lerp(0.3, 0.16, p))
    bx = x1 + k.tw("meal = pizza * ", 30) + k.tw("bread", 30) / 2
    cx = x1 + k.tw("meal = pizza * bread * ", 30) + k.tw("cola", 30) / 2
    k.tag("GIVEN THE PIZZA", bx, 322, tc + 1.2, gone, size=20)
    k.tag("GIVEN BOTH", cx + 60, 362, tc + 1.7, gone, size=20)
    k.num("0.05", 760, 214, 40, t05, TOM)
    code_line(k, l2, 420, ap(k, tl - 0.2, 0.4))
    nx = x1 + k.tw("nats", 30) / 2
    k.tag("NATURAL UNITS", nx, 480, tn, gone, size=20)
    k.num("about minus 2.995732", 700, 520, 36, t2, TOM)
    k.text("log of 0.05", 700, 566, 28, INK, "hand", a=ap(k, tlog, 0.3))
    k.partcard("THE CATCH", k.n1 + 0.05, k.T, over=True)            # after the join, and every tag has gone by then


# ================================================================= the catch, P13 to P16

def s42(k):                                         # P13 beat 1: the kiosk menu opens on best sellers; two kiosks, the same list; THE SAME FOR EVERYONE
    room(k)
    tm, ts = at(k, "menu"), at(k, "same")
    for x, items in ((330, ["pepperoni-large"]), (870, ["ice-cream"])):
        kiosk(k, x, FLOOR, 0.8, menu=k.t >= tm)
        basket_with(k, x, FLOOR, 0.8, items) if k.t < tm else None
        k.spr("basket", x, 190, 0.55)                          # each customer's own basket, above the kiosk: the two differ
        item(k, items[0], x - 6, 150, 0.4)
    k.who("customer-a", 150, FLOOR, 0.85)
    k.who("customer-b", 1050, FLOOR, 0.85, flip=True)
    k.tag("THE SAME FOR EVERYONE", 600, 130, ts, None, size=30)


def s43(k):                                         # P13 beat 2: every row of shares comes out the same and folds into one list; the label swaps, no tile moves
    room(k, "office")
    x, y, w = dashboard(k, 40, DASH_Y, 0.8)
    ts, tl, tc = at(k, "same"), at(k, "list"), at(k, "change")
    same = [.4, .3, .2, .1]
    rows = [[.5, .2, .2, .1], [.2, .4, .3, .1], [.1, .2, .4, .3], [.3, .3, .1, .3]]
    names = ["pepperoni-large", "garlic-bread"]          # the baskets the labels name; the rows offer other items, never these
    offered = ["cola", "wings", "ice-cream", "side"]
    pm = eio(k.p(ts, 1.0))
    fold = eio(k.p(tl, 1.0))
    for i in (3, 2, 1, 0):                                      # back to front: the rows fold into a deck, one list, each edge still seen
        cur = mixl(rows[i], same, pm)
        yy = lerp(y + i * 62 - 4, y + 100 - i * 9, fold)
        lab = names[((int((k.t - tc) * 3) if k.t >= tc else 0) + i) % 2]
        item(k, lab, x + 30, yy + 22, 0.3, (1 - fold) if i else 1.0)
        share_row(k, x + 70, yy, cur, 300, None, 8, 44, names=offered)
    kiosk(k, 960, FLOOR, 0.62, menu=True)
    band_row(k, 960, FLOOR, 0.62, same, offered, a=fold)
    if fold > 0:
        _, (bx_, by_, bw_, bh_) = kscreen(960, FLOOR, 0.62)
        k.line([(40 + 750 * 0.8 + 8, y + 122), (960 - 180 * 0.62 + 36 * 0.62 - 4, by_ + bh_ / 2)], SOFT, 3, a=fold)           # the pointer runs from just outside the dashboard's bezel (right edge at 750 of 760, drawn at 0.8) to just outside the kiosk's (left edge at 36 of 360)


def s44(k):                                         # P13 beat 3: INDEPENDENCE; three tiles from the one list joined by times signs; the word tiles of scene 8 return
    room(k)
    ti, tm, tl = at(k, "independence"), at(k, "multiply"), at(k, "last")
    k.keyword("INDEPENDENCE", ti, None, y=90)
    same = [.4, .3, .2, .1]
    row = ["garlic-bread", "cola", "wings", "ice-cream"]
    share_row(k, 80, 160, same, 500, None, 10, 70, names=row)
    share_row(k, 80, 270, [.1, .4, .3, .2], 500, None, 10, 40, a=0.3, names=row)
    for i, sh in enumerate([.4, .3, .2]):
        a = ap(k, tm + 0.3 * i, 0.4)
        item_tile(k, row[i], 120 + i * 250, 400, sh * 500, 70, a=a)
        if i < 2:
            cross(k, 120 + i * 250 + sh * 500 + (250 - sh * 500) / 2, 435, 10, a=a)
    for i in range(3):
        tile(k, 120 + i * 220, 540, 120, "word", 60, a=ap(k, tl + 0.2 * i, 0.4) * 0.9)


def s45(k):                                         # P14 beat 1: SHANNON, 1948; one row of five letter tiles; a letter before card; three draws on A: 0.064
    room(k)
    t48, t04, ta, tw_, t064 = at(k, "1948"), at(k, "0.4"), at(k, "a", 2), at(k, "whatever"), at(k, "0.064")
    k.tag("SHANNON, 1948", 600, 90, t48, None, size=34)
    span = NEXT_ROWS["s45"]
    sh = [.4, .22, .17, .12, .09]
    ws = fit(sh, span)
    xx = 330
    next_row(k, "s45", xx, 220, sh, ["letter"] * 5, h=80, a=ap(k, t48 + 0.3, 0.5))
    for i, w_ in enumerate(ws):
        k.text("ABCDE"[i], xx + w_ / 2, 275, 36, INK, "hand", a=ap(k, t48 + 0.5, 0.4))
        xx += w_
    k.num("0.4", 330 + ws[0] / 2, 330, 34, t04, TOM)
    k.spr("item-card", 130, 190, 1.0, ap(k, tw_ - 0.3, 0.4), anchor="tl")
    if k.t >= tw_:
        k.text("ABCDE"[int((k.t - tw_) * 3) % 5], 190, 280, 60, TOM, "head")
    k.text("letter before", 190, 350, 22, SOFT, "hand", a=ap(k, tw_, 0.3))
    for i in range(3):
        t = at(k, "0.4", 2 + i)
        p = eio(k.p(t - 0.3, 0.5))
        tx = 330 + ws[0] / 2 + (i - 1) * 28                    # a tick under the 0.4 for each draw, never over it
        k.line([(tx, 348), (tx, lerp(348, 372, p))], TOM, 5, a=ap(k, t - 0.3, 0.3))
        k.num("0.4", 340 + i * 150, 470, 38, t, TOM)
        if i < 2:
            cross(k, 340 + i * 150 + 75, 458, 10, a=ap(k, t, 0.3))
    k.num("0.064", 860, 470, 48, t064, TOM)


def frac_text(k, n, d, x, y, size, a=1.0, color=INK):
    """A stacked fraction centred at x."""
    k.text(n, x, y - 6, size, color, "hand", a=a)
    k.line([(x - size * 0.7, y), (x + size * 0.7, y)], color, 3, a=a)
    k.text(d, x, y + size * 0.85, size, color, "hand", a=a)


def s46(k):                                         # P14 beat 2: one shared row of three letters with stacked fractions; each has its own row; the row after A has no A tile
    room(k)
    ta, tb, tc, te, tn = at(k, "9/27"), at(k, "16/27"), at(k, "2/27"), at(k, "each"), at(k, "no")
    span = NEXT_ROWS["s46"]
    x0 = 400
    shared = [9, 16, 2]
    next_row(k, "s46", x0, 90, shared, ["letter"] * 3, h=70, a=1.0)
    ws = fit(shared, span)
    xx = x0
    for i, (w_, t, n, d) in enumerate(zip(ws, (ta, tb, tc), ("9", "16", "2"), ("27", "27", "27"))):
        k.text("ABC"[i], xx + w_ / 2, 135, 34, INK, "hand")
        frac_text(k, n, d, xx + w_ / 2, 190, 22, ap(k, t, 0.3), TOM)
        xx += w_
    rows = [[0, 4, 1], [5, 3, 2], [4, 5, 1]]
    for r in range(3):
        y = 260 + r * 110
        a = ap(k, te + 0.4 * r, 0.5) * (1.0 if r == 0 else 0.35)
        k.text("after " + "ABC"[r], x0 - 120, y + 44, 28, INK, "hand", "r", a=ap(k, te + 0.4 * r, 0.5))
        sh = [s for s in rows[r] if s]
        faces = ["letter"] * len(sh)
        next_row(k, "s46", x0, y, sh, faces, h=70, a=a)
        xx = x0
        for lab, w_ in zip([("ABC"[j]) for j in range(3) if rows[r][j]], fit(sh, span)):
            k.text(lab, xx + w_ / 2, y + 45, 34, INK, "hand", a=a)
            xx += w_
    p = ap(k, tn, 0.5)
    dashed(k, x0 - 100, 260, 80, 70, TOM, a=p)          # the missing A slot stands just left of the row after A, outside it, clear of the B tile
    k.text("?", x0 - 60, 312, 50, TOM, "head", a=p)


def s47(k):                                         # P14 beat 3: A then A has chance 0; the shared row would say 9/27 times 9/27, 1 in 9, struck; B is 4/5 of the row after A
    room(k)
    ta, t0_, tn, t1, t45, t16, tand = at(k, "a"), at(k, "0"), at(k, "9/27"), at(k, "1"), at(k, "4/5"), at(k, "16/27"), at(k, "and")
    span = NEXT_ROWS["s47"]
    x0 = 300
    next_row(k, "s47", x0, 80, [9, 16, 2], ["letter"] * 3, h=70)
    next_row(k, "s47", x0, 260, [4, 1], ["letter"] * 2, h=70)
    w1, w2 = fit([9, 16, 2], span), fit([4, 1], span)
    for i, lab in enumerate("ABC"):
        k.text(lab, x0 + sum(w1[:i]) + w1[i] / 2, 125, 34, INK, "hand")
    for i, lab in enumerate("BC"):
        k.text(lab, x0 + sum(w2[:i]) + w2[i] / 2, 305, 34, INK, "hand")
    k.text("after A", x0 - 20, 300, 28, INK, "hand", "r")
    p1 = eio(k.p(ta, 0.5))
    k.spr("basket-small-lit", x0 + w1[0] / 2 - 18, lerp(40, 170, p1), 0.5, p1, anchor="tl")
    p2 = eio(k.p(ta + 0.7, 0.6))
    k.spr("basket-small-lit", lerp(x0 + 30, x0 + 40, p2), lerp(170, 340, p2), 0.5, p2 * (1 - ap(k, t0_ + 0.8, 0.3)), anchor="tl")
    k.num("0", x0 + 20, 380, 56, t0_, TOM)
    fa = ap(k, tn, 0.4) * 0.45
    k.text("9/27 x 9/27 = 1 in 9", x0 + 50, 430, 36, INK, "hand", "l", a=fa)           # on the wall, clear of the floor line at 466
    k.line([(x0 + 40, 418), (x0 + 40 + k.tw("9/27 x 9/27 = 1 in 9", 36) + 20, 418)], TOM, 5, a=ap(k, tand, 0.3) * 0.9, p=1.0)
    bracket(k, x0, x0 + w2[0], 245, a=ap(k, t45, 0.3))
    k.text("4/5", x0 + w2[0] / 2, 238, 30, TOM, "hand", a=ap(k, t45, 0.3))
    k.text("16/27", x0 + w1[0] + w1[1] / 2, 70, 30, TOM, "hand", a=ap(k, t16, 0.3))


def s48(k):                                         # P15 beat 1: the table grows taller, rows labelled by longer baskets, off the screen; the pile of counted baskets stays
    room(k, "office")
    x, y, w = dashboard(k, 40, 60, 0.9)
    tr, tf = at(k, "rows"), at(k, "far")
    grow = eio(k.p(tr + 0.2, 3.0))
    top, bot = lerp(y, -150, grow), lerp(y + 290, FH_SCENE + 150, grow)          # the table grows until it runs off the top and the bottom of the screen
    k.rect(x, top, w, bot - top, PAPERL)
    cols = ["garlic-bread", "cola", "wings", "ice-cream"]
    cw = (w - 40 - 150) / 4
    for j, c in enumerate(cols):
        item(k, c, x + 20 + 150 + cw * (j + 0.5), top + 4 + 22, 0.3)
    names = ["pepperoni-large", "garlic-bread", "cola", "wings", "ice-cream"]
    for i in range(int((bot - top - 30) // 46)):
        yy = top + 30 + i * 46
        for q in range(min(4, 1 + i // 3)):
            item(k, names[(i + q) % 5], x + 38 + q * 34, yy + 22, 0.22)
        k.line([(x + 20, yy + 44), (x + w - 20, yy + 44)], GREY, 1.5)
        for j in range(4):
            k.rect(x + 20 + 150 + cw * (j + 0.5) - 4, yy + 18, 8, 8, INK, r=4)
    pile(k, 790, 130, ["plain"] * 20, 5, 0.8)
    k.text("counted", 910, 120, 26, SOFT, "hand", a=ap(k, tf, 0.4))


def s49(k):                                         # P15 beat 2: most rows go blank; a blank row onto an empty pile; the tall table folds into a short one
    room(k, "office")
    te, tn, tk, ta = at(k, "empty"), at(k, "nothing"), at(k, "keeps"), at(k, "approximation")
    x, y, w = dashboard(k, 40, 60, 0.9)
    fold = eio(k.p(tk, 1.0))
    blank = ap(k, te, 0.6)
    k.c.save()
    k.c.clipRect(__import__("skia").Rect.MakeXYWH(x, y, w, 290), True)
    names = ["pepperoni-large", "garlic-bread", "cola", "wings", "ice-cream"]
    nrow = 14 if fold < 0.5 else 4
    for i in range(nrow):
        yy = y + 30 + i * (46 if fold < 0.5 else 62) - (70 if fold < 0.5 else 0)
        if fold < 0.5:
            for q in range(1 + i // 3):
                item(k, names[(i + q) % 5], x + 38 + q * 34, yy + 22, 0.22)
        else:
            item(k, names[i % 5], x + 38, yy + 24, 0.3)
        k.line([(x + 20, yy + 44), (x + w - 20, yy + 44)], GREY, 1.5)
        if i % 5 == 0 or fold >= 0.5:
            for j in range(4):
                k.rect(x + 20 + 150 + (w - 190) / 4 * (j + 0.5) - 4, yy + 18, 8, 8, INK, r=4)
        else:
            k.rect(x + 20, yy, w - 40, 44, PAPERL, a=blank * 0.85)
    k.c.restore()
    dashed(k, 760, 120, 160, 120, a=ap(k, tn - 0.5, 0.5))
    k.tag("NO SHARE OF NOTHING", 890, 100, tn, None, size=24)
    k.tag("AN APPROXIMATION", 880, 400, ta, None, size=24)


def s50(k):                                         # P15 beat 3: the short table fades; the Head Chef reads a whole basket and writes one fresh row, edge to edge
    room(k)
    tt, tw_, te = at(k, "table"), at(k, "writes"), at(k, "everything")
    fade = 1 - ap(k, tt, 0.8)
    table(k, 80, 80, 400, dots=False)
    if fade < 1:
        k.rect(70, 70, 420, 300, PAPER, a=1 - fade)
    k.who("head-chef", 1060, FLOOR, 0.75)
    names = ["pepperoni-large", "garlic-bread", "cola", "wings"]
    for i, n in enumerate(names):
        t = te + 0.5 * i
        lit_glow(k, 150 + i * 110 - 50, 440, 100, 90, pulse(k, t, 0.8))
        item(k, n, 150 + i * 110, 480, 0.5, ap(k, te - 0.4 + 0.1 * i, 0.4))
    next_row(k, "s50", 330, 250, [.28, .24, .18, .14, .09, .07], h=90, a=ap(k, tw_, 0.5))


def made_up_boxes(x, y, s=1.0):
    """The four things the dashed outline rings, as (x, y, w, h) boxes from its top left: the shop sign, the
    dashboard, the three tiles, the grid. They sit apart, so an outline round one cuts none of the others."""
    sc = 0.3 * s
    pw = 4 * (BASKET_W * sc + 6) + BASKET_W * sc
    ph = 3 * (BASKET_H * sc + 4) + BASKET_H * sc
    return [(x + 20 * s, y + 20 * s, 150 * s, 50 * s),
            (x + 200 * s, y + 20 * s, 760 * sc, 470 * sc),
            (x + 30 * s, y + 190 * s, 162 * s, 40 * s),
            (x + 250 * s, y + 190 * s, pw, ph)]


def made_up(k, x, y, s=1.0, p=(1, 1, 1, 1), a=1.0):
    """What the dashed outline holds: the shop sign, the dashboard, three tiles and the grid, small, from its top left."""
    sign, dash, tiles, grid = made_up_boxes(x, y, s)
    k.rect(sign[0], sign[1], sign[2], sign[3], WOOD, r=6, stroke=INK, sw=3, a=a * p[0])
    k.text("Le Last Slice", sign[0] + sign[2] / 2, sign[1] + 35 * s, 24 * s, INK, "head", a=a * p[0])
    k.spr("dashboard", dash[0], dash[1], 0.3 * s, a * p[1], anchor="tl")
    for i, w in enumerate([50, 36, 30]):
        item_tile(k, ["pepperoni-large", "garlic-bread", "cola"][i], tiles[0] + i * 66 * s, tiles[1], w * s, 40 * s, a=a * p[2])
    pile(k, grid[0], grid[1], ["plain"] * 20, 5, 0.3 * s, a * p[3])


def s51(k):                                         # P16 beat 1: OUT OF THE KITCHEN; a dashed chalk outline round each as it is named; 20; MADE UP
    room(k)
    ts, th, t3, t20 = at(k, "slice"), at(k, "head"), at(k, "three"), at(k, "20")
    ps = [ap(k, t, 0.5) for t in (ts, th, t3, t20)]
    made_up(k, 110, 170, 1.3, ps)
    for (bx, by, bw, bh), t in zip(made_up_boxes(110, 170, 1.3), (ts, th, t3, t20)):          # an outline round each, a little clear of it
        k.line([(bx - 10, by - 10), (bx + bw + 10, by - 10), (bx + bw + 10, by + bh + 10), (bx - 10, by + bh + 10), (bx - 10, by - 10)], SOFT, 3.5, dash=(10, 8), p=ap(k, t, 0.7))
    k.num("20", 700, 500, 60, t20, TOM)
    k.tag("MADE UP", 600, 610, t20 + 0.3, None, size=30)
    k.partcard("OUT OF THE KITCHEN", 0.0, k.T + 1, over=True)


def outline_group(k, a=1.0):
    k.spr("chalk-outline-dashed", 20, 150, 0.65, a, anchor="tl")           # the outline fits what it rings (x 40 to 385, y 170 to 400)
    made_up(k, 40, 170, 0.8, a=a)


def s52(k):                                         # P16 beat 2: the outline at the left; REAL; a row following a basket; baskets mined; three company names
    room(k)
    tr, tf, tm, tt, tk, td = at(k, "real"), at(k, "follow"), at(k, "mining"), at(k, "tillster"), at(k, "koala"), at(k, "delivery")
    outline_group(k)
    k.tag("REAL", 800, 90, tr, None, size=34)
    a1 = ap(k, tf, 0.5)
    k.spr("basket-small-plain", 700, 160, 0.8, a1, anchor="tl")
    share_row(k, 780, 170, [.4, .3, .3], 200, None, 8, 44, a=a1, names=["garlic-bread", "cola", "wings"])
    a2 = ap(k, tm, 0.5)
    pile(k, 700, 270, ["plain"] * 10, 5, 0.6, a2)
    k.text("Tillster", 760, 440, 40, INK, "hand", a=ap(k, tt, 0.4))
    k.text("Koala", 760, 495, 40, INK, "hand", a=ap(k, tk, 0.4))
    k.text("Delivery Hero", 760, 550, 40, INK, "hand", a=ap(k, td, 0.4))


def s53(k):                                         # P16 beat 3: the tags of the scene before; a third tag, the sorted list, PUBLISHED RESEARCH
    room(k)
    tp = at(k, "published")
    outline_group(k)
    k.tag("REAL", 800, 90, -9, None, size=34)
    k.spr("basket-small-plain", 700, 160, 0.8, 0.8, anchor="tl")
    share_row(k, 780, 170, [.4, .3, .3], 200, None, 8, 44, a=0.8, names=["garlic-bread", "cola", "wings"])
    pile(k, 700, 270, ["plain"] * 10, 5, 0.6, 0.8)
    a = ap(k, tp - 0.4, 0.5)
    for i, bw in enumerate([320, 250, 200]):
        k.rect(700, 400 + i * 40, bw * 0.55, 26, TOM if i == 0 else DOUGH, r=6, stroke=INK, sw=2, a=a)
    k.tag("PUBLISHED RESEARCH", 820, 560, tp, None, size=26)


def s54(k):                                         # P16 beat 4: the items tumble in a basket; two orders of equal cards; an equals sign; APP and MODEL tags
    room(k)
    tn, tr, ta, tm = at(k, "no"), at(k, "order", 2), at(k, "app"), at(k, "model")
    k.spr("basket", 190, 400, 1.0)
    for i, n in enumerate(["pepperoni-large", "garlic-bread", "cola"]):
        sw = math.sin((k.t - tn) * 4 + i * 2) * 14 * (1 - ap(k, tr, 0.6)) if k.t >= tn else 0
        item(k, n, 130 + i * 56, 330 + (i % 2) * 18 + abs(sw), 0.4, rot=sw * 2)
    orders = [["pepperoni-large", "garlic-bread", "cola"], ["cola", "pepperoni-large", "garlic-bread"]]
    for r, order in enumerate(orders):
        ar = ap(k, tr + 0.6 * r, 0.5)
        for i, n in enumerate(order):
            k.spr("item-card", 420 + i * 130, 150 + r * 230, 0.9, ar, anchor="tl")
            item(k, n, 420 + i * 130 + 54, 150 + r * 230 + 64, 0.5, ar)
    ae = ap(k, tr + 0.5, 0.4)
    k.line([(560, 340), (700, 340)], INK, 6, a=ae)
    k.line([(560, 358), (700, 358)], INK, 6, a=ae)
    k.tag("APP: ORDER OF ADDING", 960, 230, ta, ta + 3.0, size=22)
    k.tag("MODEL: ORDER OF TEXT", 960, 430, tm, None, size=22)


# ================================================================= recap and coming up

def remember(k):
    room(k)
    k.partcard("REMEMBER", 0.0, k.T + 1, over=True)          # the label stays up for the whole recap beat


def s55(k):                                         # R1: the piles thin twice, the thrown away baskets faint and struck through
    remember(k)
    tt, ts = at(k, "throw"), at(k, "share")
    st2 = ["plain"] * 20
    st3 = ["struck" if (i >= 10 and k.t >= tt + 0.4) else "faint" if (i >= 10 and k.t >= tt) else "plain" for i in range(20)]
    st4 = ["struck" if (i >= 10 and k.t >= tt + 0.4) else "plain" for i in range(20)]
    st4 = ["struck" if (i >= 4 and k.t >= ts + 0.4) else "faint" if (i >= 4 and k.t >= ts) else s for i, s in enumerate(["struck" if i >= 10 else "plain" for i in range(20)])] if k.t >= tt else st4
    pile(k, 100, 220, st2, 5, 0.6)
    pile(k, 480, 220, st3, 5, 0.6, ap(k, tt - 0.8, 0.5))
    pile(k, 860, 220, st4, 5, 0.6, ap(k, ts - 0.8, 0.5))


def s56(k):                                         # R2: three outlined tiles and the times signs that join them, one at a time
    remember(k)
    t = [at(k, "first"), at(k, "times"), at(k, "next"), at(k, "given")]
    ws = [300, 200, 150]
    xs = [130, 520, 840]
    for i in range(3):
        a = ap(k, (t[0], t[2], t[3])[i], 0.4)
        tile(k, xs[i], 280, ws[i], "item", 100, a=a, outline=True)
        item(k, ["pepperoni-large", "garlic-bread", "cola"][i], xs[i] + ws[i] / 2, 330, 0.5, a)
        if i < 2:
            cross(k, xs[i] + ws[i] + (xs[i + 1] - xs[i] - ws[i]) / 2, 330, 12, a=ap(k, (t[1], t[3] + 0.4)[i], 0.3))


def s57(k):                                         # R3: the plus signs fall off the clipboard; the bar over the growing meal never grows
    remember(k)
    ta, tl, tm, tb = at(k, "add"), at(k, "longer"), at(k, "meal"), at(k, "beginning")
    k.spr("clipboard", 120, 300, 0.9, anchor="c")
    for i in range(3):                                    # three tile pictures on the clipboard, joined by plus signs that fall off
        tile(k, 70, 222 + i * 44, 100, "item", 32)
        item(k, ["pepperoni-large", "garlic-bread", "cola"][i], 120, 238 + i * 44, 0.15)
    fall = eio(k.p(ta, 0.8))
    for i in range(2):
        plus(k, 120, 266 + i * 44 + fall * 200, 6, a=1 - fall)
    boxes, cells = nested_boxes(330, 230, 0.62)
    for i, b in enumerate(boxes):
        dashed(k, *b, [SOFT, TOM, BASIL, CRUST][i])
    for cx, cy, lvl in cells:
        k.spr("basket-small-plain", cx, cy, 0.62, anchor="c")
    steps = [380, 380, 280]
    names = ["pepperoni-large", "garlic-bread", "cola"]
    cur = steps[0]
    for i, t in enumerate((tl, tm, tb)):
        item(k, names[i], 400 + i * 110, 540, 0.45, ap(k, t, 0.4))
        cur = lerp(cur, steps[i], eio(k.p(t + 0.3, 0.5)))
    k.line([(380, 460), (380 + cur, 460)], TOM, 8, a=ap(k, tl, 0.3))


def s58(k):                                         # P17 beat 1: COMING UP IN EPISODE 6; scribbled score cards; SOFTMAX AND TEMPERATURE; a plain arrow down to one row
    room(k)
    k.tag("COMING UP IN EPISODE 6", 600, 80, 0.2, None, size=34)
    ts, tx, tb, tr = at(k, "scores"), at(k, "softmax"), at(k, "become"), at(k, "shares")
    for i, kind in enumerate(["long", "short", "minus", "long", "short", "minus"]):
        a = ap(k, ts + 0.12 * i, 0.4)
        k.spr(f"score-card-{kind}", 130 + i * 170, 170 + (i % 2) * 20 - (1 - a) * 30, 0.8, a, anchor="tl", rot=(-4, 3, -2, 5, -3, 2)[i])
    k.tag("SOFTMAX AND TEMPERATURE", 600, 340, tx, None, size=30)
    arrow(k, (600, 372), (600, 450), INK, p=ap(k, tb, 0.6))
    next_row(k, "s58", 240, 470, ROW_SHARES, None, h=90, a=ap(k, tr, 0.5))


def s59(k):                                         # P17 beat 2: the row fills its row exactly, tonight's row does not; the dial flattens or sharpens it; the end card
    room(k)
    te, tn, tf, tsh = at(k, "exactly"), at(k, "need"), at(k, "flattens"), at(k, "sharpens")
    flat = ap(k, tf, 0.9)
    sharp = ap(k, tsh, 0.9)
    wide = [.14, .14, .14, .14, .14, .30] if False else None
    base = ROW_SHARES
    even = [1 / 6.0] * 6
    peak = [.08, .08, .08, .08, .08, .60]
    sh = mixl(mixl(base, even, flat), peak, sharp) if sharp > 0 else mixl(base, even, flat)
    next_row(k, "s59", 240, 130, sh, None, h=90)
    for x in (237, 237 + ROW_W + 6):
        k.line([(x, 112), (x, 238)], TOM, 3, a=ap(k, te, 0.4) * 0.9)
    a = ap(k, tn, 0.5) * 0.35
    row_gaps(k, 260, 300, [150, 110, 80, 60], None, 10, 44, a=a, names=["garlic-bread", "cola", "wings", "ice-cream"])
    wheel(k, 340, 505, 133, sh, ap(k, tn + 0.2, 0.5))               # one wedge for each tile of the row above, as wide as the tile; it never spins
    dx, dy = 780, 600
    k.spr("temperature-dial", dx, dy, 1.3, ap(k, tf - 0.8, 0.5), anchor="bc")
    ang = -55 * flat + 55 * sharp - 0 * flat
    ang = lerp(0, -55, flat) if sharp <= 0 else lerp(-55, 55, sharp)
    pivx, pivy = dx - 120 * 1.3 + 120 * 1.3, dy - (170 - 140) * 1.3
    ex, ey = pivx + math.sin(math.radians(ang)) * 110, pivy - math.cos(math.radians(ang)) * 110
    k.line([(pivx, pivy), (ex, ey)], INK, 6, a=ap(k, tf - 0.8, 0.5))
    k.text("flatter", pivx - 130, pivy + 30, 26, INK, "hand", a=ap(k, tf - 0.8, 0.5))
    k.text("sharper", pivx + 130, pivy + 30, 26, INK, "hand", a=ap(k, tf - 0.8, 0.5))
    end_card(k, eio(k.p(k.n1 + 2.0, 0.6)))


def wheel(k, cx, cy, r, shares, a=1.0):
    """The Order Wheel: a cheese disc cut into one wedge for each tile of the row, each wedge its tile's share of the turn.
    It is drawn from the row's shares, so it has as many wedges as the row has tiles and follows the row as the dial moves it."""
    k.rect(cx - r, cy - r, 2 * r, 2 * r, CHEESE, r=r, a=a, stroke=INK, sw=4)
    tot, ang = float(sum(shares)), 0.0
    for sh in shares:
        k.line([(cx, cy), (cx + math.sin(math.radians(ang)) * r, cy - math.cos(math.radians(ang)) * r)], INK, 3, a)
        ang += sh / tot * 360.0
    k.rect(cx - 14, cy - 14, 28, 28, PAPERL, r=14, a=a, stroke=INK, sw=3)


def end_card(k, a):
    if a <= 0:
        return
    with k.layer(a):
        k.rect(-20, -20, 1240, 715, PAPER)
        k.rect(40, 40, 1120, 595, None, r=26, stroke=INK, sw=4)
        k.text("MATH 101, episode 5", 600, 235, 50, SOFT, "head")
        k.text("Because You Added That", 600, 372, 100, TOM, "head")
        k.line([(400, 410), (800, 410)], INK, 5)
        k.text("Next: episode 6", 600, 480, 40, INK, "hand")


SCENES = {name: f for name, f in list(globals().items()) if len(name) == 3 and name[0] == "s" and name[1:].isdigit()}


def draw(k):
    SCENES[k.id](k)
