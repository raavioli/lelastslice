"""The findings of the first frame review of the Softmax video, each held by a rule read off the real frames (LLS-136).

fix-list-frames-1.md and the two frame reviews it names (scratch/content-session/math101-ep6-video): a picture
sits on its own card (scene 22), no label hides an item's picture (scenes 20, 32 and 33), a slid flag crowds no
other flag (scene 38), a sliver is never too thin to see (scene 43), nobody shows before the first name card
(scene 1), nobody's feet leave the frame (scene 11), number tags stand apart (scene 14), a line of strips is
never a speck (scene 23), the 0 tag hides no size bar (scene 27), the total's tag sits on its bracket (scene 37),
rim pictures never stack (scene 42), a picture tag holds what it shows (scenes 50 and 51), and a customer's
picture never lies on the kiosk (scene 7). Frames are drawn by the real scenes with stubbed sprites and
recorded by tests/frames.py, at the three moments build.final() pulls a check frame; each rule has a control.
"""
import numpy as np
import pytest
import skia

import frames
from frames import check_times, hit, inside, record, shown
from lls_video import engine, episode, paths
from test_sequences_scenes import info, stub, world  # noqa: F401  (stub and world are fixtures)
from test_softmax_geometry import needles

EP = paths.Episode("math-101", "softmax")
ITEMS = ("item-cookie", "item-dip", "item-salad")
NAMES = ("cookie", "dip", "salad")


@pytest.fixture(scope="module")
def sc():
    return episode.load_scenes(EP)


@pytest.fixture(scope="module")
def segs():
    return {s["id"]: s for s in episode.load_script(EP).segments()}


def shots(sc, seg):
    return [record(sc, seg, t) for t in check_times(seg)]


def sweep(seg, step=0.25, t0=0.0):
    T, t, out = info(seg)["T"], t0, []
    while t < T:
        out.append(t)
        t += step
    return out


def sprites(shapes, names, thr=frames.SHOWN):
    names = (names,) if isinstance(names, str) else names
    return [s for s in shown(shapes, thr) if s["kind"] == "spr" and s["name"] in names]


def mid(box):
    return (box[0] + box[2]) / 2, (box[1] + box[3]) / 2


def grown(box, pad):
    return (box[0] - pad, box[1] - pad, box[2] + pad, box[3] + pad)


def label_box(shapes, text, thr=frames.SHOWN):
    """The paper pill of the tag or keyword that reads text, or None when it is not up."""
    for s in shown(shapes, thr):
        if s["kind"] == "text" and s["name"] == text and s["label"]:
            return next(r["box"] for r in shapes if r["kind"] == "rect" and r["lid"] == s["lid"])
    return None


# ---- scene 22 (high): the cookie sits on the 7 card, the dip on the 6, the salad on the 5

def seat_problems(shapes):
    """What is wrong with the seats of scene 22's score cards: a picture not centred on its own card, off it,
    on another card, or under a clip or a numeral."""
    cards = sorted(sprites(shapes, "score-card-blank"), key=lambda s: s["box"][0])
    clips = sprites(shapes, "card-clip", 0.3)
    nums = [s for s in shown(shapes) if s["kind"] == "text" and s["name"] in ("7", "6", "5")]
    if len(cards) != 3:
        return [("cards", len(cards))]
    floor = max(c["box"][3] for c in cards)
    bad = []
    for i, (c, n) in enumerate(zip(cards, NAMES)):
        pics = [p for p in sprites(shapes, f"item-{n}") if p["box"][3] <= floor]      # the needles' pictures hang lower, over the tape
        if len(pics) != 1:
            bad.append(("pictures", n, len(pics)))
            continue
        p = pics[0]["box"]
        if abs(mid(p)[0] - mid(c["box"])[0]) > 1.0:
            bad.append(("off centre", n, round(mid(p)[0] - mid(c["box"])[0], 1)))
        if not hit(grown(p, 8), c["box"]):
            bad.append(("off its card", n))
        bad += [("on another card", n, j) for j, o in enumerate(cards) if j != i and hit(p, o["box"])]
        bad += [("under a clip", n) for o in clips if hit(p, o["box"])]
        bad += [("under a numeral", n, o["name"]) for o in nums if hit(p, o["box"])]
    return bad


