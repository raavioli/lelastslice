"""The script of the Rounding video: every row of flow-plan.md (in this folder) "Sequence", in order.

Narration: the story panels P1 to P23 come word for word from lecture.json
/story (read only), P23 included to its last sentence, so UNTOLD is empty;
N1 to N4, E1, B1 and R1 to R3 are the plan's "New spoken text". Silence: the
plan's pace table, 36 rows, 52.3 s. `pre` is a silent hold before the
narration, `post` the silence after it, and `holds` splice silence inside the
narration after a word (word, occurrence, seconds). `sil` names what each
silence is, so the plan's kinds can be asserted one by one.
"""
from lls_video.defaults import END_CARD, POSTER_T, SECTIONS, SPEED, staged_silence, story_panels  # noqa: F401  (SPEED, END_CARD, POSTER_T, SECTIONS: build and tts read them from here; assign to override)
from lls_video.paths import Episode

EPISODE = Episode("math-101", "rounding").lecture_dir   # the lecture is read from the repo
DURATION_RANGE = (620, 700)   # the plan said 650 to 730; the default speed measured 657.07 s (re-voiced 2026-12-12), so the range is set round the measurement; end card included
LESSON = "Rounding: fixed significant bits, so most values round"   # course.json, episode "rounding"

N1 = "Tonight's question: what happens to a number the scale has no place for?"
N2 = "You will learn three things: where a format keeps its numbers, how rounding picks one, and why a small step can vanish."
N3 = "By the end you will see what an AI model saves by keeping its numbers in 16 bits, and what that can cost."
N4 = "The Space Saver wants everything smaller; you, the new cook, check what gets lost."
E1 = ("In episode 2 a conversion chart was a matrix: a recipe card went under the flavour chart, "
      "and three scores came out, sweet, salty and fresh.")
B1 = "Every cell of a chart is a number, and the scale must hold each one."
R1 = "A format keeps a fixed number of significant bits, so its numbers sit on clicks that spread out as they grow."
R2 = "Rounding goes to the nearest click, and a tie goes to the even one."
R3 = "A small step added to a big number can vanish."
UNTOLD = {}   # panel number -> the words the video leaves out at its end: none, P23 is voiced whole
T1_LAST = "Count the steps instead."   # the lecture's last sentence, voiced

# the plan's silence table: kind -> (count, seconds)
PLAN_SILENCE = {"title": (1, 5.0), "join": (15, 12.0), "meet": (2, 4.0), "part": (1, 1.5), "hold": (14, 25.3),
                "recap": (3, 4.5), "door": (0, 0.0)}


def story():
    panels = story_panels(EPISODE, SECTIONS)
    assert len(panels) == 23, len(panels)
    return panels


def segments():
    """[{id, panel, text, pre, post, holds, sil}] in sequence order; segment 1 has no text."""
    p = story()
    assert p[22].endswith(" " + T1_LAST)
    J = 0.8

    def S(sid, panel, text, pre=0.0, post=0.0, holds=(), sil=()):
        return dict(id=sid, panel=panel, text=text, pre=pre, post=post, holds=list(holds), sil=list(sil))
    join, h15, h20 = [("join", J)], [("hold", 1.5)], [("hold", 2.0)]
    segs = [
        S("s01", 0, "", 5.0, 0, sil=[("title", 5.0)]),
        S("s02", 0, N1, 0, J, sil=join),
        S("s03", 0, E1, 0, J, sil=join),
        S("s04", 0, f"{N2} {N3}", 0, J, sil=join),
        S("s05", 0, N4, 4.0, 1.5, sil=[("meet", 2.0), ("meet", 2.0), ("part", 1.5)]),
        S("s06", 1, p[0], 0, J, sil=join),
        S("s07", 2, p[1], 0, J, sil=join),
        S("s08", 0, B1, 0, J, sil=join),
        S("s09", 3, p[2], 0, J, sil=join),
        S("s10", 4, p[3], 0, 1.5, sil=h15),
        S("s11", 5, p[4], 0, 2.0, sil=h20),
        S("s12", 6, p[5], 0, J, sil=join),
        S("s13", 7, p[6], 0, J, sil=join),
        S("s14", 8, p[7], 0, 1.5, sil=h15),
        S("s15", 9, p[8], 0, J, sil=join),
        S("s16", 10, p[9], 2.0, J, sil=[("hold", 2.0), ("join", J)]),
        S("s17", 11, p[10], 0, 1.5, sil=h15),
        S("s18", 12, p[11], 0, 2.0, sil=h20),
        S("s19", 13, p[12], 0, J, sil=join),
        S("s20", 14, p[13], 0, 1.5, sil=h15),
        S("s21", 15, p[14], 0, J, sil=join),
        S("s22", 16, p[15], 0, J, sil=join),
        S("s23", 17, p[16], 0, 2.0, sil=h20),
        S("s24", 18, p[17], 0, 1.5, sil=h15),
        S("s25", 19, p[18], 0, 2.0, sil=h20),
        S("s26", 20, p[19], 0, 1.5, sil=h15),
        S("s27", 21, p[20], 0, J, sil=join),
        S("s28", 22, p[21], 0, 2.3, sil=[("hold", 2.3)]),
        S("s29", 0, " ".join([R1, R2, R3]), 0, 1.5, holds=[("grow", 1, 1.5), ("one", 1, 1.5)],
          sil=[("recap", 1.5)] * 3),
        S("s30", 23, p[22], 2.0, 2.0 + END_CARD, sil=[("hold", 2.0), ("hold", 2.0)]),
    ]
    assert len(segs) == 30
    for s in segs:      # every second of silence a segment carries is named
        have = s["pre"] + s["post"] + sum(h[2] for h in s["holds"]) - (END_CARD if s["id"] == "s30" else 0)
        assert abs(have - sum(x[1] for x in s["sil"])) < 1e-6, s["id"]
    for kind, (n, sec) in PLAN_SILENCE.items():
        got = [x[1] for s in segs for x in s["sil"] if x[0] == kind]
        assert len(got) == n and abs(sum(got) - sec) < 1e-6, (kind, len(got), sum(got))
    assert sum(n for n, _ in PLAN_SILENCE.values()) == 36
    assert abs(staged_silence(segs, END_CARD) - 52.3) < 1e-6
    return segs


if __name__ == "__main__":
    for s in segments():
        print(s["id"], s["panel"], s["pre"], s["post"], s["holds"], "|", s["text"])
    print("words", sum(len(s["text"].split()) for s in segments()))
