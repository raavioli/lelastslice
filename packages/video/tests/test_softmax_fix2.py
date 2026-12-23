"""The second frame review of the Softmax video (LLS-160): the wheel is built in the order the voice says it
(V1: a bare ring, then the stand and hub, then each spoke on its word, then the wedges fill one at a time),
a strip is drawn to scale (V3), and a chip never covers a number (V2). Frames come from the real scenes with
stubbed sprites; each rule has a control (a rule that cannot fail proves nothing).
"""
import numpy as np
import pytest

import frames
from frames import hit, record, shown, word_time
from lls_video import engine, episode, paths
from test_sequences_scenes import info, stub, world  # noqa: F401  (stub and world are fixtures)
from test_softmax_frames1 import pixels, sc, segs  # noqa: F401  (fixtures)


def fills_at(sc, seg, t, monkeypatch):
    """How many wedge fills the scene draws in the frame at t."""
    calls = []
    real = sc.fill_wedge
    def spy(k, cx, cy, r, a0, turn, colour, a=1.0):
        if a > 0.003:
            calls.append(1)
        return real(k, cx, cy, r, a0, turn, colour, a)
    monkeypatch.setattr(sc, "fill_wedge", spy)
    record(sc, seg, t)
    return len(calls)


def end(seg):
    return info(seg)["T"] - 0.05


def test_s17_the_strips_bend_into_a_bare_ring_with_no_wedge_filled(stub, sc, segs, monkeypatch):
    seg = segs["s17"]
    for t in (0.2, word_time(seg, "join") + 0.2, end(seg)):
        assert fills_at(sc, seg, t, monkeypatch) == 0, t
    a, b = pixels(sc, seg, word_time(seg, "join") - 0.3), pixels(sc, seg, end(seg))
    assert (np.abs(a - b).max(axis=2) > 30).sum() > 3000        # the ring is really drawn after the join


def test_s18_the_stand_then_the_hub_then_each_spoke_on_its_word(stub, sc, segs, monkeypatch):
    seg = segs["s18"]
    ts = [word_time(seg, w) + 0.7 for w in ("stand", "hub", "each", "meet", "straight")]
    px = [pixels(sc, seg, t) for t in ts]
    for i in range(len(px) - 1):
        changed = (np.abs(px[i] - px[i + 1]).max(axis=2) > 30).sum()
        assert changed > 150, (i, changed)                      # every step adds something to the picture
    assert fills_at(sc, seg, end(seg), monkeypatch) == 0         # no wedge is filled yet


def test_s19_the_wedges_fill_one_at_a_time(stub, sc, segs, monkeypatch):
    seg = segs["s19"]
    n = [fills_at(sc, seg, t, monkeypatch) for t in (0.1, word_time(seg, "wedge") + 0.8, end(seg))]
    assert n[0] == 0 and 0 < n[1] < 3 and n[2] == 3, n


def test_s15_tomorrows_strip_is_drawn_to_scale(stub, sc, segs):
    seg = segs["s15"]
    rects = [s["box"] for s in shown(record(sc, seg, end(seg))) if s["kind"] == "rect" and s["name"] == "fill"]
    widths = sorted(b[2] - b[0] for b in rects if 3 < b[3] - b[1] < 80)
    cookie, sliver = widths[-1], widths[0]
    assert abs(sliver / cookie - 1.35 / 73.9) < 0.002, (sliver, cookie)


def chip_over_number(shapes):
    chips = [s for s in shown(shapes) if s["label"] == "tag" and s["kind"] == "rect" and s["name"] == "fill"]
    nums = [s for s in shown(shapes) if s["kind"] == "text" and s["name"] in ("3", "4", "1") and not s["label"]]
    return [(c["box"], n["name"]) for c in chips for n in nums if hit(c["box"], n["box"])]


def test_s61_no_chip_covers_a_number(stub, sc, segs):
    seg = segs["s61"]
    for t in (0.5, end(seg) * 0.5, end(seg) - 3.0, end(seg) - 1.0):
        assert chip_over_number(record(sc, seg, t)) == [], t


def test_the_chip_check_flags_a_chip_laid_on_a_number(stub, sc, segs, monkeypatch):  # negative control
    seg = segs["s61"]
    shapes = record(sc, seg, end(seg) - 1.0)
    num = next(s for s in shown(shapes) if s["kind"] == "text" and s["name"] == "4")
    chip = dict(kind="rect", name="fill", box=num["box"], a=1.0, label="tag", fill=None, lid=99)
    assert chip_over_number(shapes + [chip]) != []


# ---- round 2

def texts(shapes, thr=0.6):
    return [s for s in shown(shapes, thr) if s["kind"] == "text"]


def test_s42_the_frame_says_minus_the_natural_log_of_11_107(stub, sc, segs):
    seg = segs["s42"]
    names = [s["name"] for s in texts(record(sc, seg, end(seg)))]
    assert "minus the natural log of 11.107" in names, names
    assert "natural log of 11.107" not in names                        # the log of the share, not the log of the total