def test_s22_each_picture_sits_centred_on_its_own_card(stub, sc, segs):
    for sh in shots(sc, segs["s22"]):
        assert seat_problems(sh) == []
    texts = [(s["name"], round(mid(s["box"])[0])) for s in shown(shots(sc, segs["s22"])[-1]) if s["kind"] == "text" and s["name"] in ("7", "6", "5") and s["box"][3] - s["box"][1] > 35]      # the cards' numerals, not the clips'
    assert [t[0] for t in sorted(texts, key=lambda t: t[1])] == ["7", "6", "5"]      # cookie 7, dip 6, salad 5, left to right


def test_s22_every_needle_has_taken_its_five_strides_when_the_scene_ends(stub, sc, segs, monkeypatch):
    seg = segs["s22"]
    _, _, got = needles(record(sc, seg, info(seg)["T"] - 0.02))
    assert got == [5.0, 6.0, 7.0]
    monkeypatch.setattr(sc, "STRIDE_DT", 0.6)          # control: strides too slow for the scene leave the needles short
    assert needles(record(sc, seg, info(seg)["T"] - 0.02))[2] != [5.0, 6.0, 7.0]


def test_the_seat_check_flags_a_picture_on_its_neighbours_card(stub, sc, segs):  # negative control
    sh = shots(sc, segs["s22"])[-1]
    assert seat_problems(sh) == []
    cards = sorted(sprites(sh, "score-card-blank"), key=lambda s: s["box"][0])
    floor = cards[0]["box"][3]
    down = mid(cards[0]["box"])[1] - min(mid(s["box"])[1] for s in sh if s["name"] == "item-dip")
    # the first build: each picture stood 104 left of its card's middle and level with it, so on its left neighbour's card
    first = [dict(s, box=(s["box"][0] - 104, s["box"][1] + down, s["box"][2] - 104, s["box"][3] + down)) if s["name"] in ITEMS and s["box"][3] <= floor else s for s in sh]
    got = seat_problems(first)
    assert ("off centre", "cookie", -104.0) in got and ("on another card", "dip", 0) in got and ("on another card", "salad", 1) in got
    assert ("under a clip", "dip") in got


# ---- scenes 20, 32 and 33 (high): no label hides an item's picture

def hidden_pictures(shapes, pad=2.0):
    """Every item picture a label lies over or closer to than pad: (the label's words, the picture)."""
    bad = []
    for L in shown(shapes, 0.25):
        if not (L["label"] and L["kind"] == "rect" and L["name"] == "fill"):
            continue
        words = next((s["name"] for s in shapes if s["kind"] == "text" and s["lid"] == L["lid"]), "")
        bad += [(words, p["name"]) for p in sprites(shapes, ITEMS, 0.25) if hit(grown(L["box"], pad), p["box"])]
    return bad


def test_no_label_hides_an_items_picture_in_any_scene(stub, sc, segs):
    seen = 0
    for sid, seg in segs.items():
        for sh in shots(sc, seg):
            assert hidden_pictures(sh) == [], sid
            seen += len(sprites(sh, ITEMS))
    assert seen > 300, "the check read real pictures"


def test_s33_the_temperature_tag_and_its_pin_stand_clear_of_the_rim_pictures(stub, sc, segs):
    sh = shots(sc, segs["s33"])[-1]
    tag = label_box(sh, "TEMPERATURE")
    rim = sprites(sh, ITEMS)
    dial = sprites(sh, "wheel-dial")
    assert tag and len(dial) == 1
    assert {p["name"] for p in rim} == set(ITEMS)                     # at 100 the three pictures stand round the rim
    assert not [p["name"] for p in rim if hit(grown(tag, 6), p["box"])]
    assert not hit(tag, dial[0]["box"]), "the tag names the dial from beside it, never over it"
    pin = [s for s in shown(sh) if s["kind"] == "line" and hit(grown(s["box"], 3), tag) and hit(s["box"], dial[0]["box"])]
    assert len(pin) == 1, "one pin joins the tag to the dial"
    assert not [p["name"] for p in rim if hit(pin[0]["box"], p["box"])]


