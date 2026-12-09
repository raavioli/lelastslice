"""The script of the Vectors video: every segment of flow-plan.md section 2, in order.

Narration: the story panels come word for word from lecture.json /story
(read only); N2 to N7, B1 to B5, R1 to R4 are the plan's "Proposed text";
T1 is panel 19 without its last sentence. Silence: the plan's pace table,
40 rows, 60.4 s; `pre` is a silent hold before the narration, `post` the
silence after it, and `holds` splice silence inside the narration after a
word (word, occurrence, seconds). `rows` names the pace table rows a
segment carries, so the total can be asserted.
"""
from lls_video.defaults import END_CARD, POSTER_T, SECTIONS, SPEED, staged_silence, story_panels  # noqa: F401  (SPEED, END_CARD, POSTER_T, SECTIONS: build and tts read them from here; assign to override)
from lls_video.paths import Episode

EPISODE = Episode("math-101", "vectors").lecture_dir   # the lecture is read from the repo
DURATION_RANGE = (360, 450)   # the plan says about 7 minutes

N2 = "Tonight's question: which other pizza is most like the margherita?"
N3 = "You will learn three things: a vector and its length, the dot product, and cosine similarity."
N4 = "By the end of the evening the menu names the right pizza, and you will see why AI compares meanings by direction."
N5 = "This is the Head Chef, a robot. It sounds just as sure when it is wrong."
N6 = "And this is you: the new cook. You check its work."
N7 = "A recipe card is one pizza written as numbers: scoops of tomato, mozzarella, basil and mushroom."
B1 = "The gap wants the other pizza most like the margherita: the funghi or the Loaded."
B2 = "The sum is right. It is the wrong test of alike. To see why, look at what a card can do."
B3 = "The Loaded's card is the longest by far. Big tomato and mozzarella lines won it."
B5 = "The table draws only a card's first two lines."
R1 = "Three things to remember."
R2 = "A vector: a list of numbers kept in a fixed order. Its length: square each line, add, take the square root."
R3 = "Used alone as likeness, the raw dot product mixes length in with direction."
R4 = "Cosine similarity divides the lengths out."
T1_DROPPED = "How many rows must the chart have?"
UNTOLD = {19: T1_DROPPED}   # panel number -> the words the video leaves out at its end


def story():
    panels = story_panels(EPISODE, SECTIONS)
    assert len(panels) == 19, len(panels)
    return panels


def segments():
    """[{id, panel, text, pre, post, holds, rows}] in sequence order; segment 1 has no text."""
    p = story()
    cut = p[11].index('"Nearly the usual."')
    p12a, p12b = p[11][:cut].strip(), p[11][cut:]
    assert f"{p12a} {p12b}" == p[11]
    assert p[18].endswith(" " + T1_DROPPED)
    t1 = p[18][: -len(T1_DROPPED) - 1]
    assert t1.endswith("add down.")
    S = lambda sid, panel, text, pre, post, holds=(), rows=(): dict(
        id=sid, panel=panel, text=text, pre=pre, post=post, holds=list(holds), rows=list(rows))
    segs = [
        S("s01", 0, "", 5.0, 0.8, rows=(1, 2)),
        S("s02", 0, N2, 0, 0.8, rows=(3,)),
        S("s03", 0, f"{N3} {N4}", 0, 0.8, rows=(4,)),
        S("s04", 0, N5, 0, 0.8, rows=(5,)),
        S("s05", 0, N6, 0, 0.8, rows=(6,)),
        S("s06", 0, N7, 0, 1.5, rows=(7,)),
        S("s07", 1, p[0], 0, 1.5, holds=[("0", 1, 2.0)], rows=(8, 9)),
        S("s08", 0, B1, 0, 0.8, rows=(10,)),
        S("s09", 2, p[1], 0, 2.0, rows=(11,)),
        S("s10", 3, p[2], 2.0, 2.0, rows=(12, 13)),
        S("s11", 4, p[3], 0, 0.8, rows=(14,)),
        S("s12", 5, p[4], 0, 2.5, rows=(15,)),
        S("s13", 0, B2, 0, 0.8, rows=(16,)),
        S("s14", 6, p[5], 0, 0.8, rows=(17,)),
        S("s15", 7, p[6], 0, 3.0, rows=(18,)),
        S("s15a", 0, B5, 0, 0.8, rows=(19,)),
        S("s16", 8, p[7], 0, 1.5, rows=(20,)),
        S("s17", 9, p[8], 0, 0.8, rows=(21,)),
        S("s18", 10, p[9], 0, 1.5, rows=(22,)),
        S("s19", 0, B3, 0, 0.8, rows=(23,)),
        S("s20", 11, p[10], 0, 0.8, rows=(24,)),
        S("s21", 12, p12a, 0, 2.0, holds=[("last", 1, 1.5)], rows=(25, 26)),
        S("s22", 12, p12b, 0, 5.0, rows=(27, 28)),
        S("s23", 13, p[12], 0, 0.8, rows=(29,)),
        S("s24", 14, p[13], 0, 1.5, rows=(30,)),
        S("s25", 15, p[14], 0, 2.5, holds=[("vector", 2, 2.0)], rows=(31, 32)),
        S("s26", 16, p[15], 0, 0.8, rows=(33,)),
        S("s27", 17, p[16], 0, 2.3, rows=(34, 35)),
        S("s28", 18, p[17], 0, 2.3, rows=(36, 37)),
        S("s29", 0, " ".join([R1, R2, R3, R4]), 0, 0.8, rows=(38,)),
        S("s30", 19, t1, 2.0, 2.0 + END_CARD, rows=(39, 40)),
    ]
    silence = staged_silence(segs, END_CARD)
    assert abs(silence - 60.4) < 1e-6, silence
    assert sorted(r for s in segs for r in s["rows"]) == list(range(1, 41))
    return segs


if __name__ == "__main__":
    for s in segments():
        print(s["id"], s["panel"], s["pre"], s["post"], s["holds"], "|", s["text"])
    print("words", sum(len(s["text"].split()) for s in segments()))
