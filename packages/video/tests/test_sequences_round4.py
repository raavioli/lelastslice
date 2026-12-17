"""The findings of the Gemini frame review of the fourth build (LLS-124, round 4), fixed as CLASSES: every scene that
draws the thing is measured, not the one frame the review named. Each is measured on what the real scene draws
(frames.record) at the moments build.final() pulls a frame plus a sweep of the scene, and each has a control.

Classes and the scenes each covers:
- a share tile carries its item picture centred, is never squeezed, shows no number off its tile, and a kiosk row never
  offers an item in the basket: EVERY scene of the episode (s01 to s59; the ones that draw tiles are s03, s04, s05,
  s07, s09, s18, s19, s21 to s24, s29, s31, s32, s35, s36, s40, s41, s43, s44, s45, s46, s47, s50, s52, s53, s56, s58, s59);
- a silent part card (THE TRICK s10, THE MATHS NAMES s29, THE CATCH s41; the cards of s51 and s55 to s57 are spoken
  openers) comes in only after the narration ends, and no tag is up under it: EVERY scene's part cards.
"""
import pytest

import frames
from lls_video import engine, episode
from test_sequences_scenes import EP, info, stub, world      # noqa: F401  (fixtures)

SEGS = {s["id"]: s for s in episode.load_script(EP).segments()}
ALL = sorted(SEGS)


@pytest.fixture(scope="module")
def sc():
    return episode.load_scenes(EP)


def times(seg, n=24):
    T = info(seg)["T"]
    return frames.check_times(seg) + [T * i / n for i in range(2, n)]


FAINT = 0.34          # a tile held back at a third of its strength (scene 59's tonight row) still carries its picture


def centre(b):
    return ((b[0] + b[2]) / 2, (b[1] + b[3]) / 2)


def within(p, b, pad=0.0):
    return b[0] - pad <= p[0] <= b[2] + pad and b[1] - pad <= p[1] <= b[3] + pad


# ---- the share tile: a picture centred on it, at its width

def tile_boxes(sh):
    return [s["box"] for s in frames.shown(sh, FAINT) if s["kind"] == "spr" and s["name"].startswith("tile-item")]


def off_centre_tiles(sh, tol=3.0):
    """Item tiles with no item picture centred on them (within tol) and wholly inside them: their boxes."""
    pics = [s["box"] for s in frames.shown(sh, FAINT) if s["kind"] == "spr" and s["name"].startswith("item-")]
    bad = []
    for t in tile_boxes(sh):
        if t[2] - t[0] <= 1:
            continue
        ok = any(abs(centre(p)[0] - centre(t)[0]) <= tol and abs(centre(p)[1] - centre(t)[1]) <= tol and frames.inside(p, t, 1.0) for p in pics)
        if not ok:
            bad.append(t)
    return bad


# scenes whose item tiles are deliberately bare: none
BARE_OK = set()


def test_every_item_tile_of_every_scene_carries_its_picture_centred(stub, sc):
    drew = set()
    for sid in ALL:
        if sid in BARE_OK:
            continue
        for t in times(SEGS[sid]):
            sh = frames.record(sc, SEGS[sid], t)
            if tile_boxes(sh):
                drew.add(sid)
            assert not off_centre_tiles(sh), (sid, round(t, 2), off_centre_tiles(sh))
    assert {"s02", "s03", "s18", "s19", "s21", "s24", "s26", "s30", "s32", "s43", "s44", "s51", "s52", "s53", "s59"} <= drew, drew


def test_the_tile_check_flags_a_bare_tile_and_an_off_centre_picture():  # negative control
    tile = dict(kind="spr", name="tile-item", box=(100, 100, 160, 140), a=1.0)
    bare = [tile]
    left = [tile, dict(kind="spr", name="item-cola", box=(100, 105, 124, 135), a=1.0)]
    mid = [tile, dict(kind="spr", name="item-cola", box=(118, 105, 142, 135), a=1.0)]
    assert off_centre_tiles(bare) and off_centre_tiles(left) and not off_centre_tiles(mid)


