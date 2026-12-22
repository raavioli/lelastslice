"""The drawing rules of the episode's figures, measured on what scenes.py draws (LLS-124, settled.md point 5).

A row of shares is the suggestion row, each tile as wide as its share; one next choice fills exactly one row;
the nested boxes of scene 24 hold 20, 10, 4 and 1 baskets; the halvings of the pile are 10, 5, 2.5, 1.25 and 0.625
baskets, and page two adds 1, about 1.32 and 2.
Each check reads the calls the real scenes make (the drawing functions are wrapped, then the frame is drawn),
and each has a control: the same predicate refuses a drawing that breaks the rule.
"""
import math

import pytest

from lls_video import episode, paths
from test_sequences_scenes import EP, frame, info, stub, world      # noqa: F401  (fixtures)


@pytest.fixture(scope="module")
def sc():
    return episode.load_scenes(EP)


@pytest.fixture(scope="module")
def segs():
    return {s["id"]: s for s in episode.load_script(EP).segments()}


def draw(sc, segs, sid, fracs=(0.5, 0.97)):
    """Draw the scene at times through its length, so a row mid motion is measured as well as a row at rest."""
    for f in fracs:
        frame(sc, segs[sid], info(segs[sid])["T"] * f)


# ---- a row of shares: each tile as wide as its share

def as_wide_as_share(shares, unit, widths, tol=1e-6):
    return len(widths) == len(shares) and all(abs(w - s * unit) < tol for s, w in zip(shares, widths))


def record_share_rows(sc, segs, monkeypatch, sid):
    calls = []
    real_share_row, real_row_gaps = sc.share_row, sc.row_gaps

    def share_row(k, x, y, shares, unit=sc.ROWU, *a, **kw):
        got = []

        def row_gaps(k_, x_, y_, widths, *a_, **kw_):
            got.append(list(widths))
            return real_row_gaps(k_, x_, y_, widths, *a_, **kw_)
        monkeypatch.setattr(sc, "row_gaps", row_gaps)
        try:
            return real_share_row(k, x, y, shares, unit, *a, **kw)
        finally:
            monkeypatch.setattr(sc, "row_gaps", real_row_gaps)
            calls.append((list(shares), unit, got[0]))
    monkeypatch.setattr(sc, "share_row", share_row)
    draw(sc, segs, sid)
    return calls


SHARE_SCENES = ["s18", "s19", "s21", "s43", "s44", "s52", "s53"]


@pytest.mark.parametrize("sid", SHARE_SCENES)
def test_every_row_of_shares_draws_each_tile_as_wide_as_its_share(stub, sc, segs, monkeypatch, sid):
    calls = record_share_rows(sc, segs, monkeypatch, sid)
    assert calls, f"{sid} draws no row of shares"
    for shares, unit, widths in calls:
        assert as_wide_as_share(shares, unit, widths), (sid, shares, unit, widths)


def test_the_share_check_flags_equal_tiles_and_a_stretched_row(sc):  # negative control
    shares = [.4, .3, .2, .1]
    assert as_wide_as_share(shares, 500, sc.share_widths(shares, 500))
    assert not as_wide_as_share(shares, 500, [125.0] * 4)                       # equal tiles
    assert not as_wide_as_share(shares, 500, [w * 1.2 for w in sc.share_widths(shares, 500)])   # a row stretched to fill


def test_a_scene_whose_row_is_drawn_with_equal_tiles_is_caught(stub, sc, segs, monkeypatch):  # negative control on the scenes
    monkeypatch.setattr(sc, "share_widths", lambda shares, unit=sc.ROWU: [unit / len(shares)] * len(shares))
    calls = record_share_rows(sc, segs, monkeypatch, "s18")
    assert any(not as_wide_as_share(sh, u, w) for sh, u, w in calls)


def test_the_tile_of_a_bracket_is_as_long_as_the_bracket_and_as_wide_as_its_share(sc):
    for n, j, share in ((10, 4, 0.4), (4, 1, 0.25)):             # scene 15: 4 of 10 is 0.4; scene 16: 1 of 4 is 0.25
        step_scale, xs = sc.lined_row(100, n)
        bracket_len = j * sc.BASKET_W * step_scale                 # j baskets, edge to edge
        assert abs(bracket_len - share * sc.ROWU) < 1e-9
        assert abs(xs[1] - xs[0] - sc.BASKET_W * step_scale) < 1e-9          # baskets touch: edge to edge
        assert abs(bracket_len - sc.share_widths([share])[0]) < 1e-9          # the tile takes the bracket's length


