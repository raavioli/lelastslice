"""The Surprise plan's drawing rules, checked on the frames the scenes really draw (LLS-141).

The number rule: a numeral shows only on the word that says it, and every on screen decimal names its
unit or is tagged a chance or a share. The screen rule: the Order Taker's screen face never shows a
number. Each rule has a control.
"""
import json
import re

import pytest

from frames import hit, record
from lls_video import episode, paths
from test_sequences_scenes import frame, info, stub, world  # noqa: F401

EP = paths.Episode("math-101", "surprise")
STEP = 0.5
CARDS = {"MATH 101, episode 7", "And a Side Salad"}
UNIT_WORDS = ("bits", "bit", "natural units", "natural unit", "chance", "share", "wedges", "turn", "baskets", "words", "factor")
CUT = {"2.714", "1.441", "0.999", "2.996", "1.201", "1.585"}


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


NUM = re.compile(r"\d+(?:\.\d+)?")
DEC = re.compile(r"\d+\.\d+")


def spoken_numerals(seg):
    d, out = info(seg), {}
    for x in d["words"]:
        for n in NUM.findall(x["w"]):
            out.setdefault(n, d["pre"] + x["s"])
        if "1/8" in x["w"]:
            out.setdefault("1/8", d["pre"] + x["s"])
            out.setdefault("1", d["pre"] + x["s"])
            out.setdefault("8", d["pre"] + x["s"])
    return out


def lecture_code_lines():
    """Every line of every code block (an object with a language and a source) in the lecture: on screen code is
    exempt from the numeral rule (founder 2026-12-23)."""
    out = set()

    def walk(o):
        if isinstance(o, dict):
            if isinstance(o.get("source"), str) and "language" in o:
                out.update(o["source"].split("\n"))
            for v in o.values():
                walk(v)
        elif isinstance(o, list):
            for v in o:
                walk(v)

    walk(json.loads((EP.lecture_dir / "lecture.json").read_text()))
    out.discard("")
    return out


def early_numerals(sc, segs, step=STEP, thr=0.05):
    bad, said = [], {}
    code = lecture_code_lines()
    for s in segs:
        now = spoken_numerals(s)
        kept = said.get(s["panel"], set()) if s["panel"] else set()
        for t in times(s, step):
            for x in record(sc, s, t):
                if x["kind"] != "text" or x["a"] < thr or x["name"] in CARDS or (x["label"] is None and x["name"] in code):
                    continue
                for n in NUM.findall(x["name"]):
                    if n in kept or (n in now and now[n] <= t + 0.05):
                        continue
                    bad.append((s["id"], round(t, 2), x["name"], n))
        if s["panel"]:
            said.setdefault(s["panel"], set()).update(now)
    return bad


def unit_problems(sc, segs, step=1.0, thr=0.5):
    """Every on screen decimal that does not name its unit or carry chance or share. Scene 16's clipboard is the
    plan's named exception: her bare shares are the mistake, and scene 17 names them."""
    bad = []
    for s in segs:
        for t in times(s, step):
            texts = [x["name"] for x in record(sc, s, t) if x["kind"] == "text" and x["a"] >= thr]
            joined = " | ".join(texts)
            for name in texts:
                for d in DEC.findall(name):
                    if d in CUT:
                        bad.append((s["id"], name, d, "cut"))
                        continue
                    tagged = any(w in name.lower() for w in UNIT_WORDS)
                    nearby = any(w in joined.lower() for w in UNIT_WORDS)
                    if s["id"] == "s16" and d in ("0.090", "0.665"):
                        continue
                    if not tagged and not (nearby and d in name):
                        # a decimal drawn as its own text must sit with a unit word on the same tag or the same frame
                        if not tagged:
                            bad.append((s["id"], name, d, "unit"))
    return bad


def test_no_numeral_is_on_screen_before_it_is_spoken(stub, sc, segs):
    assert early_numerals(sc, segs) == []


def test_the_scenes_do_show_numerals(stub, sc, segs):
    drawn = set()
    for s in segs:
        for x in record(sc, s, info(s)["T"] - 0.4):
            if x["kind"] == "text" and x["a"] > 0.5:
                drawn.update(NUM.findall(x["name"]))
    assert {"0.665", "0.245", "0.090", "0.41", "1.41", "2.41", "0.83", "4.32"} <= drawn


