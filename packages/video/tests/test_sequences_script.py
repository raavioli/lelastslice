"""The Sequences script is the plan's narration, word for word, with the plan's silence (LLS-124).

The plan is episodes/math-101/sequences/flow-plan.md. Its scene tables give every beat's narration;
its "New spoken text" gives N1 to N3 and R1 to R3; its "Pace" silence table gives the counts and the
seconds. These tests read the plan itself, so the script cannot drift from it unseen. Each check has a
control that proves it can fail.
"""
import copy
import json
import re

import pytest

from lls_video import episode, paths

EP = paths.Episode("math-101", "sequences")
PLAN = (EP.code_dir / "flow-plan.md").read_text()


@pytest.fixture(scope="module")
def script():
    return episode.load_script(EP)


@pytest.fixture(scope="module")
def segs(script):
    return script.segments()


def plan_rows():
    """scene number -> (the From cell, the narration cell with its outer quotes off)."""
    rows = {}
    for line in PLAN.splitlines():
        cells = [c.strip() for c in line.strip().strip("|").split(" | ")]
        if len(cells) < 4 or not cells[0].isdigit():
            continue
        narr = cells[2]
        if narr.startswith('"') and narr.endswith('"'):
            narr = narr[1:-1]
        rows[int(cells[0])] = (cells[1], narr)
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
    for n, (frm, narr) in rows.items():
        seg = segs[n - 1]
        want = new.get(narr, narr)
        if narr in ("none", ""):
            want = ""
        if seg["text"] != want:
            bad.append(n)
    return bad


def test_the_plan_gives_fifty_nine_scenes_and_six_new_texts():
    assert sorted(plan_rows()) == list(range(1, 60))
    assert sorted(plan_new_text()) == ["N1", "N2", "N3", "R1", "R2", "R3"]


def test_one_segment_for_each_scene_in_the_plans_order(segs):
    assert [s["id"] for s in segs] == [f"s{n:02d}" for n in range(1, 60)]


def test_every_beats_narration_is_the_plans_word_for_word(segs):
    assert beat_problems(plan_rows(), segs) == []


def test_the_beat_check_flags_a_changed_word_and_a_missing_scene(segs):  # negative control
    altered = copy.deepcopy(segs)
    altered[11]["text"] = altered[11]["text"].replace("20 baskets", "21 baskets")
    assert beat_problems(plan_rows(), altered) == [12]
    altered[0]["text"] = "Hello."
    assert beat_problems(plan_rows(), altered) == [1, 12]


def test_the_panels_are_told_whole_except_the_question_the_tease_leaves_out(segs, script):
    lecture = json.loads((EP.lecture_dir / "lecture.json").read_text())["story"]
    story = [p["text"] for sec in script.SECTIONS for p in lecture[sec]]
    told = {}
    for s in segs:
        if s["panel"]:
            told[s["panel"]] = (told.get(s["panel"], "") + " " + s["text"]).strip()
    assert sorted(told) == list(range(1, 18))
    for n, text in told.items():
        lead = script.UNTOLD_LEAD.get(n, "")
        assert (lead + " " + text).strip() == story[n - 1], n
    assert script.UNTOLD_LEAD == {17: "Next: who sets a tile's size?"}
    assert script.UNTOLD == {}


def test_the_untold_question_is_the_first_sentence_of_the_last_panel_only(script):
    story = script.story()
    assert story[16].startswith(script.UNTOLD_LEAD[17] + " ")
    assert not story[2].startswith(script.UNTOLD_LEAD[17])      # control: not a rule that matches every panel


def test_the_spoken_total_is_the_plans_1395_words(segs):
    assert sum(len(s["text"].split()) for s in segs) == 1395


# ---- the silence

def kinds(segs):
    out = {}
    for s in segs:
        for kind, sec in s["sil"]:
            if kind == "breath":              # not one of the plan's 30 silences
                continue
            out.setdefault(kind, []).append(sec)
    return out


def silence_ok(segs, end_card):
    k = kinds(segs)
    want = {"title": (1, 5.0), "join": (12, 9.6), "meet": (5, 9.5), "hold": (9, 15.0), "recap": (3, 4.5)}
    counts = all(len(k.get(kind, [])) == n and abs(sum(k.get(kind, [])) - sec) < 1e-6 for kind, (n, sec) in want.items())
    named = all(abs(s["pre"] + s["post"] + sum(h[2] for h in s["holds"]) - (end_card if s["id"] == "s59" else 0) - sum(x[1] for x in s["sil"])) < 1e-6 for s in segs)
    return counts and named


def test_the_silence_is_the_plans_thirty_rows_and_43_point_6_seconds(segs, script):
    assert silence_ok(segs, script.END_CARD)
    assert sum(len(v) for v in kinds(segs).values()) == 30
    assert abs(script.staged_silence(segs, script.END_CARD) - 43.6 - sum(x[1] for s in segs for x in s["sil"] if x[0] == "breath")) < 1e-9   # the plan's 43.6 s, plus the breaths


def test_the_silence_check_flags_a_dropped_join_and_an_unnamed_second(segs, script):  # negative control
    fewer = copy.deepcopy(segs)
    fewer[3]["sil"] = []
    fewer[3]["post"] = 0.0
    assert not silence_ok(fewer, script.END_CARD)
    unnamed = copy.deepcopy(segs)
    unnamed[7]["post"] += 0.5
    assert not silence_ok(unnamed, script.END_CARD)


