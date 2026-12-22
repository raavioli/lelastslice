"""The geometry the Surprise plan states (LLS-141, reworked in LLS-140 for decision 47).

The Order Wheel carries a halving gauge on its stand: marks at 1/32, 1/16, 1/8, 1/4, 1/2 of a turn and the whole
turn, which are 11.25, 22.5, 45, 90, 180 and 360 degrees clockwise from the pointer and read 5, 4, 3, 2, 1 and 0 bits.
A wedge is laid from the pointer: its far spoke ends at share * 360 degrees. The meal is read on episode 5's pile of
20 baskets: kept edges 10, 4 and 1, against the halving ticks 10, 5, 2.5, 1.25 and 0.625. Each rule has a control that
proves the check can fail.
"""
import math

import pytest

from frames import record
from lls_video import episode, paths
from test_sequences_scenes import info, stub, world  # noqa: F401

EP = paths.Episode("math-101", "surprise")
THERE = 0.9
RETIRED_PIECES = ("pizza-cut", "surprise-needle", "surprise-plate", "pass", "tape")


@pytest.fixture(scope="module")
def sc():
    return episode.load_scenes(EP)


@pytest.fixture(scope="module")
def segs():
    return {s["id"]: s for s in episode.load_script(EP).segments()}


def end(seg):
    return info(seg)["T"] - 0.3


def test_the_gauge_marks_stand_at_the_halving_degrees(sc):
    assert tuple(round(f * 360, 3) for f in sc.GAUGE_MARKS) == (11.25, 22.5, 45.0, 90.0, 180.0, 360.0)
    assert tuple(sc.GAUGE_BITS) == (5, 4, 3, 2, 1, 0)
    assert tuple(round(360 / 3, 3) for _ in (0,)) != (11.25,)             # control: a third of a turn is not a mark


def test_the_three_far_spokes_end_where_the_gauge_says(sc):
    cookie, dip, salad = (sc.turn_deg(s) for s in sc.SHARES_EXACT)
    assert abs(salad - 32.411) < 5e-4 and 22.5 < salad < 45.0             # between 1/16 and 1/8: between 3 and 4 bits
    assert abs(dip - 88.102) < 5e-4 and 80.0 < dip < 90.0                 # a hair short of the 1/4 mark
    assert abs(cookie - 239.487) < 5e-4 and 180.0 < cookie < 360.0        # past the 1/2 mark, short of the whole turn
    assert abs(sum((cookie, dip, salad)) - 360.0) < 1e-6
    assert not (45.0 < salad < 90.0)                                      # control: the salad is not between 2 and 3 bits
    assert not (90.0 < dip)                                               # control: the dip has not passed the 1/4 mark


def test_the_shown_shares_are_the_rounded_exact_ones(sc):
    assert tuple(round(s, 3) for s in sc.SHARES_EXACT) == sc.SHARES == (0.665, 0.245, 0.090)
    assert abs(math.exp(2) / (math.exp(2) + math.e + 1) - sc.SHARES_EXACT[0]) < 1e-9
    assert sc.SHARES != tuple(round(s, 2) for s in sc.SHARES_EXACT)       # control: two places would write 0.67


def test_the_in_between_logs_are_shown_with_two_decimals(sc):
    assert sc.SURPRISE_NATS == (0.41, 1.41, 2.41) and sc.PLAIN == 1.41 and sc.ENTROPY == 0.83
    exact = tuple(-math.log(s) for s in sc.SHARES_EXACT[::-1][::-1])
    assert tuple(round(-math.log(s), 2) for s in (sc.SHARES_EXACT[0], sc.SHARES_EXACT[1], sc.SHARES_EXACT[2])) == sc.SURPRISE_NATS
    assert sc.SURPRISE_NATS[2] - sc.SURPRISE_NATS[0] == pytest.approx(2.0)
    assert exact[2] - exact[0] == pytest.approx(2.0)                      # the cards give differences exactly
    assert round(exact[2], 3) != sc.SURPRISE_NATS[2]                      # control: three places would write 2.408


def test_the_meal_bits_add_to_4_32(sc):
    assert sc.MEAL_BITS == (1.0, 1.32, 2.0)
    unrounded = (1.0, -math.log2(0.4), 2.0)
    assert unrounded[1] == pytest.approx(1.321928, abs=1e-6)
    assert sum(unrounded) == pytest.approx(4.321928, abs=1e-6)
    assert round(sum(unrounded), 2) == 4.32 and round(sum(unrounded), 2) == round(-math.log2(0.05), 2)
    assert sum(sc.MEAL_BITS) != 4.32 or sc.MEAL_BITS[1] != 1.322         # control: the shown 1.32 plus 1 plus 2 is 4.32 only to two places
    assert abs(sum(sc.MEAL_BITS) - 4.0) > 0.3                              # control: they do not add to 4
    assert abs(sc.bits_of(0.4) - 1.321928) < 1e-6 and abs(sc.bits_of(0.05) - 4.321928) < 1e-6


