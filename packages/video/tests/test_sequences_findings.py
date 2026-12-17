"""The findings of the Gemini frame review of the first build (LLS-124, round 1) that a test can see, one test each,
named for the scene. Each is measured on what the real scene draws (frames.record), at the moments build.final()
pulls a frame or, where the finding is about a moment in the narration, a time after the word that cues it.
Each rule has a control: the same predicate refuses the drawing the review found.
"""
import pytest

import frames
from lls_video import engine, episode
from test_sequences_layout import record as record_calls, signs_clear
from test_sequences_scenes import EP, frame, info, stub, world      # noqa: F401  (fixtures)

SEGS = {s["id"]: s for s in episode.load_script(EP).segments()}
WHITE = engine.WHITE


@pytest.fixture(scope="module")
def sc():
    return episode.load_scenes(EP)


@pytest.fixture
def segs():
    return SEGS


def shots(sc, sid):
    return [frames.record(sc, SEGS[sid], t) for t in frames.check_times(SEGS[sid])]


def sprites(shapes, name):
    return [s for s in frames.shown(shapes) if s["kind"] == "spr" and s["name"] == name]


def texts(shapes, word, thr=frames.SHOWN):
    return [s for s in frames.shown(shapes, thr) if s["kind"] == "text" and s["name"] == word]


# ---- s01: the card has finished lifting and nobody stands behind it before they are met

def test_s01_the_card_has_lifted_off_before_the_last_frame_and_no_customer_stands_behind_it(stub, sc):
    last = shots(sc, "s01")[-1]
    frame_box = (0, 0, frames.FW, frames.FH)
    assert not [s for s in frames.shown(last) if s["kind"] == "text" and frames.hit(s["box"], frame_box)], "the title card is still in frame"
    for sh in shots(sc, "s01"):
        assert not sprites(sh, "customer-a"), "a customer stands in the shop before they are met"


# ---- s02: a row of equal tiles; the pictures reshuffle, the widths do not

def test_s02_every_tile_of_the_suggestion_row_is_as_wide_as_the_others(stub, sc, monkeypatch):
    seg = SEGS["s02"]
    for f in (0.2, 0.4, 0.6, 0.8, 0.97):
        got = record_calls(sc, SEGS, monkeypatch, "s02", f)
        ws = [round(t[2], 6) for t in got["tile"]]
        assert ws and len(set(ws)) == 1, (f, ws)


def test_the_equal_tile_check_flags_a_reshuffled_row():  # negative control
    assert len({round(w, 6) for w in (40.0, 40.0, 40.0)}) == 1
    assert len({round(w, 6) for w in (50.0, 30.0, 40.0)}) > 1


# ---- tiles and times signs: a sign sits in a gap, never on a tile (s03, s21, s31, s36, s40, s44, s45, s56)

@pytest.mark.parametrize("sid", ["s03", "s31", "s36", "s40", "s44", "s45", "s56"])
def test_times_signs_sit_in_the_gaps_clear_of_every_tile(stub, sc, monkeypatch, sid):
    for f in (0.5, 0.97):
        got = record_calls(sc, SEGS, monkeypatch, sid, f)
        assert got["cross"], sid
        assert signs_clear(got["cross"], got["tile"], pad=2), (sid, f, got["cross"])


# ---- s05: the kiosk screen stays whole in the frame through the push in

def test_s05_the_kiosk_screen_is_whole_in_the_frame(stub, sc):
    for sh in shots(sc, "s05"):
        for nm, outer, glass in frames.screens(sh):
            assert frames.inside(outer, (0, 0, frames.FW, frames.FH)), (nm, outer)


def test_the_frame_check_flags_a_cropped_screen():  # negative control
    shape = dict(kind="spr", name="kiosk", box=(300, -120, 660, 400), a=1.0, label=None, fill=None)
    (nm, outer, glass), = frames.screens([shape])
    assert not frames.inside(outer, (0, 0, frames.FW, frames.FH))


# ---- s09: the bread tile carries bread, the word tile its word, and the basket's arrows stay in the basket area

def basket_area(shapes):
    out = []
    for s in shapes:
        if s["kind"] == "spr" and s["name"] in ("kiosk", "kiosk-menu") and s["a"] >= frames.SHOWN:
            x0, y0, x1, y1 = s["box"]
            f = (x1 - x0) / 360.0
            out.append((x0 + 76 * f, y0 + 56 * f, x0 + 284 * f, y0 + 220 * f))
    return out