def test_the_label_check_flags_a_tag_laid_on_a_picture(stub, sc, segs, monkeypatch):  # negative control
    seg = segs["s33"]
    assert hidden_pictures(shots(sc, seg)[-1]) == []
    real = sc.SCENES["s33"]
    monkeypatch.setitem(sc.SCENES, "s33", lambda k: (real(k), k.tag("TEMPERATURE", 300, 590, 0.0, None, size=32)))     # where the first build hung it
    assert ("TEMPERATURE", "item-dip") in hidden_pictures(shots(sc, seg)[-1])


# ---- scene 38 (medium): only the cookie's flag is on the tape, and nothing crowds it

def flag_crowd(shapes, thr=0.25):
    """Every pair of flags that overlap: (one, its alpha, the other, its alpha)."""
    fl = [s for s in shown(shapes, thr) if s["kind"] == "spr" and s["name"].startswith("needle-flag-")]
    return [(a["name"], round(a["a"], 2), b["name"], round(b["a"], 2)) for i, a in enumerate(fl) for b in fl[i + 1:] if hit(a["box"], b["box"], 1.0)]


def flags_up(shapes, thr=0.05):
    return sorted((s["name"][len("needle-flag-"):], "solid" if s["a"] >= 0.9 else "faint") for s in shapes
                  if s["kind"] == "spr" and s["name"].startswith("needle-flag-") and s["a"] >= thr)


def test_s38_shows_the_cookies_flag_and_its_faint_copy_and_no_other(stub, sc, segs):
    seg = segs["s38"]
    for sh in shots(sc, seg):
        assert flags_up(sh) == [("cookie", "faint"), ("cookie", "solid")]
        assert flag_crowd(sh) == []
    last = record(sc, seg, info(seg)["T"] - 0.02)                     # scene 39 opens on all three flags: they are back as this scene ends
    assert [f[0] for f in flags_up(last, 0.9)] == ["cookie", "dip", "salad"]


def test_the_flag_check_flags_a_slid_flag_over_a_standing_one(stub, sc, segs):  # negative control
    seg = segs["s38"]
    last = record(sc, seg, info(seg)["T"] - 0.02)                     # the first build's hold: the cookie's flag 0.4 marks from the salad's
    assert ("needle-flag-cookie", 1.0, "needle-flag-salad", 1.0) in flag_crowd(last, 0.9)
    assert flags_up(last) != [("cookie", "faint"), ("cookie", "solid")]


# ---- scene 43 (medium): the third tile is a hairline that stays in view

SLIVER_PX = 2.0          # the least width of a sliver in the 960 wide frame
PX = 960 / 1200.0


def tie_tiles(sc, shapes):
    """The boxes of the three tiles of scene 43's row, left to right."""
    out = [s["box"] for s in shown(shapes, 0.9) if s["kind"] == "rect" and s["fill"] in sc.TIE_TINT and s["box"][1] > 300]
    return sorted(out)


def sliver_problems(sc, shapes):
    t = tie_tiles(sc, shapes)
    if len(t) != 3:
        return [("tiles", len(t))]
    a, b, c = t
    frame = [s["box"] for s in shown(shapes) if s["kind"] == "rect" and s["name"] == "stroke" and abs(s["box"][0] - a[0]) < 0.05 and s["box"][2] - s["box"][0] > 400]
    bad = []
    if (c[2] - c[0]) * PX < SLIVER_PX:
        bad.append(("thin", round((c[2] - c[0]) * PX, 2)))
    if abs(c[0] - b[2]) > 0.05 or not frame or abs(c[2] - frame[0][2]) > 0.05:
        bad.append(("not on the right of the pair",))
    if abs((a[2] - a[0]) - (b[2] - b[0])) > 0.01:
        bad.append(("the pair is not equal",))
    return bad