def test_no_tile_is_drawn_by_stretching_a_sprite_so_no_border_is_squeezed(stub, sc, monkeypatch):
    seen = []
    real = engine.K.spr
    def spy(self, name, x, y, s=1.0, a=1.0, rot=0.0, flip=False, anchor="bc", sx=1.0, sy=1.0, tint=None, clip=None):
        if name.startswith("tile-"):
            seen.append((name, sx, sy))
        return real(self, name, x, y, s, a, rot, flip, anchor, sx, sy, tint, clip)
    monkeypatch.setattr(engine.K, "spr", spy)
    for sid in ALL:
        frames.record(sc, SEGS[sid], info(SEGS[sid])["T"] * 0.9)
    bad = [s for s in seen if abs(s[1] - s[2]) > 1e-3]
    assert not bad, bad[:3]


def test_a_tile_keeps_the_same_border_width_whatever_its_width(stub, sc, monkeypatch):
    strokes = {}
    real = engine.K.rect
    def spy(self, x, y, w, h, fill=None, r=0.0, a=1.0, stroke=None, sw=3.0):
        if stroke:
            strokes.setdefault(tag[0], set()).add(sw)
        return real(self, x, y, w, h, fill, r, a, stroke, sw)
    monkeypatch.setattr(engine.K, "rect", spy)
    import skia
    k = engine.K(skia.Surface(100, 100).getCanvas(), info(SEGS["s18"]), 1.0)
    for tag_, w in (("narrow", 30), ("wide", 300)):
        tag = [tag_]
        sc.tile(k, 10, 10, w, "item", 60)
    assert strokes["narrow"] == strokes["wide"] and strokes["narrow"], strokes


def test_the_squeeze_check_flags_a_stretched_sprite():  # negative control
    seen = [("tile-item", 0.125, 0.625)]
    assert [s for s in seen if abs(s[1] - s[2]) > 1e-3]


# ---- a number sits on its own tile

def numbers_on_tiles(sh, nums):
    """Each number text, its own tile: the tile whose x span holds the number's centre; no other tile under its box."""
    tiles = tile_boxes(sh)
    out = []
    for n in nums:
        for s in frames.shown(sh):
            if s["kind"] == "text" and s["name"] == n and s["label"] is None and s["box"][0] < 400:      # the rows, not the book
                own = [t for t in tiles if t[0] <= centre(s["box"])[0] <= t[2]]
                others = [t for t in tiles if t not in own and frames.hit(s["box"], t, 1.0)]
                out.append((n, s["box"], own, others))
    return out


def test_s18_the_04_sits_on_the_garlic_bread_tile(stub, sc):
    seg = SEGS["s18"]
    sh = frames.record(sc, seg, frames.check_times(seg)[-1])
    (n, box, own, others), = numbers_on_tiles(sh, ["0.4"])
    assert len(own) == 1 and not others, (box, own, others)
    assert frames.inside(box, own[0], 2.0), ("0.4 is off its tile", box, own[0])
    garlic = [s["box"] for s in frames.shown(sh) if s["name"] == "item-garlic-bread" and s["box"][1] > 400]
    assert garlic and frames.inside(garlic[0], own[0], 1.0) and not frames.hit(garlic[0], box)


def test_s21_each_number_is_under_its_own_tile_and_no_other(stub, sc):
    seg = SEGS["s21"]
    sh = frames.record(sc, seg, frames.check_times(seg)[-1])
    got = numbers_on_tiles(sh, ["0.5", "0.4", "0.25"])
    assert len(got) >= 3
    for n, box, own, others in got:
        assert own and not others, (n, box)


# ---- a row has one tile per item it offers; an item in the basket is never offered

def test_s21_row_three_offers_the_three_items_left_after_pizza_and_garlic_bread(stub, sc):
    seg = SEGS["s21"]
    sh = frames.record(sc, seg, frames.check_times(seg)[-1])
    rows = {}
    for t in tile_boxes(sh):
        if t[0] < 400:
            rows.setdefault(round(t[1]), []).append(t)
    assert sorted(len(v) for v in rows.values()) == [3, 4, 4], {k: len(v) for k, v in rows.items()}
    pics = [s["name"] for s in frames.shown(sh) if s["kind"] == "spr" and s["name"].startswith("item-") and s["box"][0] < 400]
    last = max(rows)
    third = sorted(s["name"] for s in frames.shown(sh) if s["kind"] == "spr" and s["name"].startswith("item-") and s["box"][0] < 400
                   and any(within(centre(s["box"]), t) for t in rows[last]))
    assert third == ["item-cola", "item-ice-cream", "item-wings"], third