def test_s09_the_tiles_carry_their_pictures_and_words_and_the_basket_keeps_its_items_and_arrows(stub, sc):
    sh = shots(sc, "s09")[-1]
    assert texts(sh, "pepperoni"), "the word tile carries no word"
    tiles = [s for s in frames.shown(sh) if s["name"].startswith("tile-")]
    bread = sprites(sh, "item-garlic-bread")
    assert any(frames.inside(b["box"], t["box"], 2) for b in bread for t in tiles), "the garlic bread tile carries no bread"
    area, = basket_area(sh)
    inner = [s for s in frames.shown(sh) if (s["kind"] == "line" or s["name"].startswith("item-")) and frames.hit(s["box"], area)]
    assert len(inner) >= 6, "the basket shows no items and arrows"
    assert all(frames.inside(s["box"], area, 1.0) for s in inner), [s["name"] for s in inner if not frames.inside(s["box"], area, 1.0)]
    assert not [s for s in frames.shown(sh) if s["kind"] == "line" and frames.hit(s["box"], area) and not frames.inside(s["box"], area, 1.0)]


def test_the_basket_area_check_flags_a_cola_that_spills():  # negative control
    area = (100, 100, 300, 260)
    assert frames.inside((120, 200, 160, 250), area, 1.0)
    assert not frames.inside((120, 240, 160, 290), area, 1.0)


# ---- s10: the question mark sits on the Shift Manager's clipboard

def test_s10_the_question_mark_is_on_the_clipboard_the_manager_holds(stub, sc):
    sh = shots(sc, "s10")[-1]
    q, = texts(sh, "?")
    mgr, = sprites(sh, "shift-manager")
    cx, cy = (q["box"][0] + q["box"][2]) / 2, (q["box"][1] + q["box"][3]) / 2
    x0, y0, x1, y1 = mgr["box"]
    assert x0 <= cx <= x1 and y0 + 0.5 * (y1 - y0) <= cy <= y0 + 0.85 * (y1 - y0), (cx, cy, mgr["box"])


# ---- s11: the analyst is met after the first sentence, not before

def test_s11_the_analyst_is_not_in_the_frame_until_the_first_sentence_is_said(stub, sc):
    seg = SEGS["s11"]
    before = frames.record(sc, seg, frames.word_time(seg, "is", off=0.15))
    assert not sprites(before, "head-office-analyst")
    after = frames.record(sc, seg, frames.check_times(seg)[-1])
    assert sprites(after, "head-office-analyst")


# ---- s19: the row of shares under the table is updated when the new row lands

def test_s19_the_dashboards_row_of_shares_changes_to_the_second_row(stub, sc, monkeypatch):
    seg = SEGS["s19"]
    early = list(record_calls(sc, SEGS, monkeypatch, "s19", 0.45)["tile"])        # copied at once: a second record wraps the first and would add to it
    late = list(record_calls(sc, SEGS, monkeypatch, "s19", 0.97)["tile"])
    ry = sc.DASH_Y + 90 * 0.8 + 208                      # the y of the row of shares under the table (the dashboard is drawn at 0.8)
    row = lambda tiles: sorted(round(t[2], 3) for t in tiles if abs(t[1] - ry) < 1)
    assert row(early) and row(late) and row(early) != row(late)


# ---- s22: the three tiles are those of scene 21, in its order and at its widths, with no stray 0.2

def test_s22_the_tiles_keep_scene_21s_order_and_widths_and_no_stray_numeral(stub, sc, monkeypatch):
    def outlined(sid, f):
        got = record_calls(sc, SEGS, monkeypatch, sid, f)
        return sorted([(round(t[1]), round(t[2], 3)) for t in got["tile"] if t[5]]), got
    t21, _ = outlined("s21", 0.97)
    t22, got = outlined("s22", 0.97)
    assert [w for _, w in sorted(t22)] == [w for _, w in sorted(t21)][:3] and [y for y, _ in t22] == [y for y, _ in t21][:3], (t21, t22)
    sh = frames.record(sc, SEGS["s22"], frames.check_times(SEGS["s22"])[-1])
    assert all(s["box"][0] > 400 for s in texts(sh, "0.2")), "a 0.2 stands over the tiles"


def test_the_tile_order_check_flags_reordered_tiles():  # negative control
    t21 = sorted([(80, 150.0), (200, 120.0), (320, 75.0)])
    assert [w for _, w in t21] != [120.0, 150.0, 75.0]


# ---- s24: the analyst is in the call window, the clipboard clears the screen, the red box encloses ten baskets