def test_the_bracket_check_flags_a_row_with_gaps(sc):  # negative control
    step_scale, xs = sc.lined_row(100, 10)
    assert abs(xs[1] - xs[0] - (sc.BASKET_W * step_scale + 6)) > 1                # a gap of 6 would break edge to edge


# ---- one next choice fills exactly one row

NEXT_SCENES = ["s04", "s32", "s35", "s36", "s45", "s46", "s47", "s50", "s58", "s59"]


def record_edge_rows(sc, segs, monkeypatch, sid):
    rows, tiles, state = [], [], {"in": None}
    real_edge, real_tile = sc.row_edge, sc.tile

    def row_edge(k, x, y, widths, *a, **kw):
        state["in"] = []
        try:
            return real_edge(k, x, y, widths, *a, **kw)
        finally:
            rows.append((x, list(widths), state["in"]))
            state["in"] = None

    def tile(k, x, y, w, *a, **kw):
        if state["in"] is not None:
            state["in"].append((x, w))
        return real_tile(k, x, y, w, *a, **kw)
    monkeypatch.setattr(sc, "row_edge", row_edge)
    monkeypatch.setattr(sc, "tile", tile)
    draw(sc, segs, sid, fracs=(0.3, 0.5, 0.7, 0.97))
    return rows


def fills_exactly(span, x, widths, drawn, tol=1e-6):
    edge_to_edge = all(abs(a[0] + a[1] - b[0]) < tol for a, b in zip(drawn, drawn[1:]))
    return abs(sum(widths) - span) < tol and edge_to_edge and abs(drawn[0][0] - x) < tol and abs(drawn[-1][0] + drawn[-1][1] - (x + span)) < tol


@pytest.mark.parametrize("sid", NEXT_SCENES)
def test_every_next_choice_is_edge_to_edge_and_fills_its_row(stub, sc, segs, monkeypatch, sid):
    rows = record_edge_rows(sc, segs, monkeypatch, sid)
    assert rows, f"{sid} draws no next choice"
    for x, widths, drawn in rows:
        assert fills_exactly(sc.NEXT_ROWS[sid], x, widths, drawn), (sid, sum(widths), sc.NEXT_ROWS[sid])


def test_the_fill_check_flags_a_short_row_and_a_row_with_gaps(sc):  # negative control
    assert fills_exactly(100, 0, [60.0, 40.0], [(0, 60.0), (60.0, 40.0)])
    assert not fills_exactly(100, 0, [60.0, 30.0], [(0, 60.0), (60.0, 30.0)])                # short of the row
    assert not fills_exactly(100, 0, [60.0, 40.0], [(0, 60.0), (70.0, 40.0)])                # a gap


def test_a_scene_whose_next_choice_does_not_fill_its_row_is_caught(stub, sc, segs, monkeypatch):  # negative control on the scenes
    monkeypatch.setattr(sc, "fit", lambda shares, span: [s / sum(shares) * span * 0.9 for s in shares])
    rows = record_edge_rows(sc, segs, monkeypatch, "s50")
    assert any(not fills_exactly(sc.NEXT_ROWS["s50"], x, w, d) for x, w, d in rows)


def test_tonights_row_keeps_its_gaps_and_does_not_fill(stub, sc, segs, monkeypatch):
    got = []
    real = sc.row_gaps
    monkeypatch.setattr(sc, "row_gaps", lambda k, x, y, widths, faces=None, gap=10, *a, **kw: (got.append(sum(widths) + gap * (len(widths) - 1)), real(k, x, y, widths, faces, gap, *a, **kw))[1])
    draw(sc, segs, "s59")
    assert got and all(w < sc.ROW_W for w in got), got


# ---- the nested boxes of scene 24

def counts(boxes, cells):
    return [sum(1 for cx, cy, _ in cells if x <= cx <= x + w and y <= cy <= y + h) for x, y, w, h in boxes]


def nested(boxes):
    return all(a[0] <= b[0] and a[1] <= b[1] and a[0] + a[2] >= b[0] + b[2] and a[1] + a[3] >= b[1] + b[3] for a, b in zip(boxes, boxes[1:]))


def test_the_nested_boxes_hold_20_10_4_and_1_baskets(sc):
    boxes, cells = sc.nested_boxes(330, 470, 0.62)
    assert tuple(counts(boxes, cells)) == sc.LEVELS == (20, 10, 4, 1)
    assert nested(boxes)


def test_the_box_check_flags_a_box_that_holds_the_wrong_baskets(sc):  # negative control
    boxes, cells = sc.nested_boxes(330, 470, 0.62)
    smaller = [boxes[0], (boxes[1][0], boxes[1][1], boxes[1][2] - 60, boxes[1][3]), boxes[2], boxes[3]]
    assert tuple(counts(smaller, cells)) != sc.LEVELS
    assert not nested([boxes[0], boxes[2], boxes[1], boxes[3]])


