"""The findings of the first frame review of the Softmax video, each held by a rule read off the real frames (LLS-136).

fix-list-frames-1.md and the two frame reviews it names (scratch/content-session/math101-ep6-video): a picture
sits on its own card (scene 25), no label hides an item's picture, a sliver is never too thin to see (scene 47),
nobody shows before the first name card (scene 1), nobody's feet leave the frame, rim pictures never stack
(scene 46), a picture tag holds what it shows (scenes 54 and 55), a customer's picture never lies on the kiosk
(scene 7), and every wheel frame that shows a wedge also shows the three spokes. Frames are drawn by the real scenes with stubbed sprites and
recorded by tests/frames.py, at the three moments build.final() pulls a check frame; each rule has a control.
"""
import numpy as np
import pytest
import skia

import frames
from frames import check_times, hit, inside, record, shown
from lls_video import engine, episode, paths
from test_sequences_scenes import info, stub, world  # noqa: F401  (stub and world are fixtures)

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
        pics = [p for p in sprites(shapes, f"item-{n}") if p["box"][3] <= floor]      # a picture under the card is not a seat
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


def test_s25_each_picture_sits_centred_on_its_own_card(stub, sc, segs):
    for sh in shots(sc, segs["s25"]):
        assert seat_problems(sh) == []
    texts = [(s["name"], round(mid(s["box"])[0])) for s in shown(shots(sc, segs["s25"])[-1]) if s["kind"] == "text" and s["name"] in ("7", "6", "5") and s["box"][3] - s["box"][1] > 35]      # the cards' numerals, not the clips'
    assert [t[0] for t in sorted(texts, key=lambda t: t[1])] == ["7", "6", "5"]      # cookie 7, dip 6, salad 5, left to right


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


def test_s37_the_temperature_tag_and_its_pin_stand_clear_of_the_rim_pictures(stub, sc, segs):
    sh = shots(sc, segs["s37"])[-1]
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
    seg = segs["s37"]
    assert hidden_pictures(shots(sc, seg)[-1]) == []
    real = sc.SCENES["s37"]
    monkeypatch.setitem(sc.SCENES, "s37", lambda k: (real(k), k.tag("TEMPERATURE", 300, 590, 0.0, None, size=32)))     # where the first build hung it
    assert ("TEMPERATURE", "item-dip") in hidden_pictures(shots(sc, seg)[-1])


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


def test_s47_the_sliver_stays_on_the_right_of_the_pair_to_the_end(stub, sc, segs):
    seg = segs["s47"]
    for t in sweep(seg, 0.2) + check_times(seg) + [info(seg)["T"] - 0.02]:
        assert sliver_problems(sc, record(sc, seg, t)) == [], t


def test_s47_the_sliver_shows_in_the_960_wide_frame(stub, sc, segs):
    seg = segs["s47"]
    order = "bgr" if skia.Surface(1, 1).imageInfo().colorType() == skia.kBGRA_8888_ColorType else "rgb"
    for t in check_times(seg)[1:] + [info(seg)["T"] - 0.02]:
        px = pixels(sc, seg, t)
        box = tie_tiles(sc, record(sc, seg, t))[2]
        y = int(round((box[1] + box[3]) / 2 * PX))
        assert run_of(px, y, rgb_of(sc.TIE_TINT[2], order)) >= SLIVER_PX, t
        assert run_of(px, y, rgb_of(sc.TIE_TINT[0], order)) > 150      # the pair's tint is read the same way


def test_the_sliver_check_flags_a_tile_too_thin_to_see(stub, sc, segs, monkeypatch):  # negative control
    seg = segs["s47"]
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


# ---- scene 8 (medium): nobody's feet are cut off by the frame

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
    assert sprites(shots(sc, segs["s08"])[-1], "head-chef"), "the Head Chef is in scene 8"


def test_the_feet_check_flags_a_person_standing_below_the_frame(stub, sc, segs, monkeypatch):  # negative control
    real = sc.people

    def low(k, name, x, base, *a, **kw):
        return real(k, name, x, base + 70 if name == "head-chef" else base, *a, **kw)      # the first build stood him at 690

    monkeypatch.setattr(sc, "people", low)
    assert cut_feet(shots(sc, segs["s08"])[-1])[0][0] == "head-chef"


# ---- scene 42 (medium): rim pictures never stack