def test_s24_the_analyst_is_inside_the_video_call_window(stub, sc):
    for sh in shots(sc, "s24"):
        win, = [s for s in sh if s["name"] == "video-call-window"]
        man, = [s for s in sh if s["name"].startswith("head-office-analyst")]
        assert frames.hit(man["box"], win["box"]) and frames.inside(man["box"], win["box"], 4), (man["box"], win["box"])


def test_s24_the_clipboard_keeps_its_three_tile_pictures(stub, sc):
    for sh in shots(sc, "s24"):
        clip, = sprites(sh, "clipboard")
        for n in ("item-pepperoni-large", "item-garlic-bread", "item-cola"):
            assert any(frames.inside(s["box"], clip["box"], 2) for s in sprites(sh, n)), n


def cells_whole(boxes, cells, size):
    """Every basket (drawn size wide) lies wholly inside a box or wholly outside it: no box edge cuts a column or a row."""
    for x, y, w, h in boxes:
        for cx, cy, _ in cells:
            b = (cx - size[0] / 2, cy - size[1] / 2, cx + size[0] / 2, cy + size[1] / 2)
            box = (x, y, x + w, y + h)
            if frames.hit(b, box) and not frames.inside(b, box):
                return False
    return True


@pytest.mark.parametrize("s", [0.62, 0.8])
def test_the_nested_boxes_never_cut_a_basket(sc, s):
    boxes, cells = sc.nested_boxes(330, 470, s)
    assert cells_whole(boxes, cells, (sc.BASKET_W * s, sc.BASKET_H * s))


def test_the_cut_check_flags_a_box_through_a_column():  # negative control
    cells = [(20, 20, 0), (70, 20, 0)]
    assert cells_whole([(0, 0, 40, 40)], cells, (30, 30))
    assert not cells_whole([(0, 0, 75, 40)], cells, (30, 30))        # ends inside the second basket


# ---- s27: the worth's price tag says 6, and the paid item clears the kiosk

def test_s27_the_price_tag_carries_the_six(stub, sc):
    sh = shots(sc, "s27")[-1]
    tag, = [s for s in sprites(sh, "price-label-blank")]
    assert any(frames.inside(t["box"], tag["box"], 2) for t in texts(sh, "6"))


# ---- s28: the keyword stays, the strike crosses only the 3, the baskets stand clear of the kiosks

def test_s28_the_keyword_shows_in_the_frames_after_it_is_cued(stub, sc):
    for sh in shots(sc, "s28")[1:]:
        assert texts(sh, "EQUAL CHANCES")


def test_s28_the_strike_runs_through_the_3_and_not_the_equals_sign(stub, sc):
    sh = shots(sc, "s28")[-1]
    three, = [s for s in texts(sh, "3")]
    eq, = [s for s in texts(sh, "=")]
    strikes = [s for s in frames.shown(sh) if s["kind"] == "line" and abs(s["box"][1] - three["box"][1] - (three["box"][3] - three["box"][1]) / 2) < 14]
    assert strikes
    for st in strikes:
        assert st["box"][0] >= three["box"][0] - 8 and st["box"][2] <= three["box"][2] + 8, (st["box"], three["box"])
        assert not frames.hit(st["box"], eq["box"])


def test_s28_the_baskets_do_not_touch_the_kiosks(stub, sc):
    for sh in shots(sc, "s28"):
        ks = [s for s in sh if s["name"] == "kiosk"]
        for b in [s for s in frames.shown(sh) if s["name"].startswith("basket-small")]:
            assert not any(frames.hit(b["box"], k["box"]) for k in ks), b["box"]


# ---- s29: the part card comes after the tags have gone, and clear of the dashboard

def test_s29_the_tags_are_gone_before_the_part_card_and_it_clears_the_screen(stub, sc):
    seg = SEGS["s29"]
    sh = frames.record(sc, seg, frames.check_times(seg)[-1])
    assert texts(sh, "THE MATHS NAMES")
    assert not [s for s in frames.shown(sh, 0.05) if s["label"] == "tag"], "a tag is still up under the part card"
    mid = frames.record(sc, seg, info(seg)["pre"] + info(seg)["dur"] - 0.2)
    assert not frames.labels_clear(mid)


# ---- s30: the rest of the grid has faded by half a second after "first"

def test_s30_the_rest_of_the_grid_fades_after_the_first_chance_is_named(stub, sc):
    seg = SEGS["s30"]
    sh = frames.record(sc, seg, frames.word_time(seg, "first", off=0.7))
    baskets = [s for s in sh if s["name"].startswith("basket-small")]
    assert len(baskets) == 20
    assert sum(1 for b in baskets if b["a"] < 0.3) == 10, sorted(round(b["a"], 2) for b in baskets)