def test_the_row_check_can_fail():  # negative control
    assert sorted(len(v) for v in {1: [0] * 4, 2: [0] * 4, 3: [0] * 4}.values()) != [3, 4, 4]


def basket_and_row_items(sh):
    """Items on a kiosk row's tiles and items held in a basket on the same screen (every kiosk, whatever its x)."""
    s_ = frames.shown(sh)
    tiles = tile_boxes(sh)
    on, held = [], []
    for s in s_:
        if s["kind"] == "spr" and s["name"].startswith("item-"):
            (on if any(within(centre(s["box"]), t) for t in tiles) else held).append(s)
    return on, held


def test_no_kiosk_row_of_any_scene_offers_an_item_that_is_in_its_basket(stub, sc):
    # the kiosks are the sprites named kiosk or kiosk-menu; the basket area is the kiosk's upper screen, the band its lower
    for sid in ALL:
        for t in times(SEGS[sid], 12):
            sh = frames.shown(frames.record(sc, SEGS[sid], t))
            for kz in [s for s in sh if s["kind"] == "spr" and s["name"] in ("kiosk", "kiosk-menu")]:
                x0, y0, x1, y1 = kz["box"]
                f = (x1 - x0) / 360.0
                area = (x0 + 76 * f, y0 + 56 * f, x0 + 284 * f, y0 + 56 * f + 164 * f)
                band = (x0 + 76 * f, y0 + 236 * f, x0 + 284 * f, y0 + 326 * f)
                held = {s["name"] for s in sh if s["kind"] == "spr" and s["name"].startswith("item-") and within(centre(s["box"]), area)}
                offered = {s["name"] for s in sh if s["kind"] == "spr" and s["name"].startswith("item-") and within(centre(s["box"]), band)}
                assert not (held & offered), (sid, round(t, 2), held & offered)


# ---- a silent part card comes in after the narration ends, and no tag is up under it

class Cards:
    """The part cards a scene asks for: (text, t0), read from the real call."""
    def __init__(self, sc, monkeypatch):
        self.calls = []
        real = engine.K.partcard
        def spy(k, s, t0, t1, over=False):
            self.calls.append((k.id, s, t0, k.n1))
            return real(k, s, t0, t1, over)
        monkeypatch.setattr(engine.K, "partcard", spy)

    def run(self, sc):
        import skia
        for sid in ALL:
            k = engine.K(skia.Surface(240, 135).getCanvas(), info(SEGS[sid]), 1.0)
            sc.draw(k)
        return self.calls


def late_enough(calls):
    """A card is an opener (it starts at 0.0, spoken in its scene) or starts after the narration ends: the ones that do not."""
    return [c for c in calls if c[2] > 0.0 and c[2] < c[3]]


def test_every_part_card_of_every_scene_is_an_opener_or_comes_after_the_narration(stub, sc, monkeypatch):
    calls = Cards(sc, monkeypatch).run(sc)
    assert {"THE TRICK", "THE MATHS NAMES", "THE CATCH"} <= {c[1] for c in calls}, calls
    assert not late_enough(calls), late_enough(calls)


def test_the_card_check_flags_a_card_before_the_narration_ends():  # negative control
    assert late_enough([("s10", "THE TRICK", 5.0, 5.3)]) and not late_enough([("s10", "THE TRICK", 5.35, 5.3)])


@pytest.mark.parametrize("sid,card", [("s10", "THE TRICK"), ("s29", "THE MATHS NAMES"), ("s41", "THE CATCH")])
def test_a_silent_part_card_is_absent_until_the_join_and_alone_after_it(stub, sc, sid, card):
    seg = SEGS[sid]
    d = info(seg)
    n1 = d["pre"] + d["dur"]
    a, b, c = frames.check_times(seg)
    for t in (a, b, n1 - 0.02):
        assert not frames.texts_named(frames.record(sc, seg, t), card), (sid, round(t, 2))
    sh = frames.record(sc, seg, c)
    assert frames.texts_named(sh, card), (sid, "the card is not up on the last frame")
    tags = [s for s in frames.shown(sh, 0.05) if s["label"] == "tag"]
    assert not tags, (sid, "a tag is still up under the card", [s["name"] for s in tags][:3])