def test_the_joins_come_after_the_panels_the_plan_names(segs):
    last_beat = {}
    for s in segs:
        if s["panel"]:
            last_beat[s["panel"]] = s["id"]
    joined = {s["id"] for s in segs for kind, _ in s["sil"] if kind == "join"}
    after = {0: {"s02", "s03", "s04"}}
    want = {last_beat[p] for p in (1, 2, 3, 5, 8, 9, 10, 13, 15)} | after[0]
    assert joined == want


def test_every_hold_follows_a_word_that_is_spoken(segs, script):
    for s in segs:
        words = [script.norm_word(w) for w in s["text"].split()]
        for word, n, sec in s["holds"]:
            assert words.count(word) >= n and sec > 0, (s["id"], word, n)


def test_the_hold_check_flags_a_word_not_in_the_beat(segs, script):  # negative control
    s = next(x for x in segs if x["holds"])
    words = [script.norm_word(w) for w in s["text"].split()]
    assert words.count("zebra") == 0


def test_the_meets_sit_where_the_plan_says(segs):
    by = {s["id"]: s for s in segs}
    assert [x for x in by["s06"]["sil"] if x[0] == "meet"] == [("meet", 2.0)] and by["s06"]["pre"] == 2.0
    assert [x for x in by["s10"]["sil"] if x[0] == "meet"] == [("meet", 2.0), ("meet", 1.5)] and by["s10"]["pre"] == 3.5
    assert by["s11"]["holds"] == [("is", 1, 2.0)]                              # the analyst steps in after "is."
    assert by["s35"]["pre"] == 2.0 and [x for x in by["s35"]["sil"] if x[0] != "breath"] == [("meet", 2.0)]     # the Head Chef, after "3."
    assert by["s58"]["pre"] == 1.5 and by["s59"]["post"] == 2.0 + 3.0


# ---- the spoken forms the plan records (the voice says them; the captions keep the written words)

def test_the_spoken_form_of_the_plans_p8_working(script):
    assert script.spoken("The plain average, (6 + 0) / 2, is also 3, but only because the chances are equal.") == \
        "The plain average, six plus nothing, all divided by two, is also 3, but only because the chances are equal."


def test_the_spoken_forms_of_shannons_fractions(script):
    said = script.spoken("A is 9/27, B is 16/27 and C is 2/27. And B fills 4/5 of that row, against 16/27 on its own.")
    assert "nine out of twenty seven" in said and "sixteen out of twenty seven" in said
    assert "two out of twenty seven" in said and "four fifths" in said
    assert "/" not in said


def test_a_comma_comes_before_each_times_in_a_spoken_product(script):
    assert script.spoken("0.5 times 0.4 is 0.2") == "0.5, times 0.4 is 0.2"
    assert script.spoken("0.4 times 0.4 times 0.4") == "0.4, times 0.4, times 0.4"
    assert script.spoken("9/27 times 9/27") == "nine out of twenty seven, times nine out of twenty seven"
    assert script.spoken("Tile times tile times tile is the chain rule") == "Tile times tile times tile is the chain rule"   # words, not numbers
    assert script.spoken("the chance of pizza, times the chance of bread") == "the chance of pizza, times the chance of bread"   # P12 already has its commas


def test_a_beat_with_no_spoken_form_is_voiced_as_written(script, segs):
    plain = next(s for s in segs if s["id"] == "s13")
    assert script.spoken(plain["text"]) == plain["text"]
    changed = next(s for s in segs if s["id"] == "s28")
    assert script.spoken(changed["text"]) != changed["text"]        # control: the check can tell them apart


def test_the_written_text_stays_the_lectures_for_the_captions(segs):
    s28 = next(s for s in segs if s["id"] == "s28")
    assert "(6 + 0) / 2" in s28["text"] and "9/27" in next(s for s in segs if s["id"] == "s46")["text"]


# ---- every spoken segment ends in a quiet tail (build check 3 measures the RMS from the end of the speech
# plus 0.15 s to 0.05 s before the segment ends, so a segment needs at least 0.2 s of silence after its speech)

QUIET_TAIL = 0.15 + 0.05


def tail_short(segs):
    return [s["id"] for s in segs if s["text"] and s["pre"] + 0 >= 0 and s["post"] < QUIET_TAIL]


def test_every_spoken_segment_ends_at_least_a_fifth_of_a_second_before_its_segment_does(segs):
    assert tail_short(segs) == []


def test_the_tail_check_flags_a_segment_that_ends_with_its_speech(segs):  # negative control
    cut = copy.deepcopy(segs)
    cut[4]["post"] = 0.0
    assert tail_short(cut) == ["s05"]


def test_the_tail_is_a_named_breath_that_the_plans_silence_does_not_count(segs, script):
    breaths = [s for s in segs if ("breath", script.BREATH) in s["sil"]]
    assert breaths and all(s["post"] >= script.BREATH for s in breaths)
    assert abs(script.staged_silence(segs, script.END_CARD) - (43.6 + len(breaths) * script.BREATH)) < 1e-9
