"""The script of the Softmax video: every row of flow-plan.md (in this folder) "Sequence", in order.

Narration: the 17 story panels come word for word from lecture.json /story (read only), cut into the
plan's beats at sentence ends; a beat is one scene and one segment, so no sentence is cut in the voice.
N1 to N3 and R1 to R3 are the plan's "New spoken text". Panel 17 opens "Next:" and asks "How surprised
should you be?" in its middle; the closing scene says neither, so "Next:" is left out of the panel's front
(UNTOLD_LEAD), the question out of its inside (UNTOLD_INSIDE), and the word after "Next:" takes the capital
of a sentence start, as the plan's row 59 writes it. UNTOLD, which drops words from the end, stays empty.
Silence: the plan's pace table, 30 rows, 43.6 s, plus a 0.25 s breath after each beat that would otherwise
end with its segment. `pre` is a silent hold before the narration, `post` the silence after it, and `holds`
splice silence inside the narration after a word (word, occurrence, seconds). `sil` names what each silence
is, so the plan's kinds can be asserted one by one.

Spoken forms: the plan's "What a video cannot show or say as written" gives words a voice cannot read as
printed: a decimal is said digit by digit with its closing zero, three decimals in a row take a comma pause,
1989 is a year, "2, 2 and 0" must not run together, and the letter e is said as its name with a short pause
after it. `spoken(text)` is the text the voice should say; `text` stays the written words, for the captions
and the lecture check. lls_video/tts.py gives the voice `spoken_edits(text)[0]` only, and maps the timed
words back onto `text`. UNTOLD_LEAD and UNTOLD_INSIDE are read by lls_video/checks.py and the builder.
"""
import re

from lls_video.defaults import END_CARD, POSTER_T, SECTIONS, SPEED, staged_silence, story_panels  # noqa: F401  (SPEED, END_CARD, POSTER_T, SECTIONS: build and tts read them from here; assign to override)
from lls_video.paths import Episode

EPISODE = Episode("math-101", "softmax").lecture_dir   # the lecture is read from the repo
DURATION_RANGE = (600, 720)   # widened: the build measured 712.17 s
LESSON = "Softmax and temperature: scores become shares of one row"   # the title card's lesson line (plan, scene 1)

N1 = "Tonight's question: a model scores every item with any number at all. How do scores become shares that fill one row?"
N2 = "You will learn how scores become strips of rim, why only the gaps count, and how the temperature dial flattens or sharpens the wheel."
N3 = ("It matters because a language model turns scores into chances for each next token this way, "
      "and the temperature setting on an AI tool is this temperature dial.")
R1 = "Softmax is two moves: e to each score makes a strip of rim, then spokes from the seams make the wedges."
R2 = "Adding the same number to every score changes no share. Only the gaps count."
R3 = "The temperature dial divides every score first: above 1 the wheel is flatter, below 1 it is sharper, and the order never changes."
UNTOLD = {}   # panel number -> the words the video leaves out at its end: none
UNTOLD_LEAD = {17: "Next:"}   # panel number -> the words the video leaves out at its start
UNTOLD_INSIDE = {17: ["How surprised should you be?"]}   # panel number -> the runs of words the video leaves out from inside it
T1_LAST = "about 0.41 natural units."   # the end of the lecture's last sentence, voiced

# the plan's "Beats per panel, in words": each panel is cut after this many words, at a sentence end
BEATS = {1: (32, 30, 21), 2: (34, 20, 32), 3: (22, 32, 15), 4: (17, 25, 23), 5: (33, 30, 23, 18),
         6: (29, 24, 21, 28), 7: (17, 29, 15, 27), 8: (29, 33, 34), 9: (24, 16, 29), 10: (21, 25, 29),
         11: (34, 33, 16), 12: (27, 22, 28), 13: (34, 15), 14: (31, 23, 22), 15: (23, 33, 19, 22),
         16: (34, 25, 21), 17: (13, 30, 24)}

# the plan's silence table: kind -> (count, seconds)
PLAN_SILENCE = {"title": (1, 5.0), "join": (12, 9.6), "meet": (5, 10.0), "hold": (9, 14.5), "recap": (3, 4.5)}