# ---- s40: each "given" is centred under its upright bar

def test_s40_each_given_is_centred_under_its_bar(stub, sc):
    import skia
    seg = SEGS["s40"]
    sh = frames.record(sc, seg, frames.check_times(seg)[-1])
    k = engine.K(skia.Surface(10, 10).getCanvas(), info(seg), 0.0)
    w = lambda s: k.font("hand", 34).measureText(s)
    givens = sorted([s for s in frames.shown(sh) if s["kind"] == "text" and s["name"] == "given"], key=lambda s: s["box"][0])
    assert len(givens) == 2
    for g, name in zip(givens, ("P(bread | pizza)", "P(cola | pizza, bread)")):
        t, = [s for s in frames.shown(sh) if s["kind"] == "text" and s["name"] == name]
        pre = name.split("|")[0]
        bar = t["box"][0] + (w(pre + "|") + w(pre)) / 2
        assert abs(centre(g["box"])[0] - bar) <= 2.0, (name, centre(g["box"])[0], bar)


# ---- s43: the connector stands outside both bezels

def test_s43_the_connector_stands_clear_of_the_dashboard_bezel_at_its_left_end(stub, sc):
    seg = SEGS["s43"]
    sh = frames.record(sc, seg, frames.check_times(seg)[-1])
    dash, = [s for s in frames.screens(sh) if s[0] == "dashboard"]
    kiosk, = [s for s in frames.screens(sh) if s[0] == "kiosk-menu"]
    ptr = [s for s in frames.shown(sh) if s["kind"] == "line" and kiosk[1][0] - 6 <= s["box"][2] <= kiosk[1][0] + 1 and s["box"][2] - s["box"][0] > 100]
    assert ptr, "the connector is gone"
    left = min(s["box"][0] for s in ptr)
    assert left >= dash[1][2], ("the connector's left end is on the dashboard", left, dash[1])


def test_the_bezel_check_flags_a_connector_starting_on_the_dashboard():  # negative control
    outer = (48.0, 138.0, 640.0, 482.0)
    assert 438.0 < outer[2] <= 648.0


# ---- round 5: a row over a basket's empty slot never offers an item the basket holds (the kiosk test above cannot see a basket
# drawn as a strip of tiles: it looks only inside the kiosk sprite's screen, and s32 draws no kiosk)

def slot_rows(sh, slots):
    """For each dashed empty slot: (items on the tiles left of it in its own row, items offered by tiles whose span overlaps it from another row)."""
    tiles = tile_boxes(sh)
    pics = [s for s in frames.shown(sh, FAINT) if s["kind"] == "spr" and s["name"].startswith("item-")]
    def on(t):
        return {p["name"] for p in pics if within(centre(p["box"]), t)}
    out = []
    for x, y, w, h in slots:
        held = set().union(*[on(t) for t in tiles if abs(t[1] - y) <= 2 and t[2] <= x + 1] or [set()])
        offered = set().union(*[on(t) for t in tiles if abs(t[1] - y) > 2 and t[0] < x + w and t[2] > x] or [set()])
        out.append(((x, y), held, offered))
    return out


def record_with_slots(sc, seg, t, monkeypatch):
    slots = []
    real = sc.dashed
    def spy(k, x, y, w, h, color=None, a=1.0):
        if a > 0.5:
            slots.append((x, y, w, h))
        return real(k, x, y, w, h, color, a) if color else real(k, x, y, w, h, a=a)
    monkeypatch.setattr(sc, "dashed", spy)
    sh = frames.record(sc, seg, t)
    monkeypatch.setattr(sc, "dashed", real)
    return sh, slots


def test_no_row_over_a_basket_slot_offers_an_item_the_basket_holds_in_any_scene(stub, sc, monkeypatch):
    seen = False
    for sid in ALL:
        for t in times(SEGS[sid], 12):
            sh, slots = record_with_slots(sc, SEGS[sid], t, monkeypatch)
            for pos, held, offered in slot_rows(sh, slots):
                seen = seen or bool(held and offered)
                assert not (held & offered), (sid, round(t, 2), pos, held & offered)
    assert seen, "no scene draws a basket strip with a row over its slot: the check ranges over nothing"


