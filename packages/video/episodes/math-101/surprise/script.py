"""The script of the Surprise video: every row of flow-plan.md (in this folder) "Sequence", in order.

Narration: the 17 story panels come word for word from lecture.json /story (read only), cut into the
plan's 58 beats at sentence ends; a beat is one scene and one segment, so no sentence is cut in the voice.
N1 to N3 and R1 to R3 are the plan's "New spoken text". Panel 17, the season close, is voiced whole, so
UNTOLD, UNTOLD_LEAD and UNTOLD_INSIDE stay empty (the beats() code still honours them). Every beat is at most 35 words.
Silence: the plan's pace table, 30 rows, 36.2 s, plus a 0.25 s breath after each beat that would otherwise
end with its segment. `pre` is a silent hold before the narration, `post` the silence after it, and `holds`
splice silence inside the narration after a word (word, occurrence, seconds). `sil` names what each silence
is, so the plan's kinds can be asserted one by one.

Spoken forms: the plan's "What a video cannot show or say as written" gives words a voice cannot read as
printed: a decimal is said digit by digit with its closing zero, the fractions 1/2, 1/4, 1/8, 1/16 and 1/32
are one half, one quarter, one eighth, one sixteenth and one thirty second, 1948 and 1977 are years, 250 is
two hundred and fifty, IBM and KL are letters, the letter e is said as its name with a short pause after it,
"2, 1 and 0" must not run together, and "0 bits" is "zero bits". `spoken(text)` is the text the voice should
say; `text` stays the written words, for the captions and the lecture check. lls_video/tts.py gives the voice
`spoken_edits(text)[0]` only, and maps the timed words back onto `text`. UNTOLD_LEAD and UNTOLD_INSIDE are
read by lls_video/checks.py and the builder.
"""
import re

from lls_video.defaults import END_CARD, POSTER_T, SECTIONS, SPEED, staged_silence, story_panels  # noqa: F401
from lls_video.paths import Episode

EPISODE = Episode("math-101", "surprise").lecture_dir
DURATION_RANGE = (680, 766)      # measured 735.63 s with the end card, 2026-12-22
LESSON = "Surprise and entropy: the log of one over a chance"

N1 = "Tonight's question: a caller asks for a side salad, the thinnest wedge on the wheel. How surprised should you be?"
N2 = ("You will learn to turn a chance into a reading on the gauge, to find entropy, the surprise to expect, each surprise "
      "weighted by how often it comes, and to undo a surprise into perplexity.")
N3 = "It matters because a language model's loss at each step is this surprise, of the word that came."
R1 = "A chance becomes a reading on the gauge: the thinner the wedge, the more bits. That reading is the surprise."
R2 = ("Entropy is the surprise to expect. When the agent scores with another row, the surprise to expect is cross entropy, "
      "and the extra surprise is the KL divergence.")
R3 = "Perplexity undoes the surprise into a count of equal wedges, in the unit that measured it: bits or natural units."
UNTOLD = {}
UNTOLD_LEAD = {}
UNTOLD_INSIDE = {}
T1_LAST = "The season test is next."

BEATS = {1: (24, 16, 22), 2: (27, 25, 17, 28), 3: (33, 28, 22, 29), 4: (29, 15), 5: (35, 32, 19, 22),
         6: (34, 35, 33), 7: (26, 27, 31, 28), 8: (20, 20, 31, 14), 9: (24, 28, 26), 10: (20, 18, 24, 33),
         11: (33, 32, 30, 29), 12: (20, 27, 9), 13: (15, 25, 31, 18), 14: (19, 23, 33, 21), 15: (13, 16, 15),
         16: (4, 32, 31, 19), 17: (9,)}

PLAN_SILENCE = {"title": (1, 5.0), "join": (12, 7.2), "meet": (5, 7.5), "hold": (9, 13.5), "recap": (3, 3.0)}
BREATH = 0.25

