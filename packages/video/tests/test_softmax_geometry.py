"""The geometry the Softmax plan states, read off the frames the scenes really draw (LLS-136).

flow-plan.md (episodes/math-101/softmax) "Rules every row below obeys": a tile is as wide as its share and the
tiles fill the row exactly, edge to edge (the row rule); the strips stand in the proportions of the sizes (the
strip rule); a needle at score s stands s marks of the natural tape from the pin (the stride rule). Each frame
is drawn by the real scene with stubbed sprites and recorded by tests/frames.py; each rule has a control.
"""
import math

import pytest

from frames import record
from lls_video import episode, paths
from test_sequences_scenes import info, stub, world  # noqa: F401  (stub and world are fixtures)

EP = paths.Episode("math-101", "softmax")
THERE = 0.9          # an alpha at which a piece is the scene's own, not a faint copy


@pytest.fixture(scope="module")
def sc():
    return episode.load_scenes(EP)


@pytest.fixture(scope="module")
def segs():
    return {s["id"]: s for s in episode.load_script(EP).segments()}


def end(seg):
    return info(seg)["T"] - 0.3


def tiles(sc, shapes, names=("cookie", "dip", "salad"), thr=THERE):
    """The box of each item's coloured piece (strip or tile) that is fully there, in the order of names."""
    out = []
    for n in names:
        got = [s["box"] for s in shapes if s["kind"] == "rect" and s["fill"] == sc.ITEM_COLOUR[n] and s["a"] >= thr]
        assert len(got) == 1, (n, got)
        out.append(got[0])
    return out


def row_problems(boxes, shares, frame_boxes, tol=6e-4):
    """What is wrong with a row of tiles: a width that is not its share, a gap or an overlap, or no frame it fills exactly."""
    bad = []
    x0, x1 = boxes[0][0], boxes[-1][2]
    for b, share in zip(boxes, shares):
        if abs((b[2] - b[0]) / (x1 - x0) - share) > tol:
            bad.append(("width", round((b[2] - b[0]) / (x1 - x0), 4), share))
    for a, b in zip(boxes, boxes[1:]):
        if abs(a[2] - b[0]) > 0.05:
            bad.append(("edge", a[2], b[0]))
    if not any(abs(f[0] - x0) < 0.05 and abs(f[2] - x1) < 0.05 for f in frame_boxes):
        bad.append(("frame", x0, x1))
    return bad


def frames_of(shapes):
    return [s["box"] for s in shapes if s["kind"] == "rect" and s["name"] == "stroke" and s["a"] >= 0.5]


ROWS = [("s18", (0.665, 0.245, 0.090)), ("s23", (0.665, 0.245, 0.090)), ("s41", (0.665, 0.245, 0.090)),
        ("s30", (0.506, 0.307, 0.186)), ("s32", (0.867, 0.117, 0.016))]


@pytest.mark.parametrize("sid,shares", ROWS)
def test_each_tile_is_as_wide_as_its_share_and_the_row_is_full(stub, sc, segs, sid, shares):
    shapes = record(sc, segs[sid], end(segs[sid]))
    assert row_problems(tiles(sc, shapes), shares, frames_of(shapes)) == []


def test_the_row_check_flags_a_wrong_width_a_gap_and_a_row_that_is_not_full(stub, sc, segs):  # negative control
    shapes = record(sc, segs["s18"], end(segs["s18"]))
    good = tiles(sc, shapes)
    fr = frames_of(shapes)
    assert row_problems(good, (0.665, 0.245, 0.090), fr) == []
    assert row_problems(good, (0.506, 0.307, 0.186), fr)                       # the flatter row's shares
    c, d, s = good
    assert any(p[0] == "edge" for p in row_problems([c, (d[0] + 5, d[1], d[2], d[3]), s], (0.665, 0.245, 0.090), fr))
    assert any(p[0] == "frame" for p in row_problems([c, d, (s[0], s[1], s[2] + 9, s[3])], (0.665, 0.245, 0.090), fr))
    equal = sc.fit((1, 1, 1), 300)                                              # three equal tiles are not the row
    assert row_problems([(0, 0, 100, 9), (100, 0, 200, 9), (200, 0, 300, 9)], (0.665, 0.245, 0.090), [(0, 0, 300, 9)]) and equal == [100, 100, 100]