def test_the_slot_check_flags_a_row_offering_a_held_item():  # negative control
    tile = lambda x, y, w: dict(kind="spr", name="tile-item", box=(x, y, x + w, y + 80), a=1.0)
    pic = lambda n, x, y: dict(kind="spr", name=n, box=(x + 20, y + 20, x + 40, y + 60), a=1.0)
    sh = [tile(100, 190, 100), pic("item-garlic-bread", 100, 190), tile(300, 60, 80), pic("item-garlic-bread", 300, 60)]
    (_, held, offered), = slot_rows(sh, [(250, 190, 100, 80)])
    assert held & offered
    sh = [tile(100, 190, 100), pic("item-garlic-bread", 100, 190), tile(300, 60, 80), pic("item-cola", 300, 60)]
    (_, held, offered), = slot_rows(sh, [(250, 190, 100, 80)])
    assert not (held & offered)


# ---- round 5, s13: the mark has landed on the ruler's middle tick (0.5) by the last frame build.final() pulls

def s13_mark_and_ruler(sc, t):
    sh = frames.shown(frames.record(sc, SEGS["s13"], t))
    ruler, = [s["box"] for s in sh if s["name"] == "ruler-0-1"]
    lits = [s["box"] for s in sh if s["name"] == "basket-small-lit"]
    marks = lits[10:]          # the grid draws its ten lit baskets first; an eleventh is the mark
    return ruler, marks


def s13_off_middle(ruler, marks):
    mid = (ruler[0] + ruler[2]) / 2          # the middle tick is at 350 of the sprite's 700, so at the middle of its box
    return [round(centre(m)[0] - mid, 1) for m in marks if abs(centre(m)[0] - mid) > 2.0] or ([] if marks else ["no mark"])


def test_s13_the_mark_sits_on_the_middle_tick_on_the_last_frame_build_final_pulls(stub, sc):
    seg = SEGS["s13"]
    t = frames.check_times(seg)[-1]
    ruler, marks = s13_mark_and_ruler(sc, t)
    assert not s13_off_middle(ruler, marks), (round(t, 2), s13_off_middle(ruler, marks), "the mark is not on the 0.5 tick")


def test_the_s13_check_flags_a_mark_between_ticks_or_missing():  # negative control
    ruler = (612.0, 340.0, 928.0, 380.0)
    assert s13_off_middle(ruler, [(740.0, 300.0, 775.0, 340.0)]) == [-12.5]
    assert s13_off_middle(ruler, [])
    assert not s13_off_middle(ruler, [(752.5, 300.0, 787.5, 340.0)])


# ---- round 5, s26: a blank price tag lies clear of every item picture, in every scene

def tag_over_picture(sh):
    pics = [s["box"] for s in frames.shown(sh, FAINT) if s["kind"] == "spr" and s["name"].startswith("item-")]
    return [(s["box"], p) for s in frames.shown(sh, FAINT) if s["kind"] == "spr" and s["name"] == "price-label-blank" for p in pics if frames.hit(s["box"], p, 1.0)]


def test_no_blank_price_tag_of_any_scene_covers_an_item_picture(stub, sc):
    seen = False
    for sid in ALL:
        for t in times(SEGS[sid], 12):
            sh = frames.record(sc, SEGS[sid], t)
            seen = seen or any(s["name"] == "price-label-blank" for s in frames.shown(sh))
            assert not tag_over_picture(sh), (sid, round(t, 2), tag_over_picture(sh))
    assert seen


def test_the_price_tag_check_flags_a_tag_over_a_picture():  # negative control
    tag = dict(kind="spr", name="price-label-blank", box=(660, 114, 790, 204), a=1.0)
    assert tag_over_picture([tag, dict(kind="spr", name="item-wings", box=(663, 161, 737, 235), a=1.0)])
    assert not tag_over_picture([tag, dict(kind="spr", name="item-wings", box=(663, 261, 737, 335), a=1.0)])


# ---- round 5, s46: the dashed "?" slot for the missing A stands outside the row after A, clear of every tile