DIGITS = "zero one two three four five six seven eight nine".split()
WHOLE = {"0": "zero", "1": "one", "2": "two", "4": "four", "7": "seven"}
FRAC = {"1/2": "one half", "1/4": "one quarter", "1/8": "one eighth", "1/16": "one sixteenth", "1/32": "one thirty second"}
YEAR = {"1948": "nineteen forty eight", "1977": "nineteen seventy seven"}


def norm_word(w):
    """A word as tts.py and the engine match it: lower case, no punctuation round it."""
    return w.lower().strip(":;,.?!\"")


_SPOKEN = re.compile(
    r"(?P<tied>2, 1 and 0)|(?P<frac>1/32|1/16|1/8|1/4|1/2)|(?P<year>\b(?:1948|1977)\b)|(?P<big>\b250\b)|(?P<ibm>\bIBM\b)|(?P<kl>\bKL\b)"
    r"|(?P<dec>\b\d+\.\d+)|(?P<zbits>\b0(?= bits))|(?P<znat>\b0(?= natural))"
    r"|(?P<e>\b[eE]\b(?!['.]))|(?P<minus>minus it)"
)


def _say(m):
    """The spoken pieces of one match: (spoken text, start, end in the written text)."""
    a = m.start()
    if m.group("tied"):
        return [("two", a, a + 1), ("one", a + 3, a + 4), (",", a + 4, a + 4), ("zero", a + 9, a + 10)]
    if m.group("frac"):
        return [(FRAC[m.group("frac")], a, m.end())]
    if m.group("year"):
        return [(YEAR[m.group("year")], a, m.end())]
    if m.group("big"):
        return [("two hundred and fifty", a, m.end())]
    if m.group("ibm"):
        return [("I B M", a, m.end())]
    if m.group("kl"):
        return [("K L", a, m.end())]
    if m.group("dec"):
        whole, places = m.group("dec").split(".")
        return [(" ".join([WHOLE[whole], "point", *(DIGITS[int(d)] for d in places)]), a, m.end())]
    if m.group("zbits") or m.group("znat"):
        return [("zero", a, m.end())]
    if m.group("e"):
        return [("E" if m.string[m.end():m.end() + 1] in (",", ":", ";", "?", "!") else "E,", a, m.end())]
    if m.group("minus"):
        return [("minus it,", a, m.end())]
    return [(m.group(0), a, m.end())]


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
    """What the voice says for a beat."""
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
            text = text[0].upper() + text[1:]
        words, i, cuts = text.split(" "), 0, []
        for size in BEATS[n]:
            cuts.append(" ".join(words[i:i + size]))
            i += size
        assert i == len(words), (n, i, len(words))
        assert all(c[-1] in ".?;:\"" for c in cuts), (n, cuts)
        out[n] = cuts
    return out


