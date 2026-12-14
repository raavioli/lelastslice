"""The pass of pizzas and the chalk strip are drawn as equal width bays (LLS-64, legend rows
"the pass of pizzas" and "the chalk practice strip").

One bay per doubling; each bay holds a pizza twice the size of the one in the bay to its left;
every pizza is cut alike; below the smallest pizza of a printed pass lies a crumb tray ruled with
equal marks down to 0; the chalk strip has no end and no tray. The geometry lives as constants
in the episode's scenes.py and is mirrored in kit/gen/ep3.mjs; these tests read both.
"""
import re

import pytest

from lls_video import episode, paths

EP = paths.Episode("math-101", "rounding")
MJS = (paths.PACKAGE / "kit" / "gen" / "ep3.mjs").read_text()
TOL = 1e-6


@pytest.fixture(scope="module")
def sc():
    return episode.load_scenes(EP)


def equal(xs):
    return max(xs) - min(xs) < TOL


def gaps(xs):
    return [b - a for a, b in zip(xs, xs[1:])]


def bays_equal(centres):
    """Every bay is as wide as the one beside it: centres at one equal step."""
    return len(centres) > 1 and equal(gaps(centres))


def radii_double(radii):
    """Each pizza is twice the size of the one in the bay to its left."""
    return all(abs(b - 2 * a) < TOL for a, b in zip(radii, radii[1:]))


def fits(radii, bay):
    """No pizza reaches across its bay's dividers."""
    return all(2 * r <= bay + TOL for r in radii)


# ---- the checks can fail (negative controls of the rules themselves)

def test_the_bay_check_flags_unequal_bays():
    assert bays_equal([100, 300, 500, 700])
    assert not bays_equal([150, 350, 720])          # the old strip: centres 200 and 370 apart


def test_the_doubling_check_flags_a_pizza_that_is_not_twice_its_left_neighbour():
    assert radii_double([25, 50, 100, 200])
    assert not radii_double([200, 100, 50])         # growing toward the small end is wrong too
    assert not radii_double([50, 100, 150])


def test_the_fit_check_flags_a_pizza_wider_than_its_bay():
    assert fits([50, 100], 200)
    assert not fits([50, 101], 200)


# ---- the chalk strip

def strip_centres(sc):
    return [sc.PZ[i][0] for i in sorted(sc.PZ)]


def strip_radii(sc):
    return [sc.PZ[i][2] for i in sorted(sc.PZ)]


def test_the_chalk_strip_bays_are_equal_and_as_wide_as_declared(sc):
    cs = strip_centres(sc)
    assert bays_equal(cs)
    assert abs(gaps(cs)[0] - sc.STRIP_BAY) < TOL


def test_each_chalk_pizza_is_twice_the_one_in_the_bay_to_its_left(sc):
    assert radii_double(strip_radii(sc))


def test_every_chalk_pizza_sits_in_its_bay(sc):
    assert fits(strip_radii(sc), sc.STRIP_BAY)


def test_the_chalk_pizzas_share_one_height(sc):
    assert equal([sc.PZ[i][1] for i in sc.PZ])


def test_the_chalk_strip_ends_are_the_centres_of_its_two_half_bays(sc):
    left, right = sc.strip_ends()
    assert left == sc.PZ[0][0] and right == sc.PZ[max(sc.PZ)][0]
    assert abs((right - left) - 4 * sc.STRIP_BAY) < TOL


def test_the_chalk_dividers_lie_half_a_bay_from_every_centre(sc):
    ds = sc.strip_dividers()
    cs = strip_centres(sc)
    assert len(ds) == len(cs) - 1
    assert all(abs(d - (a + sc.STRIP_BAY / 2)) < TOL for d, a in zip(ds, cs))
    assert equal(gaps(ds))


def test_the_chalk_strip_is_the_one_the_kit_draws(sc):
    sizes = {k: int(v) for k, v in re.findall(r"(\w+): (\d+)", re.search(r"const SIZES = \{([^}]*)\}", MJS).group(1))}
    assert [sizes[k] for k in ("h", "1", "2", "4")] == [sc.PZ[i][2] for i in (0, 1, 2, 3)]
    assert re.search(rf"export const STRIP_BAY = {sc.STRIP_BAY}\b", MJS)
    rim = int(re.search(r"const RIM = \{ r: (\d+)", MJS).group(1))
    assert rim == sc.PZ[max(sc.PZ)][2]


def test_the_chalk_strip_has_no_tray(sc):
    assert not hasattr(sc, "strip_tray") and "tray" not in sc.strip.__code__.co_names


# ---- the printed pass

def test_a_printed_pass_has_equal_bays_one_per_doubling(sc):
    for n in (4, 5, 7):
        row = sc.pass_bays(60, n)
        assert bays_equal([x for x, _ in row]) and radii_double([r for _, r in row]) and fits([r for _, r in row], sc.PASS_BAY)
        assert abs(gaps([x for x, _ in row])[0] - sc.PASS_BAY) < TOL
        assert row[-1][1] == sc.PASS_TOP          # the pass's biggest pizza is the last, at the large end