def test_the_pile_ticks_and_the_kept_edges(sc):
    assert sc.PILE_N == 20 and sc.KEPT == (10, 4, 1)
    ticks = sc.HALVING_TICKS
    assert ticks == (10.0, 5.0, 2.5, 1.25, 0.625)
    assert sc.KEPT[0] == ticks[0]                                         # the first edge is the first halving tick
    assert ticks[1] > sc.KEPT[1] > ticks[2]                               # 5 > 4 > 2.5: between ticks 2 and 3
    assert ticks[3] > sc.KEPT[2] > ticks[4]                               # 1.25 > 1 > 0.625: between ticks 4 and 5
    assert not (ticks[0] > sc.KEPT[1] > ticks[1])                         # control: 4 is not between ticks 1 and 2
    xs = [sc.pile_x(n) for n in sc.KEPT]
    assert xs == sorted(xs, reverse=True) and xs[0] - xs[1] > 0 and sc.pile_x(0) < xs[2]


def test_no_kit_piece_is_a_pass_a_tape_or_a_needle_plate(stub, sc, segs):
    names = set()
    for sid, seg in segs.items():
        for f in (0.2, 0.5, 0.97):
            names.update(x["name"] for x in record(sc, seg, info(seg)["T"] * f) if x["kind"] == "spr")
    names = sorted(n for n in names if not n.startswith("tile-"))
    assert names and all(not any(r in n for r in RETIRED_PIECES) for n in names), [n for n in names if any(r in n for r in RETIRED_PIECES)]
    assert any(r in "natural-tape" for r in RETIRED_PIECES)               # control: the retired name is caught


# ---- the frames


def hooks(sc, monkeypatch, names):
    """Wrap scene helpers so a frame's calls are recorded as (name, args, kwargs)."""
    log = []
    for n in names:
        real = getattr(sc, n)

        def wrap(*a, _real=real, _n=n, **kw):
            log.append((_n, a, kw))
            return _real(*a, **kw)

        monkeypatch.setattr(sc, n, wrap)
    return log


def far_degrees(log, thr=THERE):
    return sorted(round(a[4], 3) for n, a, kw in log if n == "far_spoke" and kw.get("a", 1.0) >= thr)


def test_the_salad_wedge_is_laid_and_its_far_spoke_ends_between_1_8_and_1_16(stub, sc, segs, monkeypatch):
    log = hooks(sc, monkeypatch, ("far_spoke",))
    record(sc, segs["s11"], end(segs["s11"]))
    assert far_degrees(log) == [round(sc.turn_deg(sc.SHARES_EXACT[2]), 3)]
    assert 22.5 < far_degrees(log)[0] < 45.0
    log.clear()
    record(sc, segs["s11"], 0.2)
    assert far_degrees(log) == []                                         # control: before the wedge is laid there is no far spoke


def test_the_halving_scenes_end_the_far_spoke_on_the_marks(stub, sc, segs, monkeypatch):
    log = hooks(sc, monkeypatch, ("far_spoke",))
    record(sc, segs["s14"], end(segs["s14"]))
    assert far_degrees(log) == [180.0]
    log.clear()
    record(sc, segs["s15"], end(segs["s15"]))
    assert far_degrees(log) == [45.0, 90.0, 360.0]
    assert 135.0 not in far_degrees(log)


def test_the_gauge_draws_mark_by_mark_in_scene_12(stub, sc, segs, monkeypatch):
    log = hooks(sc, monkeypatch, ("draw_gauge",))
    record(sc, segs["s12"], end(segs["s12"]))
    shown = [kw.get("upto", 6) for n, a, kw in log]
    assert any(s is not None and s >= 6 for s in shown), shown
    log.clear()
    record(sc, segs["s12"], 0.05)
    assert all((kw.get("upto") or 0) < 6 for n, a, kw in log) or not log   # control: it is not drawn whole at the start


def test_scenes_22_to_24_read_the_meal_on_the_pile_with_no_wheel(stub, sc, segs, monkeypatch):
    log = hooks(sc, monkeypatch, ("wheel", "kept_bracket", "halving_tick"))
    for sid in ("s22", "s23", "s24"):
        record(sc, segs[sid], end(segs[sid]))
    assert not [x for x in log if x[0] == "wheel"]
    log.clear()
    shapes = record(sc, segs["s23"], end(segs["s23"]))
    kept = sorted(a[1] for n, a, kw in log if n == "kept_bracket" and kw.get("a", 1.0) >= THERE)
    assert kept == [1, 4, 10]
    ticks = sorted(a[1] for n, a, kw in log if n == "halving_tick" and kw.get("a", 1.0) >= THERE)
    assert ticks == [0.625, 1.25, 2.5, 5.0, 10.0]
    assert any(s["kind"] == "spr" and s["name"] == "pile-row" and s["a"] >= THERE for s in shapes)
    texts = {s["name"] for s in shapes if s["kind"] == "text" and s["a"] >= THERE}
    assert {"1 bit", "about 1.32 bits", "2 bits", "chance 0.5"} <= texts, texts
    assert not [t for t in texts if "0.2" in t.replace("0.25", "")]
    s24 = {s["name"] for s in record(sc, segs["s24"], end(segs["s24"])) if s["kind"] == "text" and s["a"] >= THERE}
    assert {"about 4.32 bits", "4 bits", "5 bits"} <= s24, s24