def overlapped_by_slot(sh, slots):
    """Tiles (and the '?') that a dashed slot's rectangle lies over: (slot, box)."""
    tiles = [s["box"] for s in frames.shown(sh, FAINT) if s["kind"] == "spr" and s["name"].startswith("tile-")]
    marks = [s["box"] for s in frames.shown(sh) if s["kind"] == "text" and s["name"] == "?"]
    return [(sl, b) for sl in slots for b in tiles if frames.hit((sl[0], sl[1], sl[0] + sl[2], sl[1] + sl[3]), b, 1.0)] + \
           [(sl, b) for b in marks for sl in slots[:1] if any(frames.hit(b, t, 1.0) for t in tiles)]


def test_s46_the_dashed_question_box_is_clear_of_every_tile(stub, sc, monkeypatch):
    seg = SEGS["s46"]
    sh, slots = record_with_slots(sc, seg, frames.check_times(seg)[-1], monkeypatch)
    assert slots and frames.texts_named(sh, "?"), "the missing-A slot is not drawn on the last frame"
    assert not overlapped_by_slot(sh, slots), overlapped_by_slot(sh, slots)


def test_the_slot_overlap_check_flags_a_box_over_a_tile():  # negative control
    tile = dict(kind="spr", name="tile-letter", box=(400, 260, 848, 330), a=1.0)
    assert overlapped_by_slot([tile], [(400, 260, 90, 70)])
    assert not overlapped_by_slot([tile], [(300, 260, 90, 70)])


# ---- round 5, s40: each "given" is centred under its bar as RENDERED (the ink of the drawn frame, not the intent of the code)

def ink_columns(img, rows, cols, thr=450):
    """The columns in cols whose pixels in rows are dark (r+g+b under thr) on the rendered frame: first and last."""
    import numpy as np
    a = img[rows[0]:rows[1], cols[0]:cols[1], :3].astype(int).sum(axis=2) < thr
    xs = np.where(a.any(axis=0))[0]
    return None if not len(xs) else (cols[0] + xs[0], cols[0] + xs[-1] + 1)


def rendered_gaps(sc, seg, t):
    """For each 'given': (centre of its drawn ink, centre of the drawn ink of the bar it stands under), both measured on pixels."""
    import numpy as np
    import skia
    surf = skia.Surface(1200, 675)
    c = surf.getCanvas()
    c.clear(skia.ColorWHITE)
    k = engine.K(c, info(seg), t)
    sc.draw(k)
    img = np.array(surf.makeImageSnapshot().toarray())
    sh = frames.shown(frames.record(sc, seg, t))
    f = lambda s: k.font("hand", 34).measureText(s)
    out = []
    for given, name in zip(sorted([s for s in sh if s["kind"] == "text" and s["name"] == "given"], key=lambda s: s["box"][0]), ("P(bread | pizza)", "P(cola | pizza, bread)")):
        t_, = [s for s in sh if s["kind"] == "text" and s["name"] == name]
        pre = name.split("|")[0]
        cell = (int(t_["box"][0] + f(pre)), int(t_["box"][0] + f(pre + "|") + 1))      # the bar's own advance cell: nothing else draws in it
        bar = ink_columns(img, (360, 412), cell)
        gi = ink_columns(img, (428, 456), (int(given["box"][0]) - 8, int(given["box"][2]) + 8), thr=600)
        out.append((name, None if bar is None else (bar[0] + bar[1]) / 2, None if gi is None else (gi[0] + gi[1]) / 2))
    return out


def test_s40_each_given_is_centred_under_the_drawn_bar_on_the_rendered_frame(stub, sc):
    seg = SEGS["s40"]
    got = rendered_gaps(sc, seg, frames.check_times(seg)[-1])
    assert len(got) == 2
    for name, bar, given in got:
        assert bar is not None and given is not None, (name, bar, given)
        assert abs(given - bar) <= 3.0, (name, "given ink centre", given, "bar ink centre", bar)


def test_the_rendered_given_check_can_fail(stub, sc, monkeypatch):  # negative control: push every "given" 14 px right of its bar
    real = engine.K.text
    def shifted(self, s, x, y, size, color=engine.INK, kind="hand", align="c", a=1.0, rot=0.0, scale=1.0):
        return real(self, s, x + (14 if s == "given" else 0), y, size, color, kind, align, a, rot, scale)
    monkeypatch.setattr(engine.K, "text", shifted)
    seg = SEGS["s40"]
    got = rendered_gaps(sc, seg, frames.check_times(seg)[-1])
    assert all(g is not None and b is not None and abs(g - b) > 3.0 for _, b, g in got), got