# A beat cut from the middle of a panel would end exactly where the next begins. The build's speech check needs a
# quiet tail after every narration (0.15 s to 0.05 s before the segment ends), so such a beat takes a breath: 0.25 s
# of silence after it, named "breath". The plan's 30 silences are unchanged; staged_silence counts the breaths too.
BREATH = 0.25

# the spoken forms of "What a video cannot show or say as written"
DIGITS = "zero one two three four five six seven eight nine".split()
WHOLE = {"0": "zero", "1": "one", "2": "two", "3": "three", "7": "seven", "10": "ten", "11": "eleven",
         "27": "twenty seven", "73": "seventy three", "111": "one hundred eleven"}        # the whole parts of the episode's decimals
YEAR = ("1989", "nineteen eighty nine")


def norm_word(w):
    """A word as tts.py and the engine match it: lower case, no punctuation round it."""
    return w.lower().strip(":;,.?!\"")


_SPOKEN = re.compile(r"(?P<tied>2, 2 and 0)|(?P<year>\b1989\b)|(?P<dec>\b\d+\.\d+)|(?P<comma>(?<=\d)(?= and \d+\.\d))"
                     r"|(?P<e>\b[eE]\b(?!['.]))")      # "e." at a sentence end is left as written: the voice reads it as one token and names the letter


def _say(m):
    """The spoken pieces of one match: (spoken text, start, end in the written text); a piece with start == end is a mark the page lacks."""
    a = m.start()
    if m.group("tied"):                               # each card keeps its own token, so each can be cued: "two, two, and zero"
        return [("two", a, a + 1), ("two", a + 3, a + 4), (",", a + 4, a + 4), ("zero", a + 9, a + 10)]
    if m.group("year"):
        return [(YEAR[1], a, m.end())]
    if m.group("dec"):
        whole, places = m.group("dec").split(".")
        return [(" ".join([WHOLE[whole], "point", *(DIGITS[int(d)] for d in places)]), a, m.end())]
    if m.group("e"):                                  # the letter's name; a pause after it unless a mark already gives one
        return [("E" if m.string[m.end():m.end() + 1] in (",", ":", ";", "?", "!") else "E,", a, m.end())]
    return [(",", a, a)]


def spoken_edits(text):
    """(what the voice says, the edits): each edit is (s0, s1, t0, t1), the spoken text[s0:s1] standing for the written text[t0:t1]."""
    out, edits, pos, n = [], [], 0, 0
    for m in _SPOKEN.finditer(text):
        for rep, t0, t1 in _say(m):
            out.append(text[pos:t0])
            n += t0 - pos
            edits.append((n, n + len(rep), t0, t1))
            out.append(rep)
            n += len(rep)
            pos = t1
    out.append(text[pos:])
    return "".join(out), edits


def spoken(text):
    """What the voice says for a beat: decimals digit by digit, the year, the tied cards, the letter e, the comma pauses."""
    return spoken_edits(text)[0]


def story():
    panels = story_panels(EPISODE, SECTIONS)
    assert len(panels) == 17, len(panels)
    return panels


def beats():
    """panel number -> its beats, the panel's text cut at the plan's word counts (the words the tease leaves out first removed)."""
    out = {}
    for n, text in enumerate(story(), 1):
        for cut in UNTOLD_INSIDE.get(n, ()):
            assert text.count(" " + cut + " ") == 1, (n, cut)
            text = text.replace(" " + cut + " ", " ")
        lead = UNTOLD_LEAD.get(n, "")
        if lead:
            assert text.startswith(lead + " "), n
            text = text[len(lead) + 1:]
            text = text[0].upper() + text[1:]          # the cut makes a new sentence start
        words, i, cuts = text.split(" "), 0, []
        for size in BEATS[n]:
            cuts.append(" ".join(words[i:i + size]))
            i += size
        assert i == len(words), (n, i, len(words))        # the plan's counts use up the panel exactly
        assert all(c[-1] in ".?;:\"" for c in cuts), (n, cuts)
        out[n] = cuts
    return out


