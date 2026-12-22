"""The Softmax script is the plan's narration, word for word, with the plan's silence (LLS-136).

The plan is episodes/math-101/softmax/flow-plan.md. Its scene tables give every beat's narration; its
"New spoken text" gives N1 to N3 and R1 to R3; its "Pace" tables give the beats and the silence. These
tests read the plan itself, so the script cannot drift from it unseen. Each check has a control that
proves it can fail.
"""
import copy
import json
import re

import pytest

from lls_video import checks, episode, paths

EP = paths.Episode("math-101", "softmax")
PLAN = (EP.code_dir / "flow-plan.md").read_text()
SCENES = 61


@pytest.fixture(scope="module")
def script():
    return episode.load_script(EP)


@pytest.fixture(scope="module")
def segs(script):
    return script.segments()


def plan_rows():
    """scene number -> the narration cell with its outer quotes off."""
    rows = {}
    for line in PLAN.splitlines():
        cells = [c.strip() for c in line.strip().strip("|").split(" | ")]
        if len(cells) < 4 or not cells[0].isdigit():
            continue
        narr = cells[2]
        if narr.startswith('"') and narr.endswith('"'):
            narr = narr[1:-1]
        rows[int(cells[0])] = narr
    return rows


def plan_new_text():
    """N1 to N3 and R1 to R3 from the plan's "New spoken text"."""
    section = PLAN.split("## New spoken text")[1].split("## Sequence")[0]
    flat = re.sub(r"\s+", " ", section)
    return {k: v for k, v in re.findall(r'\*\*([NR]\d)\.\*\* "(.*?)" \(', flat)}


def beat_problems(rows, segs):
    """Scene numbers whose segment does not carry the plan's narration for it."""
    new = plan_new_text()
    bad = []
    for n, narr in rows.items():
        want = "" if narr in ("none", "") else new.get(narr, narr)
        if n > len(segs) or segs[n - 1]["text"] != want:
            bad.append(n)
    return bad


def test_the_plan_gives_sixty_one_scenes_and_six_new_texts():
    assert sorted(plan_rows()) == list(range(1, SCENES + 1))
    assert sorted(plan_new_text()) == ["N1", "N2", "N3", "R1", "R2", "R3"]
    assert "strips of rim" in plan_new_text()["N2"]
    assert "temperature dial" in plan_new_text()["N2"]
    assert "strip of rim" in plan_new_text()["R1"]
    assert plan_new_text()["R3"].startswith("The temperature dial")


def test_one_segment_for_each_scene_in_the_plans_order(segs):
    assert [s["id"] for s in segs] == [f"s{n:02d}" for n in range(1, SCENES + 1)]


def test_every_beats_narration_is_the_plans_word_for_word(segs):
    assert beat_problems(plan_rows(), segs) == []


def test_the_beat_check_flags_a_changed_word(segs):  # negative control
    altered = copy.deepcopy(segs)
    altered[21]["text"] = altered[21]["text"].replace("0.665", "0.666")
    assert beat_problems(plan_rows(), altered) == [22]


def test_the_beats_are_the_plans_counts(script):
    line = re.sub(r"\s+", " ", PLAN.split("Beats per panel, in words:")[1].split("| Silence")[0])
    want = {int(p): tuple(int(x) for x in nums.split(", ")) for p, nums in re.findall(r"P(\d+) ([\d, ]+\d)", line)}
    assert sorted(want) == list(range(1, 18))
    assert script.BEATS == want
    for n, cuts in script.beats().items():
        assert tuple(len(c.split()) for c in cuts) == want[n], n
        assert all(len(c.split()) <= 35 for c in cuts)


def test_the_panels_are_told_whole_except_the_words_the_tease_leaves_out(segs, script):
    lecture = json.loads((EP.lecture_dir / "lecture.json").read_text())["story"]
    story = [p["text"] for sec in script.SECTIONS for p in lecture[sec]]
    assert script.UNTOLD == {}
    assert script.UNTOLD_LEAD == {17: "Next:"}
    assert script.UNTOLD_INSIDE == {17: ["How surprised should you be?"]}
    told = {}
    for s in segs:
        if s["panel"]:
            told[s["panel"]] = (told.get(s["panel"], "") + " " + s["text"]).strip()
    for n in range(1, 17):
        assert told[n] == story[n - 1], n
    assert checks.told_in_full(told[17], story[16], lead="Next:", inside=["How surprised should you be?"])
    assert "?" not in told[17] and "Next" not in told[17]
    assert sum(len(t.split()) for t in told.values()) == 1366          # 1,372 panel words less Next: and the question


def test_the_spoken_total_is_the_plans_1497_words(segs):
    assert sum(len(s["text"].split()) for s in segs) == 1497


# ---- the silence

WANT = {"title": (1, 5.0), "join": (12, 9.6), "meet": (5, 10.0), "hold": (9, 14.5), "recap": (3, 4.5)}


def kinds(segs):
    out = {}
    for s in segs:
        for kind, sec in s["sil"]:
            if kind != "breath":              # not one of the plan's 30 silences
                out.setdefault(kind, []).append(sec)
    return out


