"""Checks on the captions that need no render (LLS-97, ported from the Matrices build)."""


def caption_text(vtt):
    body = vtt.split("\n\n")[1:]
    return " ".join(b.split("\n", 2)[2] for b in body if b.strip()), len([b for b in body if b.strip()])


def check_captions(vtt, segs, story, untold=None):
    """The captions rejoin to the narration; the narration told panel by panel is the lecture's story.

    untold maps a panel number to the words the video leaves out at the end of that panel
    (Matrices leaves out the last sentence of panel 20). Returns the number of cues.
    """
    untold = untold or {}
    caps, cues = caption_text(vtt)
    want = " ".join(d["text"] for d in segs if d["text"])
    assert caps.split() == want.split(), "captions do not rejoin to the narration"
    told = {}
    for d in segs:
        if d["panel"]:
            told[d["panel"]] = (told.get(d["panel"], "") + " " + d["text"]).strip()
    assert sorted(told) == list(range(1, len(story) + 1)), f"panels told: {sorted(told)}"
    for n, text in told.items():
        full = text + " " + untold[n] if n in untold else text
        assert full == story[n - 1], f"panel {n} differs from lecture.json"
    return cues
