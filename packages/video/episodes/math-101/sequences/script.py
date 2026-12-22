"""The script of the Sequences video: every row of flow-plan.md (in this folder) "Sequence", in order.

Narration: the 17 story panels come word for word from lecture.json /story (read only), cut into the
plan's 50 beats at sentence ends (once at a semicolon, in P16); a beat is one scene and one segment, so
no sentence is cut in the voice. N1 to N3 and R1 to R3 are the plan's "New spoken text". Panel 17 opens
with the question "Next: who sets a tile's size?", which the closing scene does not ask, so its first
six words are left out of the front of the panel (UNTOLD_LEAD; UNTOLD, which drops words from the end,
stays empty). Silence: the plan's pace table, 30 rows, 43.6 s, plus a 0.25 s breath after each beat that would otherwise end with its segment. `pre` is a silent hold before the
narration, `post` the silence after it, and `holds` splice silence inside the narration after a word
(word, occurrence, seconds). `sil` names what each silence is, so the plan's kinds can be asserted one
by one.

Spoken forms: the plan's "What a video cannot show or say as written" gives words a voice cannot read as
printed (a working in brackets, seven fractions, a product that runs together). `spoken(text)` is the
text the voice should say; `text` stays the written words, for the captions and the lecture check.
lls_video/tts.py gives the voice `spoken_edits(text)[0]` only, and maps the timed words back onto `text`,
so the captions rejoin to the lecture. UNTOLD_LEAD is read by lls_video/checks.py and the builder.
"""
import re

from lls_video.defaults import END_CARD, POSTER_T, SECTIONS, SPEED, staged_silence, story_panels  # noqa: F401  (SPEED, END_CARD, POSTER_T, SECTIONS: build and tts read them from here; assign to override)
from lls_video.paths import Episode

EPISODE = Episode("math-101", "sequences").lecture_dir   # the lecture is read from the repo
DURATION_RANGE = (600, 693)   # the plan's target range 600 to 690 s, before the end card; the end card (3 s) is included here
LESSON = "Sequences: multiply each chance given what came before"   # the title card's lesson line (plan, scene 1)

N1 = "Tonight's question: how likely is a whole order, when each item depends on the ones before it?"
N2 = ("You will learn three things: what given means, why the chances along a sequence are multiplied, "
      "and when the plain product of last episode is still right.")
N3 = "It matters because a language model does this job: a chance for each next token, given all the tokens before."
R1 = "Given means throw away the rest, then take a share of what is left."
R2 = ("The chance of a sequence is the first chance, times each next chance given everything before it, "
      "as long as what came before can happen at all.")
R3 = "Never add the tiles, and a longer meal is never likelier than its beginning."
UNTOLD = {}   # panel number -> the words the video leaves out at its end: none
UNTOLD_LEAD = {17: "Next: who sets a tile's size?"}   # panel number -> the words the video leaves out at its start
T1_LAST = "A dial flattens or sharpens that one row."   # the lecture's last sentence, voiced

# the plan's "Beats per panel, in words": each panel is cut after this many words, at a sentence end
BEATS = {1: (27, 23, 32), 2: (12, 33, 23), 3: (26, 23, 12), 4: (26, 22, 21), 5: (29, 23, 32), 6: (15, 33, 19),
         7: (17, 27, 28), 8: (25, 30, 33, 14), 9: (28, 18, 30), 10: (16, 32, 28, 10), 11: (33, 34, 35), 12: (31, 22),
         13: (21, 24, 15), 14: (34, 31, 31), 15: (24, 24, 16), 16: (21, 30, 8, 30), 17: (22, 23)}

# the plan's silence table: kind -> (count, seconds)
PLAN_SILENCE = {"title": (1, 5.0), "join": (12, 9.6), "meet": (5, 9.5), "hold": (9, 15.0), "recap": (3, 4.5)}

