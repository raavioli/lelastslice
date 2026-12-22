"""The Softmax plan's drawing rules, checked on the frames the scenes really draw (LLS-136).

flow-plan.md (episodes/math-101/softmax) "Rules every row below obeys": the wheel rule (the dial is never drawn
apart from the wheel) and the number rule (a numeral shows only on the word that says it, and may stay inside the
same panel). Also: every scene has a function and draws, with kit pieces that exist, and no keyword runs past four
words. Sprites are stubbed and word times synthetic, as in test_sequences_scenes; each rule has a control.
"""
import re

import pytest
import skia

from frames import record
from lls_video import engine, episode, paths
from test_sequences_scenes import frame, info, stub, world  # noqa: F401  (stub and world are fixtures)

EP = paths.Episode("math-101", "softmax")
STEP = 0.5
# the title card, the end card and the closing label name the episode: the plan's rows 1, 59 and 61 put them up in silence
CARDS = {"MATH 101, episode 6", "Next: episode 7", "COMING UP IN EPISODE 7"}


@pytest.fixture(scope="module")
def sc():
    return episode.load_scenes(EP)


@pytest.fixture(scope="module")
def segs():
    return episode.load_script(EP).segments()


def times(seg, step=STEP):
    T, t, out = info(seg)["T"], 0.0, []
    while t < T:
        out.append(t)
        t += step
    return out + [T - 0.05]


def test_every_scene_has_a_function_and_draws_something(stub, sc, segs):
    assert sorted(sc.SCENES) == [s["id"] for s in segs]
    for s in segs:
        px, k = frame(sc, s, min(3.0, info(s)["T"] / 2))
        assert len(set(px)) > 1, s["id"]
        assert all(len(w.replace(",", " ").split()) <= 4 for w in k.kw), s["id"]


def test_every_frame_time_of_every_scene_draws(stub, sc, segs):
    for s in segs:
        for t in times(s, 1.0):
            frame(sc, s, t)


# ---- the wheel rule: no dial without its wheel

def lone_dials(sc, shapes, thr=0.05):
    """Every dial drawn that does not lie on a wheel at least as present as it is: (the dial's box, its alpha)."""
    discs = [s for s in shapes if s["kind"] == "rect" and s["fill"] in (engine.CHEESE, sc.ITEM_COLOUR["cookie"], sc.ITEM_COLOUR["dip"], sc.ITEM_COLOUR["salad"], engine.PAPERL)]
    bad = []
    for d in shapes:
        if d["kind"] != "spr" or d["name"] != "wheel-dial" or d["a"] < thr:
            continue
        x0, y0, x1, y1 = d["box"]
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        on = [w for w in discs if abs((w["box"][0] + w["box"][2]) / 2 - cx) < 0.5 and abs((w["box"][1] + w["box"][3]) / 2 - cy) < 0.5
              and w["box"][2] - w["box"][0] > x1 - x0 and abs((w["box"][2] - w["box"][0]) - (w["box"][3] - w["box"][1])) < 0.5
              and w["a"] >= d["a"] - 0.02]
        if not on:
            bad.append((d["box"], round(d["a"], 2)))
    return bad


def test_no_dial_is_drawn_without_its_wheel(stub, sc, segs):
    seen = 0
    for s in segs:
        for t in times(s):
            shapes = record(sc, s, t)
            assert lone_dials(sc, shapes) == [], (s["id"], t)
            seen += sum(1 for x in shapes if x["kind"] == "spr" and x["name"] == "wheel-dial" and x["a"] > 0.5)
    assert seen > 100, "the dial is in the video: the check read real dials"


def test_the_wheel_check_flags_a_dial_drawn_alone(stub, sc, segs, monkeypatch):  # negative control
    seg = next(s for s in segs if s["id"] == "s32")
    t = info(seg)["T"] - 0.3
    assert lone_dials(sc, record(sc, seg, t)) == []
    assert any(x["name"] == "wheel-dial" for x in record(sc, seg, t))
    monkeypatch.setattr(sc, "wheel_disc", lambda *a, **kw: None)                # the wheel goes, the dial stays
    assert lone_dials(sc, record(sc, seg, t))


def test_the_dial_is_drawn_only_by_the_wheel(sc):
    src = (EP.code_dir / "scenes.py").read_text()
    assert len(re.findall(r'"wheel-dial"', src)) == 1, "one place draws the dial: wheel()"
    body = src.split("def wheel(")[1].split("\ndef ")[0]
    assert '"wheel-dial"' in body


# ---- the number rule: no numeral on screen before it is spoken

NUM = re.compile(r"\d+(?:\.\d+)?")


def spoken_numerals(seg):
    """numeral -> the segment time it is first spoken, from the synthetic word times."""
    d, out = info(seg), {}
    for x in d["words"]:
        for n in NUM.findall(x["w"]):
            out.setdefault(n, d["pre"] + x["s"])
    return out


def early_numerals(sc, segs, step=STEP, thr=0.05):
    """Every numeral drawn before it is spoken: (scene, time, the text, the numeral). A numeral spoken in an earlier
    beat of the same panel may stay; the cards that name the episode are the plan's own."""
    bad, said = [], {}
    for s in segs:
        now = spoken_numerals(s)
        kept = said.get(s["panel"], set()) if s["panel"] else set()
        for t in times(s, step):
            for x in record(sc, s, t):
                if x["kind"] != "text" or x["a"] < thr or x["name"] in CARDS:
                    continue
                for n in NUM.findall(x["name"]):
                    if n in kept or (n in now and now[n] <= t + 0.05):
                        continue
                    bad.append((s["id"], round(t, 2), x["name"], n))
        if s["panel"]:
            said.setdefault(s["panel"], set()).update(now)
    return bad


def test_no_numeral_is_on_screen_before_it_is_spoken(stub, sc, segs):
    assert early_numerals(sc, segs) == []


def test_the_scenes_do_show_numerals(stub, sc, segs):
    drawn = set()
    for s in segs:
        for x in record(sc, s, info(s)["T"] - 0.4):
            if x["kind"] == "text" and x["a"] > 0.5:
                drawn.update(NUM.findall(x["name"]))
    assert {"0.665", "0.245", "0.090", "11.107", "2.41", "0.99995", "1989", "100"} <= drawn


def test_the_number_check_flags_an_early_and_an_unspoken_numeral(stub, sc, segs, monkeypatch):  # negative control
    real = sc.SCENES["s22"]

    def early(k):
        real(k)
        k.text("0.245", 100, 100, 30)                 # there from the first frame, long before its word

    monkeypatch.setitem(sc.SCENES, "s22", early)
    bad = early_numerals(sc, [s for s in segs if s["id"] == "s22"])
    assert bad and {b[3] for b in bad} == {"0.245"}
    monkeypatch.setitem(sc.SCENES, "s22", lambda k: (real(k), k.text("42", 100, 100, 30)))      # never spoken at all
    assert {b[3] for b in early_numerals(sc, [s for s in segs if s["id"] == "s22"])} == {"42"}