def test_a_scaled_printed_pass_keeps_its_bays_equal(sc):
    row = sc.pass_bays(-110, 4, 2.2)
    assert bays_equal([x for x, _ in row]) and radii_double([r for _, r in row])
    assert abs(gaps([x for x, _ in row])[0] - sc.PASS_BAY * 2.2) < TOL


def test_the_printed_pass_matches_the_kit(sc):
    assert re.search(rf"export const PASS = \{{ bay: {sc.PASS_BAY}, top: {sc.PASS_TOP}\b", MJS)


def test_the_tray_is_one_bay_wide_and_sits_left_of_the_smallest_bay(sc):
    x0, x1 = sc.tray_span(400)         # the smallest pizza's bay is centred on x = 400
    assert abs((x1 - x0) - sc.PASS_BAY) < TOL
    assert abs(x1 - (400 - sc.PASS_BAY / 2)) < TOL


def test_the_tray_marks_are_equal_and_run_down_to_zero_at_the_far_left(sc):
    xs = [sc.tray_mark(400, j) for j in range(sc.TRAY_MARKS)]
    assert equal(gaps(xs)) and gaps(xs)[0] > 0
    x0, x1 = sc.tray_span(400)
    assert x0 < xs[0] and xs[-1] < x1       # all inside the tray; mark 0 is the leftmost, the 0 of the pass


def test_the_tray_is_the_one_the_kit_draws(sc):
    assert re.search(rf"marks: {sc.TRAY_MARKS}, pad: {sc.TRAY_PAD}, step: {sc.TRAY_STEP}\b", MJS)
    assert sc.TRAY_PAD + (sc.TRAY_MARKS - 1) * sc.TRAY_STEP < sc.PASS_BAY


# ---- the end of the pass, close up (matches figures/end-of-the-pass.svg)

def edge_ok(g):
    """The last bay's pizza is whole on the right, the bottom and the top, and cropped by the frame on the left only."""
    return (g["cx"] + g["r"] <= g["right"] and g["cy"] + g["r"] <= g["bottom"] and g["cy"] - g["r"] >= g["top"]
            and g["cx"] - g["r"] < g["left"])


GOOD = {"cx": 140, "cy": 150, "r": 125, "left": 22, "right": 578, "top": 22, "bottom": 278}


def test_the_edge_check_flags_a_pizza_cut_on_the_right_bottom_or_not_cropped_left():
    assert edge_ok(GOOD)
    assert not edge_ok({**GOOD, "cx": 500})         # runs off the bay's right edge (the old shallow arc did)
    assert not edge_ok({**GOOD, "cy": 200})         # runs off the bottom
    assert not edge_ok({**GOOD, "cx": 300})         # not cropped on the left at all
    assert not edge_ok({**GOOD, "cy": 100})         # runs off the top


def test_the_close_up_of_the_pass_end_holds_its_pizza_whole_on_the_right_and_bottom(sc):
    assert edge_ok(sc.EDGE)


def test_the_pass_end_close_up_is_the_one_the_kit_draws(sc):
    g = sc.EDGE
    want = ", ".join(f"{k}: {g[k]}" for k in ("cx", "cy", "r", "left", "right", "top", "bottom"))
    assert re.search(rf"export const EDGE = \{{ {re.escape(want)} \}}", MJS)


def test_the_close_up_marks_its_last_two_cuts_and_the_extra_slice_by_angle(sc):
    assert (sc.edge_deg(180), sc.edge_deg(330), sc.edge_deg(405)) == (270, 315, 337.5)     # cut, last cut, half a slice on


def whole_in(panel, c):
    x0, y0, x1, y1 = panel
    x, y, r = c
    return x - r >= x0 and x + r <= x1 and y - r >= y0 and y + r <= y1


def test_the_two_bf16_pizzas_of_row_26_sit_whole_in_the_panel_in_equal_bays(sc):
    a, b = sc.A26, sc.B26
    assert whole_in(sc.PANEL_CLIP, a) and whole_in(sc.PANEL_CLIP, b)
    assert radii_double([a[2], b[2]]) and fits([a[2], b[2]], b[0] - a[0])


def test_the_whole_check_flags_a_pizza_cut_by_the_panel():
    assert whole_in((44, 84, 1156, 596), (280, 290, 100))
    assert not whole_in((44, 84, 1156, 596), (920, 500, 300))     # the old pair, cut on the right and bottom


def test_the_pass_end_paper_stops_at_the_pizzas_bay(sc):
    g = sc.EDGE
    assert g["right"] - (g["cx"] + g["r"]) < 0.2 * g["r"] * 2      # no blank paper runs on past the pizza


# ---- the crust stroke clears the frame (LLS-64 frame review: the stroke ran into the paper's edge)

CRUST_JITTER = 0.4          # the kit's curve() nudges each crust point by up to this many units
CRUST_MARGIN = 2.0          # a visible sliver of paper beyond the stroke's outer edge


