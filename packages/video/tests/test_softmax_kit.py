"""The kit pieces of MATH 101 episode 6 (LLS-136), drawn by kit/gen/ep6.mjs.

The plan's "NEW kit pieces needed" (episodes/math-101/softmax/flow-plan.md) each have a piece, new in ep6.mjs or
already in the kit; no drawing holds a word or a numeral; every drawing lies inside its own frame; the Order Wheel
is drawn from a list of shares; and the dial has the geometry scenes.py mirrors. Each
rule has a control that proves the check can fail. The pieces are read by running node on the generator.
"""
import json
import math
import re
import subprocess

import pytest

from lls_video import episode, paths

GEN = paths.PACKAGE / "kit" / "gen"
EP = paths.Episode("math-101", "softmax")

RUN = """
import { seed } from './lib.mjs'
import * as ep6 from './ep6.mjs'
const out = { pieces: ep6.ep6.map((p) => { seed(p.name); return { name: p.name, w: p.w, h: p.h, title: p.title, desc: p.desc, inner: p.draw() } }) }
out.consts = { DIAL: ep6.DIAL, ITEM: ep6.ITEM }
out.wheel = ep6.wheelAngles([0.665, 0.245, 0.090])
console.log(JSON.stringify(out))
"""

RUN_BUILT = """
import { pieces } from './build.mjs'
console.log(JSON.stringify(pieces.map((p) => p.name)))
"""


def node(code):
    r = subprocess.run(["node", "--input-type=module", "-e", code], cwd=GEN, capture_output=True, text=True, timeout=60)
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout.strip().splitlines()[-1])      # build.mjs prints a line of its own first


@pytest.fixture(scope="module")
def kit():
    return node(RUN)


@pytest.fixture(scope="module")
def built():
    return node(RUN_BUILT)


# ---- the plan's list: one piece or more for each of the eleven entries, new or already in the kit

PLAN_LIST = {
    1: ["customer-a", "customer-b", "shift-manager", "menu-developer", "head-office-analyst-seated"],
    2: ["kiosk-checkout"],
    3: ["offer-card"],
    4: ["item-cookie", "item-dip", "item-salad"],
    5: ["score-card-blank", "score-card-long", "score-card-short", "score-card-minus", "card-clip", "pin"],
    6: ["rim-strip"],
    7: ["rim-ring", "wheel-spoke", "wheel-stand"],
    8: ["row-frame", "tile-item", "tile-word"],
    9: ["order-wheel-softmax", "wheel-pointer", "wheel-dial"],
    10: ["overflow-hatch", "scale-coarse"],
    11: ["wall-screen"],
}
NEW = ["menu-developer", "kiosk-checkout", "offer-card", "item-cookie", "item-dip", "item-salad", "score-card-blank", "card-clip",
       "rim-strip", "rim-ring", "wheel-spoke", "wheel-stand", "row-frame", "order-wheel-softmax", "wheel-pointer", "wheel-dial",
       "overflow-hatch", "wall-screen"]


def missing(names, have):
    return [n for n in names if n not in have]


def dupes(names):
    return sorted({n for n in names if names.count(n) > 1})


def test_every_entry_of_the_plans_list_has_its_pieces(kit, built):
    assert sorted(PLAN_LIST) == list(range(1, 12))
    for entry, names in PLAN_LIST.items():
        assert not missing(names, built), (entry, missing(names, built))
    assert sorted(p["name"] for p in kit["pieces"]) == sorted(NEW)
    assert missing(["customer-a", "not-a-piece"], built) == ["not-a-piece"]      # control


def test_no_piece_is_a_second_copy_of_one_the_kit_already_has(built):
    assert dupes(built) == [], "a piece name is drawn twice"
    assert dupes(["a", "b", "a"]) == ["a"]                                      # control


WORDY = re.compile(r"<text|<tspan|font-family|font-size")


def test_no_drawing_holds_a_word_or_a_numeral(kit):
    for p in kit["pieces"]:
        assert not WORDY.search(p["inner"]), p["name"]
        assert p["title"] and len(p["desc"]) > 40 and not re.search(r"\d", p["desc"] + p["title"]), p["name"]
    assert WORDY.search('<text x="1" y="2">20</text>')                          # control


def extent(svg):
    """(min x, min y, max x, max y) of every point in every path of a drawing."""
    xs, ys = [], []
    for d in re.findall(r' d="([^"]*)"', svg):
        nums = [float(v) for v in re.findall(r"-?\d+(?:\.\d+)?", d)]
        xs += nums[0::2]
        ys += nums[1::2]
    return min(xs), min(ys), max(xs), max(ys)


def test_every_drawing_lies_inside_its_frame(kit):
    for p in kit["pieces"]:
        x0, y0, x1, y1 = extent(p["inner"])
        assert x0 >= 0 and y0 >= 0 and x1 <= p["w"] and y1 <= p["h"], (p["name"], x0, y0, x1, y1)
    assert extent('<path d="M-4 2L30 500"/>') == (-4.0, 2.0, 30.0, 500.0)       # control: a point off the frame is seen


# ---- geometry the scenes mirror

def test_the_wheel_is_drawn_from_the_rows_shares(kit):
    a = kit["wheel"]
    assert len(a) == 3 and abs(sum(a) - 360) < 1e-6
    for got, share in zip(a, (0.665, 0.245, 0.090)):
        assert abs(got - share / 1.0 * 360) < 1e-6
    assert abs(a[0] - 120) > 100                                                # control: not three equal wedges


def test_the_dial_and_the_item_colours_are_the_ones_the_scenes_mirror(kit):
    sc = episode.load_scenes(EP)
    c = kit["consts"]
    assert c["DIAL"] == sc.DIAL
    assert c["ITEM"] == sc.ITEM_COLOUR
    names = [p["name"] for p in kit["pieces"]]
    assert "rim-strip" in names and "natural-tape" not in names
    dial = c["DIAL"]
    assert dial["lo"] < dial["hi"] and dial["zero"] < dial["lo"], "where 0 would be lies in the gap below the scale's low end"
    assert math.isclose(dial["hi"] - dial["lo"], 270) and (360 - (dial["hi"] - dial["lo"])) >= 60   # the gap is open
