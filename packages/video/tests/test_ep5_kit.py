"""The kit pieces of MATH 101 episode 5 (LLS-124), drawn by kit/gen/ep5.mjs.

The plan's "NEW kit pieces needed" (episodes/math-101/sequences/flow-plan.md) each exist once; no
drawing holds a word or a numeral; every drawing lies inside its own frame; the tile is drawn at
any width it is asked for; the small basket has four distinct states; the ruler's end marks and
the Order Wheel's wedges are the ones scenes.py mirrors. Each rule has a control that proves the
check can fail. The pieces are read by running node on the generator, as build.mjs does.
"""
import json
import re
import subprocess

import pytest

from lls_video import episode, paths

GEN = paths.PACKAGE / "kit" / "gen"
EP = paths.Episode("math-101", "sequences")

RUN = """
import { seed } from './lib.mjs'
import * as ep5 from './ep5.mjs'
const out = { pieces: ep5.ep5.map((p) => { seed(p.name); return { name: p.name, w: p.w, h: p.h, title: p.title, desc: p.desc, inner: p.draw() } }) }
out.consts = { RULER: ep5.RULER, WHEEL: ep5.WHEEL, TILE: ep5.TILE }
const s = ep5.tile(900, 'item', 96, 0, 0), n = ep5.tile(40, 'word', 96, 0, 0)
out.tiles = { wide: s, narrow: n }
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


def by_name(kit):
    return {p["name"]: p for p in kit["pieces"]}


# ---- the plan's list: one piece or more for each of the twelve entries

PLAN_LIST = {
    1: ["customer-a", "customer-b", "shift-manager", "line-cook", "head-office-analyst", "head-office-analyst-seated"],
    2: ["kiosk", "kiosk-menu"],
    3: ["basket", "item-pepperoni-large", "item-garlic-bread", "item-cola", "item-wings", "item-ice-cream", "item-side", "price-label-blank"],
    4: ["tile-item", "tile-letter", "tile-word"],
    5: ["dashboard", "video-call-window"],
    6: ["basket-small-lit", "basket-small-plain", "basket-small-faint", "basket-small-struck"],
    7: ["ruler-0-1"],
    8: ["clipboard"],
    9: ["order-wheel", "temperature-dial"],
    10: ["score-card-long", "score-card-short", "score-card-minus"],
    11: ["pass-flag", "log-note"],
    12: ["item-card"],
}


def missing(names, have):
    return [n for n in names if n not in have]


def test_every_entry_of_the_plans_list_has_its_pieces(kit):
    have = by_name(kit)
    for entry, names in PLAN_LIST.items():
        assert not missing(names, have), (entry, missing(names, have))


def test_the_list_check_flags_a_missing_piece(kit):  # negative control
    assert missing(["customer-a", "not-a-piece"], by_name(kit)) == ["not-a-piece"]


def test_no_piece_is_a_second_copy_of_one_the_kit_already_has(kit):
    everything = node(RUN_BUILT)          # every piece build.mjs draws, the kit's own and ours
    ours = [p["name"] for p in kit["pieces"]]
    assert set(ours) <= set(everything), "build.mjs does not carry the ep5 pieces"
    assert dupes(everything) == [], "a piece name is drawn twice"


def dupes(names):
    return sorted({n for n in names if names.count(n) > 1})


def test_the_duplicate_check_flags_a_repeated_name():  # negative control
    assert dupes(["a", "b", "a"]) == ["a"] and dupes(["a", "b"]) == []


def test_every_piece_has_a_title_and_a_description(kit):
    for p in kit["pieces"]:
        assert p["title"] and len(p["desc"]) > 40, p["name"]


# ---- no words and no numerals inside a drawing

WORDY = re.compile(r"<text|<tspan|font-family|font-size")


def has_words(svg):
    return bool(WORDY.search(svg))


def test_no_drawing_holds_a_word_or_a_numeral(kit):
    for p in kit["pieces"]:
        assert not has_words(p["inner"]), p["name"]


def test_the_word_check_flags_text(kit):  # negative control
    assert has_words('<text x="1" y="2">20</text>')
    assert has_words('<g font-family="x"></g>')
    assert not has_words(kit["pieces"][0]["inner"])


def test_no_description_writes_a_numeral(kit):
    for p in kit["pieces"]:
        assert not re.search(r"\d", p["desc"] + p["title"]), p["name"]


# ---- every drawing lies inside its frame

MARGIN = 14


def extent(svg):
    """(min x, min y, max x, max y) of every point in every path of a drawing."""
    xs, ys = [], []
    for d in re.findall(r' d="([^"]*)"', svg):
        nums = [float(v) for v in re.findall(r"-?\d+(?:\.\d+)?", d)]
        xs += nums[0::2]
        ys += nums[1::2]
    return min(xs), min(ys), max(xs), max(ys)


def inside(svg, w, h, margin=MARGIN):
    x0, y0, x1, y1 = extent(svg)
    return x0 >= -margin and y0 >= -margin and x1 <= w + margin and y1 <= h + margin


def test_every_drawing_lies_inside_its_frame(kit):
    for p in kit["pieces"]:
        assert inside(p["inner"], p["w"], p["h"]), (p["name"], extent(p["inner"]), p["w"], p["h"])


def test_the_frame_check_flags_a_drawing_that_runs_out(kit):  # negative control
    b = by_name(kit)["basket"]
    assert inside(b["inner"], b["w"], b["h"])
    assert not inside(b["inner"], b["w"] / 2, b["h"])
    assert not inside('<path d="M0 0L900 10"/>', 100, 100)


# ---- the tile takes any width

def spans(t, w):
    x0, _, x1, _ = extent(t["svg"])
    return abs(x0 - 0) <= 3 and abs(x1 - w) <= 3


def test_the_tile_is_drawn_as_wide_as_it_is_asked(kit):
    assert spans(kit["tiles"]["wide"], 900)
    assert spans(kit["tiles"]["narrow"], 40)


def test_the_tile_check_flags_a_tile_of_the_wrong_width(kit):  # negative control
    assert not spans(kit["tiles"]["wide"], 240)
    assert not spans(kit["tiles"]["narrow"], 900)


def test_the_three_tile_pieces_are_one_tile_in_three_faces(kit):
    have = by_name(kit)
    for n in ("tile-item", "tile-letter", "tile-word"):
        assert have[n]["w"] == kit["consts"]["TILE"]["w"] + 2 * kit["consts"]["TILE"]["m"], n
    assert len({have[n]["inner"] for n in ("tile-item", "tile-letter", "tile-word")}) == 3


# ---- the small basket in four states

def states(have):
    return {s: have[f"basket-small-{s}"]["inner"] for s in ("lit", "plain", "faint", "struck")}


def paths_in(svg):
    return len(re.findall(r"<path", svg))


def four_states_ok(s):
    distinct = len(set(s.values())) == 4
    faint = "opacity" in s["faint"] and "opacity" in s["struck"] and "opacity" not in s["plain"] and "opacity" not in s["lit"]
    struck = paths_in(s["struck"]) > paths_in(s["faint"])              # the strike is an extra stroke over the faint basket
    lit = paths_in(s["lit"]) > paths_in(s["plain"])                    # the glow is an extra shape behind it
    return distinct and faint and struck and lit


def test_the_small_basket_has_four_distinct_states(kit):
    assert four_states_ok(states(by_name(kit)))


def test_the_state_check_flags_states_that_are_alike(kit):  # negative control
    s = states(by_name(kit))
    assert not four_states_ok({**s, "lit": s["plain"]})
    assert not four_states_ok({**s, "struck": s["faint"]})
    assert not four_states_ok({**s, "faint": s["plain"]})


def test_the_four_baskets_share_one_frame(kit):
    have = by_name(kit)
    assert len({(have[f"basket-small-{s}"]["w"], have[f"basket-small-{s}"]["h"]) for s in ("lit", "plain", "faint", "struck")}) == 1


# ---- the ruler, the Order Wheel and what scenes.py mirrors

def test_the_ruler_ends_are_the_ones_the_scenes_mirror(kit):
    sc = episode.load_scenes(EP)
    r = kit["consts"]["RULER"]
    assert (sc.RULER["w"], sc.RULER["left"], sc.RULER["right"]) == (r["w"], r["left"], r["right"])
    assert r["left"] < r["right"] < r["w"]


def test_the_ruler_mirror_check_flags_a_changed_end(kit):  # negative control
    sc = episode.load_scenes(EP)
    assert sc.RULER["right"] != kit["consts"]["RULER"]["right"] + 5


def test_the_wheels_wedges_are_the_tiles_of_the_one_row(kit):
    sc = episode.load_scenes(EP)
    shares = kit["consts"]["WHEEL"]["shares"]
    assert abs(sum(shares) - 1) < 1e-9
    assert shares == sc.ROW_SHARES                        # the wedges and the tiles of scene 59 are one list
    assert [w * sum(sc.ROW_WIDTHS) for w in sc.ROW_SHARES] == pytest.approx(sc.ROW_WIDTHS)
    assert sum(sc.ROW_WIDTHS) == sc.ROW_W                 # the row's tiles fill it exactly, edge to edge


def test_the_wedge_check_flags_a_row_that_does_not_fill(kit):  # negative control
    sc = episode.load_scenes(EP)
    assert sum(sc.ROW_WIDTHS[:-1]) != sc.ROW_W


def test_the_wheel_has_one_wedge_for_each_share(kit):
    have = by_name(kit)["order-wheel"]["inner"]
    assert len(re.findall(r'data-wedge="', have)) == len(kit["consts"]["WHEEL"]["shares"])


# ---- the Order Wheel is in cheese and its dial in ink (legend: "the Order Wheel", "the temperature dial on the wheel")

CHEESE = "#F2CF5B"
INK = "#2B2B2B"
PAPER_LIGHT = "#FAF6EF"


def fills(svg):
    return re.findall(r' fill="(#[0-9A-Fa-f]{6})"', svg)


def wedge_fills(svg):
    return re.findall(r'<path[^>]* fill="(#[0-9A-Fa-f]{6})"[^>]*data-wedge="\d+"', svg)


def wheel_is_cheese(svg, n):
    got = wedge_fills(svg)
    return len(got) == n and set(got) == {CHEESE}


def dial_is_ink(svg):
    return bool(fills(svg)) and set(fills(svg)) <= {INK, PAPER_LIGHT} and INK in fills(svg)


def test_every_wedge_of_the_wheel_is_cheese(kit):
    assert wheel_is_cheese(by_name(kit)["order-wheel"]["inner"], len(kit["consts"]["WHEEL"]["shares"]))


def test_the_wheel_colour_check_flags_a_tomato_wedge(kit):  # negative control
    svg = by_name(kit)["order-wheel"]["inner"]
    n = len(kit["consts"]["WHEEL"]["shares"])
    assert not wheel_is_cheese(svg.replace(CHEESE, "#C4472F", 1), n)
    assert not wheel_is_cheese("", n)


def test_the_temperature_dial_is_ink(kit):
    assert dial_is_ink(by_name(kit)["temperature-dial"]["inner"])


def test_the_dial_colour_check_flags_a_steel_part(kit):  # negative control
    svg = by_name(kit)["temperature-dial"]["inner"]
    assert not dial_is_ink(svg + '<path d="M0 0" fill="#BFB5A2"/>')
    assert not dial_is_ink(by_name(kit)["order-wheel"]["inner"])


# ---- the faint basket reads as faint on the paper (a flattened look, not only a lower alpha)

RENDER = """
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const { chromium } = createRequire(process.argv[2])('@playwright/test')
const [, , , out, ...files] = process.argv
const browser = await chromium.launch()
for (const [i, f] of files.entries()) {
  const svg = readFileSync(f, 'utf8')
  const page = await browser.newPage({ viewport: { width: 70, height: 64 }, deviceScaleFactor: 3 })
  const src = 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64')
  await page.setContent(`<html><body style="margin:0;background:#F8F0DF"><img id="i" src="${src}" style="display:block;width:70px;height:64px"></body></html>`)
  await page.waitForFunction(() => document.getElementById('i').complete && document.getElementById('i').naturalWidth > 0)
  await page.screenshot({ path: out + '/' + i + '.png' })
  await page.close()
}
await browser.close()
"""


def ink_on_paper(png):
    """How much darker than the paper #F8F0DF a picture is, summed over its pixels, as a share of the pixels."""
    import skia
    img = skia.Image.open(str(png))
    assert img is not None, png
    px = img.toarray()
    paper = [0xF8, 0xF0, 0xDF]
    diff = sum(max(0, sum(paper) - int(p[0]) - int(p[1]) - int(p[2])) for row in px for p in row)
    return diff / (px.shape[0] * px.shape[1])


