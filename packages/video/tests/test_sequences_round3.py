"""The findings of the Gemini frame review of the third build (LLS-124, round 3) that a test can see, one group per
scene. Each is measured on what the real scene draws (frames.record) at the moments build.final() pulls a frame, and
each rule has a control: the same predicate refuses the drawing the review found.
"""
import pytest

import frames
from lls_video import engine, episode
from test_sequences_scenes import EP, info, stub, world      # noqa: F401  (fixtures)

SEGS = {s["id"]: s for s in episode.load_script(EP).segments()}
FLOOR_LINE = 466          # the shop room's floor stripe starts here (scenes.room)


@pytest.fixture(scope="module")
def sc():
    return episode.load_scenes(EP)


def shots(sc, sid):
    return [frames.record(sc, SEGS[sid], t) for t in frames.check_times(SEGS[sid])]


def centre(b):
    return ((b[0] + b[2]) / 2, (b[1] + b[3]) / 2)


def within(p, b):
    return b[0] <= p[0] <= b[2] and b[1] <= p[1] <= b[3]


# ---- s19: every tile carries its item's picture; an item in the basket is never offered

def bare_tiles(shapes, wmin=14):
    """Tiles with no item picture centred on them: their boxes."""
    sh = frames.shown(shapes)
    pics = [centre(s["box"]) for s in sh if s["kind"] == "spr" and s["name"].startswith("item-")]
    return [s["box"] for s in sh if s["kind"] == "spr" and s["name"] == "tile-item" and s["box"][2] - s["box"][0] > wmin
            and not any(within(p, s["box"]) for p in pics)]


def offered_in_basket(shapes):
    """Items shown both on a tile of the kiosk's suggestion row and in the basket above it (tiles right of x 700)."""
    sh = frames.shown(shapes)
    tiles = [s["box"] for s in sh if s["kind"] == "spr" and s["name"] == "tile-item" and centre(s["box"])[0] > 700]
    on, held = set(), set()
    for s in sh:
        if s["kind"] == "spr" and s["name"].startswith("item-") and centre(s["box"])[0] > 700:
            (on if any(within(centre(s["box"]), t) for t in tiles) else held).add(s["name"])
    return on & held


def test_s19_every_tile_carries_its_item_picture_at_every_moment(stub, sc):
    seg = SEGS["s19"]
    T = info(seg)["T"]
    times = frames.check_times(seg) + [T * i / 40 for i in range(8, 40)]
    for t in times:
        sh = frames.record(sc, seg, t)
        assert not bare_tiles(sh), (round(t, 2), bare_tiles(sh))


def test_s19_an_item_in_the_basket_is_never_offered_on_the_kiosk_row(stub, sc):
    seg = SEGS["s19"]
    T = info(seg)["T"]
    held_seen = False
    for t in frames.check_times(seg) + [T * i / 40 for i in range(8, 40)]:
        sh = frames.record(sc, seg, t)
        assert not offered_in_basket(sh), (round(t, 2), offered_in_basket(sh))
        held_seen = held_seen or any(s["name"] == "item-garlic-bread" for s in frames.shown(sh))
    assert held_seen
    last = frames.record(sc, seg, frames.check_times(seg)[-1])
    assert len([s for s in frames.shown(last) if s["name"] == "tile-item" and centre(s["box"])[0] > 700]) == 3, "the new row offers the three items left"


def test_the_picture_check_flags_a_bare_oval_and_an_offered_item():  # negative control
    tile = dict(kind="spr", name="tile-item", box=(100, 100, 160, 140), a=1.0)
    pic = dict(kind="spr", name="item-cola", box=(110, 105, 150, 135), a=1.0)
    assert bare_tiles([tile]) and not bare_tiles([tile, pic])
    t2 = dict(kind="spr", name="tile-item", box=(800, 100, 860, 140), a=1.0)
    on = dict(kind="spr", name="item-garlic-bread", box=(810, 105, 850, 135), a=1.0)
    held = dict(kind="spr", name="item-garlic-bread", box=(900, 10, 940, 50), a=1.0)
    assert offered_in_basket([t2, on, held]) == {"item-garlic-bread"} and not offered_in_basket([t2, on])