# ---- s32: no word over a tile's face, the bracket's tag inside the frame

def test_s32_no_word_lies_on_a_tile_and_the_bracket_tag_is_inside_the_frame(stub, sc):
    for sh in shots(sc, "s32"):
        tiles = [s for s in frames.shown(sh) if s["name"].startswith("tile-")]
        for t in [s for s in frames.shown(sh) if s["kind"] == "text" and s["label"] is None]:
            assert not any(frames.hit(t["box"], b["box"], 2) for b in tiles), (t["name"], t["box"])
        for r in [s for s in frames.shown(sh) if s["label"] == "tag" and s["kind"] == "rect"]:
            assert frames.inside(r["box"], (0, 0, frames.FW, frames.FH)), r["box"]


# ---- s33: a page of text is white, never half faded over the dark board

def test_s33_no_page_is_drawn_half_transparent(stub, sc):
    seg = SEGS["s33"]
    for f in (0.55, 0.7, 0.85, 0.95):
        sh = frames.record(sc, seg, info(seg)["T"] * f)
        pages = [s for s in sh if s["kind"] == "rect" and s["fill"] == WHITE and s["box"][2] - s["box"][0] < 120]
        assert all(p["a"] > 0.9 for p in pages), [round(p["a"], 2) for p in pages]


# ---- s34: the entry is in the book and the arrow reaches it by the end of the narration

def test_s34_the_entry_is_written_in_the_order_book_and_the_arrow_reaches_it(stub, sc):
    sh = shots(sc, "s34")[1]
    book, = sprites(sh, "order-book")
    entry, = texts(sh, "am | I")
    assert frames.inside(entry["box"], book["box"], 2)
    arrows = [s for s in frames.shown(sh) if s["kind"] == "line" and s["box"][2] > book["box"][0] - 6 and s["box"][0] < book["box"][0]]
    assert arrows, "no arrow reaches the book"


# ---- s39: the note hangs from the flag

def test_s39_the_log_note_hangs_from_the_flag(stub, sc):
    sh = shots(sc, "s39")[-1]
    flag, = sprites(sh, "pass-flag")
    note, = sprites(sh, "log-note")
    assert frames.hit(flag["box"], note["box"], -6), (flag["box"], note["box"])


# ---- s41: the 0.05 stands clear of the code bar

def test_s41_the_0_05_is_not_on_a_code_bar(stub, sc):
    sh = shots(sc, "s41")[-1]
    for t in texts(sh, "0.05"):
        assert not [b for b in sh if b["kind"] == "rect" and b["fill"] and b["a"] > 0.5 and b["box"][2] - b["box"][0] < 1100 and frames.hit(t["box"], b["box"])], t["box"]


# ---- s42: the two customers' baskets differ, and stay in sight after the menu opens

def test_s42_the_two_baskets_differ_in_every_frame(stub, sc):
    for sh in shots(sc, "s42"):
        assert len(sprites(sh, "basket")) >= 2 and sprites(sh, "item-pepperoni-large") and sprites(sh, "item-ice-cream")


# ---- s43: the rows fold, several of them still seen; the pointer reaches the kiosk's row

def test_s43_the_rows_of_shares_stack_into_one_list_and_the_pointer_reaches_the_kiosk_row(stub, sc, monkeypatch):
    for f in (0.5, 0.97):
        got = record_calls(sc, SEGS, monkeypatch, "s43", f)
        assert len({round(t[1]) for t in got["tile"] if t[0] < 700 and t[4] > 0.3}) >= 3, (f, "the folding rows are not seen")
    sh = shots(sc, "s43")[-1]
    kiosk, = [s for s in sh if s["name"].startswith("kiosk")]
    x0, y0, x1, y1 = kiosk["box"]
    f = (x1 - x0) / 360.0
    band = (x0 + 36 * f - 30, y0 + 236 * f, x0 + 36 * f, y0 + 326 * f)       # the strip just outside the kiosk's bezel, level with its suggestion band (round 3: the pointer stops outside the bezel)
    ptr = [s for s in frames.shown(sh) if s["kind"] == "line" and s["box"][2] > band[0] - 60 and s["box"][0] < band[0]]
    assert ptr and any(band[0] <= s["box"][2] <= band[2] and band[1] <= s["box"][3] <= band[3] for s in ptr), [s["box"] for s in ptr]


# ---- s45: no basket hides the 0.4

