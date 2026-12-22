"""LLS-159 round 2 review fixes (review2b text R2-1 to R2-6 and frames F1 to F9) that a test can see. Frame rules are
measured on what the real scenes draw (frames.record); the figure rules on the SVG files; the text rules on the JSON.
Each rule has a control: the same predicate refuses the drawing or text the review found.
"""
import html
import json
import re

import pytest

import frames
from lls_video import episode
from test_sequences_findings import lit_baskets, pile_baskets, shots, texts, upright_ticks, brackets_under_row, sc   # noqa: F401
from test_sequences_scenes import EP, info, stub, world      # noqa: F401  (fixtures)

SEGS = {s["id"]: s for s in episode.load_script(EP).segments()}
TICK_NUMERALS = ("10", "5", "2.5", "1.25", "0.625")
FIG = EP.lecture_dir / "figures"


def rec(sc, sid, t):
    return frames.record(sc, SEGS[sid], t)


def row_top(sh):
    return min(b["box"][1] for b in pile_baskets(sh))


def tick_numerals(sh):
    """Numerals above the pile row (the tick labels); the pizza bracket's 10 sits below the row."""
    top = row_top(sh)
    return [s for s in frames.shown(sh) if s["kind"] == "text" and s["name"] in TICK_NUMERALS and s["box"][3] <= top]


# ---- F2: no remaining basket numerals on the ticks of s37 and s39; s38 keeps only 5 and 2.5

@pytest.mark.parametrize("sid", ["s37", "s39"])
def test_f2_s37_and_s39_tick_numerals_are_absent(stub, sc, sid):
    for sh in shots(sc, sid):
        assert pile_baskets(sh)
        assert not tick_numerals(sh), [t["name"] for t in tick_numerals(sh)]


def test_f2_s38_only_5_and_2_5_stand_on_their_ticks_and_no_10_above_the_row(stub, sc):
    sh = shots(sc, "s38")[-1]
    names = sorted(t["name"] for t in tick_numerals(sh))
    assert names == ["2.5", "5"], names
    ticks = upright_ticks(sh)
    for t in tick_numerals(sh):
        cx = (t["box"][0] + t["box"][2]) / 2
        assert any(abs(cx - (k["box"][0] + k["box"][2]) / 2) < 12 for k in ticks), t["name"]


def test_f2_the_numeral_check_refuses_a_10_above_the_row():  # negative control
    basket = dict(kind="spr", name="basket-small-lit", box=(80, 300, 114, 332), a=1.0, label=None, fill=None, lid=None)
    above = dict(kind="text", name="10", box=(413, 252, 427, 271), a=1.0, label=None, fill=None, lid=None)
    below = dict(kind="text", name="10", box=(430, 380, 452, 408), a=1.0, label=None, fill=None, lid=None)
    assert tick_numerals([basket, above]) and not tick_numerals([basket, below])


# ---- F3: the LOSS tag beside page two's own lines, on the book

def loss_pills(sh):
    words = [s for s in frames.shown(sh) if s["kind"] == "text" and s["name"] == "LOSS"]
    pills = [s for s in frames.shown(sh) if s["kind"] == "rect" and s["label"] == "tag" and s["name"] == "fill"]
    return [next(p for p in pills if frames.hit(w["box"], p["box"])) for w in words]


def loss_beside_line(sh, name):
    pills = loss_pills(sh)
    nums = [s for s in frames.shown(sh) if s["kind"] == "text" and s["name"] == name and s["box"][0] > 850]
    book = [s for s in frames.shown(sh) if s["kind"] == "spr" and s["name"] == "order-book"]
    if len(pills) != 1 or not nums or not book:
        return False
    p, n, b = pills[0]["box"], nums[0]["box"], book[0]["box"]
    clear = not frames.hit(p, n)
    right_of = 0 <= p[0] - n[2] <= 100
    level = abs((p[1] + p[3]) / 2 - (n[1] + n[3]) / 2) <= 14
    on_book = abs(p[0] - b[2]) <= 12 and p[2] <= frames.FW      # off the book's right edge, level with page two
    return clear and right_of and level and on_book


