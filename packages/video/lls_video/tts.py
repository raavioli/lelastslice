"""Narrate an episode video with Kokoro (voice af_heart) and keep word timings.

Segments and their text come from the episode's script.py. For every narrated
segment writes packages/video/build/<course>/<episode>/audio/<id>.wav (24 kHz
mono) and <id>.json: the text, the audio length, and one entry per
spoken token with its start and end time in seconds. The renderer cues
every visual beat on those times.

Spoken forms: a script may define spoken_edits(text), which returns the text as a voice should say it
and where it differs from the written text (the working "(6 + 0) / 2", fractions such as 9/27, a comma
before "times"). Only the spoken form goes to Kokoro; the timed words that come back are mapped onto the
written text (a spoken run becomes one token, "9/27"; a comma the page does not have is dropped), so
the captions and the cues keep the written words. A script without spoken_edits is voiced as written.

Holds: script.py names the word a silent hold follows; silence is spliced
in inside the pause after that word, and every later word time is shifted
by the same amount, so cues and captions stay true.

Needs the speech dependency group (Kokoro, torch, about 1 GB). From the repo root:
  PYTORCH_ENABLE_MPS_FALLBACK=1 uv run --project packages/video --group speech \\
    python -m lls_video.tts COURSE EPISODE [--speed X] [segment ...]
Speed defaults to the episode script's SPEED. Segments named after the episode
narrate only those again.
"""
import argparse
import json
import sys
import time

import numpy as np

from lls_video import episode, paths

SR = 24000
VOICE = "af_heart"
PUNCT = set('.,:;?!"')


def norm(w):
    return w.lower().strip(":;,.?!\"")


def tts_input(script, text):
    """(what the voice is given, the edits from the written text to it); the written text when the script has no spoken form."""
    edits = getattr(script, "spoken_edits", None)
    return edits(text) if edits else (text, [])


def written_words(words, said, text, edits):
    """Map the timed words of the spoken text back onto the written text.

    edits are (s0, s1, t0, t1): said[s0:s1] stands for text[t0:t1]. The tokens a spoken run was
    made of become one token carrying the written text and the run's first start and last end; a
    token that holds only an inserted mark (t0 == t1) is dropped, its space handed to the token before.
    A token that straddles the edge of a spoken run is an error, never a guess.
    """
    if not edits:
        return words
    keep = [i for i, ch in enumerate(said) if not ch.isspace()]
    rank = {i: n for n, i in enumerate(keep)}                 # position in said -> position without spaces
    flat = "".join(said[i] for i in keep)
    assert "".join(w["w"] for w in words).replace(" ", "") == flat, "the voice's tokens do not spell the spoken text"
    spans = [(rank[s0], rank[s0] + len(said[s0:s1].replace(" ", "")), t0, t1) for s0, s1, t0, t1 in edits]
    out, pos, run = [], 0, None
    for w in words:
        a = pos
        pos += len(w["w"].replace(" ", ""))
        hit = next((e for e in spans if a < e[1] and pos > e[0]), None)
        if hit is None:
            out.append(dict(w))
            continue
        e0, e1, t0, t1 = hit
        inside = a >= e0 and pos <= e1
        if t0 == t1:                                           # an inserted mark: the page has none
            assert inside or w["w"].endswith(said_chars(flat, e0, e1)), (w["w"], hit)
            if inside:
                if out:
                    out[-1]["ws"] = w["ws"] or out[-1]["ws"]
                continue
            out.append({**w, "w": w["w"][:-(e1 - e0)]})
            continue
        assert inside, f"token {w['w']!r} straddles a spoken form"
        if run is None or run[0] is not hit:
            run = [hit, dict(w, w=text[t0:t1])]
            out.append(run[1])
        else:
            run[1]["ws"] = w["ws"]
        starts = [x for x in (run[1]["s"], w["s"]) if x is not None]
        ends = [x for x in (run[1]["e"], w["e"]) if x is not None]
        run[1]["s"], run[1]["e"] = (min(starts) if starts else None), (max(ends) if ends else None)
    return out


def said_chars(flat, a, b):
    return flat[a:b]