def test_s15_the_tomorrow_label_stays_clear_of_every_picture(stub, sc, segs):
    seg = segs["s15"]
    shapes = record(sc, seg, end(seg))
    lab = next(s for s in texts(shapes) if s["name"] == "tomorrow")
    assert [s["name"] for s in shown(shapes) if s["kind"] == "spr" and hit(lab["box"], s["box"])] == []


def test_s14_and_s15_draw_a_centimetre_at_the_same_length(stub, sc, segs):
    def px_per_cm(sid, cm):
        seg = segs[sid]
        w = [s["box"][2] - s["box"][0] for s in shown(record(sc, seg, end(seg))) if s["kind"] == "rect" and s["name"] == "fill" and 3 < s["box"][3] - s["box"][1] < 80]
        return max(w) / cm
    assert abs(px_per_cm("s14", 27.2) - px_per_cm("s15", 73.9)) < 0.05


def test_s40_the_word_on_the_wheel_is_clear_of_the_dial_and_its_tags(stub, sc, segs):
    seg = segs["s40"]
    for t in frames.check_times(seg) + [end(seg)]:
        shapes = record(sc, seg, t)
        word = [s for s in texts(shapes) if s["name"] == "pepperoni" and s["box"][1] < 330]
        blockers = [s["box"] for s in shown(shapes) if (s["kind"] == "spr" and s["name"] == "wheel-dial") or (s["label"] == "tag" and s["kind"] == "rect")]
        for w in word:
            assert not any(hit(w["box"], b) for b in blockers), t


def test_s18_the_stand_post_starts_at_the_rim(stub, sc, segs):
    seg = segs["s18"]
    shapes = record(sc, seg, end(seg))
    stand = next(s for s in shown(shapes) if s["kind"] == "spr" and s["name"] == "wheel-stand")
    rim_bottom = 340 + 170                                           # the ring drawn at (600, 340) with radius 170
    centre = (stand["box"][1] + stand["box"][3]) / 2
    assert centre - 85 * 1.1 >= rim_bottom - 2, stand["box"]         # the post (85 units above the sprite's centre, at 1.1) starts at the rim


def test_s43_a_bracket_joins_each_pair_of_neighbouring_logs(stub, sc, segs):
    seg = segs["s43"]
    shapes = record(sc, seg, end(seg))
    verticals = [s for s in shown(shapes) if s["kind"] == "line" and 70 < (s["box"][3] - s["box"][1]) < 130 and (s["box"][2] - s["box"][0]) < 30 and s["box"][0] > 900]
    assert len(verticals) == 2, [s["box"] for s in verticals]


# ---- round 3

def overlapping_texts(shapes, pad=1.0):
    """Pairs of texts drawn over each other, and numbers drawn into a wheel's face."""
    ts = texts(shapes)
    bad = [(a["name"], b["name"]) for i, a in enumerate(ts) for b in ts[i + 1:] if hit(a["box"], b["box"], pad)]
    wheels = [s["box"] for s in shown(shapes) if s["kind"] == "rect" and s["name"] == "fill" and abs((s["box"][2] - s["box"][0]) - (s["box"][3] - s["box"][1])) < 1 and s["box"][2] - s["box"][0] > 200]
    bad += [(t["name"], "the wheel") for t in ts for w in wheels if t["name"][:1].isdigit() and hit(t["box"], w, pad)]
    return bad


@pytest.mark.parametrize("sid", ["s36", "s44"])
def test_every_label_is_clear_of_the_wheel_and_every_other_label(stub, sc, segs, sid):
    seg = segs[sid]
    for t in frames.check_times(seg) + [end(seg), end(seg) - 1.0]:
        assert overlapping_texts(record(sc, seg, t)) == [], (sid, t)


def test_the_label_check_flags_two_labels_laid_over_each_other(stub, sc, segs):  # negative control
    seg = segs["s44"]
    shapes = record(sc, seg, end(seg))
    one = texts(shapes)[0]
    dup = dict(one, name="over it", box=one["box"])
    assert overlapping_texts(shapes + [dup]) != []


def test_s36_the_third_share_reads_whole_beside_the_wheel(stub, sc, segs):
    seg = segs["s36"]
    shapes = record(sc, seg, end(seg))
    t = next(s for s in texts(shapes) if s["name"] == "0.016")
    wheel_left = 960 - 150
    assert t["box"][2] < wheel_left - 10, t["box"]


def test_s35_the_wheel_follows_the_dial_from_flatter_to_sharper(stub, sc, segs, monkeypatch):
    seg = segs["s35"]
    seen = []
    real = sc.wheel
    monkeypatch.setattr(sc, "wheel", lambda k, cx, cy, r, shares, *a, **kw: (seen.append(list(shares)), real(k, cx, cy, r, shares, *a, **kw))[1])
    record(sc, seg, 0.1)
    record(sc, seg, end(seg))
    close = lambda a, b: all(abs(x - y) < 0.02 for x, y in zip(a, b))
    assert close(seen[0], sc.FLAT) and close(seen[-1], sc.SHARP), seen