@pytest.mark.parametrize("word,name,off", [("each", "1", 0.5), ("halvings", "+ 1.32", 0.5), ("loss", "+ 2", 0.4)])
def test_f3_s39_loss_sits_beside_the_page_two_line_it_labels(stub, sc, word, name, off):
    n = 3 if word == "halvings" else 1
    sh = rec(sc, "s39", frames.word_time(SEGS["s39"], word, n, off=off))
    assert loss_pills(sh), "no LOSS tag is up"
    assert loss_beside_line(sh, name), (word, name)


def test_f3_the_loss_check_refuses_a_tag_left_of_the_book():  # negative control
    book = dict(kind="spr", name="order-book", box=(878, 176, 1192, 408), a=1.0, label=None, fill=None, lid=None)
    num = dict(kind="text", name="1", box=(1099, 268, 1110, 299), a=1.0, label=None, fill=None, lid=None)
    far = dict(kind="rect", name="fill", box=(804, 262, 868, 296), a=1.0, label="tag", fill=None, lid=1)
    far_t = dict(kind="text", name="LOSS", box=(816, 270, 856, 290), a=1.0, label="tag", fill=None, lid=1)
    near = dict(kind="rect", name="fill", box=(1190, 262, 1198, 296), a=1.0, label="tag", fill=None, lid=2)
    near_t = dict(kind="text", name="LOSS", box=(1191, 270, 1197, 290), a=1.0, label="tag", fill=None, lid=2)
    assert not loss_beside_line([book, num, far, far_t], "1")
    assert loss_beside_line([book, num, near, near_t], "1")


# ---- F4: the pizza bracket's 10 by the pizza bracket; BETWEEN by the garlic bread bracket end

def f4_ok(sh):
    br = brackets_under_row(sh)
    ten = [s for s in frames.shown(sh) if s["kind"] == "text" and s["name"] == "10" and s["box"][1] > row_top(sh)]
    tags = [s for s in frames.shown(sh) if s["kind"] == "rect" and s["label"] == "tag" and s["name"] == "fill"]
    ticks = upright_ticks(sh)
    if len(br) < 2 or not ten or not tags or len(ticks) < 3:
        return False
    pizza, garlic = br[0]["box"], br[1]["box"]
    t, g = ten[0]["box"], tags[0]["box"]
    cy = lambda b: (b[1] + b[3]) / 2
    ten_ok = abs(cy(t) - cy(pizza)) <= 16 and 0 <= t[0] - pizza[2] <= 40 and not frames.hit(t, garlic) and not frames.hit(t, g)
    xs = sorted(k["box"][0] for k in ticks)
    between_ok = (abs(g[0] - garlic[2]) <= 30 and abs(cy(g) - cy(garlic)) <= 14 and xs[0] - 8 <= g[0] <= xs[1] + 8
                  and not frames.hit(g, pizza) and not frames.hit(g, garlic))
    return ten_ok and between_ok


def test_f4_s38_ten_by_the_pizza_bracket_and_between_by_the_garlic_bracket_end(stub, sc):
    assert f4_ok(shots(sc, "s38")[-1])


def test_f4_the_check_refuses_ten_beside_the_garlic_bracket_and_between_far_below():  # negative control
    pizza = dict(kind="line", name="line", box=(78, 379, 422, 393), a=1.0, label=None, fill=None, lid=None)
    garlic = dict(kind="line", name="line", box=(78, 405, 218, 419), a=1.0, label=None, fill=None, lid=None)
    ticks = [dict(kind="line", name="line", box=(x, 271, x + 3, 298), a=1.0, label=None, fill=None, lid=None) for x in (164, 249, 419)]
    basket = dict(kind="spr", name="basket-small-lit", box=(80, 300, 114, 332), a=1.0, label=None, fill=None, lid=None)
    ten_bad = dict(kind="text", name="10", box=(239, 398, 261, 426), a=1.0, label=None, fill=None, lid=None)
    ten_ok = dict(kind="text", name="10", box=(430, 372, 452, 400), a=1.0, label=None, fill=None, lid=None)
    tag_bad = dict(kind="rect", name="fill", box=(188, 425, 288, 459), a=1.0, label="tag", fill=None, lid=1)
    tag_ok = dict(kind="rect", name="fill", box=(228, 396, 300, 428), a=1.0, label="tag", fill=None, lid=2)
    base = [pizza, garlic, basket] + ticks
    assert not f4_ok(base + [ten_bad, tag_ok])
    assert not f4_ok(base + [ten_ok, tag_bad])
    assert f4_ok(base + [ten_ok, tag_ok])