def pixels(sc, seg, t, w=960, h=540):
    """The frame as the video has it, 960 wide: an array of (y, x, rgba)."""
    surf = skia.Surface(w, h)
    c = surf.getCanvas()
    c.scale(w / 1200.0, w / 1200.0)
    sc.draw(engine.K(c, info(seg), t))
    return np.frombuffer(surf.makeImageSnapshot().tobytes(), dtype=np.uint8).reshape(h, w, 4)[:, :, :3].astype(int)


def run_of(px, y, rgb, tol=10):
    """The longest run of pixels of a colour along row y."""
    best = cur = 0
    for v in (np.abs(px[y] - np.array(rgb)).max(axis=1) <= tol):
        cur = cur + 1 if v else 0
        best = max(best, cur)
    return best


def rgb_of(hexa, order):
    v = [int(hexa[i:i + 2], 16) for i in (1, 3, 5)]
    return v if order == "rgb" else v[::-1]


def test_s43_the_sliver_stays_on_the_right_of_the_pair_to_the_end(stub, sc, segs):
    seg = segs["s43"]
    for t in sweep(seg, 0.2) + check_times(seg) + [info(seg)["T"] - 0.02]:
        assert sliver_problems(sc, record(sc, seg, t)) == [], t


def test_s43_the_sliver_shows_in_the_960_wide_frame(stub, sc, segs):
    seg = segs["s43"]
    order = "bgr" if skia.Surface(1, 1).imageInfo().colorType() == skia.kBGRA_8888_ColorType else "rgb"
    for t in check_times(seg)[1:] + [info(seg)["T"] - 0.02]:
        px = pixels(sc, seg, t)
        box = tie_tiles(sc, record(sc, seg, t))[2]
        y = int(round((box[1] + box[3]) / 2 * PX))
        assert run_of(px, y, rgb_of(sc.TIE_TINT[2], order)) >= SLIVER_PX, t
        assert run_of(px, y, rgb_of(sc.TIE_TINT[0], order)) > 150      # the pair's tint is read the same way


def test_the_sliver_check_flags_a_tile_too_thin_to_see(stub, sc, segs, monkeypatch):  # negative control
    seg = segs["s43"]
    t = info(seg)["T"] - 0.45
    assert sliver_problems(sc, record(sc, seg, t)) == []
    real = sc.softmax
    monkeypatch.setattr(sc, "softmax", lambda scores, T=1.0: real(scores, T * 0.84 if tuple(scores) == (2, 2, 0) else T))   # the first build ran to 0.42
    assert sliver_problems(sc, record(sc, seg, t))[0][0] == "thin"
    order = "bgr" if skia.Surface(1, 1).imageInfo().colorType() == skia.kBGRA_8888_ColorType else "rgb"
    assert run_of(pixels(sc, seg, t), int(round(445 * PX)), rgb_of(sc.TIE_TINT[2], order)) < SLIVER_PX


# ---- scene 1 (medium): nobody appears before their card

def early_people(sc, segs):
    """Every person drawn in a scene before the first scene that puts up a name card: (scene, who)."""
    bad = []
    for sid, seg in segs.items():
        here = [record(sc, seg, t) for t in sweep(seg, 0.5)]
        if any(s["label"] == "namecard" for sh in here for s in sh):
            return bad                                # the scene of the first meet: its person walks up to their card
        bad += sorted({(sid, s["name"]) for sh in here for s in sh if s["kind"] == "spr" and s["name"] in frames.PEOPLE and s["a"] > 0.05})
    raise AssertionError("no name card in the episode")


def test_nobody_is_drawn_before_the_first_name_card(stub, sc, segs):
    assert early_people(sc, segs) == []


def test_the_first_card_check_flags_a_person_in_scene_1(stub, sc, segs, monkeypatch):  # negative control
    real = sc.SCENES["s01"]
    monkeypatch.setitem(sc.SCENES, "s01", lambda k: (real(k), k.who("customer-a", 380, 610, 0.8)))      # the first build's customer
    assert ("s01", "customer-a") in early_people(sc, segs)


