"""The script of the Matrices video: every row of flow-plan.md (in this folder) "Sequence", in order.

Narration: the story panels P1 to P20 come word for word from lecture.json
/story (read only); N1 to N4, E1, B1 to B3 and R1 to R3 are the plan's
"New spoken text"; T1 is P20 without its last sentence. Silence: the plan's
pace table, 39 rows, 58.1 s. `pre` is a silent hold before the narration,
`post` the silence after it, and `holds` splice silence inside the narration
after a word (word, occurrence, seconds). `sil` names what each silence is,
so the plan's seven kinds can be asserted one by one.
"""
from lls_video.defaults import END_CARD, POSTER_T, SECTIONS, SPEED, staged_silence, story_panels  # noqa: F401  (SPEED, END_CARD, POSTER_T, SECTIONS: build and tts read them from here; assign to override)
from lls_video.paths import Episode

EPISODE = Episode("math-101", "matrices").lecture_dir   # the lecture is read from the repo
DURATION_RANGE = (390, 460)   # the plan says about 7 minutes
LESSON = "Matrices: one list into another, and the shapes must fit"   # course.json, episode "matrices"

N1 = "Tonight's question: how does one recipe card become three scores?"
N2 = "You will learn three things: what a matrix is, how it multiplies a vector, and why the shapes must fit."
N3 = ("By the end the funghi's scores come out right, and you will see that an AI model is a long chain of layers, "
      "each one a matrix.")
N4 = "The Head Chef, a robot, sounds sure even when wrong; you, the new cook, check its work."
E1 = ("In episode 1 a recipe card was a vector, and the dot product scored one card against another: "
      "multiply line by line, then add.")
B1 = "Every recipe card has four lines: tomato, mozzarella, basil and mushroom."
B2 = "A card cannot be cut to fit the chart."
B3 = "The margherita reads 3, 4, 1, 0. Salty reads 0, 1, 0, 1. Fresh reads 1, 0, 3, 0."
R1 = "A matrix is a grid of numbers; its size names rows first, 3 by 4."
R2 = "Matrix times vector: one dot product per row."
R3 = "Columns in, rows out: the shapes must fit."
T1_DROPPED = "Which way does the needle snap?"
UNTOLD = {20: T1_DROPPED}   # panel number -> the words the video leaves out at its end

# the plan's silence table: kind -> (count, seconds)
PLAN_SILENCE = {"title": (1, 5.0), "join": (16, 12.8), "meet": (2, 4.0), "part": (1, 1.5), "hold": (12, 21.8),
                "recap": (3, 4.5), "door": (4, 8.5)}


def story():
    panels = story_panels(EPISODE, SECTIONS)
    assert len(panels) == 20, len(panels)
    return panels


def segments():
    """[{id, panel, text, pre, post, holds, sil}] in sequence order; segment 1 has no text."""
    p = story()
    assert p[19].endswith(" " + T1_DROPPED)
    t1 = p[19][: -len(T1_DROPPED) - 1]
    assert t1.endswith("cut lines.")
    J = 0.8

    def S(sid, panel, text, pre=0.0, post=0.0, holds=(), sil=()):
        return dict(id=sid, panel=panel, text=text, pre=pre, post=post, holds=list(holds), sil=list(sil))
    segs = [
        S("s01", 0, "", 5.0, 0, sil=[("title", 5.0)]),
        S("s02", 0, N1, 0, J, sil=[("join", J)]),
        S("s03", 0, E1, 0, J, sil=[("join", J)]),
        S("s04", 0, f"{N2} {N3}", 0, J, sil=[("join", J)]),
        S("s05", 0, N4, 4.0, 1.5, sil=[("meet", 2.0), ("meet", 2.0), ("part", 1.5)]),
        S("s06", 1, p[0], 2.0, J, sil=[("hold", 2.0), ("join", J)]),
        S("s07", 2, p[1], 2.0, J, sil=[("hold", 2.0), ("join", J)]),
        S("s08", 0, B1, 0, J, sil=[("join", J)]),
        S("s09", 3, p[2], 0, 1.5, sil=[("hold", 1.5)]),
        S("s10", 4, p[3], 0, J, sil=[("join", J)]),
        S("s11", 5, p[4], 0, 2.0, holds=[("menus", 1, 3.0)], sil=[("door", 3.0), ("hold", 2.0)]),
        S("s12", 0, B2, 1.5, J, sil=[("door", 1.5), ("join", J)]),
        S("s13", 6, p[5], 0, J, sil=[("join", J)]),
        S("s14", 7, p[6], 0, J, sil=[("join", J)]),
        S("s14b", 0, B3, 0, J, sil=[("join", J)]),
        S("s15", 8, p[7], 0, 1.5, sil=[("hold", 1.5)]),
        S("s16", 9, p[8], 0, 1.5, sil=[("hold", 1.5)]),
        S("s17", 10, p[9], 0, 2.5, holds=[("3", 1, 1.5)], sil=[("door", 1.5), ("door", 2.5)]),
        S("s18", 11, p[10], 0, 1.5, sil=[("hold", 1.5)]),
        S("s19", 12, p[11], 0, J, sil=[("join", J)]),
        S("s20", 13, p[12], 0, 2.0, sil=[("hold", 2.0)]),
        S("s21", 14, p[13], 0, J, sil=[("join", J)]),
        S("s22", 15, p[14], 0, 1.5, sil=[("hold", 1.5)]),
        S("s23", 16, p[15], 0, J, sil=[("join", J)]),
        S("s24", 17, p[16], 0, J, sil=[("join", J)]),
        S("s25", 18, p[17], 0, J, sil=[("join", J)]),
        S("s26", 19, p[18], 0, 2.3, sil=[("hold", 2.3)]),
        S("s27", 0, " ".join([R1, R2, R3]), 0, 1.5, holds=[("4", 1, 1.5), ("row", 1, 1.5)],
          sil=[("recap", 1.5)] * 3),
        S("s28", 20, t1, 2.0, 2.0 + END_CARD, sil=[("hold", 2.0), ("hold", 2.0)]),
    ]
    assert len(segs) == 29
    for s in segs:      # every second of silence a segment carries is named
        have = s["pre"] + s["post"] + sum(h[2] for h in s["holds"]) - (END_CARD if s["id"] == "s28" else 0)
        assert abs(have - sum(x[1] for x in s["sil"])) < 1e-6, s["id"]
    for kind, (n, sec) in PLAN_SILENCE.items():
        got = [x[1] for s in segs for x in s["sil"] if x[0] == kind]
        assert len(got) == n and abs(sum(got) - sec) < 1e-6, (kind, len(got), sum(got))
    assert abs(staged_silence(segs, END_CARD) - 58.1) < 1e-6
    return segs


if __name__ == "__main__":
    for s in segments():
        print(s["id"], s["panel"], s["pre"], s["post"], s["holds"], "|", s["text"])
    print("words", sum(len(s["text"].split()) for s in segments()))