# ---- F5: the header squiggle stays clear of "baskets counted"

@pytest.mark.parametrize("sid", ["s37", "s38", "s39"])
def test_f5_baskets_counted_starts_right_of_the_header_squiggle(stub, sc, sid):
    for sh in shots(sc, sid):
        head = texts(sh, "baskets counted")
        assert head and min(h["box"][0] for h in head) >= 278, sid


# ---- F6: the 20 clears the rule; F7: the 1 by the cola bracket

def rule_line(sh):
    long = [s for s in frames.shown(sh) if s["kind"] == "line" and s["box"][2] - s["box"][0] > 400 and s["box"][3] - s["box"][1] < 8]
    return long[0]["box"] if long else None


def twenty_clear_above_the_rule(sh):
    rule, tw = rule_line(sh), texts(sh, "20")
    return bool(rule and tw) and tw[0]["box"][3] <= rule[1] - 2


def test_f6_s38_the_20_sits_clear_above_the_rule(stub, sc):
    assert twenty_clear_above_the_rule(shots(sc, "s38")[-1])


def test_f6_the_check_refuses_a_20_touching_the_rule():  # negative control
    rule = dict(kind="line", name="line", box=(78, 282, 762, 286), a=1.0, label=None, fill=None, lid=None)
    low = dict(kind="text", name="20", box=(728, 281, 752, 309), a=1.0, label=None, fill=None, lid=None)
    high = dict(kind="text", name="20", box=(728, 250, 752, 278), a=1.0, label=None, fill=None, lid=None)
    assert not twenty_clear_above_the_rule([rule, low]) and twenty_clear_above_the_rule([rule, high])


def one_by_the_cola_bracket(sh):
    br = sorted(brackets_under_row(sh), key=lambda s: s["box"][2] - s["box"][0])
    ones = [s for s in frames.shown(sh) if s["kind"] == "text" and s["name"] == "1" and s["box"][2] < 600]
    if len(br) < 3 or not ones:
        return False
    cola, o = br[0]["box"], ones[0]["box"]
    cy = lambda b: (b[1] + b[3]) / 2
    clear = not any(frames.hit(o, s["box"]) for s in frames.shown(sh) if s is not ones[0] and s["kind"] in ("text", "line"))
    return 0 <= o[0] - cola[2] <= 30 and abs(cy(o) - cy(cola)) <= 14 and clear


def test_f7_s39_the_1_sits_beside_the_cola_bracket(stub, sc):
    assert one_by_the_cola_bracket(shots(sc, "s39")[-1])


def test_f7_the_check_refuses_a_1_above_the_second_basket():  # negative control
    br = [dict(kind="line", name="line", box=(78, y, x, y + 14), a=1.0, label=None, fill=None, lid=None) for y, x in ((379, 422), (405, 218), (431, 116))]
    above = dict(kind="text", name="1", box=(130, 284, 138, 308), a=1.0, label=None, fill=None, lid=None)
    beside = dict(kind="text", name="1", box=(126, 426, 134, 450), a=1.0, label=None, fill=None, lid=None)
    assert not one_by_the_cola_bracket(br + [above]) and one_by_the_cola_bracket(br + [beside])


# ---- F8: s37 opens with page one's three crumb lines already drawn