# ---- scene 11 (medium): nobody's feet are cut off by the frame

def cut_feet(shapes):
    """Every person in a full shot (not a close up) whose feet lie below the frame: (who, how far)."""
    return [(s["name"], round(s["box"][3] - frames.FH, 1)) for s in shown(shapes) if s["kind"] == "spr" and s["name"] in frames.PEOPLE + ("menu-developer",)
            and s["box"][3] - s["box"][1] < 400 and s["box"][3] > frames.FH + 0.5]


def test_nobodys_feet_are_below_the_frame_in_any_scene(stub, sc, segs):
    seen = 0
    for sid, seg in segs.items():
        for sh in shots(sc, seg):
            assert cut_feet(sh) == [], sid
            seen += len(sprites(sh, frames.PEOPLE))
    assert seen > 40
    assert sprites(shots(sc, segs["s11"])[-1], "head-chef"), "the Head Chef is in scene 11"


def test_the_feet_check_flags_a_person_standing_below_the_frame(stub, sc, segs, monkeypatch):  # negative control
    real = sc.people

    def low(k, name, x, base, *a, **kw):
        return real(k, name, x, base + 30 if name == "head-chef" else base, *a, **kw)      # the first build stood him at 690

    monkeypatch.setattr(sc, "people", low)
    assert cut_feet(shots(sc, segs["s11"])[-1])[0][0] == "head-chef"


# ---- scene 14 (medium): the number tags stand apart

def tags_close(shapes, gap=6.0):
    """Every pair of labels closer than gap: their words."""
    labs = [s for s in shown(shapes, 0.25) if s["label"] and s["kind"] == "rect" and s["name"] == "fill"]
    word = lambda L: next((s["name"] for s in shapes if s["kind"] == "text" and s["lid"] == L["lid"]), "")
    return [(word(a), word(b)) for i, a in enumerate(labs) for b in labs[i + 1:] if hit(grown(a["box"], gap), b["box"])]


def test_s14_no_number_tag_touches_another(stub, sc, segs):
    for sh in shots(sc, segs["s14"]):
        assert tags_close(sh) == []
    assert label_box(shots(sc, segs["s14"])[-1], "about 7.389")


def test_the_tag_check_flags_two_tags_that_touch(stub, sc, segs, monkeypatch):  # negative control
    real = sc.SCENES["s14"]
    monkeypatch.setitem(sc.SCENES, "s14", lambda k: (real(k), k.tag("about 7.389", sc.PIN + 2 * sc.MARK + 70, sc.TY - 160, 0.0, None, size=28)))   # where the first build hung it
    assert ("about 2.718", "about 7.389") in tags_close(shots(sc, segs["s14"])[-1])


# ---- scene 23 (medium): the line of strips is never a speck on the table

READABLE = 300.0         # the least width, in frame units of 1200, at which the line of three pieces reads


def line_width(sc, shapes):
    boxes = [s["box"] for n in NAMES for s in shapes if s["kind"] == "rect" and s["fill"] == sc.ITEM_COLOUR[n] and s["a"] >= 0.9]
    assert len(boxes) == 3, boxes
    return max(b[2] for b in boxes) - min(b[0] for b in boxes)


def test_s23_the_line_of_strips_is_wide_enough_to_read_all_the_way(stub, sc, segs):
    seg = segs["s23"]
    widths = [line_width(sc, record(sc, seg, t)) for t in sweep(seg, 0.2)]
    assert min(widths) >= READABLE, round(min(widths), 1)
    assert max(widths) > 1200, "the strips do run off the frame first"
    after = widths[widths.index(max(widths)):]
    assert all(b <= a + 0.5 for a, b in zip(after, after[1:])), "from its longest the line only ever shrinks on screen"
    assert abs(after[-1] - sc.ROW_BOX[2]) < 0.5