def crust_stroke(mjs):
    """The drawn width, in kit units, of the pass-edge pizza's crust stroke."""
    block = mjs[mjs.index("name: 'pass-edge'"):]
    return float(re.search(r"arcPts\(cx, cy, r, 0, 360 - SEAM, 8\), 0\.4\), \{ s: C\.crust, w: (\d+(?:\.\d+)?) \}", block).group(1))


def stroke_clears(g, stroke):
    """The crust stroke's outer edge stays inside the paper by a margin on the top, bottom and right."""
    need = stroke / 2 + CRUST_JITTER + CRUST_MARGIN
    return min(g["cy"] - g["r"] - g["top"], g["bottom"] - (g["cy"] + g["r"]), g["right"] - (g["cx"] + g["r"])) > need


CLEAR = {"cx": 130, "cy": 150, "r": 115, "left": 22, "right": 282, "top": 22, "bottom": 278}


def test_the_stroke_check_flags_a_crust_that_touches_the_frame():
    assert stroke_clears(CLEAR, 6)
    assert not stroke_clears({**CLEAR, "r": 125}, 6)          # the old end: 3 clear top and bottom, 6 wide
    assert not stroke_clears({**CLEAR, "cy": 160}, 6)         # sinks toward the bottom
    assert not stroke_clears({**CLEAR, "right": 248}, 6)      # the right edge too close
    assert not stroke_clears(CLEAR, 30)                       # a thick enough stroke would reach


def test_the_crust_stroke_width_is_read_from_the_kit():
    assert crust_stroke("name: 'pass-edge'\n s: ... arcPts(cx, cy, r, 0, 360 - SEAM, 8), 0.4), { s: C.crust, w: 9 }") == 9


def test_the_pass_end_crust_stroke_clears_the_frame_on_top_bottom_and_right(sc):
    assert stroke_clears(sc.EDGE, crust_stroke(MJS))


# ---- row 21: the label 256 is drawn, in the bay, and held before the panel fades (LLS-64 frame review)

LABEL_HOLD = 0.5     # seconds the label stays fully drawn after the pan lands and before the fade: long enough to read "256"


def label_hold(beats):
    """Seconds the label 256 is fully drawn and still, between its pop and the panel's fade; 0 if the pan is still moving."""
    if beats["pan_end"] > beats["label_full"]:
        return 0.0
    return beats["fade"] - beats["label_full"]


def label_in_bay(x, y, size, clip, lines):
    """The label (centre x, baseline y, size) lies inside the panel clip and between the two dashed lines of its bay."""
    x0, y0, x1, y1 = clip
    half = 1.6 * size / 2          # three digits are about 1.6 sizes wide
    return x0 <= x - half and x + half <= x1 and y0 <= y - size and y <= y1 and lines[0] < x - half and x + half < lines[1]


def test_the_label_hold_check_flags_a_label_that_fades_at_once_or_comes_while_the_pan_moves():
    assert label_hold({"pan_end": 28.9, "label_full": 29.4, "fade": 30.5}) > LABEL_HOLD
    assert label_hold({"pan_end": 28.9, "label_full": 29.4, "fade": 29.6}) < LABEL_HOLD      # the fade comes straight away
    assert label_hold({"pan_end": 29.8, "label_full": 29.4, "fade": 30.5}) == 0              # the pan has not landed


def test_the_label_check_flags_a_label_outside_the_bay_or_the_clip():
    clip, lines = (44, 84, 1156, 596), (150, 1050)
    assert label_in_bay(648, 196, 50, clip, lines)
    assert not label_in_bay(1040, 196, 50, clip, lines)       # across the right divider
    assert not label_in_bay(648, 100, 50, clip, lines)        # above the clip
    assert not label_in_bay(120, 196, 50, clip, lines)        # in the next bay


def s21_segment(ep):
    from lls_video import engine

    audio = ep.build_dir / "audio" / "s21.json"
    if not audio.exists():
        pytest.skip("narration not built (run the rebuild first)")
    engine.configure(ep)
    script = episode.load_script(ep)
    return engine.K(None, engine.seginfo(next(s for s in script.segments() if s["id"] == "s21")), 0.0)


def test_the_label_256_is_fully_drawn_and_held_after_the_pan_lands_before_the_panel_fades(sc):
    beats = sc.s21_beats(s21_segment(EP))
    assert beats["pan_end"] <= beats["label_full"], beats
    assert label_hold(beats) >= LABEL_HOLD, beats


def test_the_label_256_sits_in_the_big_pizzas_bay_inside_the_panel_clip(sc):
    dx, y, size = sc.S21_LABEL
    cx = 600                       # the pizza's centre once the pan lands; its bay is between the dividers at 150 and 1050
    assert label_in_bay(cx + dx, y, size, sc.PANEL_CLIP, (150, 1050))
    assert y > 640 - 430 - 30       # just above the crust, not floating high
    assert y < 640 - 430            # and not on it