def crumb_lines(sh):
    book = [s for s in frames.shown(sh) if s["kind"] == "spr" and s["name"] == "order-book"][0]["box"]
    return [s for s in frames.shown(sh) if s["kind"] == "line" and frames.inside(s["box"], book)]


def test_f8_s37_opens_with_three_crumb_lines_drawn(stub, sc):
    assert len(crumb_lines(rec(sc, "s37", 0.0))) == 3
    assert len(crumb_lines(rec(sc, "s37", 0.39))) == 3


def test_f8_the_crumb_check_sees_a_blank_page_as_zero():  # negative control
    book = dict(kind="spr", name="order-book", box=(878, 176, 1192, 408), a=1.0, label=None, fill=None, lid=None)
    assert crumb_lines([book]) == []


# ---- F1, F9, R2-6: the deck figure

def svg_texts(name):
    s = (FIG / name).read_text()
    out = []
    for m in re.finditer(r"<text([^>]*)>([^<]*)</text>", s):
        a = dict(re.findall(r'([\w-]+)="([^"]*)"', m.group(1)))
        out.append((a, html.unescape(m.group(2))))
    return out


def test_f1_the_deck_question_mark_is_a_tspan_one_space_after_left():
    """R4-2: the ? is inside the cola label's own text element, after "left" and one space, so no font width moves it."""
    s = (FIG / "halvings-for-one-meal-deck.svg").read_text()
    m = re.search(r"<text[^>]*>after the cola: 1 left <tspan[^>]*>\?</tspan></text>", s)
    assert m, "the ? is not a tspan one space after the cola label"
    assert not [a for a, t in svg_texts("halvings-for-one-meal-deck.svg") if t == "?" and a.get("y") == "376" and a.get("x") != "148"], "a loose ? stands beside the label"


def test_f1_the_question_mark_check_refuses_a_loose_text_after_the_label():  # negative control
    loose = '<text x="148" y="376">after the cola: 1 left</text><text x="394" y="376">?</text>'
    assert not re.search(r"<text[^>]*>after the cola: 1 left <tspan[^>]*>\?</tspan></text>", loose)


def test_f9_the_deck_page_labels_sit_at_y_496():
    ts = svg_texts("halvings-for-one-meal-deck.svg")
    ys = {t: a["y"] for a, t in ts if t in ("page one", "page two")}
    assert ys == {"page one": "496", "page two": "496"}


def test_r2_6_the_deck_desc_carries_the_screen_line_and_every_alt_matches_its_svg_desc():
    line = "each halving leaves half of what is left: 10, then 5, then 2.5, then 1.25, then 0.625"
    for name in ("halvings-for-one-meal-deck.svg", "halvings-for-one-meal.svg"):
        s = (FIG / name).read_text()
        assert line in html.unescape(s), name
        assert line in re.search(r"<desc[^>]*>(.*?)</desc>", s, re.S).group(1), name
    for f in ("lecture.json", "deck.json", "handout.json"):
        p = EP.lecture_dir / f
        if not p.exists():
            continue
        def walk(o):
            if isinstance(o, dict):
                if str(o.get("file", "")).endswith(".svg") and "alt" in o:
                    d = re.search(r"<desc[^>]*>(.*?)</desc>", (FIG / o["file"]).read_text(), re.S).group(1)
                    assert o["alt"] == re.sub(r"\s+", " ", html.unescape(d)).strip(), (f, o["file"])
                for v in o.values():
                    walk(v)
            elif isinstance(o, list):
                for v in o:
                    walk(v)
        walk(json.loads(p.read_text()))


# ---- R2-1 to R2-5: the text

def episode_text():
    out = []
    for f in ("lecture.json", "deck.json"):
        out.append((f, (EP.lecture_dir / f).read_text()))
    for p in sorted(FIG.glob("halvings-for-one-meal*.svg")):
        out.append((p.name, p.read_text()))
    return out


@pytest.mark.parametrize("bad", ["the pile is halved", "half of the pile", "it was given", "each count is", "the counts are added",
                                 "minus the count", "its count lies", "same number of halvings as", "left for that item", "the same count", "how many times each item halves the pile"])