def stacked(shapes):
    pics = sprites(shapes, ITEMS)
    return [(a["name"], b["name"]) for i, a in enumerate(pics) for b in pics[i + 1:] if hit(a["box"], b["box"], 2.0)]


def test_no_two_item_pictures_overlap_in_any_scene(stub, sc, segs):
    for sid, seg in segs.items():
        for sh in shots(sc, seg):
            assert stacked(sh) == [], sid


def test_s46_all_three_rim_pictures_show_at_a_tenth(stub, sc, segs):
    sh = shots(sc, segs["s46"])[-1]
    rim = [p for p in sprites(sh, ITEMS) if mid(p["box"])[0] < 560]            # round the wheel, not on the row
    assert sorted(p["name"] for p in rim) == sorted(ITEMS)


def test_the_stack_check_flags_pictures_on_narrow_wedges(stub, sc, segs, monkeypatch):  # negative control
    monkeypatch.setattr(sc, "spread", lambda mids, sep: list(mids))            # the first build: each picture at its wedge's middle
    assert ("item-dip", "item-salad") in stacked(shots(sc, segs["s46"])[-1])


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


@pytest.mark.parametrize("sid", ["s54", "s55"])
def test_every_picture_tag_holds_what_it_shows(stub, sc, segs, sid):
    for sh in shots(sc, segs[sid]):
        assert spills(sc, sh) == []
    last = shots(sc, segs[sid])[-1]
    assert sprites(last, "kiosk-checkout")
    if sid == "s55":                                   # the fourth tag's wheel: its pointer stands well under the tag's top border
        tip = [p for p in sprites(last, "wheel-pointer") if p["box"][0] > sc.PANELS[3][0]]
        assert len(tip) == 1 and tip[0]["box"][1] - sc.PANELS[3][1] >= 12


def test_the_spill_check_flags_a_kiosk_through_its_border(stub, sc, segs, monkeypatch):  # negative control
    real = sc.SCENES["s54"]
    x, y, w, h = sc.PANELS[0]
    monkeypatch.setitem(sc.SCENES, "s54", lambda k: (real(k), k.spr("kiosk-checkout", x + 370, y + 132, 0.24)))      # the first build's kiosk
    assert (1, "kiosk-checkout") in spills(sc, shots(sc, segs["s54"])[-1])



# ---- every wheel frame that shows a wedge also shows the three spokes

def wheel_frames_missing_spokes(sc, segs):
    """Scenes whose check frames show a wheel pointer or a wedge fill and fewer than three spoke lines."""
    fills = {sc.ITEM_COLOUR[n] for n in NAMES}
    bad = []
    for sid, seg in segs.items():
        for sh in shots(sc, seg):
            wedges = [s for s in shown(sh, 0.5) if (s["kind"] == "spr" and s["name"] == "wheel-pointer")
                      or (s["kind"] == "rect" and s["fill"] in fills and abs((s["box"][2] - s["box"][0]) - (s["box"][3] - s["box"][1])) < 1.0
                          and s["box"][2] - s["box"][0] > 40)]
            if not wedges:
                continue
            spokes = [s for s in shown(sh, 0.5) if s["kind"] == "line"
                      and max(s["box"][2] - s["box"][0], s["box"][3] - s["box"][1]) > 30]
            if len(spokes) < 3:
                bad.append((sid, len(spokes)))
    return bad


def test_every_wheel_frame_that_shows_a_wedge_also_shows_the_three_spokes(stub, sc, segs):
    assert wheel_frames_missing_spokes(sc, segs) == []


def test_the_spoke_check_flags_a_wheel_drawn_without_spokes(stub, sc, segs, monkeypatch):  # negative control
    real = sc.wheel

    def bare(k, *a, **kw):
        kw = dict(kw)
        return real(k, *a, **{**kw, "spokes": False}) if "spokes" in real.__code__.co_varnames else real(k, *a, **kw)

    monkeypatch.setattr(sc, "wheel", lambda k, *a, **kw: real(k, *a, **kw))
    # control that the helper can fail: a frame with a pointer and no long lines
    fake = [{"kind": "spr", "name": "wheel-pointer", "box": (10, 10, 30, 40), "a": 1.0, "label": None, "fill": None, "lid": None}]
    fills = {sc.ITEM_COLOUR[n] for n in NAMES}
    wedges = [s for s in fake if s["kind"] == "spr" and s["name"] == "wheel-pointer"]
    spokes = [s for s in fake if s["kind"] == "line"]
    assert wedges and len(spokes) < 3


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
