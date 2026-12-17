"""The captions rejoin to the narration, and the narration is the lecture's story (LLS-97)."""
import json
import re

import pytest

from lls_video import checks


@pytest.fixture
def vtt(ep):
    return ep.captions.read_text()


def test_the_tracked_captions_rejoin_to_the_story(script, vtt):
    n = checks.check_captions(vtt, script.segments(), script.story(), script.UNTOLD, getattr(script, "UNTOLD_LEAD", None))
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
        checks.check_captions(bad, script.segments(), script.story(), script.UNTOLD, getattr(script, "UNTOLD_LEAD", None))


def test_a_changed_word_fails(script, vtt):  # negative control
    first = vtt.split("\n\n")[1].split("\n", 2)[2].split()[0]
    bad = vtt.replace(first, first + "x", 1)
    assert bad != vtt
    with pytest.raises(AssertionError):
        checks.check_captions(bad, script.segments(), script.story(), script.UNTOLD, getattr(script, "UNTOLD_LEAD", None))


def test_a_story_that_differs_from_the_lecture_fails(script, vtt):  # negative control
    story = script.story()
    story[2] = story[2] + " extra"
    with pytest.raises(AssertionError):
        checks.check_captions(vtt, script.segments(), story, script.UNTOLD, getattr(script, "UNTOLD_LEAD", None))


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