def test_r2_1_to_r2_5_the_old_wording_is_gone(bad):
    for name, s in episode_text():
        assert bad not in html.unescape(s), (name, bad)


@pytest.mark.parametrize("good", [
    "from the baskets left for it down to the baskets it keeps",
    "Added: 1 plus about 1.32 plus 2, about 4.32 halvings",
    "the 4 left after the garlic bread sit past 2 halvings and short of 3",
    "the 1 left after the cola sits past 4 and short of 5",
    "each halving leaves half of what is left: 10, then 5, then 2.5, then 1.25, then 0.625",
])
def test_r2_1_to_r2_5_the_new_wording_is_in(good):
    assert any(good in html.unescape(s) for _, s in episode_text()), good
    if good.startswith(("the 4 left", "the 1 left")):
        assert good in (EP.lecture_dir / "deck.json").read_text(), good        # the card back carries it; P11's beats do not


def test_r2_the_wording_check_refuses_the_old_line():  # negative control
    assert "half of the pile" in "each halving leaves half of the pile: 10"


# ---- round 3 frame review: V1 the 1 and the 4 apart, V2 numerals legible, V3 the total, V4 the LOSS margin, V5 the spine

MIN_NUMERAL_H = 26.0      # frame units: ink is about half the size in px at 960 wide, so 26 gives 10 px


def left_numerals(sh):
    return [s for s in frames.shown(sh) if s["kind"] == "text" and s["box"][2] < 800 and s["name"] in ("1", "4", "5", "2.5", "10", "20", "0.05")]


def small_numerals(sh):
    return [s["name"] for s in left_numerals(sh) if s["box"][3] - s["box"][1] < MIN_NUMERAL_H]


@pytest.mark.parametrize("sid", ["s38", "s39"])
def test_v2_no_numeral_on_the_dashboard_is_under_10_px_tall_at_960(stub, sc, sid):
    sh = shots(sc, sid)[-1]
    assert left_numerals(sh)
    assert not small_numerals(sh), small_numerals(sh)


def test_v2_the_size_check_refuses_an_18_pt_numeral():  # negative control
    tiny = dict(kind="text", name="5", box=(246, 252, 254, 271), a=1.0, label=None, fill=None, lid=None)
    big = dict(kind="text", name="5", box=(244, 246, 258, 274), a=1.0, label=None, fill=None, lid=None)
    assert small_numerals([tiny]) == ["5"] and small_numerals([big]) == []


def four_by_the_garlic_end(sh):
    br = sorted(brackets_under_row(sh), key=lambda s: s["box"][2] - s["box"][0], reverse=True)
    fours = [s for s in frames.shown(sh) if s["kind"] == "text" and s["name"] == "4" and s["box"][2] < 800]
    if len(br) < 2 or not fours:
        return False
    g, f = br[1]["box"], fours[0]["box"]
    return 0 <= f[0] - g[2] <= 30 and abs((f[1] + f[3]) / 2 - (g[1] + g[3]) / 2) <= 14


def one_and_four_apart(sh):
    ones = [s["box"] for s in frames.shown(sh) if s["kind"] == "text" and s["name"] == "1" and s["box"][2] < 800]
    fours = [s["box"] for s in frames.shown(sh) if s["kind"] == "text" and s["name"] == "4" and s["box"][2] < 800]
    if not ones or not fours:
        return False
    o, f = ones[0], fours[0]
    level = o[1] < f[3] and f[1] < o[3]
    return not level or min(abs(f[0] - o[2]), abs(o[0] - f[2])) >= 40


@pytest.mark.parametrize("sid", ["s38", "s39"])
def test_v1_the_4_stands_at_the_garlic_bread_bracket_end(stub, sc, sid):
    assert four_by_the_garlic_end(shots(sc, sid)[-1]), sid


def test_v1_the_1_and_the_4_never_read_as_14(stub, sc):
    assert one_and_four_apart(shots(sc, "s39")[-1])