def voice_segment(pipe, sg, script, speed):
    """Narrate one segment: (audio, timed words of the written text, seconds before holds, what the voice said)."""
    said, edits = tts_input(script, sg["text"])
    audio, words, offset = [], [], 0.0
    for r in pipe(said, voice=VOICE, speed=speed):
        a = r.audio.numpy() if hasattr(r.audio, "numpy") else np.asarray(r.audio)
        for t in r.tokens or []:
            s, e = getattr(t, "start_ts", None), getattr(t, "end_ts", None)
            words.append({
                "w": t.text,
                "ws": t.whitespace,
                "s": None if s is None else round(offset + float(s), 3),
                "e": None if e is None else round(offset + float(e), 3),
            })
        audio.append(a)
        offset += len(a) / SR
    audio = np.concatenate(audio)
    raw = len(audio) / SR
    heard = "".join(w["w"] + w["ws"] for w in words).strip()
    words = written_words(words, said, sg["text"], edits)
    for word, k, extra in sg["holds"]:
        audio = hold(audio, words, word, k, extra)
    return audio, words, raw, heard


def hold(audio, words, word, n, sec):
    """Splice sec of silence into the pause after the n-th saying of word."""
    k, idx = 0, None
    for i, w in enumerate(words):
        if norm(w["w"]) == word.lower():
            k += 1
            if k == n:
                idx = i
                break
    assert idx is not None, f"hold word {word!r} #{n} not spoken"
    nxt = words[idx + 1] if idx + 1 < len(words) else None
    if nxt and nxt["w"] in PUNCT and nxt["s"] is not None:
        cut = (nxt["s"] + nxt["e"]) / 2
    else:
        cut = words[idx]["e"]
    at = int(cut * SR)
    audio = np.concatenate([audio[:at], np.zeros(int(sec * SR), dtype=audio.dtype), audio[at:]])
    for w in words:
        if w["s"] is not None and w["s"] >= cut:
            w["s"] = round(w["s"] + sec, 3)
        if w["e"] is not None and w["e"] > cut:
            w["e"] = round(w["e"] + sec, 3)
    return audio


def main(argv):
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("course")
    ap.add_argument("episode")
    ap.add_argument("--speed", type=float, default=None)
    ap.add_argument("segments", nargs="*")
    args = ap.parse_args(argv)
    ep = paths.Episode(args.course, args.episode)
    script = episode.load_script(ep)
    SPEED = args.speed if args.speed is not None else script.SPEED
    OUT = ep.build_dir / "audio"
    OUT.mkdir(parents=True, exist_ok=True)
    segs = [s for s in script.segments() if s["text"]]
    only = set(args.segments)      # optional: narrate only these segments again, e.g. `... matrices s15 s20`
    assert only <= {s["id"] for s in segs}, only
    todo = [s for s in segs if not only or s["id"] in only]
    from kokoro import KPipeline          # the speech group; imported here so the tests need not install it
    import soundfile as sf
    t0 = time.time()
    pipe = KPipeline(lang_code="a")
    load = time.time() - t0
    t0 = time.time()
    for sg in todo:
        sid, text = sg["id"], sg["text"]
        audio, words, raw, heard = voice_segment(pipe, sg, script, SPEED)
        want = raw + sum(h[2] for h in sg["holds"])
        assert abs(len(audio) / SR - want) < 0.01, (sid, len(audio) / SR, want)
        sf.write(OUT / f"{sid}.wav", audio, SR)
        (OUT / f"{sid}.json").write_text(json.dumps({
            "id": sid, "panel": sg["panel"], "text": text, "dur": round(len(audio) / SR, 3),
            "raw": round(raw, 3), "speed": SPEED, "spoken": heard, "words": words}, indent=1))
        print(sid, round(len(audio) / SR, 2), "s", flush=True)
    print(f"model load {load:.1f}s, tts {time.time() - t0:.1f}s")
    # Postcondition: every narrated segment has a wav, timed words and its text spoken in full.
    total = raw_total = 0.0
    for sg in segs:
        d = json.loads((OUT / f"{sg['id']}.json").read_text())
        assert d["dur"] > 1 and d["speed"] == SPEED and any(w["s"] is not None for w in d["words"]), sg["id"]
        assert d["spoken"].split() == tts_input(script, sg["text"])[0].split(), (sg["id"], d["spoken"])
        assert "".join(w["w"] + w["ws"] for w in d["words"]).split() == sg["text"].split(), (sg["id"], "the words are not the written text")
        total += d["dur"]
        raw_total += d["raw"]
    print(f"ok: {len(segs)} segments narrated at speed {SPEED}, {raw_total:.1f}s of speech, {total:.1f}s with holds")


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
