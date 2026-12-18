"""Checks on the captions that need no render (LLS-97, ported from the Matrices build)."""


def caption_text(vtt):
    body = vtt.split("\n\n")[1:]
    return " ".join(b.split("\n", 2)[2] for b in body if b.strip()), len([b for b in body if b.strip()])


def told_in_full(told, panel, tail="", lead="", inside=()):
    """True when told is the panel's text less the words declared untold: tail at its end, lead at its start, and each
    of inside once, from between two other words. Only where a lead is cut may the first letter told differ in case
    from the lecture's, since the cut makes a new sentence start ("Next: the wheel" told as "The wheel")."""
    want = panel
    for cut in inside:
        if want.count(" " + cut + " ") != 1:
            return False
        want = want.replace(" " + cut + " ", " ")
    if tail:
        if not want.endswith(" " + tail):
            return False
        want = want[:-len(tail) - 1]
    if lead:
        if not want.startswith(lead + " "):
            return False
        want = want[len(lead) + 1:]
        return told[:1].lower() == want[:1].lower() and told[1:] == want[1:]
    return told == want


def check_captions(vtt, segs, story, untold=None, untold_lead=None, untold_inside=None):
    """The captions rejoin to the narration; the narration told panel by panel is the lecture's story.

    untold maps a panel number to the words the video leaves out at the end of that panel
    (Matrices leaves out the last sentence of panel 20); untold_lead is the same for words left out of a
    panel's start (Sequences leaves out the opening question of panel 17); untold_inside maps a panel number
    to a list of runs of words left out from inside it (Softmax leaves a question out of the middle of panel
    17). Returns the number of cues.
    """
    untold = untold or {}
    untold_lead = untold_lead or {}
    untold_inside = untold_inside or {}
    caps, cues = caption_text(vtt)
    want = " ".join(d["text"] for d in segs if d["text"])
    assert caps.split() == want.split(), "captions do not rejoin to the narration"
    told = {}
    for d in segs:
        if d["panel"]:
            told[d["panel"]] = (told.get(d["panel"], "") + " " + d["text"]).strip()
    assert sorted(told) == list(range(1, len(story) + 1)), f"panels told: {sorted(told)}"
    for n, text in told.items():
        assert told_in_full(text, story[n - 1], untold.get(n, ""), untold_lead.get(n, ""), untold_inside.get(n, ())), \
            f"panel {n} differs from lecture.json"
    return cues
