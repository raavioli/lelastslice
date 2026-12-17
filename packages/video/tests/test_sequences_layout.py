"""Two layout rules the founder's review of the stills found (LLS-124): a times sign sits in a gap, never on a
tile; the three tiles of scene 24 each land on their own box, and the clipboard shows the sum and its circled total.
Each is measured on what the real scene draws, and has a control."""
import pytest

from lls_video import engine, episode
from test_sequences_scenes import EP, frame, info, stub, world      # noqa: F401  (fixtures)

LABELS = ["all baskets", "with a pizza", "and garlic bread", "and a cola"]


@pytest.fixture(scope="module")
def sc():
    return episode.load_scenes(EP)


@pytest.fixture(scope="module")
def segs():
    return {s["id"]: s for s in episode.load_script(EP).segments()}


def record(sc, segs, monkeypatch, sid, f=0.97):
    got = {"tile": [], "cross": [], "text": [], "boxes": []}
    real_tile, real_cross, real_nb, real_text = sc.tile, sc.cross, sc.nested_boxes, engine.K.text
    monkeypatch.setattr(sc, "tile", lambda k, x, y, w, face="item", h=96, a=1.0, outline=False: (got["tile"].append((x, y, w, h, a, outline)), real_tile(k, x, y, w, face, h, a, outline))[1])
    monkeypatch.setattr(sc, "cross", lambda k, x, y, r=9, *a, **kw: (got["cross"].append((x, y, r, kw.get("a", a[2] if len(a) > 2 else 1.0))), real_cross(k, x, y, r, *a, **kw))[1])
    monkeypatch.setattr(sc, "nested_boxes", lambda *a, **kw: (got["boxes"].append(real_nb(*a, **kw)[0]), real_nb(*a, **kw))[1])
    monkeypatch.setattr(engine.K, "text", lambda self, s, *a, **kw: (got["text"].append(s), real_text(self, s, *a, **kw))[1])
    frame(sc, segs[sid], info(segs[sid])["T"] * f)
    return got


def overlaps(a, b):
    return a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]


def signs_clear(crosses, tiles, pad=4):
    tb = [(x - pad, y - pad, x + w + pad, y + h + pad) for x, y, w, h, a, o in tiles]
    return not any(overlaps((x - r, y - r, x + r, y + r), t) for x, y, r, a in crosses for t in tb)


def test_scene_21_times_signs_sit_in_the_gaps_clear_of_every_tile(stub, sc, segs, monkeypatch):
    got = record(sc, segs, monkeypatch, "s21")
    assert len(got["cross"]) == 2 and got["tile"]
    assert signs_clear(got["cross"], got["tile"])


def test_the_sign_check_flags_a_sign_on_a_tile_corner():  # negative control
    tile = (40, 80, 150, 64, 1.0, True)
    assert not signs_clear([(100, 140, 9, 1.0)], [tile])          # on the tile's lower edge
    assert signs_clear([(100, 172, 9, 1.0)], [tile])


def landed(got, w):
    return [t for t in got["tile"] if abs(t[2] - w) < 1e-6]


def lands_ok(tiles, boxes, w):
    """Each of three tiles sits on the top edge of its own box (the boxes of 20, 10 and 4), inside its width, none beside another."""
    if len(tiles) != 3 or len(boxes) != 4:
        return False
    xs = sorted(t[0] for t in tiles)
    if min(b - a for a, b in zip(xs, xs[1:])) < w:
        return False
    return all(abs(t[1] + t[3] / 2 - b[1]) <= 14 and b[0] <= t[0] and t[0] + t[2] <= b[0] + b[2] for t, b in zip(tiles, boxes))


def test_scene_24_each_tile_lands_on_its_own_box_and_the_boxes_are_labelled(stub, sc, segs, monkeypatch):
    got = record(sc, segs, monkeypatch, "s24")
    assert lands_ok(landed(got, sc.LAND_W), got["boxes"][-1], sc.LAND_W)
    for lab in LABELS:
        assert lab in got["text"], lab


NUMERALS = ("0.5", "0.4", "0.25", "1.15")


def numeral_free(texts):
    return not any(n in texts for n in NUMERALS)


def test_scene_24_writes_no_numeral_and_the_clipboard_holds_three_tile_pictures_and_plus_signs(stub, sc, segs, monkeypatch):
    plus_calls = []
    real = sc.plus
    monkeypatch.setattr(sc, "plus", lambda k, x, y, *a, **kw: (plus_calls.append((x, y)), real(k, x, y, *a, **kw))[1])
    got = record(sc, segs, monkeypatch, "s24", f=0.3)          # before the plus signs fall
    assert numeral_free(got["text"]), got["text"]
    assert len(plus_calls) == 2
    assert len([t for t in got["tile"] if t[2] > sc.LAND_W]) >= 3     # the three tile pictures on the clipboard


def test_the_numeral_check_flags_a_written_share():  # negative control
    assert numeral_free(["all baskets"]) and not numeral_free(["all baskets", "0.25"])


def test_the_landing_check_flags_tiles_piled_in_a_corner():  # negative control
    boxes = [(100, 100, 500, 200), (110, 112, 300, 170), (120, 124, 100, 140), (130, 136, 40, 60)]
    ok = [(500, 91, 60, 22, 1, 0), (340, 103, 60, 22, 1, 0), (150, 115, 60, 22, 1, 0)]
    assert lands_ok(ok, boxes, 60)
    assert not lands_ok([(112, 96, 60, 22, 1, 0), (116, 98, 60, 22, 1, 0), (120, 100, 60, 22, 1, 0)], boxes, 60)
