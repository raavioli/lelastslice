"""The settings every episode shares; an episode's script.py overrides one by assigning its own (LLS-97).

POSTER_T is when the poster frame is drawn.
SPEED is the Kokoro speaking speed, END_CARD the seconds of end card the plans
leave untimed. SECTIONS is the order of the lecture's story sections. The
lecture schema fixes the sections, but JSON key order is no contract, so the
order is stated here, not read from lecture.json.
"""
import json

SPEED = 0.85
END_CARD = 3.0
POSTER_T = 3.0     # seconds into the first segment: the title card is fully shown
SECTIONS = ["coldOpen", "theTrick", "whatThisReallyIs", "formulaBesideCode", "theCatch", "next"]


def staged_silence(segs, end_card):
    """Seconds of planned silence: every pre, post and inner hold, less the end card."""
    return sum(s["pre"] + s["post"] + sum(h[2] for h in s["holds"]) for s in segs) - end_card


def story_panels(lecture_dir, sections):
    """The text of every story panel, in section order, from the lecture in the repo."""
    story = json.loads((lecture_dir / "lecture.json").read_text())["story"]
    return [p["text"] for sec in sections for p in story[sec]]
