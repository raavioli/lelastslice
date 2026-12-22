"""The practice scale is a ruled bar drawn at true length (LLS-157).

x is linear in the value across the whole bar; each of the three stretches
has 8 clicks; the gaps are 1, 2 and 4; the crumb clicks are 0 to 7 at gap 1;
the top click is 60; the plate starts at 62. No kit piece name of episode 3
holds a retired drawing word. The geometry lives as constants in the
episode's scenes.py and is mirrored in kit/gen/ep3.mjs; these tests read both.
"""
import re

import pytest

from lls_video import episode, paths

EP = paths.Episode("math-101", "rounding")
MJS = (paths.PACKAGE / "kit" / "gen" / "ep3.mjs").read_text()
TOL = 1e-6
# Retired drawing words, built so this file itself stays clear of them.
RETIRED = ("piz" + "za", "pa" + "ss", "tr" + "ay", "sli" + "ce")
# The box stays. Three ink pieces stay because Sequences and Softmax still draw them.
KEPT = {RETIRED[0] + "-box", "strip-" + RETIRED[0] + "-cut", "strip-" + RETIRED[2], "strip-needle"}


@pytest.fixture(scope="module")
def sc():
    return episode.load_scenes(EP)


def linear(xs, vs, tol=TOL):
    """x is linear in the value: equal steps of v give equal steps of x, and x(v) = x(0) + v * step."""
    if len(xs) != len(vs) or len(vs) < 2:
        return False
    step = (xs[1] - xs[0]) / (vs[1] - vs[0])
    if abs(step) < tol:
        return False
    x0 = xs[0] - vs[0] * step
    return all(abs(x - (x0 + v * step)) < tol for x, v in zip(xs, vs))


def eight_clicks(clicks):
    return len(clicks) == 8


def gaps_are(clicks, gap, tol=TOL):
    if len(clicks) < 2:
        return False
    return all(abs((b - a) - gap) < tol for a, b in zip(clicks, clicks[1:]))


def kit_names(mjs):
    names = re.findall(r"name: '([^']+)'", mjs)
    names += re.findall(r'name: `([^`]+)`', mjs)
    return names


def holds_retired(name):
    low = name.lower()
    return any(word in low for word in RETIRED)


# ---- the checks can fail (negative controls of the rules themselves)

def test_the_linear_check_flags_a_bar_whose_x_is_not_linear_in_the_value():
    assert linear([88, 104, 120, 216], [0, 1, 2, 8])
    assert not linear([88, 104, 140, 216], [0, 1, 2, 8])          # a jump in the middle
    assert not linear([100, 100, 100], [0, 1, 2])                 # no length at all


def test_the_click_count_check_flags_a_stretch_that_does_not_hold_eight():
    assert eight_clicks(list(range(8, 16)))
    assert not eight_clicks(list(range(8, 15)))
    assert not eight_clicks(list(range(8, 17)))


def test_the_gap_check_flags_clicks_that_are_not_the_named_gap_apart():
    assert gaps_are([16, 18, 20, 22], 2)
    assert not gaps_are([16, 17, 18, 19], 2)
    assert not gaps_are([16, 18, 21], 2)


def test_the_retired_name_check_flags_a_kit_piece_that_still_holds_one():
    assert not holds_retired("chalk-bar")
    assert holds_retired("chalk-" + RETIRED[0] + "-1")
    assert holds_retired(RETIRED[1] + "-paper")
    assert holds_retired("strip-" + RETIRED[2])
    assert holds_retired("chalk-" + RETIRED[3] + "-1")


# ---- the chalk bar

def test_x_is_linear_in_the_value_across_the_whole_bar(sc):
    vs = list(range(0, 63))
    xs = [sc.bar_x(v) for v in vs]
    assert linear(xs, vs)
    assert abs((sc.bar_x(16) - sc.bar_x(8)) - (sc.bar_x(8) - sc.bar_x(0))) < TOL
    assert abs((sc.bar_x(32) - sc.bar_x(16)) - 2 * (sc.bar_x(16) - sc.bar_x(8))) < TOL
    assert abs((sc.bar_x(64) - sc.bar_x(32)) - 2 * (sc.bar_x(32) - sc.bar_x(16))) < TOL


def test_each_of_the_three_stretches_has_eight_clicks(sc):
    assert eight_clicks(sc.STRETCH[8])
    assert eight_clicks(sc.STRETCH[16])
    assert eight_clicks(sc.STRETCH[32])
    assert sc.STRETCH[8] == list(range(8, 16))
    assert sc.STRETCH[16] == list(range(16, 32, 2))
    assert sc.STRETCH[32] == list(range(32, 64, 4))


def test_the_gaps_of_the_three_stretches_are_one_two_and_four(sc):
    assert gaps_are(sc.STRETCH[8], 1)
    assert gaps_are(sc.STRETCH[16], 2)
    assert gaps_are(sc.STRETCH[32], 4)


def test_the_crumb_clicks_are_zero_to_seven_at_gap_one(sc):
    assert sc.CRUMB == list(range(8))
    assert gaps_are(sc.CRUMB, 1)
    assert abs((sc.bar_x(8) - sc.bar_x(0)) - (sc.bar_x(16) - sc.bar_x(8))) < TOL


def test_the_top_click_is_sixty(sc):
    assert sc.TOP_CLICK == 60
    assert sc.STRETCH[32][-1] == 60
    assert 60 in sc.CLICKS


def test_the_plate_starts_at_sixty_two(sc):
    assert sc.PLATE_AT == 62
    assert abs(sc.bar_x(62) - sc.bar_x(60) - 2 * (sc.bar_x(1) - sc.bar_x(0))) < TOL
    assert sc.bar_x(62) > sc.bar_x(60)


def test_the_chalk_bar_is_the_one_the_kit_draws(sc):
    assert re.search(rf"export const BAR_X0 = {sc.BAR_X0}\b", MJS)
    assert re.search(rf"export const BAR_U = {sc.BAR_U}\b", MJS)
    assert "name: 'chalk-bar'" in MJS


def test_no_kit_piece_name_holds_a_retired_drawing_word():
    names = kit_names(MJS)
    assert names, "ep3.mjs lists no kit piece"
    bad = [n for n in names if holds_retired(n) and n not in KEPT]
    assert bad == [], bad
