"""LLS-175: three frame fixes in the Surprise video (episode 7).

A3 scene s56: the drawn code is the lecture's code, line for line, and on screen code is exempt from the
numeral rule while labels and tags are not. A2 scene s52: the score card carries its own minus, with no
stray text or scribble on it. A1 scene s12: the 1/2 leader starts at the 1/2 tick end, clear of the stand post
just below it (the other four leaders keep their 8 unit gap).
"""
from frames import record
from test_sequences_scenes import info, stub, world  # noqa: F401
from test_surprise_layout import U, record_with_lines
from test_surprise_rules import early_numerals, lecture_code_lines, segs, sc  # noqa: F401


def seg_of(segs, sid):
    return next(s for s in segs if s["id"] == sid)


def test_s56_draws_the_lecture_code_exactly(stub, sc, segs):
    s = seg_of(segs, "s56")
    code = lecture_code_lines()
    assert "    return math.log(1 / chance)" in code
    drawn = {x["name"] for x in record(sc, s, info(s)["T"] - 0.4)
             if x["kind"] == "text" and (x["name"].startswith("def ") or x["name"].startswith("    return"))}
    assert len(drawn) == 4
    assert drawn <= code, drawn - code


def test_a_numeral_in_a_non_lecture_code_line_is_still_flagged(stub, sc, segs, monkeypatch):  # negative control
    real = sc.SCENES["s56"]
    s = seg_of(segs, "s56")
    monkeypatch.setitem(sc.SCENES, "s56", lambda k: (real(k), k.text("    return math.log(2 / chance)", 80, 400, 22, align="l")))
    assert "2" in {b[3] for b in early_numerals(sc, [s])}


def test_a_tag_carrying_a_lecture_code_line_is_still_flagged(stub, sc, segs, monkeypatch):  # negative control
    """Only code drawn as plain text is exempt; a tag is a label, so the numeral rule still holds for it."""
    real = sc.SCENES["s56"]
    s = seg_of(segs, "s56")
    line = "    return math.log(1 / chance)"
    assert line in lecture_code_lines()
    monkeypatch.setitem(sc.SCENES, "s56", lambda k: (real(k), k.tag(line, 600, 600, 0.0, None, size=20)))
    assert "1" in {b[3] for b in early_numerals(sc, [s])}


def test_s52_score_card_has_its_own_minus_and_nothing_scribbled_on_it(stub, sc, segs):
    s = seg_of(segs, "s52")
    shapes, lines = record_with_lines(sc, s, info(s)["T"] - 0.4)
    minus = [x for x in shapes if x["kind"] == "spr" and x["name"] == "score-card-minus"]
    assert minus and minus[0]["a"] > 0.5
    assert not [x for x in shapes if x["kind"] == "text" and x["name"] == "-"]
    box = ((900 - 70) * U, (180 - 32) * U, (900 + 70) * U, (180 + 32) * U)
    inside = [ln for ln in lines for p in ln["pts"] if box[0] <= p[0] <= box[2] and box[1] <= p[1] <= box[3]]
    assert inside == []


def test_s12_half_leader_starts_at_the_half_tick_and_clear_of_the_stand(stub, sc, segs):
    """The 1/2 tick sits right above the stand's post, so its leader starts at the tick's outer end (no gap),
    not the 8 unit gap the other leaders use, which lands inside the post (cross model review, 2026-12-23)."""
    from math import hypot
    s = seg_of(segs, "s12")
    _, lines = record_with_lines(sc, s, info(s)["T"] - 0.05)
    cx, cy, r = 330, 380, 120
    tick_end = sc.gauge_xy(cx, cy, r, 0.5, 0)
    post_top = cy + r * 1.3                                   # draw_stand: the post runs down from here, 4 wide
    ends = [ln for ln in lines if len(ln["pts"]) == 2 and hypot(ln["pts"][1][0] - 460 * U, ln["pts"][1][1] - 593 * U) < 3 * U]
    assert len(ends) == 1
    x0, y0 = ends[0]["pts"][0]
    assert hypot(x0 - tick_end[0] * U, y0 - tick_end[1] * U) <= 1 * U, (x0 / U, y0 / U, tick_end)
    assert y0 / U < post_top - 2, (y0 / U, post_top)