def test_the_width_check_flags_a_shrink_seen_from_far_off(stub, sc, segs, monkeypatch):  # negative control
    seg = segs["s23"]
    monkeypatch.setattr(sc, "follow", lambda z0, length, p, y: (600, 337.5, z0))      # the first build: the frame stays pulled back while the line shrinks
    widths = [line_width(sc, record(sc, seg, t)) for t in sweep(seg, 0.2)]
    assert min(widths) < READABLE


# ---- scene 27 (medium): the 0 tag hides no part of the faint needle's size bar

def size_bar(sc, shapes):
    return [s["box"] for s in shapes if s["kind"] == "rect" and s["fill"] == engine.TOM and s["a"] >= 0.5 and s["box"][2] - s["box"][0] < 12]


def test_s27_the_zero_tag_stands_clear_of_the_size_bar(stub, sc, segs):
    sh = shots(sc, segs["s27"])[-1]
    tag, bar = label_box(sh, "0"), size_bar(sc, sh)
    assert tag and len(bar) == 1
    assert not hit(grown(tag, 4), bar[0])


def test_the_bar_check_flags_a_tag_over_the_bar(stub, sc, segs):  # negative control
    sh = shots(sc, segs["s27"])[-1]
    tag, bar = label_box(sh, "0"), size_bar(sc, sh)[0]
    assert hit(grown((tag[0], tag[1] - 16, tag[2], tag[3] - 16), 4), bar)      # the first build hung the tag 16 higher


# ---- scene 37 (medium): the total's tag sits on the bracket of the line it measures

def total_problems(shapes):
    tag = label_box(shapes, "about 11.107")
    if not tag:
        return [("no tag",)]
    wide = [s["box"] for s in shown(shapes) if s["kind"] == "line" and s["box"][2] - s["box"][0] > 700 and s["box"][3] - s["box"][1] < 20]
    bad = []
    if not [b for b in wide if b[0] < mid(tag)[0] < b[2] and 0 < min(abs(tag[3] - b[1]), abs(b[3] - tag[1])) < 30]:
        bad.append(("not on a bracket",))
    marks = [s["box"] for s in shown(shapes) if s["kind"] in ("line", "rect") and s["a"] > 0.5 and s["box"][2] - s["box"][0] < 30 and s["box"][3] - s["box"][1] < 30]
    if [m for m in marks if hit(grown(tag, 3), m)]:
        bad.append(("a sign on the tag",))
    return bad


def test_s37_the_totals_tag_sits_on_a_bracket_and_no_sign_lies_on_it(stub, sc, segs):
    for sh in shots(sc, segs["s37"])[1:]:
        assert total_problems(sh) == []


def test_the_total_check_flags_a_tag_adrift(stub, sc, segs, monkeypatch):  # negative control
    good = shots(sc, segs["s37"])[-1]
    tag = label_box(good, "about 11.107")
    assert total_problems(good) == []
    lone = dict(kind="line", name="line", box=(tag[0] - 6, tag[1] + 10, tag[0] + 12, tag[1] + 14), a=1.0, label=None, fill=None, lid=None)
    assert ("a sign on the tag",) in total_problems(good + [lone])            # the first build's divide sign lay on the tag's left border
    monkeypatch.setattr(sc, "bracket", lambda *a, **kw: None)                  # and its tag hung by no bracket
    assert ("not on a bracket",) in total_problems(shots(sc, segs["s37"])[-1])


# ---- scene 42 (medium): rim pictures never stack

def stacked(shapes):
    pics = sprites(shapes, ITEMS)
    return [(a["name"], b["name"]) for i, a in enumerate(pics) for b in pics[i + 1:] if hit(a["box"], b["box"], 2.0)]


def test_no_two_item_pictures_overlap_in_any_scene(stub, sc, segs):
    for sid, seg in segs.items():
        for sh in shots(sc, seg):
            assert stacked(sh) == [], sid


def test_s42_all_three_rim_pictures_show_at_a_tenth(stub, sc, segs):
    sh = shots(sc, segs["s42"])[-1]
    rim = [p for p in sprites(sh, ITEMS) if mid(p["box"])[0] < 560]            # round the wheel, not on the row
    assert sorted(p["name"] for p in rim) == sorted(ITEMS)


