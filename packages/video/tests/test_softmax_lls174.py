"""LLS-174, episode 6 (Softmax) open lows: the s12 tag matches the voice ("one cut by e"), and the gauge's 1/2 mark
in s60 and s61 is drawn clear of the stand's post instead of behind it."""
import pytest

import frames
from frames import hit, record, shown
from test_sequences_scenes import info, stub, world  # noqa: F401  (stub and world are fixtures)
from test_softmax_frames1 import sc, segs  # noqa: F401  (fixtures)


def end(seg):
    return info(seg)["T"] - 0.05


def tags(shapes):
    return [s for s in shown(shapes, 0.3) if s["label"] == "tag" and s["kind"] == "text"]


def test_s12_the_tag_on_the_cut_strip_says_cut_by_e(stub, sc, segs):
    seg = segs["s12"]
    names = [s["name"] for s in tags(record(sc, seg, end(seg)))]
    assert "cut by e" in names, names                                  # the voice says "a point below 0 is one cut by e"
    assert not any(n.endswith("the other way") for n in names), names                # the old tag is gone


def test_s12_the_cut_by_e_tag_sits_on_the_tomorrow_strip_not_the_top_one(stub, sc, segs):
    seg = segs["s12"]
    tag = next(s for s in tags(record(sc, seg, end(seg))) if s["name"] == "cut by e")
    cy = (tag["box"][1] + tag["box"][3]) / 2
    assert 400 <= cy <= 448, cy                                         # the tomorrow strip's row (strip at y 400, 48 high)
    assert not 160 <= cy <= 208, cy                                     # and not the top strip's row (y 160 to 208)


def test_s12_the_cut_by_e_tag_clears_every_strip_and_label(stub, sc, segs):
    seg = segs["s12"]
    shapes = record(sc, seg, end(seg))
    tag = next(s for s in tags(shapes) if s["name"] == "cut by e")
    for s in shown(shapes, 0.3):
        if s["lid"] == tag["lid"] and s["lid"] is not None:
            continue                                                    # the chip and the text of the tag itself
        if s["kind"] == "rect" and s["name"] == "fill" and (s["box"][2] - s["box"][0]) > 1100:
            continue                                                    # the paper
        assert not hit(tag["box"], s["box"]), (s["kind"], s["name"], s["box"], tag["box"])


@pytest.mark.parametrize("sid", ["s60", "s61"])
def test_the_half_mark_of_the_gauge_is_drawn_clear_of_the_stands_post(stub, sc, segs, sid):
    """The 1/2 mark is at the bottom of the wheel, where the stand's post runs. A mark on the post is hidden by it, so
    a short leader runs out from the post to a mark beside it (no numeral: none is spoken in these scenes)."""
    seg = segs[sid]
    shapes = record(sc, seg, end(seg))
    post = next(s for s in shown(shapes) if s["kind"] == "spr" and s["name"] == "wheel-stand")
    px = (post["box"][0] + post["box"][2]) / 2                         # the sprite is 180 wide; its post is the 5 unit line down the middle
    foot = post["box"][1] + 188.0 / 220.0 * (post["box"][3] - post["box"][1])
    lines = [s["box"] for s in shown(shapes) if s["kind"] == "line" and s["label"] is None and s["box"][1] > post["box"][1]]
    marks = [b for b in lines if b[0] > px + 20 and b[3] < foot and (b[2] - b[0]) < 12 and (b[3] - b[1]) > 12]
    assert len(marks) == 1, lines                                      # one upright mark, clear of the post and above the foot
    leaders = [b for b in lines if b[0] < px + 12 and b[2] >= marks[0][0] and (b[3] - b[1]) < 12]
    assert leaders, (px, lines)                                        # and a short leader joins it to the post