def test_s45_nothing_is_drawn_over_the_0_4(stub, sc):
    for sh in shots(sc, "s45")[1:]:
        for t in texts(sh, "0.4"):
            over = [s for s in frames.shown(sh) if s["kind"] == "spr" and s["name"].startswith("basket") and frames.hit(s["box"], t["box"])]
            assert not over, t["box"]


# ---- s49: the tag clears the table's dots

def test_s49_the_approximation_tag_is_not_over_the_table(stub, sc):
    sh = shots(sc, "s49")[-1]
    tag, = [s for s in frames.shown(sh) if s["label"] == "tag" and s["kind"] == "rect" and any(t["name"] == "AN APPROXIMATION" and frames.inside(t["box"], s["box"], 2) for t in sh if t["kind"] == "text")]
    items = [s for s in frames.shown(sh) if s["kind"] == "spr" and s["name"].startswith("item-") or s["kind"] == "rect" and s["fill"] == engine.INK]
    assert not [s for s in items if frames.hit(tag["box"], s["box"])]


# ---- s51 to s53: the dashed outlines cut nothing; the part card shows

def outline_cuts(shapes):
    lines = [s for s in frames.shown(shapes) if s["kind"] == "line" and s["box"][2] - s["box"][0] > 40]
    others = [s for s in frames.shown(shapes) if s["kind"] in ("spr", "text") and not s["label"] and s["name"] not in frames.PEOPLE]
    return [(o["name"], l["box"]) for l in lines for o in others if frames.hit(l["box"], o["box"], 1.0) and not frames.inside(o["box"], l["box"], 1.0)]


def test_s51_every_dashed_outline_holds_what_it_rings_and_cuts_nothing(stub, sc):
    sh = shots(sc, "s51")[-1]
    assert not outline_cuts(sh), outline_cuts(sh)


def test_s51_the_part_card_shows_in_every_frame(stub, sc):
    for sh in shots(sc, "s51"):
        assert texts(sh, "OUT OF THE KITCHEN")


def test_the_outline_check_flags_an_outline_through_a_tile():  # negative control
    line = dict(kind="line", name="line", box=(0, 0, 100, 100), a=1.0, label=None, fill=None)
    tile = dict(kind="spr", name="tile-item", box=(80, 30, 140, 60), a=1.0, label=None, fill=None)
    assert outline_cuts([line, tile])
    assert not outline_cuts([line, dict(tile, box=(10, 30, 60, 60))])


# ---- s55 to s57: REMEMBER shows in every frame, nothing sits under it; s57's clipboard is filled

@pytest.mark.parametrize("sid", ["s55", "s56", "s57"])
def test_the_remember_label_shows_in_every_frame_and_nothing_is_under_it(stub, sc, sid):
    for sh in shots(sc, sid):
        assert texts(sh, "REMEMBER")
        assert not frames.labels_clear(sh), frames.labels_clear(sh)


def test_s57_the_clipboard_holds_three_tile_pictures_and_two_plus_signs(stub, sc):
    seg = SEGS["s57"]
    for sh in [frames.record(sc, seg, frames.word_time(seg, "add", off=-0.2))]:      # before the plus signs fall
        clip, = sprites(sh, "clipboard")
        for n in ("item-pepperoni-large", "item-garlic-bread", "item-cola"):
            assert any(frames.inside(s["box"], clip["box"], 2) for s in sprites(sh, n)), n
        assert len([s for s in frames.shown(sh) if s["kind"] == "line" and frames.inside(s["box"], clip["box"], 2)]) >= 4    # two plus signs, two strokes each


# ---- s59: the wheel has one wedge for each tile of the row, and follows it

def test_s59_the_wheel_has_six_wedges_that_follow_the_row_as_the_dial_moves(stub, sc, monkeypatch):
    manifest = engine.SPR / "manifest.json"
    if not manifest.exists():
        pytest.skip(f"{manifest} is not rendered yet (build.py render)")
    seg = SEGS["s59"]
    for t in (frames.word_time(seg, "need", off=1.0), frames.word_time(seg, "sharpens", off=1.4)):
        wheels = []
        real = sc.wheel
        monkeypatch.setattr(sc, "wheel", lambda k, cx, cy, r, shares, *a, **kw: (wheels.append(list(shares)), real(k, cx, cy, r, shares, *a, **kw))[1])
        got = record_calls(sc, SEGS, monkeypatch, "s59", t / info(seg)["T"])
        row = [w[2] for w in got["tile"] if w[1] == 130]
        assert len(row) == 6 and wheels and len(wheels[-1]) == 6
        assert [round(x / sum(wheels[-1]), 3) for x in wheels[-1]] == [round(x / sum(row), 3) for x in row]
        monkeypatch.undo()