# ---- s29: PUBLISHED RESEARCH shows on its phrase until the join; THE MATHS NAMES comes after the join

def test_s29_the_published_research_tag_shows_from_its_phrase_to_the_join_and_the_part_label_waits(stub, sc):
    seg = SEGS["s29"]
    d = info(seg)
    n1 = d["pre"] + d["dur"]
    tp = frames.word_time(seg, "published")
    for t in (tp + 0.5, (tp + n1) / 2, n1 - 0.25):
        sh = frames.record(sc, seg, t)
        assert frames.texts_named(sh, "PUBLISHED RESEARCH"), round(t, 2)
        assert not frames.texts_named(sh, "THE MATHS NAMES"), round(t, 2)
    assert not frames.texts_named(frames.record(sc, seg, n1 - 0.02), "THE MATHS NAMES"), "the part label is in before the join"
    for t in (n1 + 0.4, frames.check_times(seg)[-1]):
        sh = frames.record(sc, seg, t)
        assert frames.texts_named(sh, "THE MATHS NAMES"), round(t, 2)
        assert not frames.texts_named(sh, "PUBLISHED RESEARCH"), round(t, 2)


# ---- s11: two items that share a basket glow together, held to the scene's end

def glowed_pair(shapes):
    """Item pictures inside a lit glow, as names: the glow is a cheese filled rect."""
    sh = frames.shown(shapes, 0.3)
    glows = [s["box"] for s in sh if s["kind"] == "rect" and s["fill"] == engine.CHEESE]
    pics = [s for s in sh if s["kind"] == "spr" and s["name"].startswith("item-")]
    return [sorted(p["name"] for p in pics if within(centre(p["box"]), g)) for g in glows]


def test_s11_two_items_of_one_basket_glow_together_in_the_last_two_frames(stub, sc):
    seg = SEGS["s11"]
    for t in frames.check_times(seg)[1:]:
        pairs = glowed_pair(frames.record(sc, seg, t))
        assert any(len(p) == 2 and p[0] != p[1] for p in pairs), (round(t, 2), pairs)


def test_the_glow_check_flags_a_lone_glow():  # negative control
    glow = dict(kind="rect", name="fill", box=(0, 0, 60, 56), a=0.55, fill=engine.CHEESE)
    assert glowed_pair([glow]) == [[]]


# ---- s43: the grey connector stops outside the kiosk's bezel

def test_s43_the_connector_stops_outside_the_kiosk_bezel(stub, sc):
    sh = shots(sc, "s43")[-1]
    (_, outer, _), = [s for s in frames.screens(sh) if s[0] == "kiosk-menu"]
    ptr = [s for s in frames.shown(sh) if s["kind"] == "line" and s["box"][2] > outer[0] - 80 and s["box"][0] < outer[0]]
    assert ptr, "the connector is gone"
    assert max(s["box"][2] for s in ptr) <= outer[0], (max(s["box"][2] for s in ptr), outer)
    assert max(s["box"][2] for s in ptr) >= outer[0] - 30, "the connector stops far short of the kiosk"


# ---- s47: the faint line and its strike sit on the wall, above the floor line

def on_the_wall(shapes):
    return all(s["box"][3] < FLOOR_LINE for s in shapes)


def test_s47_the_faint_line_and_its_strike_clear_the_floor_line(stub, sc):
    for sh in shots(sc, "s47")[1:]:
        faint = [s for s in frames.shown(sh, 0.3) if (s["kind"] == "text" and s["name"].startswith("9/27 x 9/27")) or (s["kind"] == "line" and s["a"] < 1 and s["box"][1] > 330 and s["box"][3] > 330 and s["box"][3] - s["box"][1] < 12)]
        assert len(faint) >= 2, faint
        assert on_the_wall(faint), [(s["name"], s["box"]) for s in faint]


def test_the_floor_check_flags_a_line_across_the_floor():  # negative control
    wall = dict(kind="text", name="9/27 x 9/27 = 1 in 9", box=(350, 391, 613, 429), a=0.45)
    floor = dict(kind="text", name="9/27 x 9/27 = 1 in 9", box=(350, 441, 613, 479), a=0.45)
    assert on_the_wall([wall]) and not on_the_wall([floor])