def segments():
    """[{id, panel, text, pre, post, holds, sil}] in scene order, s01 to s65; s01 has no text."""
    b = beats()
    J = 0.6

    def S(panel, text, pre=0.0, post=0.0, holds=(), sil=()):
        return dict(panel=panel, text=text, pre=pre, post=post, holds=list(holds), sil=list(sil))
    join, h15, h20, rec, meet = [("join", J)], [("hold", 1.5)], [("hold", 2.0)], [("recap", 1.0)], [("meet", 1.5)]
    segs = [
        S(0, "", 5.0, 0, sil=[("title", 5.0)]),
        S(0, N1, 0, J, sil=join), S(0, N2, 0, J, sil=join), S(0, N3, 0, J, sil=join),
        S(1, b[1][0], holds=[("Friday", 1, 1.5), ("Taker", 1, 1.5)], sil=[("meet", 1.5), ("meet", 1.5)]),
        S(1, b[1][1]), S(1, b[1][2], 0, J, holds=[("cookies", 1, 1.5)], sil=[("meet", 1.5), ("join", J)]),
        S(2, b[2][0]), S(2, b[2][1]), S(2, b[2][2]), S(2, b[2][3], 0, 1.5, sil=h15),
        S(3, b[3][0]), S(3, b[3][1], holds=[("rings", 1, 1.5)], sil=meet), S(3, b[3][2]), S(3, b[3][3], 0, J, sil=join),
        S(4, b[4][0], 1.5, 0, sil=meet), S(4, b[4][1], 0, J, sil=join),
        S(5, b[5][0]), S(5, b[5][1]), S(5, b[5][2]), S(5, b[5][3], 0, J, sil=join),
        S(6, b[6][0]), S(6, b[6][1]), S(6, b[6][2], 0, J, sil=join),
        S(7, b[7][0]), S(7, b[7][1]), S(7, b[7][2]), S(7, b[7][3], 0, 1.5, sil=h15),
        S(8, b[8][0]), S(8, b[8][1]), S(8, b[8][2]), S(8, b[8][3], 0, J, sil=join),
        S(9, b[9][0]), S(9, b[9][1]), S(9, b[9][2], 0, 1.5, sil=h15),
        S(10, b[10][0]), S(10, b[10][1]), S(10, b[10][2]), S(10, b[10][3], 0, J, sil=join),
        S(11, b[11][0]), S(11, b[11][1]), S(11, b[11][2]), S(11, b[11][3], 0, 1.5, sil=h15),
        S(12, b[12][0]), S(12, b[12][1]), S(12, b[12][2], 0, 1.5, sil=h15),
        S(13, b[13][0]), S(13, b[13][1]), S(13, b[13][2]), S(13, b[13][3], 0, J, sil=join),
        S(14, b[14][0]), S(14, b[14][1]), S(14, b[14][2]), S(14, b[14][3], 0, 1.5, sil=h15),
        S(15, b[15][0]), S(15, b[15][1]), S(15, b[15][2], 0, J, sil=join),
        S(16, b[16][0]), S(16, b[16][1]), S(16, b[16][2]), S(16, b[16][3], 0, 2.0, sil=h20),
        S(0, R1, 0, 1.0, sil=rec), S(0, R2, 0, 1.0, sil=rec), S(0, R3, 0, 1.0, sil=rec),
        S(17, b[17][0], 1.0, 1.5 + END_CARD, sil=[("hold", 1.0), ("hold", 1.5)]),
    ]
    for s in segs:
        if s["text"] and s["post"] < 0.2:
            s["post"] += BREATH
            s["sil"].append(("breath", BREATH))
    for i, s in enumerate(segs, 1):
        s["id"] = f"s{i:02d}"
    assert len(segs) == 65
    assert segs[3]["text"] == N3 and segs[61]["text"] == R1 and segs[63]["text"] == R3
    for s in segs:
        have = s["pre"] + s["post"] + sum(h[2] for h in s["holds"]) - (END_CARD if s["id"] == "s65" else 0)
        assert abs(have - sum(x[1] for x in s["sil"])) < 1e-6, s["id"]
    for kind, (n, sec) in PLAN_SILENCE.items():
        got = [x[1] for s in segs for x in s["sil"] if x[0] == kind]
        assert len(got) == n and abs(sum(got) - sec) < 1e-6, (kind, len(got), sum(got))
    assert sum(n for n, _ in PLAN_SILENCE.values()) == 30
    assert abs(staged_silence(segs, END_CARD) - 36.2 - BREATH * sum(1 for s in segs for x in s["sil"] if x[0] == "breath")) < 1e-6
    for s in segs:
        words = [norm_word(w) for w in s["text"].split()]
        for word, k, _ in s["holds"]:
            assert words.count(norm_word(word)) >= k, (s["id"], word)
    return segs


if __name__ == "__main__":
    for s in segments():
        print(s["id"], s["panel"], s["pre"], s["post"], s["holds"], "|", s["text"])
    print("words", sum(len(s["text"].split()) for s in segments()))