def test_v1_the_checks_refuse_a_4_under_the_bracket_and_a_1_next_to_the_4():  # negative control
    br = [dict(kind="line", name="line", box=(78, y, x, y + 14), a=1.0, label=None, fill=None, lid=None) for y, x in ((379, 422), (405, 218))]
    under = dict(kind="text", name="4", box=(143, 408, 153, 436), a=1.0, label=None, fill=None, lid=None)
    end = dict(kind="text", name="4", box=(226, 398, 238, 426), a=1.0, label=None, fill=None, lid=None)
    one = dict(kind="text", name="1", box=(126, 426, 134, 450), a=1.0, label=None, fill=None, lid=None)
    assert not four_by_the_garlic_end(br + [under]) and four_by_the_garlic_end(br + [end])
    assert not one_and_four_apart([one, under]) and one_and_four_apart([one, end])


def total_as_large_as_the_addends(sh):
    tot = [s for s in frames.shown(sh) if s["kind"] == "text" and s["name"] == "4.32"]
    add = [s for s in frames.shown(sh) if s["kind"] == "text" and s["name"] in ("1", "+ 1.32", "+ 2") and s["box"][0] > 850]
    page = [s for s in frames.shown(sh) if s["kind"] == "rect" and s["name"] == "fill" and 110 < s["box"][2] - s["box"][0] < 140 and s["box"][0] > 900]
    if not tot or not add or not page:
        return False
    h = lambda s: s["box"][3] - s["box"][1]
    return h(tot[0]) >= 0.95 * min(h(a) for a in add) and frames.inside(tot[0]["box"], page[0]["box"], 0)


def test_v3_the_total_is_as_large_as_the_addends_and_on_the_page(stub, sc):
    assert total_as_large_as_the_addends(shots(sc, "s39")[-1])


def test_v3_the_total_check_refuses_a_size_20_total():  # negative control
    add = dict(kind="text", name="+ 2", box=(1087, 319, 1122, 350), a=1.0, label=None, fill=None, lid=None)
    page = dict(kind="rect", name="fill", box=(1030, 221, 1156, 376), a=1.0, label=None, fill=None, lid=None)
    small = dict(kind="text", name="4.32", box=(1094, 356, 1147, 377), a=1.0, label=None, fill=None, lid=None)
    full = dict(kind="text", name="4.32", box=(1094, 340, 1147, 372), a=1.0, label=None, fill=None, lid=None)
    assert not total_as_large_as_the_addends([add, page, small]) and total_as_large_as_the_addends([add, page, full])


@pytest.mark.parametrize("word,off", [("each", 0.5), ("loss", 0.4)])
def test_v4_the_loss_tag_keeps_a_12_px_margin_from_the_frame_edge(stub, sc, word, off):
    sh = rec(sc, "s39", frames.word_time(SEGS["s39"], word, 1, off=off))
    pills = loss_pills(sh)
    assert pills and all(p["box"][2] <= frames.FW - 15 for p in pills)


@pytest.mark.parametrize("sid", ["s37", "s38", "s39"])
def test_v5_the_heading_and_the_icons_stand_off_the_spine(stub, sc, sid):
    sh = shots(sc, sid)[-1]
    if sid == "s37":
        sh = shots(sc, sid)[1]
    page = [s for s in frames.shown(sh) if s["kind"] == "rect" and s["name"] == "fill" and 110 < s["box"][2] - s["box"][0] < 140 and s["box"][0] > 900][0]["box"]
    heads = [s for s in frames.shown(sh) if s["kind"] == "text" and s["name"] in ("halvings each", "item adds")]
    assert heads and all(h["box"][0] >= page[0] + 12 for h in heads), (sid, page, [h["box"] for h in heads])
    icons = [s for s in frames.shown(sh) if s["kind"] == "spr" and s["name"] in ("item-pepperoni-large", "item-garlic-bread", "item-cola") and s["box"][0] > 900]
    assert all(i["box"][0] >= page[0] + 6 for i in icons), (sid, page, [i["box"] for i in icons])