def test_the_stated_rows_are_softmax_of_the_scores(sc):
    for row, want in ((sc.ROW, (0.665, 0.245, 0.090)), (sc.FLAT, (0.506, 0.307, 0.186)), (sc.SHARP, (0.867, 0.117, 0.016))):
        assert tuple(round(v, 3) for v in row) == want and abs(sum(row) - 1) < 1e-12
    assert tuple(round(v, 3) for v in sc.softmax((2, 0))) == (0.881, 0.119)
    assert tuple(round(v, 3) for v in sc.softmax((7, 6, 5))) == (0.665, 0.245, 0.090)
    assert round(sum(sc.SIZES), 3) == 11.107 and round(math.log(sum(sc.SIZES)), 3) == 2.408
    assert tuple(round(v, 3) for v in sc.softmax((2, 1, 0), 3)) != (0.665, 0.245, 0.090)      # control


def test_the_strips_stand_in_the_proportions_of_the_sizes(stub, sc, segs):
    shapes = record(sc, segs["s17"], end(segs["s17"]))
    c, d, s = [b[2] - b[0] for b in tiles(sc, shapes)]
    assert abs(c / s - 7.389) < 0.001 and abs(d / s - 2.718) < 0.001 and s > 8      # the salad's is the shortest, never of no length
    boxes = tiles(sc, shapes)
    assert abs(boxes[0][2] - boxes[1][0]) < 0.05 and abs(boxes[1][2] - boxes[2][0]) < 0.05   # end to end
    assert abs(2 / 1 - 7.389) > 1                                                   # control: the walks, 2 and 1 marks, are not the sizes
    walks = sc.strip_lengths((2, 1, 0.5), 40)
    assert abs(walks[0] / walks[2] - 7.389) > 1


def needles(shapes, thr=THERE):
    """(pin x, one mark, the offset of every needle that is fully there in marks from the pin), read off the frame."""
    tape = [s["box"] for s in shapes if s["kind"] == "spr" and s["name"] == "natural-tape" and s["a"] >= thr]
    assert len(tape) == 1, tape
    x0, _, x1, _ = tape[0]
    pin, mark = (x0 + x1) / 2, (x1 - x0) / 1660 * 100
    return pin, mark, sorted(round(((s["box"][0] + s["box"][2]) / 2 - pin) / mark, 3) for s in shapes
                             if s["kind"] == "spr" and s["name"] == "tape-needle" and s["a"] >= thr)


LANDINGS = [("s13", [0, 1, 2]), ("s30", [0, 0.5, 1]), ("s32", [0, 2, 4]), ("s46", [0, 2]), ("s26", [-2, -1, 0])]


@pytest.mark.parametrize("sid,want", LANDINGS)
def test_a_needle_at_score_s_stands_s_marks_from_the_pin(stub, sc, segs, sid, want):
    _, mark, got = needles(record(sc, segs[sid], end(segs[sid])))
    assert got == [float(w) for w in want] and mark > 20


def test_every_needle_starts_at_the_pin(stub, sc, segs):
    seg = segs["s13"]
    _, _, got = needles(record(sc, seg, info(seg)["pre"] + 0.2))
    assert got == [0.0, 0.0, 0.0]
    assert got != [0.0, 1.0, 2.0]                                                   # control: the start is not the landing


def test_tape_x_counts_marks_from_the_pin(sc):
    assert sc.tape_x(400, 120, 0) == 400 and sc.tape_x(400, 120, 2) == 640 and sc.tape_x(400, 120, -2) == 160
    assert sc.tape_x(400, 120, 0.5) == 460
    bay = sc.bay_of(120)
    assert abs(bay * math.log2(math.e) - 120) < 1e-9 and sc.tape_x(400, bay, 2) != 640      # control: a mark is not a bay