# A beat cut from the middle of a panel would end exactly where the next begins. The build's speech check needs a
# quiet tail after every narration (0.15 s to 0.05 s before the segment ends), so such a beat takes a breath: 0.25 s
# of silence after it, named "breath". The plan's 30 silences are unchanged; staged_silence counts the breaths too.
BREATH = 0.25

# the spoken forms of "What a video cannot show or say as written"
FRACTIONS = {"9/27": "nine out of twenty seven", "16/27": "sixteen out of twenty seven",
             "2/27": "two out of twenty seven", "4/5": "four fifths"}
WORKING = ("(6 + 0) / 2", "six plus nothing, all divided by two")


def norm_word(w):
    """A word as tts.py and the engine match it: lower case, no punctuation round it."""
    return w.lower().strip(":;,.?!\"")


_SPOKEN = re.compile(r"(?P<working>\(6 \+ 0\) / 2)|(?P<fraction>\d+/\d+)|(?P<comma>(?<=\d)(?= times(?! in\b)))")


def spoken_edits(text):
    """(what the voice says, the edits): each edit is (s0, s1, t0, t1), the spoken text[s0:s1] standing for the written text[t0:t1]."""
    out, edits, pos, n = [], [], 0, 0
    for m in _SPOKEN.finditer(text):
        out.append(text[pos:m.start()])
        n += m.start() - pos
        rep = WORKING[1] if m.group("working") else FRACTIONS[m.group(0)] if m.group("fraction") else ","
        edits.append((n, n + len(rep), m.start(), m.end()))
        out.append(rep)
        n += len(rep)
        pos = m.end()
    out.append(text[pos:])
    return "".join(out), edits


def spoken(text):
    """What the voice says for a beat: the working and the fractions in words, a comma before each times of a number."""
    return spoken_edits(text)[0]


def story():
    panels = story_panels(EPISODE, SECTIONS)
    assert len(panels) == 17, len(panels)
    return panels


def beats():
    """panel number -> its beats, the panel's text cut at the plan's word counts (the lead the tease leaves out first removed)."""
    out = {}
    for n, text in enumerate(story(), 1):
        lead = UNTOLD_LEAD.get(n, "")
        if lead:
            assert text.startswith(lead + " "), n
            text = text[len(lead) + 1:]
        words, i, cuts = text.split(" "), 0, []
        for size in BEATS[n]:
            cuts.append(" ".join(words[i:i + size]))
            i += size
        assert i == len(words), (n, i, len(words))        # the plan's counts use up the panel exactly
        assert all(c[-1] in ".?;:\"" for c in cuts), (n, cuts)
        out[n] = cuts
    return out


