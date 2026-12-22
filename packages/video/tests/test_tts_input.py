"""The voice is given the spoken form; the captions keep the written words (LLS-124).

flow-plan.md "What a video cannot show or say as written" lists forms a voice cannot read as printed:
the P8 working "(6 + 0) / 2", seven slash fractions in P14 and a comma before each "times" of a number.
script.py's spoken_edits() says how; lls_video/tts.py sends only the spoken form to the speech model and
maps the timed words it gets back onto the written text, so captions.vtt rejoins to the lecture. The model
is replaced by a fake that records its input, so these tests need no speech group. Each rule has a control.
"""
import numpy as np
import pytest

from lls_video import episode, paths, tts
from episodes import EPISODES

CHANGED = ['s21', 's27', 's28', 's45', 's46', 's47']        # the beats with a product, the working or a fraction; s34's "2 times in 3" is a count
SEQ = paths.Episode("math-101", "sequences")


class FakePipe:
    """Stands in for kokoro's KPipeline: records the text it is given and times one token per word and mark."""

    def __init__(self):
        self.heard = []

    def __call__(self, text, voice=None, speed=1.0):
        self.heard.append(text)
        toks, t = [], 0.0
        for w in text.split():
            tail = ""
            while w and w[-1] in ",.;:?!":
                tail = w[-1] + tail
                w = w[:-1]
            toks.append(type("T", (), dict(text=w, whitespace="" if tail else " ", start_ts=t, end_ts=t + 0.3)))
            t += 0.35
            for i, ch in enumerate(tail):
                last = i == len(tail) - 1
                toks.append(type("T", (), dict(text=ch, whitespace=" " if last else "", start_ts=None, end_ts=None)))
        yield type("R", (), dict(audio=np.zeros(int(0.35 * 24000 * len(toks))), tokens=toks))


@pytest.fixture(scope="module")
def script():
    return episode.load_script(SEQ)


def seg(script, sid):
    return next(s for s in script.segments() if s["id"] == sid)


def voiced(script, sid):
    pipe = FakePipe()
    sg = seg(script, sid)
    _, words, _, _ = tts.voice_segment(pipe, sg, script, 1.0)
    return pipe.heard, words, sg


def written(words):
    return "".join(w["w"] + w["ws"] for w in words).strip()


def test_a_segment_holding_nine_over_twenty_seven_is_sent_as_nine_out_of_twenty_seven(script):
    heard, words, sg = voiced(script, "s46")
    assert "9/27" in sg["text"]
    assert len(heard) == 1 and "nine out of twenty seven" in heard[0] and "9/27" not in heard[0]
    assert "/" not in heard[0] and "sixteen out of twenty seven" in heard[0] and "two out of twenty seven" in heard[0]


def test_its_caption_still_reads_nine_over_twenty_seven(script):
    _, words, sg = voiced(script, "s46")
    assert written(words) == sg["text"]
    assert "9/27" in [w["w"] for w in words]
    nine = next(w for w in words if w["w"] == "9/27")
    assert nine["s"] is not None and nine["e"] > nine["s"]          # one token, timed from the first spoken word to the last


def test_the_p8_working_is_voiced_in_words_and_captioned_as_written(script):
    heard, words, sg = voiced(script, "s28")
    assert "six plus nothing, all divided by two" in heard[0] and "(6 + 0) / 2" not in heard[0]
    assert written(words) == sg["text"] and "(6 + 0) / 2" in written(words)


def test_the_comma_before_times_is_voiced_and_never_captioned(script):
    heard, words, sg = voiced(script, "s21")
    assert "0.5, times 0.4" in heard[0]
    assert written(words) == sg["text"] and "0.5, times" not in written(words)


def test_the_eight_forms_are_all_voiced_in_words(script):
    heard = []
    for s in script.segments():
        if s["text"]:
            pipe = FakePipe()
            tts.voice_segment(pipe, s, script, 1.0)
            heard += pipe.heard
    said = " ".join(heard)
    for form in ("(6 + 0) / 2", "9/27", "16/27", "2/27", "4/5"):
        assert form not in said, form
    assert "/" not in said
    for form in ("six plus nothing, all divided by two", "nine out of twenty seven", "sixteen out of twenty seven",
                 "two out of twenty seven", "four fifths"):
        assert form in said, form


