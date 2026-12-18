"""The captions rejoin to the narration, and the narration is the lecture's story (LLS-97)."""
import json
import re

import pytest

from lls_video import checks


@pytest.fixture
def vtt(ep):
    return ep.captions.read_text()


def test_the_tracked_captions_rejoin_to_the_story(script, vtt):
    n = checks.check_captions(vtt, script.segments(), script.story(), script.UNTOLD, getattr(script, "UNTOLD_LEAD", None), getattr(script, "UNTOLD_INSIDE", None))
    assert n > 100, n


def test_the_story_comes_from_the_repo_lecture(script, ep, panels):
    story = script.story()
    assert len(story) == panels
    lecture = json.loads((ep.lecture_dir / "lecture.json").read_text())["story"]
    assert story == [p["text"] for sec in script.SECTIONS for p in lecture[sec]]
    last = getattr(script, "T1_DROPPED", None) or script.T1_LAST   # a known sentence, the lecture's last: dropped, or voiced
    assert story[panels - 1].endswith(last)


def test_an_added_word_fails(script, vtt):  # negative control
    bad = vtt.rstrip("\n") + "\n\n999\n00:00:00.000 --> 00:00:01.000\nextra\n"
    with pytest.raises(AssertionError):
        checks.check_captions(bad, script.segments(), script.story(), script.UNTOLD, getattr(script, "UNTOLD_LEAD", None), getattr(script, "UNTOLD_INSIDE", None))


def test_a_changed_word_fails(script, vtt):  # negative control
    first = vtt.split("\n\n")[1].split("\n", 2)[2].split()[0]
    bad = vtt.replace(first, first + "x", 1)
    assert bad != vtt
    with pytest.raises(AssertionError):
        checks.check_captions(bad, script.segments(), script.story(), script.UNTOLD, getattr(script, "UNTOLD_LEAD", None), getattr(script, "UNTOLD_INSIDE", None))


def test_a_story_that_differs_from_the_lecture_fails(script, vtt):  # negative control
    story = script.story()
    story[2] = story[2] + " extra"
    with pytest.raises(AssertionError):
        checks.check_captions(vtt, script.segments(), story, script.UNTOLD, getattr(script, "UNTOLD_LEAD", None), getattr(script, "UNTOLD_INSIDE", None))


TS = re.compile(r"^(\d\d):(\d\d):(\d\d)\.(\d\d\d) --> (\d\d):(\d\d):(\d\d)\.(\d\d\d)$")


def seconds(h, m, s, ms):
    assert int(m) <= 59 and int(s) <= 59, f"minutes or seconds out of range: {h}:{m}:{s}.{ms}"
    return int(h) * 3600 + int(m) * 60 + int(s) + int(ms) / 1000


def parse_cues(vtt):
    """(start, end) of every cue; a timestamp a WebVTT parser would refuse fails here."""
    out = []
    for line in vtt.splitlines():
        if "-->" in line:
            m = TS.match(line)
            assert m, f"not a WebVTT timing line: {line!r}"
            out.append((seconds(*m.groups()[:4]), seconds(*m.groups()[4:])))
    return out


def test_every_timestamp_of_the_tracked_captions_parses(vtt):
    cues = parse_cues(vtt)
    assert len(cues) > 100
    for s, e in cues:
        assert s < e, (s, e)
    starts = [s for s, _ in cues]
    assert starts == sorted(starts), "cues go backwards"


def test_stamp_never_writes_sixty():
    from lls_video import build
    assert build.stamp(119.99967) == "00:02:00.000"
    assert build.stamp(59.9996) == "00:01:00.000"
    assert build.stamp(3661.5) == "01:01:01.500"
    assert build.stamp(419.075) == "00:06:59.075"


def test_the_parser_refuses_sixty_seconds():  # negative control
    bad = "WEBVTT\n\n1\n00:06:59.075 --> 00:06:60.000\nx\n"
    with pytest.raises(AssertionError):
        parse_cues(bad)


# ---- words the video leaves out at the START of a panel (Sequences P17's opening question, LLS-124)

def synthetic():
    segs = [{"text": "Hello there.", "panel": 1}, {"text": "Next line.", "panel": 1}]
    vtt = "WEBVTT\n\n1\n00:00:00.000 --> 00:00:01.000\nHello there.\n\n2\n00:00:01.000 --> 00:00:02.000\nNext line.\n"
    return vtt, segs


def test_a_panel_may_leave_out_its_opening_words():
    vtt, segs = synthetic()
    assert checks.check_captions(vtt, segs, ["Why now? Hello there. Next line."], None, {1: "Why now?"}) == 2


def test_a_missing_opening_fails_unless_it_is_declared():  # negative control
    vtt, segs = synthetic()
    with pytest.raises(AssertionError):
        checks.check_captions(vtt, segs, ["Why now? Hello there. Next line."])
    with pytest.raises(AssertionError):
        checks.check_captions(vtt, segs, ["Why now? Hello there. Next line."], None, {1: "Other words."})


# ---- words the video leaves out from INSIDE a panel, and the capital a cut lead leaves behind (Softmax P17, LLS-136)

STORY = ["Next: the wheel stops. How surprised should you be? Episode 7."]


def inside():
    segs = [{"text": "The wheel stops.", "panel": 1}, {"text": "Episode 7.", "panel": 1}]
    vtt = "WEBVTT\n\n1\n00:00:00.000 --> 00:00:01.000\nThe wheel stops.\n\n2\n00:00:01.000 --> 00:00:02.000\nEpisode 7.\n"
    return vtt, segs


def test_a_panel_may_leave_out_words_from_its_inside():
    vtt, segs = inside()
    assert checks.check_captions(vtt, segs, STORY, None, {1: "Next:"}, {1: ["How surprised should you be?"]}) == 2


def test_words_missing_from_inside_fail_unless_they_are_declared():  # negative control
    vtt, segs = inside()
    with pytest.raises(AssertionError):
        checks.check_captions(vtt, segs, STORY, None, {1: "Next:"})
    with pytest.raises(AssertionError):
        checks.check_captions(vtt, segs, STORY, None, {1: "Next:"}, {1: ["Other words."]})
    with pytest.raises(AssertionError):                       # declared words that are not in the panel exactly once
        checks.check_captions(vtt, segs, [STORY[0] + " How surprised should you be? Again."], None, {1: "Next:"}, {1: ["How surprised should you be?"]})


def test_declared_inside_words_must_occur_in_the_panel_exactly_once():
    twice = "A start. How now? A middle. How now? An end."
    assert not checks.told_in_full("A start. A middle. An end.", twice, inside=["How now?"])     # both gone: which one was declared is not known
    assert checks.told_in_full("A start. A middle.", "A start. How now? A middle.", inside=["How now?"])   # control: once is fine


def test_only_a_cut_lead_lets_the_first_letter_change_case():
    assert checks.told_in_full("The wheel stops.", "Next: the wheel stops.", lead="Next:")
    assert not checks.told_in_full("The wheel stops.", "the wheel stops.")              # control: no lead cut, so the capital is a change
    assert not checks.told_in_full("The Wheel stops.", "Next: the wheel stops.", lead="Next:")   # control: only the first letter
    assert not checks.told_in_full("The wheel stops.", "Next: a wheel stops.", lead="Next:")
