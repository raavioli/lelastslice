"""The kit pieces of MATH 101 episode 7 (LLS-141), drawn by kit/gen/ep7.mjs.

The plan's "NEW kit pieces needed" each have a piece; no drawing holds a word or a numeral; every
drawing lies inside its own frame. Each rule has a control. The pieces are read by running node on
the generator.
"""
import json
import re
import subprocess

import pytest

from lls_video import paths

GEN = paths.PACKAGE / "kit" / "gen"

RUN = """
import { seed } from './lib.mjs'
import * as ep7 from './ep7.mjs'
const out = { pieces: ep7.ep7.map((p) => { seed(p.name); return { name: p.name, w: p.w, h: p.h, title: p.title, desc: p.desc, inner: p.draw() } }) }
console.log(JSON.stringify(out))
"""

RUN_BUILT = """
import { pieces } from './build.mjs'
console.log(JSON.stringify(pieces.map((p) => p.name)))
"""


def node(code):
    r = subprocess.run(["node", "--input-type=module", "-e", code], cwd=GEN, capture_output=True, text=True, timeout=60)
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout.strip().splitlines()[-1])


@pytest.fixture(scope="module")
def kit():
    return node(RUN)


@pytest.fixture(scope="module")
def built():
    return node(RUN_BUILT)


PLAN_LIST = {
    1: ["order-taker-listening", "order-taker-sure", "order-taker-unsure"],
    2: ["halving-gauge", "pile-row"],
    3: ["doubt-marker", "doubt-track"],
    4: ["parked-car", "caller-seated", "hand-phone"],
    5: ["phone-desk", "desk-phone", "desk-monitor"],
    6: ["kitchen-screen", "line-cook-raised"],
    7: ["sound-line-clean", "sound-line-jagged"],
    8: ["shop-front", "gym-sign"],
    9: ["counter-card"],
}
RETIRED = ("pizza-cut", "surprise-needle", "surprise-plate")
NEW = [n for names in PLAN_LIST.values() for n in names]


def missing(names, have):
    return [n for n in names if n not in have]


def test_every_entry_of_the_plans_list_has_its_pieces(kit, built):
    assert sorted(PLAN_LIST) == list(range(1, 10))
    for entry, names in PLAN_LIST.items():
        assert not missing(names, built), (entry, missing(names, built))
    assert sorted(p["name"] for p in kit["pieces"]) == sorted(NEW)
    assert missing(["customer-a", "not-a-piece"], built) == ["not-a-piece"]


def test_the_retired_pieces_are_gone_and_the_gauge_and_pile_are_there(kit, built):
    assert not [n for n in RETIRED if n in built]
    assert not [p["name"] for p in kit["pieces"] if "pass" in p["name"] or "tape" in p["name"]]
    assert [n for n in RETIRED if n in ["pizza-cut", "x"]] == ["pizza-cut"]        # control: a retired name is caught
    assert {"halving-gauge", "pile-row"} <= {p["name"] for p in kit["pieces"]}


def test_no_piece_is_a_second_copy_of_one_the_kit_already_has(built):
    assert sorted({n for n in built if built.count(n) > 1}) == []
    assert sorted({n for n in ["a", "b", "a"] if ["a", "b", "a"].count(n) > 1}) == ["a"]


WORDY = re.compile(r"<text|<tspan|font-family|font-size")


def test_no_drawing_holds_a_word_or_a_numeral(kit):
    for p in kit["pieces"]:
        assert not WORDY.search(p["inner"]), p["name"]
        assert p["title"] and len(p["desc"]) > 40 and not re.search(r"\d", p["desc"] + p["title"]), p["name"]
    assert WORDY.search('<text x="1" y="2">20</text>')


def extent(svg):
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
    assert extent('<path d="M-4 2L30 500"/>') == (-4.0, 2.0, 30.0, 500.0)


def test_build_mjs_loads_ep7():
    text = (GEN / "build.mjs").read_text()
    assert "ep7" in text
    assert "ep7" not in "no such load"                                 # control