def test_the_check_can_fail_when_the_written_form_is_sent_to_the_voice(script):  # negative control
    class Plain:                    # a script with no spoken form: the model is given the written text
        pass
    pipe = FakePipe()
    sg = seg(script, "s46")
    tts.voice_segment(pipe, sg, Plain, 1.0)
    assert "9/27" in pipe.heard[0] and "nine out of twenty seven" not in pipe.heard[0]


SPOKEN_FORMS = {"sequences", "softmax", "surprise"}      # the episodes whose script gives the voice a spoken form


@pytest.mark.parametrize("name", sorted(set(EPISODES) - SPOKEN_FORMS))
def test_the_other_episodes_send_exactly_their_written_text(name):
    sc = episode.load_script(paths.Episode("math-101", name))
    for s in sc.segments():
        if s["text"]:
            pipe = FakePipe()
            _, words, _, _ = tts.voice_segment(pipe, s, sc, 1.0)
            assert pipe.heard == [s["text"]], (name, s["id"])
            assert written(words) == s["text"], (name, s["id"])


def test_the_other_episodes_check_can_fail():  # negative control: the sequences script does change its text
    sc = episode.load_script(SEQ)
    changed = [s["id"] for s in sc.segments() if s["text"] and tts.tts_input(sc, s["text"])[0] != s["text"]]
    assert changed == CHANGED, changed


def test_the_spoken_edits_say_where_each_form_sits(script):
    said, edits = script.spoken_edits("A is 9/27 times 9/27.")
    assert said == "A is nine out of twenty seven, times nine out of twenty seven."
    for s0, s1, t0, t1 in edits:
        assert said[s0:s1] in ("nine out of twenty seven", ",")
    assert [("A is 9/27 times 9/27."[t0:t1]) for _, _, t0, t1 in edits] == ["9/27", "", "9/27"]


def test_a_partly_spoken_form_is_refused_not_guessed():  # negative control: a token that straddles an edit
    said, text, edits = "nine out of twenty seven x", "9/27 x", [(0, 24, 0, 4)]
    ok = [{"w": "nine out of twenty seven", "ws": " ", "s": 0.0, "e": 1.0}, {"w": "x", "ws": "", "s": 1.0, "e": 2.0}]
    assert [w["w"] for w in tts.written_words(ok, said, text, edits)] == ["9/27", "x"]
    bad = [{"w": "nine out of", "ws": " ", "s": 0.0, "e": 1.0}, {"w": "twenty seven x", "ws": "", "s": 1.0, "e": 2.0}]
    with pytest.raises(AssertionError):
        tts.written_words(bad, said, text, edits)


def test_a_count_of_times_is_not_a_product(script):
    said = script.spoken("\"am\" follows \"I\" 2 times in 3.")
    assert said == "\"am\" follows \"I\" 2 times in 3."
    assert script.spoken("0.5 times nothing") == "0.5, times nothing"          # control: a product of a number still gets its comma


# ---- Softmax (LLS-136): decimals, the year, the tied cards and the letter e are spoken forms; the words stay the written ones

def test_softmax_gives_the_voice_its_spoken_forms_and_keeps_the_written_words():
    sc = episode.load_script(paths.Episode("math-101", "softmax"))
    changed = 0
    for s in sc.segments():
        if not s["text"]:
            continue
        pipe = FakePipe()
        _, words, _, _ = tts.voice_segment(pipe, s, sc, 1.0)
        assert pipe.heard == [sc.spoken(s["text"])], s["id"]
        assert written(words) == s["text"], s["id"]
        changed += pipe.heard != [s["text"]]
    assert changed >= 20, changed                    # control: the spoken text does differ from the written, so the mapping was exercised


def test_each_tied_card_keeps_its_own_timed_word():
    sc = episode.load_script(paths.Episode("math-101", "softmax"))
    sg = next(s for s in sc.segments() if s["id"] == "s43")
    _, words, _, _ = tts.voice_segment(FakePipe(), sg, sc, 1.0)
    timed = [w["w"] for w in words if w["s"] is not None]
    assert timed.count("2") == 2 and timed.count("0") == 2 and "2, 2 and 0" not in timed