def segments():
    """[{id, panel, text, pre, post, holds, sil}] in scene order, s01 to s61; s01 has no text."""
    b = beats()
    J = 0.8

    def S(panel, text, pre=0.0, post=0.0, holds=(), sil=()):
        return dict(panel=panel, text=text, pre=pre, post=post, holds=list(holds), sil=list(sil))
    join, h15, h20, meet = [("join", J)], [("hold", 1.5)], [("hold", 2.0)], [("meet", 2.0)]
    segs = [
        S(0, "", 5.0, 0, sil=[("title", 5.0)]),
        S(0, N1, 0, J, sil=join), S(0, N2, 0, J, sil=join), S(0, N3, 0, J, sil=join),
        # P1: the customer is met after "card."; the join closes the panel
        S(1, b[1][0], holds=[("card", 1, 2.0)], sil=meet), S(1, b[1][1]), S(1, b[1][2], 0, J, sil=join),
        # P2: the Head Chef is met after "shares?", the Shift Manager after "0." (before the next beat)
        S(2, b[2][0], holds=[("shares", 1, 2.0)], sil=meet), S(2, b[2][1], 2.0, 0, sil=meet), S(2, b[2][2], 0, J, sil=join),
        # P3
        S(3, b[3][0]), S(3, b[3][1]), S(3, b[3][2], 0, J, sil=join),
        # P4
        S(4, b[4][0]), S(4, b[4][1]), S(4, b[4][2], 0, J, sil=join),
        # P5
        S(5, b[5][0]), S(5, b[5][1]), S(5, b[5][2]), S(5, b[5][3], 0, 1.5, sil=h15),
        # P6
        S(6, b[6][0]), S(6, b[6][1]), S(6, b[6][2]), S(6, b[6][3], 0, J, sil=join),
        # P7
        S(7, b[7][0]), S(7, b[7][1]), S(7, b[7][2]), S(7, b[7][3], 0, J, sil=join),
        # P8
        S(8, b[8][0]), S(8, b[8][1]), S(8, b[8][2], 0, 1.5, sil=h15),
        # P9: the menu developer is met before the first word
        S(9, b[9][0], 2.0, 0, sil=meet), S(9, b[9][1]), S(9, b[9][2], 0, J, sil=join),
        # P10: the analyst is met before the first word
        S(10, b[10][0], 2.0, 0, sil=meet), S(10, b[10][1]), S(10, b[10][2], 0, 1.5, sil=h15),
        # P11
        S(11, b[11][0]), S(11, b[11][1]), S(11, b[11][2], 0, J, sil=join),
        # P12
        S(12, b[12][0]), S(12, b[12][1]), S(12, b[12][2], 0, 1.5, sil=h15),
        # P13
        S(13, b[13][0]), S(13, b[13][1], 0, 1.5, sil=h15),
        # P14
        S(14, b[14][0]), S(14, b[14][1]), S(14, b[14][2], 0, 1.5, sil=h15),
        # P15
        S(15, b[15][0]), S(15, b[15][1]), S(15, b[15][2]), S(15, b[15][3], 0, J, sil=join),
        # P16
        S(16, b[16][0]), S(16, b[16][1]), S(16, b[16][2], 0, 2.0, sil=h20),
        # the recap, under the silent label REMEMBER; each line holds 1.5 s
        S(0, R1, 0, 1.5, sil=[("recap", 1.5)]), S(0, R2, 0, 1.5, sil=[("recap", 1.5)]), S(0, R3, 0, 1.5, sil=[("recap", 1.5)]),
        # the tease: 1.5 s on the label before the voice, 2.0 s and the end card after it
        S(17, b[17][0], 1.5, 0, sil=h15), S(17, b[17][1]), S(17, b[17][2], 0, 2.0 + END_CARD, sil=h20),
    ]
    for s in segs:
        if s["text"] and s["post"] < 0.2:
            s["post"] += BREATH
            s["sil"].append(("breath", BREATH))
    for i, s in enumerate(segs, 1):
        s["id"] = f"s{i:02d}"
    assert len(segs) == 61
    assert segs[3]["text"] == N3 and segs[55]["text"] == R1 and segs[57]["text"] == R3
    assert b[17][2].endswith(T1_LAST)
    for s in segs:      # every second of silence a segment carries is named
        have = s["pre"] + s["post"] + sum(h[2] for h in s["holds"]) - (END_CARD if s["id"] == "s61" else 0)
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
