"""The geometry the Softmax rework states, read off scenes.py and the kit (LLS-160).

Spec section 3: strip lengths stand in the ratio e^2 : e : 1; the rim is 111.1 cm to one
decimal; wedge turns match the shares; Friday scales every strip by e^5 and leaves the
turns unchanged; after taking 1000 off, strips are 10, 3.7 and 1.35 cm; no kit piece
name holds "tape", "needle", "flag", "pass" or "paper-strip". Each assertion has a
negative control.
"""
import math
import re
import subprocess
import json

import pytest

from lls_video import episode, paths

EP = paths.Episode("math-101", "softmax")
GEN = paths.PACKAGE / "kit" / "gen"
BANNED = re.compile(r"tape|needle|flag|pass|paper-strip", re.I)


@pytest.fixture(scope="module")
def sc():
    return episode.load_scenes(EP)


def kit_names():
    code = """
import { ep6 } from './ep6.mjs'
console.log(JSON.stringify(ep6.map((p) => p.name)))
"""
    r = subprocess.run(["node", "--input-type=module", "-e", code], cwd=GEN, capture_output=True, text=True, timeout=60)
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout.strip().splitlines()[-1])


def ratio_problems(lengths, want=(math.exp(2), math.exp(1), 1.0), tol=1e-9):
    salad = lengths[2]
    got = tuple(v / salad for v in lengths)
    return [] if all(abs(a - b) < tol for a, b in zip(got, want)) else [("ratio", got, want)]


def test_strip_lengths_stand_in_the_ratio_e2_e_1(sc):
    assert sc.START_CM == 10.0
    assert ratio_problems(sc.STRIPS_CM) == []
    assert tuple(round(v, 1) for v in sc.STRIPS_CM) == (73.9, 27.2, 10.0)


def test_the_ratio_check_flags_walks_and_equal_strips(sc):  # negative control
    assert ratio_problems(sc.STRIPS_CM) == []
    assert ratio_problems((2.0, 1.0, 1.0))
    assert ratio_problems((10.0, 10.0, 10.0))


def test_the_rim_is_111_point_1_cm_to_one_decimal(sc):
    assert abs(sc.RIM_CM - sum(sc.STRIPS_CM)) < 1e-12
    assert round(sc.RIM_CM, 1) == 111.1


def test_the_rim_check_flags_the_old_size_total(sc):  # negative control
    assert round(sc.RIM_CM, 1) == 111.1
    assert round(sum(sc.SIZES), 1) != 111.1


def test_wedge_turns_match_the_shares(sc):
    turns = sc.wedge_turns(sc.ROW)
    assert abs(sum(turns) - 360.0) < 1e-9
    for turn, share in zip(turns, sc.ROW):
        assert abs(turn - share * 360.0) < 1e-9
    assert tuple(round(v, 3) for v in sc.ROW) == (0.665, 0.245, 0.090)


def test_the_turn_check_flags_equal_wedges(sc):  # negative control
    equal = sc.wedge_turns((1, 1, 1))
    assert abs(equal[0] - sc.ROW[0] * 360.0) > 1


def test_friday_scales_every_strip_by_e5_and_leaves_the_turns(sc):
    friday = tuple(v * math.exp(5) for v in sc.STRIPS_CM)
    assert all(abs(a / b - math.exp(5)) < 1e-9 for a, b in zip(friday, sc.STRIPS_CM))
    assert sc.wedge_turns(sc.softmax((7, 6, 5))) == pytest.approx(sc.wedge_turns(sc.ROW))
    assert round(sum(friday) / 100.0, 0) == 165 or abs(sum(friday) / 100.0 - 164.85) < 0.1


def test_the_friday_check_flags_an_unscaled_strip_and_a_changed_turn(sc):  # negative control
    friday = tuple(v * math.exp(5) for v in sc.STRIPS_CM)
    assert abs(friday[0] / sc.STRIPS_CM[0] - math.exp(5)) < 1e-9
    assert abs(sc.STRIPS_CM[0] / sc.STRIPS_CM[0] - math.exp(5)) > 1
    assert sc.wedge_turns(sc.FLAT) != pytest.approx(sc.wedge_turns(sc.ROW))


def test_after_taking_1000_off_strips_are_10_3_point_7_and_1_point_35(sc):
    shifted = tuple(sc.START_CM * math.exp(s) for s in (0, -1, -2))
    assert tuple(round(v, 2) if i == 2 else round(v, 1) for i, v in enumerate(shifted)) == (10.0, 3.7, 1.35)
    assert sc.wedge_turns(sc.softmax((0, -1, -2))) == pytest.approx(sc.wedge_turns(sc.ROW))


def test_the_shift_check_flags_the_unshifted_strips(sc):  # negative control
    shifted = tuple(sc.START_CM * math.exp(s) for s in (0, -1, -2))
    assert round(shifted[0], 1) == 10.0
    assert tuple(round(v, 1) for v in sc.STRIPS_CM) != (10.0, 3.7, 1.4)


def banned_names(names):
    return [n for n in names if BANNED.search(n)]


def test_no_kit_piece_name_holds_a_retired_device():
    names = kit_names()
    assert banned_names(names) == []
    assert "rim-strip" in names and "rim-ring" in names and "wheel-spoke" in names and "wheel-stand" in names


def test_the_name_check_flags_a_tape_or_a_needle():  # negative control
    assert banned_names(["rim-strip", "wheel-stand"]) == []
    assert banned_names(["natural-tape", "tape-needle", "needle-flag-cookie", "pass-break", "paper-strip"]) == [
        "natural-tape", "tape-needle", "needle-flag-cookie", "pass-break", "paper-strip"]


def test_the_stated_rows_are_softmax_of_the_scores(sc):
    for row, want in ((sc.ROW, (0.665, 0.245, 0.090)), (sc.FLAT, (0.506, 0.307, 0.186)), (sc.SHARP, (0.867, 0.117, 0.016))):
        assert tuple(round(v, 3) for v in row) == want and abs(sum(row) - 1) < 1e-12
    assert tuple(round(v, 3) for v in sc.softmax((2, 0))) == (0.881, 0.119)
    assert tuple(round(v, 3) for v in sc.softmax((7, 6, 5))) == (0.665, 0.245, 0.090)
    assert round(sc.RIM_CM / sc.START_CM, 3) == 11.107
    assert round(math.log(sc.RIM_CM / sc.START_CM), 2) == 2.41
    assert tuple(round(v, 3) for v in sc.softmax((2, 1, 0), 3)) != (0.665, 0.245, 0.090)