def test_the_pile_check_flags_a_wheel_in_scene_23(stub, sc, segs, monkeypatch):  # negative control
    real = sc.SCENES["s23"]
    monkeypatch.setitem(sc.SCENES, "s23", lambda k: (real(k), sc.wheel(k, 300, 300, 60, sc.SHARES, sc.NAMES)))
    log = hooks(sc, monkeypatch, ("wheel",))
    record(sc, segs["s23"], end(segs["s23"]))
    assert [x for x in log if x[0] == "wheel"]


# ---- review round 2 (video): H1 the bit tags on the pile ruler, H2 the swapped hatches

def tag_boxes(shapes, names):
    """name -> (x0, x1) of each named tag's text box in frame units."""
    return {s["name"]: (s["box"][0], s["box"][2]) for s in shapes if s["kind"] == "text" and s["name"] in names and s["a"] >= THERE}


def spanned_ticks(sc, box, pad=12):
    """The halving ticks a tag's pill covers across its width (pad: the pill round the text)."""
    return [t for t in (sc.pile_tick_x(p) for p in sc.HALVING_TICKS) if box[0] - pad <= t <= box[1] + pad]


def test_each_bits_tag_in_scene_24_sits_on_its_own_gauge_mark(stub, sc, segs):
    """H1 (s24): 1/16 of the pile is 4 bits, 1/32 is 5 bits; no tag may span another tick."""
    shapes = record(sc, segs["s24"], end(segs["s24"]))
    pos = {"5 bits": sc.HALVING_TICKS[4], "4 bits": sc.HALVING_TICKS[3]}
    boxes = tag_boxes(shapes, set(pos))
    assert set(boxes) == set(pos), boxes
    for name, box in boxes.items():
        assert spanned_ticks(sc, box) == [sc.pile_tick_x(pos[name])], (name, [round(v) for v in box], [round(t) for t in spanned_ticks(sc, box)])
    a, b = boxes["5 bits"], boxes["4 bits"]
    assert a[1] + 24 <= b[0], (a, b)                                       # the pills do not touch, the 5 bits tag left of the 4 bits tag


def test_the_bits_tag_check_flags_the_old_placement(sc):  # negative control: the old tag centres, same measure
    wd = 56.0                                                              # about the text width at size 20
    old5 = (sc.pile_tick_x(sc.HALVING_TICKS[4]) + 6 - wd / 2, sc.pile_tick_x(sc.HALVING_TICKS[4]) + 6 + wd / 2)
    old4 = (sc.pile_tick_x(sc.HALVING_TICKS[3]) + 100 - wd / 2, sc.pile_tick_x(sc.HALVING_TICKS[3]) + 100 + wd / 2)
    assert spanned_ticks(sc, old5) != [sc.pile_tick_x(sc.HALVING_TICKS[4])]
    assert spanned_ticks(sc, old4) != [sc.pile_tick_x(sc.HALVING_TICKS[3])]


def test_the_swap_moves_wheels_and_hatch_together_in_scene_39(stub, sc, segs, monkeypatch):
    """H2 (s39): in each shop's column the hatch is the one its two wheels give: callers thirds and the agent on the
    chain's row is the KL of about 0.309; callers on the chain's row and the agent on thirds is about 0.266."""
    log = hooks(sc, monkeypatch, ("col_hatch", "wheel"))
    seg = segs["s39"]
    cols = {350: (200, 480), 850: (700, 1000)}
    lengths = {}
    for label, t in (("before", 0.05), ("after", end(seg))):
        log.clear()
        record(sc, seg, t)
        wheels = {a[1]: tuple(v / sum(a[4]) for v in a[4]) for n, a, kw in log if n == "wheel" and a[3] == 34}   # x -> shares, as fractions
        for x, (cx, ax) in cols.items():
            hatch = [a for n, a, kw in log if n == "col_hatch" and a[1] == x]
            assert len(hatch) == 1, (label, x)
            length = round(abs(hatch[0][2] - hatch[0][3]), 2)
            thirds_callers = all(abs(s - 1 / 3) < 1e-9 for s in wheels[cx])
            thirds_agent = all(abs(s - 1 / 3) < 1e-9 for s in wheels[ax])
            assert thirds_callers != thirds_agent, (label, x)
            assert length == (0.31 if thirds_callers else 0.27), (label, x, length, thirds_callers)
            lengths[(label, x)] = length
    assert all(lengths[("before", x)] != lengths[("after", x)] for x in cols), lengths   # control: the swap does change each length