def segments():
    """[{id, panel, text, pre, post, holds, sil}] in scene order, s01 to s59; s01 has no text."""
    b = beats()
    J = 0.8

    def S(panel, text, pre=0.0, post=0.0, holds=(), sil=()):
        return dict(panel=panel, text=text, pre=pre, post=post, holds=list(holds), sil=list(sil))
    join, h15, h20 = [("join", J)], [("hold", 1.5)], [("hold", 2.0)]
    segs = [
        S(0, "", 5.0, 0, sil=[("title", 5.0)]),
        S(0, N1, 0, J, sil=join), S(0, N2, 0, J, sil=join), S(0, N3, 0, J, sil=join),
        # P1: the customers are met after "bread?"; the join closes the panel
        S(1, b[1][0]), S(1, b[1][1], 2.0, 0, sil=[("meet", 2.0)]), S(1, b[1][2], 0, J, sil=join),
        # P2: the Shift Manager and the line cook are met after "before it."
        S(2, b[2][0]), S(2, b[2][1]), S(2, b[2][2], 3.5, J, sil=[("meet", 2.0), ("meet", 1.5), ("join", J)]),
        # P3: the analyst is met after "Start with what a chance is."
        S(3, b[3][0], 0, 0, holds=[("is", 1, 2.0)], sil=[("meet", 2.0)]), S(3, b[3][1]), S(3, b[3][2], 0, J, sil=join),
        # P4
        S(4, b[4][0]), S(4, b[4][1]), S(4, b[4][2], 0, 1.5, sil=h15),
        # P5
        S(5, b[5][0]), S(5, b[5][1]), S(5, b[5][2], 0, J, sil=join),
        # P6
        S(6, b[6][0]), S(6, b[6][1]), S(6, b[6][2], 0, 2.0, sil=h20),
        # P7
        S(7, b[7][0]), S(7, b[7][1]), S(7, b[7][2], 0, 1.5, sil=h15),
        # P8
        S(8, b[8][0]), S(8, b[8][1]), S(8, b[8][2]), S(8, b[8][3], 0, J, sil=join),
        # P9
        S(9, b[9][0]), S(9, b[9][1]), S(9, b[9][2], 0, J, sil=join),
        # P10: the Head Chef is met after "3."
        S(10, b[10][0]), S(10, b[10][1]), S(10, b[10][2], 2.0, 0, sil=[("meet", 2.0)]), S(10, b[10][3], 0, J, sil=join),
        # P11
        S(11, b[11][0]), S(11, b[11][1]), S(11, b[11][2], 0, 1.5, sil=h15),
        # P12
        S(12, b[12][0]), S(12, b[12][1], 0, 1.5, sil=h15),
        # P13
        S(13, b[13][0]), S(13, b[13][1]), S(13, b[13][2], 0, J, sil=join),
        # P14
        S(14, b[14][0]), S(14, b[14][1]), S(14, b[14][2], 0, 1.5, sil=h15),
        # P15
        S(15, b[15][0]), S(15, b[15][1]), S(15, b[15][2], 0, J, sil=join),
        # P16
        S(16, b[16][0]), S(16, b[16][1]), S(16, b[16][2]), S(16, b[16][3], 0, 2.0, sil=h20),
        # the recap, under the silent label REMEMBER; each line holds 1.5 s
        S(0, R1, 0, 1.5, sil=[("recap", 1.5)]), S(0, R2, 0, 1.5, sil=[("recap", 1.5)]), S(0, R3, 0, 1.5, sil=[("recap", 1.5)]),
        # the tease: 1.5 s on the label before the voice, 2.0 s and the end card after it
        S(17, b[17][0], 1.5, 0, sil=h15), S(17, b[17][1], 0, 2.0 + END_CARD, sil=h20),
    ]
    for s in segs:
        if s["text"] and s["post"] < 0.2:
            s["post"] += BREATH
            s["sil"].append(("breath", BREATH))
    for i, s in enumerate(segs, 1):
        s["id"] = f"s{i:02d}"
    assert len(segs) == 59
    assert segs[3]["text"] == N3 and segs[54]["text"] == R1 and segs[56]["text"] == R3
    assert b[17][1].endswith(T1_LAST)
    for s in segs:      # every second of silence a segment carries is named
        have = s["pre"] + s["post"] + sum(h[2] for h in s["holds"]) - (END_CARD if s["id"] == "s59" else 0)
        assert abs(have - sum(x[1] for x in s["sil"])) < 1e-6, s["id"]
    for kind, (n, sec) in PLAN_SILENCE.items():
        got = [x[1] for s in segs for x in s["sil"] if x[0] == kind]
        assert len(got) == n and abs(sum(got) - sec) < 1e-6, (kind, len(got), sum(got))
    assert sum(n for n, _ in PLAN_SILENCE.values()) == 30
    assert abs(staged_silence(segs, END_CARD) - 43.6 - BREATH * sum(1 for s in segs for x in s["sil"] if x[0] == "breath")) < 1e-6
    for s in segs:      # a hold follows a word the beat speaks
        words = [norm_word(w) for w in s["text"].split()]
        for word, k, _ in s["holds"]:
            assert words.count(word) >= k, (s["id"], word)
    return segs


if __name__ == "__main__":
    for s in segments():
        print(s["id"], s["panel"], s["pre"], s["post"], s["holds"], "|", s["text"])
    print("words", sum(len(s["text"].split()) for s in segments()))