def playwright_resolves(web):
    """True when node can load @playwright/test from the web app's packages; hosted CI never runs pnpm install."""
    code = "import { createRequire } from 'node:module'; createRequire(process.argv[1])('@playwright/test')"
    return subprocess.run(["node", "--input-type=module", "-e", code, web], capture_output=True, timeout=60).returncode == 0


@pytest.fixture(scope="module")
def flat(tmp_path_factory):
    web = (paths.PACKAGE.parent.parent / "apps" / "web" / "package.json").as_uri()
    if not playwright_resolves(web):
        pytest.skip("@playwright/test is not installed (pnpm install), so the basket cannot be rendered")
    subprocess.run(["node", "kit/gen/build.mjs"], cwd=paths.PACKAGE, check=True, capture_output=True)
    kit_dir = paths.BUILD / "kit"
    out = tmp_path_factory.mktemp("flat")
    names = ["basket-small-plain", "basket-small-faint", "basket-small-struck"]
    files = [str(kit_dir / f"{n}.svg") for n in names]
    extra = out / "faint-at-full.svg"                      # the faint svg with its opacity removed: a faint that is not faint
    extra.write_text(re.sub(r' opacity="[\d.]+"', "", (kit_dir / "basket-small-faint.svg").read_text()))
    files.append(str(extra))
    script = out / "render.mjs"
    script.write_text(RENDER)
    r = subprocess.run(["node", str(script), web, str(out), *files], capture_output=True, text=True, timeout=120)
    assert r.returncode == 0, r.stderr
    return {n: ink_on_paper(out / f"{i}.png") for i, n in enumerate(names + ["faint-at-full"])}


def reads_as_faint(plain, faint):
    return faint < plain * 0.6


def test_the_faint_basket_is_lighter_than_the_plain_basket_on_the_paper(flat):
    assert flat["basket-small-plain"] > 0
    assert reads_as_faint(flat["basket-small-plain"], flat["basket-small-faint"]), flat


def test_the_struck_basket_is_no_darker_than_plain_apart_from_its_stroke(flat):
    assert flat["basket-small-struck"] < flat["basket-small-plain"]


def test_the_faint_check_flags_a_basket_drawn_at_full_strength(flat):  # negative control
    assert not reads_as_faint(flat["basket-small-plain"], flat["faint-at-full"]), flat
    assert not reads_as_faint(flat["basket-small-plain"], flat["basket-small-plain"])
