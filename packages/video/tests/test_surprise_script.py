"""The Surprise script is the plan's narration, word for word, with the plan's silence (LLS-141).

The plan is episodes/math-101/surprise/flow-plan.md. Its scene tables give every beat's narration; its
"New spoken text" gives N1 to N3 and R1 to R3; its "Pace" tables give the beats and the silence. These
tests read the plan itself, so the script cannot drift from it unseen. Each check has a control that
proves it can fail.
"""
import copy
import json
import re

import pytest

from lls_video import checks, episode, paths

EP = paths.Episode("math-101", "surprise")
PLAN = (EP.code_dir / "flow-plan.md").read_text()
SCENES = 65
TOTAL_PANEL_WORDS = 1399   # the 17 panels, counted by splitting on spaces
SPOKEN_TOTAL = 1540        # every panel word, none untold, plus N1 to N3 and R1 to R3
DURATION = (680, 766)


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
        if len(cells) < 7 or not cells[0].isdigit():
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


def test_the_plan_gives_sixty_five_scenes_and_six_new_texts():
    assert sorted(plan_rows()) == list(range(1, SCENES + 1))
    assert sorted(plan_new_text()) == ["N1", "N2", "N3", "R1", "R2", "R3"]


def test_one_segment_for_each_scene_in_the_plans_order(segs):
    assert [s["id"] for s in segs] == [f"s{n:02d}" for n in range(1, SCENES + 1)]


def test_every_beats_narration_is_the_plans_word_for_word(segs):
    assert beat_problems(plan_rows(), segs) == []


def test_the_beat_check_flags_a_changed_word(segs):  # negative control
    altered = copy.deepcopy(segs)
    altered[18]["text"] = altered[18]["text"].replace("0.41", "0.42")
    assert beat_problems(plan_rows(), altered) == [19]


def test_the_beats_are_the_plans_counts(script):
    line = re.sub(r"\s+", " ", PLAN.split("Beats per panel, in words:")[1].split("| Silence")[0])
    want = {int(p): tuple(int(x) for x in nums.split(", ")) for p, nums in re.findall(r"P(\d+) ((?:\d+)(?:, \d+)*)", line)}
    assert sorted(want) == list(range(1, 18))
    assert script.BEATS == want
    for n, cuts in script.beats().items():
        assert tuple(len(c.split()) for c in cuts) == want[n], n
        assert all(len(c.split()) <= 35 for c in cuts)


def test_the_panels_are_told_whole(segs, script):
    lecture = json.loads((EP.lecture_dir / "lecture.json").read_text())["story"]
    story = [p["text"] for sec in script.SECTIONS for p in lecture[sec]]
    assert script.UNTOLD == {}
    assert script.UNTOLD_LEAD == {}
    assert script.UNTOLD_INSIDE == {}
    told = {}
    for s in segs:
        if s["panel"]:
            told[s["panel"]] = (told.get(s["panel"], "") + " " + s["text"]).strip()
    for n in range(1, 18):
        assert told[n] == story[n - 1], n
    total = sum(len(p.split()) for p in story)
    assert sum(len(t.split()) for t in told.values()) == total
    assert total == TOTAL_PANEL_WORDS


def test_the_spoken_total_is_the_recomputed_word_count(segs):
    assert sum(len(s["text"].split()) for s in segs) == SPOKEN_TOTAL
    assert SPOKEN_TOTAL != 1373                                           # control: the old total no longer holds


def test_the_new_spoken_text_and_the_lesson_line(script):
    new = plan_new_text()
    assert (script.N1, script.N2, script.N3) == (new["N1"], new["N2"], new["N3"])
    assert (script.R1, script.R2, script.R3) == (new["R1"], new["R2"], new["R3"])
    course = json.loads((EP.lecture_dir.parent.parent / "course.json").read_text())
    lesson = next(ep["lesson"] for season in course["seasons"] for ep in season["episodes"] if ep["slug"] == "surprise")
    assert script.LESSON == lesson
    assert script.DURATION_RANGE == DURATION


# ---- the silence

WANT = {"title": (1, 5.0), "join": (12, 7.2), "meet": (5, 7.5), "hold": (9, 13.5), "recap": (3, 3.0)}


def kinds(segs):
    out = {}
    for s in segs:
        for kind, sec in s["sil"]:
            if kind != "breath":
                out.setdefault(kind, []).append(sec)
    return out


def silence_ok(segs, end_card):
    k = kinds(segs)
    counts = all(len(k.get(kind, [])) == n and abs(sum(k.get(kind, [])) - sec) < 1e-6 for kind, (n, sec) in WANT.items())
    named = all(abs(s["pre"] + s["post"] + sum(h[2] for h in s["holds"]) - (end_card if s["id"] == "s65" else 0) - sum(x[1] for x in s["sil"])) < 1e-6 for s in segs)
    return counts and named


def test_the_silence_is_the_plans_thirty_rows_and_36_point_2_seconds(segs, script):
    assert silence_ok(segs, script.END_CARD)
    assert sum(len(v) for v in kinds(segs).values()) == 30
    assert abs(script.staged_silence(segs, script.END_CARD) - 36.2 - sum(x[1] for s in segs for x in s["sil"] if x[0] == "breath")) < 1e-9


def test_the_silence_check_flags_a_dropped_join_and_an_unnamed_second(segs, script):  # negative control
    fewer = copy.deepcopy(segs)
    fewer[1]["sil"] = []
    fewer[1]["post"] = 0.0
    assert not silence_ok(fewer, script.END_CARD)
    unnamed = copy.deepcopy(segs)
    unnamed[7]["post"] += 0.5
    assert not silence_ok(unnamed, script.END_CARD)