def silence_ok(segs, end_card):
    k = kinds(segs)
    counts = all(len(k.get(kind, [])) == n and abs(sum(k.get(kind, [])) - sec) < 1e-6 for kind, (n, sec) in WANT.items())
    named = all(abs(s["pre"] + s["post"] + sum(h[2] for h in s["holds"]) - (end_card if s["id"] == "s61" else 0) - sum(x[1] for x in s["sil"])) < 1e-6 for s in segs)
    return counts and named


def test_the_silence_is_the_plans_thirty_rows_and_43_point_6_seconds(segs, script):
    assert silence_ok(segs, script.END_CARD)
    assert sum(len(v) for v in kinds(segs).values()) == 30
    assert abs(script.staged_silence(segs, script.END_CARD) - 43.6 - sum(x[1] for s in segs for x in s["sil"] if x[0] == "breath")) < 1e-9


def test_the_silence_check_flags_a_dropped_join_and_an_unnamed_second(segs, script):  # negative control
    fewer = copy.deepcopy(segs)
    fewer[3]["sil"] = []
    fewer[3]["post"] = 0.0
    assert not silence_ok(fewer, script.END_CARD)
    unnamed = copy.deepcopy(segs)
    unnamed[7]["post"] += 0.5
    assert not silence_ok(unnamed, script.END_CARD)


def test_the_joins_and_holds_sit_in_the_scenes_the_plan_names(segs):
    joined = sorted(int(s["id"][1:]) for s in segs for kind, _ in s["sil"] if kind == "join")
    held = sorted(int(s["id"][1:]) for s in segs for kind, _ in s["sil"] if kind == "hold")
    assert joined == [2, 3, 4, 7, 10, 13, 16, 24, 28, 34, 40, 52]
    assert held == [20, 31, 37, 43, 45, 48, 55, 59, 61]
    by = {s["id"]: s for s in segs}
    assert by["s55"]["post"] == 2.0 and by["s59"]["pre"] == 1.5 and by["s61"]["post"] == 2.0 + 3.0
    assert [by[f"s{n}"]["post"] for n in (56, 57, 58)] == [1.5, 1.5, 1.5]


def test_the_meets_sit_where_the_plan_says(segs):
    by = {s["id"]: s for s in segs}
    assert by["s05"]["holds"] == [("card", 1, 2.0)]            # the customer, after "card."
    assert by["s08"]["holds"] == [("shares", 1, 2.0)]          # the Head Chef, after "shares?"
    for sid in ("s09", "s32", "s35"):                          # the Shift Manager, the menu developer, the analyst
        assert by[sid]["pre"] == 2.0 and ("meet", 2.0) in by[sid]["sil"], sid


def test_every_hold_follows_a_word_that_is_spoken(segs, script):
    for s in segs:
        words = [script.norm_word(w) for w in s["text"].split()]
        for word, n, sec in s["holds"]:
            assert words.count(word) >= n and sec > 0, (s["id"], word, n)
    assert [script.norm_word(w) for w in segs[4]["text"].split()].count("zebra") == 0     # control: the count can be none


# ---- the spoken forms the plan records (the voice says them; the captions keep the written words)

def test_a_decimal_is_said_digit_by_digit_with_its_closing_zero(script):
    assert script.spoken("salad 0.090.") == "salad zero point zero nine zero."
    assert script.spoken("about 0.99995 of the row") == "about zero point nine nine nine nine five of the row"
    assert script.spoken("about 11.107 of the salad's strip") == "about eleven point one zero seven of the salad's strip"
    assert script.spoken("about 2.41") == "about two point four one"
    assert script.spoken("27.2 cm") == "twenty seven point two cm"
    assert script.spoken("the rim, 111.1 cm") == "the rim, one hundred eleven point one cm"
    assert script.spoken("Cookie 2") == "Cookie 2"                      # control: a whole number is left to the voice


def test_three_decimals_in_a_row_take_a_comma_pause(script):
    assert script.spoken("0.506, 0.307 and 0.186.") == "zero point five zero six, zero point three zero seven, and zero point one eight six."
    assert script.spoken("cookie and dip") == "cookie and dip"            # control: words take no comma


def test_the_year_the_tied_cards_and_the_letter_e(script):
    assert script.spoken("by John Bridle in 1989.") == "by John Bridle in nineteen eighty nine."
    assert script.spoken("the top, 2, 2 and 0, never") == "the top, two, two, and zero, never"
    assert script.spoken("e is about 2.718.") == "E, is about two point seven one eight."
    assert script.spoken("a number called e, each mark") == "a number called E, each mark"
    assert script.spoken("the log undoes the e.") == "the log undoes the e."      # one token to the voice, which names the letter
    assert script.spoken("the strip") == "the strip"                    # control: an e inside a word is not the letter


def test_the_edits_map_each_spoken_run_onto_its_written_text(script):
    text = "Cookie 0.665, dip 0.245 and 0.090."
    said, edits = script.spoken_edits(text)
    for s0, s1, t0, t1 in edits:
        assert said[s0:s1] and (text[t0:t1] or said[s0:s1] == ",")
    assert [text[t0:t1] for _, _, t0, t1 in edits] == ["0.665", "0.245", "", "0.090"]
    assert script.spoken_edits("no numbers here")[1] == []


def test_every_segment_has_a_spoken_form_without_a_decimal(segs, script):
    for s in segs:
        assert not re.search(r"\d\.\d", script.spoken(s["text"])), s["id"]
    assert re.search(r"\d\.\d", segs[21]["text"])                            # control: the written text keeps them