def test_scene_23_and_24_show_each_running_share_only_when_it_is_spoken(stub, sc, segs):
    pair = [s for s in segs if s["id"] in ("s22", "s23", "s24")]
    assert early_numerals(sc, pair) == []
    spoken = " ".join(s["text"] for s in segs if s["id"] in ("s22", "s23", "s24"))
    assert "0.05" in spoken and "0.5," in spoken
    assert not re.search(r"(?<![\d.])0\.2(?!\d)", spoken)                 # 0.2 is never spoken, so it is never drawn
    drawn = {x["name"] for s in pair for t in times(s, 1.0) for x in record(sc, s, t) if x["kind"] == "text" and x["a"] > 0.05}
    assert not [n for n in drawn if re.search(r"(?<![\d.])0\.2(?!\d)", n)]


def test_the_number_check_flags_an_early_and_an_unspoken_numeral(stub, sc, segs, monkeypatch):  # negative control
    real = sc.SCENES["s08"]

    def early(k):
        real(k)
        k.text("0.245", 100, 100, 30)

    monkeypatch.setitem(sc.SCENES, "s08", early)
    bad = early_numerals(sc, [s for s in segs if s["id"] == "s08"])
    assert bad and {b[3] for b in bad} == {"0.245"}
    monkeypatch.setitem(sc.SCENES, "s08", lambda k: (real(k), k.text("42", 100, 100, 30)))
    assert {b[3] for b in early_numerals(sc, [s for s in segs if s["id"] == "s08"])} == {"42"}


def test_every_on_screen_decimal_names_its_unit_or_is_a_chance_or_a_share(stub, sc, segs):
    assert unit_problems(sc, segs) == []


def test_the_unit_check_flags_a_bare_decimal(stub, sc, segs, monkeypatch):  # negative control
    real = sc.SCENES["s20"]

    def bare(k):
        real(k)
        k.text("0.41", 80, 80, 28)

    monkeypatch.setitem(sc.SCENES, "s20", bare)
    assert any(p[2] == "0.41" and p[3] == "unit" for p in unit_problems(sc, [s for s in segs if s["id"] == "s20"]))


def test_no_log_is_shown_with_three_decimals(stub, sc, segs):
    """Two decimals for every in between log; conversion factors keep four; shares and the coin keep what they had."""
    allowed = {"0.665", "0.245", "0.090", "0.6931", "1.4427", "1.3863", "1.099", "0.309", "0.266", "0.435", "2.718", "0.015", "0.832", "1.386"}
    bad = set()
    for s in segs:
        for t in times(s, 1.0):
            for x in record(sc, s, t):
                if x["kind"] == "text" and x["a"] > 0.05:
                    bad.update(d for d in DEC.findall(x["name"]) if len(d.split(".")[1]) >= 3 and d not in allowed)
    assert bad == set()
    assert "2.408" not in allowed                                          # control: the old three place log is not allowed


def test_cut_numbers_never_appear(stub, sc, segs):
    drawn = set()
    for s in segs:
        for t in times(s, 1.0):
            for x in record(sc, s, t):
                if x["kind"] == "text" and x["a"] > 0.05:
                    drawn.update(DEC.findall(x["name"]))
                    drawn.update(NUM.findall(x["name"]))
    assert drawn.isdisjoint(CUT)


# ---- the screen rule: the Order Taker's face never shows a number

FACES = ("order-taker-listening", "order-taker-sure", "order-taker-unsure")


def face_numerals(shapes, thr=0.05):
    faces = [s["box"] for s in shapes if s["kind"] == "spr" and s["name"] in FACES and s["a"] >= thr]
    bad = []
    for f in faces:
        # the face is the upper part of the piece
        face = (f[0], f[1], f[2], f[1] + 0.45 * (f[3] - f[1]))
        for x in shapes:
            if x["kind"] == "text" and x["a"] >= thr and NUM.search(x["name"]) and hit(face, x["box"]):
                bad.append((x["name"], face))
    return bad


def test_the_order_takers_screen_face_never_shows_a_number(stub, sc, segs):
    seen = 0
    for s in segs:
        for t in times(s):
            shapes = record(sc, s, t)
            assert face_numerals(shapes) == [], (s["id"], t)
            seen += sum(1 for x in shapes if x["kind"] == "spr" and x["name"] in FACES and x["a"] > 0.5)
    assert seen > 10, "the Order Taker is in the video: the check read real faces"


def test_the_screen_check_flags_a_number_on_the_face(stub, sc, segs, monkeypatch):  # negative control
    real = sc.SCENES["s08"]
    t = info(next(s for s in segs if s["id"] == "s08"))["T"] - 0.3
    assert face_numerals(record(sc, next(s for s in segs if s["id"] == "s08"), t)) == []

    def numbered(k):
        real(k)
        k.spr("order-taker-sure", 200, 500, 0.7)
        k.text("0.665", 200, 280, 28)

    monkeypatch.setitem(sc.SCENES, "s08", numbered)
    assert face_numerals(record(sc, next(s for s in segs if s["id"] == "s08"), t))