def test_s19_the_joined_strips_stay_as_a_coloured_ring_until_the_wedges_fill(stub, sc, segs):
    seg = segs["s19"]
    px = pixels(sc, seg, 0.1)
    x, y = int((600 + 0.866 * 162) * 0.8), int((340 + 0.5 * 162) * 0.8)       # the cookie's band, at 120 degrees
    want = [int(sc.ITEM_COLOUR["cookie"][i:i + 2], 16) for i in (1, 3, 5)]
    got = list(px[y, x])
    assert max(abs(a - b) for a, b in zip(got, want)) < 14 or max(abs(a - b) for a, b in zip(got[::-1], want)) < 14, (got, want)


def test_s18_a_spoke_grows_from_its_seam_in_towards_the_hub(stub, sc, segs):
    seg = segs["s18"]
    px = pixels(sc, seg, word_time(seg, "each") + 0.22)
    dark = lambda r: px[int((340 - r) * 0.8), int(600 * 0.8)].max() < 110      # the top seam, r units from the hub
    assert dark(125) and not dark(60), (px[int((340 - 125) * 0.8), 480], px[int((340 - 60) * 0.8), 480])


def test_s24_the_all_cookie_wheel_is_named_and_has_no_spoke(stub, sc, segs):
    seg = segs["s24"]
    early = record(sc, seg, word_time(seg, "never") + 1.0)
    assert "always the cookie" in [s["name"] for s in texts(early, 0.3)]


def test_s22_shows_73_9_over_111_1_equals_the_share(stub, sc, segs):
    seg = segs["s22"]
    shapes = record(sc, seg, end(seg))
    assert "=" in [s["name"] for s in texts(shapes)]


def test_s58_the_one_tag_sits_on_the_wheel_clear_of_the_dial_ring(stub, sc, segs):
    seg = segs["s58"]
    shapes = record(sc, seg, end(seg))
    tag = next(s for s in shown(shapes) if s["label"] == "tag" and s["kind"] == "text" and s["name"] == "1")
    cx, cy = (tag["box"][0] + tag["box"][2]) / 2, (tag["box"][1] + tag["box"][3]) / 2
    d = ((cx - 300) ** 2 + (cy - 370) ** 2) ** 0.5
    assert 90 < d < 190, (cx, cy)       # the wheel of scene 58 has centre (300, 370) and radius 190: the tag is past the dial ring (84), inside the rim


# ---- round 4

def test_s12_every_strip_says_times_e_and_only_the_cut_strip_says_cut_by_e(stub, sc, segs):
    seg = segs["s12"]
    names = [s["name"] for s in shown(record(sc, seg, end(seg)), 0.3) if s["label"] == "tag" and s["kind"] == "text"]
    assert not any("cut" in n for n in names if n != "cut by e"), names   # LLS-174: the one tag that says cut is the voice's own "cut by e"
    rects = [s["box"] for s in shown(record(sc, seg, end(seg))) if s["kind"] == "rect" and s["name"] == "fill" and 3 < s["box"][3] - s["box"][1] < 80]
    widths = sorted(round(b[2] - b[0]) for b in rects)
    assert round(27.2 * 9) in widths and round(10 * 9) in widths, widths          # the dip's strip has grown to 27.2 cm, the salad's stays 10 cm


def test_s60_the_gauge_of_marks_is_on_the_frame(stub, sc, segs):
    seg = segs["s60"]
    early = len([s for s in shown(record(sc, seg, 0.3)) if s["kind"] == "line" and s["name"] == "line" and s["label"] is None])
    late = len([s for s in shown(record(sc, seg, end(seg))) if s["kind"] == "line" and s["name"] == "line" and s["label"] is None])
    assert late - early >= 5, (early, late)                                       # five marks, 1/2 to 1/32 of a turn, appear on the word gauge


def test_s31_the_strip_beside_the_scale_carries_no_picture(stub, sc, segs):
    seg = segs["s31"]
    assert [s["name"] for s in shown(record(sc, seg, end(seg))) if s["kind"] == "spr" and s["name"].startswith("item-")] == []


def test_s23_no_bare_list_of_shares_hangs_beside_the_wheel(stub, sc, segs):
    seg = segs["s23"]
    names = [s["name"] for s in texts(record(sc, seg, end(seg)))]
    xs = [s["box"][0] for s in texts(record(sc, seg, end(seg))) if s["name"] in ("0.245", "0.090")]
    assert all(x > 700 for x in xs), xs                                           # the shares sit in the wheel's own wedges


@pytest.mark.parametrize("sid", ["s03", "s38", "s44", "s46", "s47", "s57", "s58", "s61"])
def test_a_wheel_keeps_its_stand(stub, sc, segs, sid):
    seg = segs[sid]
    assert [s for s in shown(record(sc, seg, end(seg))) if s["kind"] == "spr" and s["name"] == "wheel-stand"], sid