def test_the_joins_and_holds_sit_in_the_scenes_the_plan_names(segs):
    joined = sorted(int(s["id"][1:]) for s in segs for kind, _ in s["sil"] if kind == "join")
    held = sorted(int(s["id"][1:]) for s in segs for kind, _ in s["sil"] if kind == "hold")
    assert joined == [2, 3, 4, 7, 15, 17, 21, 24, 32, 39, 50, 57]
    assert held == [11, 28, 35, 43, 46, 54, 61, 65, 65]
    by = {s["id"]: s for s in segs}
    assert by["s61"]["post"] == 2.0 and by["s65"]["pre"] == 1.0 and by["s65"]["post"] == 1.5 + 3.0
    assert [by[f"s{n:02d}"]["post"] for n in (62, 63, 64)] == [1.0, 1.0, 1.0]


def test_the_meets_sit_where_the_plan_says(segs):
    by = {s["id"]: s for s in segs}
    assert by["s05"]["holds"] == [("Friday", 1, 1.5), ("Taker", 1, 1.5)]
    assert by["s07"]["holds"] == [("cookies", 1, 1.5)]
    assert by["s13"]["holds"] == [("rings", 1, 1.5)]
    assert by["s16"]["pre"] == 1.5 and ("meet", 1.5) in by["s16"]["sil"]


def test_every_hold_follows_a_word_that_is_spoken(segs, script):
    for s in segs:
        words = [script.norm_word(w) for w in s["text"].split()]
        for word, n, sec in s["holds"]:
            assert words.count(script.norm_word(word)) >= n and sec > 0, (s["id"], word, n)
    assert [script.norm_word(w) for w in segs[4]["text"].split()].count("zebra") == 0


# ---- the spoken forms the plan records

def test_a_decimal_is_said_digit_by_digit_with_its_closing_zero(script):
    assert script.spoken("salad about 0.090.") == "salad about zero point zero nine zero."
    assert script.spoken("about 2.30 equal sides") == "about two point three zero equal sides"
    assert script.spoken("0.05 on page one") == "zero point zero five on page one"
    assert script.spoken("the first mark") == "the first mark"


def test_three_decimals_in_a_row_take_a_comma_pause(script):
    said = script.spoken("cookie about 0.665, dip about 0.245, salad about 0.090.")
    assert "zero point six six five," in said and "zero point two four five," in said
    assert script.spoken("cookie and dip") == "cookie and dip"


def test_the_fraction_the_years_the_letters_and_the_tied_scores(script):
    assert script.spoken("A chance of 1/8: 3 bits.") == "A chance of one eighth: 3 bits."
    assert script.spoken("Shannon, in 1948.") == "Shannon, in nineteen forty eight."
    assert script.spoken("IBM, 1977.") == "I B M, nineteen seventy seven."
    assert script.spoken("vocabulary of 250 words") == "vocabulary of two hundred and fifty words"
    assert "K L" in script.spoken("That is the KL divergence.")
    assert script.spoken("shrinks by e, about 2.718") == "shrinks by E, about two point seven one eight"
    assert script.spoken("multiplies it by e.") == "multiplies it by e."
    assert script.spoken("scored them 2, 1 and 0.") == "scored them two, one, and zero."
    assert script.spoken("a certain answer, 0 bits.") == "a certain answer, zero bits."
    assert script.spoken("marks at 1/2, 1/4, 1/16 and 1/32") == "marks at one half, one quarter, one sixteenth and one thirty second"
    assert script.spoken("a ratio 1/3") == "a ratio 1/3"                  # control: an unlisted fraction is left as written
    assert script.spoken("about 1.32 and 4.32, 0.83, 0.41, 1.41, 2.41") == "about one point three two and four point three two, zero point eight three, zero point four one, one point four one, two point four one"
    assert script.spoken("gives 0 natural units.") == "gives zero natural units."
    assert "minus it," in script.spoken("minus it is the surprise of what it heard.")
    

def test_the_edits_map_each_spoken_run_onto_its_written_text(script):
    text = "Cookie 0.665, dip 0.245 and 0.090."
    said, edits = script.spoken_edits(text)
    for s0, s1, t0, t1 in edits:
        assert said[s0:s1] and (text[t0:t1] or said[s0:s1] == ",")
    assert script.spoken_edits("no numbers here")[1] == []


def test_every_segment_has_a_spoken_form_without_a_decimal(segs, script):
    for s in segs:
        assert not re.search(r"\d\.\d", script.spoken(s["text"])), s["id"]
    assert re.search(r"\d\.\d", segs[7]["text"])


def test_the_season_close_and_panel_six_opening_are_the_rulings():
    """Founder ruling 2026-12-22 (M8): the close names no episode 8 and no slope; M7: panel 6 opens Surprises add."""
    lec = json.loads((EP.lecture_dir / "lecture.json").read_text())
    close = "That closes season 1. The season test is next."
    assert lec["story"]["next"][0]["text"] == close and "figure" not in lec["story"]["next"][0]
    assert lec["notes"]["next"]["text"] == close
    assert lec["story"]["theTrick"][3]["text"].startswith("Surprises add. Take episode 5's meal")
    for name in ("lecture.json", "deck.json", "handout.json"):
        text = (EP.lecture_dir / name).read_text().lower()
        assert "episode 8" not in text and "slope" not in text and "next-nudge-one-score" not in text, name
    for name in ("script.py", "scenes.py"):
        text = (EP.code_dir / name).read_text().lower()
        assert "episode 8" not in text and "slope" not in text, name