# ---- round 3 text review

def test_t3_1_to_t3_5_the_flour_row_line_the_item_wording_the_given_alt_and_the_bracket_wording():
    lec = json.loads((EP.lecture_dir / "lecture.json").read_text())
    s = json.dumps(lec)
    assert "the same way of counting as episode 4's flour row: halvings, with the pile as the whole" in html.unescape(s) or "same way of counting as episode 4's flour row: halvings" in s
    assert "Against all 20 baskets, the 4 left" not in s
    assert "what was left for an item down to what it keeps" in s
    deck = json.loads((EP.lecture_dir / "deck.json").read_text())
    given = next(c for c in deck["cards"] if c["id"] == "card-given")["figure"]["alt"]
    assert given.endswith("Which baskets does given tell you to count?")
    desc = (FIG / "halvings-for-one-meal.svg").read_text()
    assert "The second covers 4 of the 20 baskets" in desc and "The third covers 1 of the 20 baskets" in desc


# ---- round 4: R4-1 the page two icons clear of their numbers and of the total line; R4-3 the total line spans the sums; R4-4 the 0.05 off the bezel

def icons_clear(sh):
    icons = [s for s in frames.shown(sh) if s["kind"] == "spr" and s["name"] in ("item-pepperoni-large", "item-garlic-bread", "item-cola") and s["box"][0] > 900]
    nums = [s for s in frames.shown(sh) if s["kind"] == "text" and s["name"] in ("1", "+ 1.32", "+ 2") and s["box"][0] > 900]
    under = [s for s in frames.shown(sh) if s["kind"] == "line" and s["box"][2] - s["box"][0] > 40 and s["box"][3] - s["box"][1] < 8 and s["box"][0] > 900]
    if not icons or not nums:
        return False
    cy = lambda b: (b[1] + b[3]) / 2
    for i in icons:
        n = min(nums, key=lambda n: abs(cy(n["box"]) - cy(i["box"])))
        if n["box"][0] - i["box"][2] < 6 and i["box"][0] < n["box"][2]:
            return False
        if any(frames.hit(i["box"], u["box"]) for u in under):
            return False
    return True


def test_r4_1_s38_and_s39_the_page_two_icons_keep_a_gap_from_their_numbers_and_the_total_line(stub, sc):
    for sid in ("s38", "s39"):
        for sh in shots(sc, sid)[-2:]:
            assert icons_clear(sh), sid


def test_r4_1_the_icon_check_refuses_an_icon_touching_the_plus():  # negative control
    num = dict(kind="text", name="+ 1.32", box=(1004, 294, 1069, 325), a=1.0, label=None, fill=None, lid=None)
    touch = dict(kind="spr", name="item-garlic-bread", box=(990, 298, 1005, 316), a=1.0, label=None, fill=None, lid=None)
    clear = dict(kind="spr", name="item-garlic-bread", box=(985, 298, 998, 316), a=1.0, label=None, fill=None, lid=None)
    assert not icons_clear([num, touch]) and icons_clear([num, clear])


def test_r4_3_the_total_line_starts_left_of_the_plus_signs(stub, sc):
    sh = shots(sc, "s39")[-1]
    under = [s for s in frames.shown(sh) if s["kind"] == "line" and s["box"][2] - s["box"][0] > 40 and s["box"][3] - s["box"][1] < 8 and s["box"][0] > 900][0]
    plus = [s for s in frames.shown(sh) if s["kind"] == "text" and s["name"] in ("+ 1.32", "+ 2") and s["box"][0] > 900]
    assert plus and under["box"][0] <= min(p["box"][0] for p in plus) - 2


def test_r4_4_the_0_05_keeps_clear_of_the_dashboard_bezel(stub, sc):
    sh = shots(sc, "s39")[-1]
    n = texts(sh, "0.05")[0]["box"]
    inner = [g for _, _, g in frames.screens([s for s in sh if s["name"] == "dashboard"])][0]
    assert n[0] >= inner[0] + 6, (n, inner)