def test_the_stack_check_flags_pictures_on_narrow_wedges(stub, sc, segs, monkeypatch):  # negative control
    monkeypatch.setattr(sc, "spread", lambda mids, sep: list(mids))            # the first build: each picture at its wedge's middle
    assert ("item-dip", "item-salad") in stacked(shots(sc, segs["s42"])[-1])


# ---- scenes 50 and 51 (medium): a picture tag holds everything it shows

def spills(sc, shapes, pad=4.0):
    """Everything drawn on a picture tag of scenes 50 and 51 that does not lie inside its border by pad: (panel, what)."""
    bad = []
    for i, (x, y, w, h) in enumerate(sc.PANELS):
        box = (x, y, x + w, y + h)
        for s in shown(shapes, 0.5):
            if s["kind"] not in ("spr", "rect") or s["label"] or s["box"][2] - s["box"][0] > w - 1:
                continue
            if hit(s["box"], box) and inside(mid(s["box"]) * 2, grown(box, 20)) and not inside(s["box"], grown(box, -pad)):
                bad.append((i + 1, s["name"]))
    return bad


@pytest.mark.parametrize("sid", ["s50", "s51"])
def test_every_picture_tag_holds_what_it_shows(stub, sc, segs, sid):
    for sh in shots(sc, segs[sid]):
        assert spills(sc, sh) == []
    last = shots(sc, segs[sid])[-1]
    assert sprites(last, "kiosk-checkout")
    if sid == "s51":                                   # the fourth tag's wheel: its pointer stands well under the tag's top border
        tip = [p for p in sprites(last, "wheel-pointer") if p["box"][0] > sc.PANELS[3][0]]
        assert len(tip) == 1 and tip[0]["box"][1] - sc.PANELS[3][1] >= 12


def test_the_spill_check_flags_a_kiosk_through_its_border(stub, sc, segs, monkeypatch):  # negative control
    real = sc.SCENES["s50"]
    x, y, w, h = sc.PANELS[0]
    monkeypatch.setitem(sc.SCENES, "s50", lambda k: (real(k), k.spr("kiosk-checkout", x + 370, y + 132, 0.24)))      # the first build's kiosk
    assert (1, "kiosk-checkout") in spills(sc, shots(sc, segs["s50"])[-1])


# ---- scene 7 (medium): the picture over a customer never lies on the kiosk

def on_kiosk(sc, seg, shapes):
    """Every picture carried over a customer's head that lies on the kiosk: its name."""
    kiosk = sprites(shapes, "kiosk-checkout")
    heads = [s for s in sprites(shapes, frames.PEOPLE, 0.3)]
    bad = []
    for p in sprites(shapes, ITEMS, 0.15):
        over = [h for h in heads if abs(mid(h["box"])[0] - mid(p["box"])[0]) < 1.0 and p["box"][3] <= h["box"][1] + 40]
        if over and kiosk and hit(p["box"], kiosk[0]["box"]):
            bad.append(p["name"])
    return bad


def test_s07_no_customers_picture_lies_on_the_kiosk(stub, sc, segs):
    seg = segs["s07"]
    carried = 0
    for t in sweep(seg, 0.2):
        sh = record(sc, seg, t)
        assert on_kiosk(sc, seg, sh) == [], t
        heads = sprites(sh, frames.PEOPLE, 0.3)
        carried += sum(1 for p in sprites(sh, ITEMS) for h in heads if abs(mid(h["box"])[0] - mid(p["box"])[0]) < 1.0)
    assert carried > 10, "customers do carry the picture of what they were shown"


def test_the_kiosk_check_flags_a_picture_carried_across_the_screen(stub, sc, segs, monkeypatch):  # negative control
    seg = segs["s07"]
    monkeypatch.setattr(sc, "seen_a", lambda px: 1.0)                  # the first build: the picture is over the customer all the way
    assert any(on_kiosk(sc, seg, record(sc, seg, t)) for t in sweep(seg, 0.2))