@pytest.mark.parametrize("sid", ["s24", "s25", "s57"])
def test_the_scenes_draw_the_boxes_the_function_lays_out(stub, sc, segs, monkeypatch, sid):
    got = []
    real = sc.nested_boxes
    monkeypatch.setattr(sc, "nested_boxes", lambda *a, **kw: (got.append(real(*a, **kw)), got[-1])[1])
    draw(sc, segs, sid)
    assert got
    for boxes, cells in got:
        assert tuple(counts(boxes, cells)) == (20, 10, 4, 1)


# ---- the halvings of the pile

def baskets_of(marks, sc):
    return [m / sc.PILE_U * sc.PILE_N for m in marks]


def edges_sit_on_the_marks(marks, edges):
    """The first kept edge equals mark 1; the second lies strictly between marks 2 and 3; the third strictly between marks 4 and 5."""
    return (abs(edges[0] - marks[0]) < 1e-9
            and marks[2] < edges[1] < marks[1]
            and marks[4] < edges[2] < marks[3])


def test_the_halving_marks_are_10_5_2_point_5_1_point_25_and_0_point_625_baskets(sc):
    assert baskets_of(sc.halving_marks(), sc) == pytest.approx([10, 5, 2.5, 1.25, 0.625])


def test_the_kept_edges_are_10_4_and_1_baskets(sc):
    assert baskets_of(sc.kept_edges(), sc) == pytest.approx([10, 4, 1])


def test_the_first_edge_equals_mark_1_and_the_others_lie_between_marks(sc):
    assert edges_sit_on_the_marks(sc.halving_marks(), sc.kept_edges())


def test_the_between_check_flags_marks_cut_in_thirds(sc, monkeypatch):  # negative control
    monkeypatch.setattr(sc, "halving_marks", lambda n=5, unit=None: [(unit or sc.PILE_U) / 3 ** j for j in range(1, n + 1)])
    assert not edges_sit_on_the_marks(sc.halving_marks(), sc.kept_edges())


def test_halvings_are_1_about_1_point_32_and_2_and_sum_to_4_point_32(sc):
    h = sc.halvings()
    assert h == pytest.approx([1.0, 1.3219280948873624, 2.0])
    assert sum(h) == pytest.approx(4.321928, abs=1e-6)


def test_the_sum_check_flags_natural_logs(sc, monkeypatch):  # negative control
    monkeypatch.setattr(sc, "halvings", lambda chances=None: [-math.log(p) for p in (chances or sc.MEAL_CHANCES)])
    h = sc.halvings()
    assert h != pytest.approx([1.0, 1.3219280948873624, 2.0])
    assert sum(h) != pytest.approx(4.321928, abs=1e-6)


def test_s39_last_frame_draws_five_ticks_at_halving_marks_and_three_brackets_at_kept_edges(stub, sc, segs, monkeypatch):
    rows, ticks, brackets = [], [], []
    real_row, real_br = sc.lined_row, sc.bracket
    monkeypatch.setattr(sc, "lined_row", lambda x0, n, unit=sc.ROWU: (rows.append((x0, n, unit)), real_row(x0, n, unit))[1])
    monkeypatch.setattr(sc, "bracket", lambda k, x0, x1, y, *a, **kw: (brackets.append((x0, x1)), real_br(k, x0, x1, y, *a, **kw))[1])
    from lls_video import engine
    real_line = engine.K.line

    def line(self, pts, *a, **kw):
        if len(pts) == 2 and abs(pts[0][0] - pts[1][0]) < 1.0 and abs(pts[0][1] - pts[1][1]) >= 16:
            ticks.append(pts[0][0])
        return real_line(self, pts, *a, **kw)
    monkeypatch.setattr(engine.K, "line", line)
    draw(sc, segs, "s39", fracs=(0.97,))
    pile_rows = [r for r in rows if r[1] == sc.PILE_N]
    assert pile_rows, rows
    x0 = pile_rows[-1][0]
    want_ticks = [x0 + m for m in sc.halving_marks()]
    got_ticks = sorted({round(t, 4) for t in ticks if any(abs(t - w) < 1.0 for w in want_ticks)})
    assert len(got_ticks) == 5, (got_ticks, want_ticks, ticks)
    for w in want_ticks:
        assert any(abs(t - w) < 1.0 for t in ticks), (w, ticks)
    last_three = brackets[-3:]
    assert len(last_three) == 3, brackets
    for (a, b), e in zip(last_three, sc.kept_edges()):
        assert abs(a - x0) < 1.0 and abs((b - a) - e) < 1.0, ((a, b), x0, e)
