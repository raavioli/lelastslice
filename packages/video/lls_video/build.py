"""Render an episode video: frames from the episode's scenes.py, narration from build/.../audio.

  python -m lls_video.build kit    COURSE EPISODE          the kit pieces to sprites (needs node and Playwright)
  python -m lls_video.build render COURSE EPISODE          whole episode -> the MP4 and captions.vtt
  python -m lls_video.build sweep  COURSE EPISODE          every frame time of every segment must draw
  python -m lls_video.build stills COURSE EPISODE s07 ...  check frames from the renderer -> build/.../stills/
  python -m lls_video.build at     COURSE EPISODE s07 3.2  one frame at a segment time -> build/.../stills/
  python -m lls_video.build final  COURSE EPISODE          one frame per segment from the MP4 -> build/.../check/
  python -m lls_video.build check  COURSE EPISODE          every check of the spec, on the finished files
  python -m lls_video.build poster COURSE EPISODE          the poster, the title card fully shown (script POSTER_T)

Run them as `uv run --project packages/video python -m lls_video.build ...` from the repo root.
Narration is its own step: `uv run --project packages/video --group speech python -m lls_video.tts COURSE EPISODE`.

Each segment is rendered in its own process and piped raw into ffmpeg; the
clips are joined without re-encoding and the narration is muxed in. The
script asserts its own output and exits non zero when a check fails.
Outputs: the MP4 in the media folder (MEDIA_DIR, default media/), captions.vtt
and poster.png beside the lecture, everything else under packages/video/build/.
"""
import json
import subprocess
import sys
import time
import wave
from multiprocessing import Pool

import numpy as np
import skia

from lls_video import checks, engine, episode, paths
from lls_video.engine import FPS, H, PAPER, U, W, XF, K, col, eio, seginfo
from lls_video.engine import norm as engine_norm

SR = 24000
# The episode being built, set by use() in this process and in every render worker.
EP = scripts = scenes = None
SEGS = []
IDX = {}
KEYWORDS = set()


def use(course, name):
    """Select the episode: its scene code, its narration timings and its output folders."""
    global EP, scripts, scenes, SEGS, IDX
    EP = paths.Episode(course, name)
    engine.configure(EP)
    scripts = episode.load_script(EP)
    scenes = episode.load_scenes(EP)
    SEGS = [seginfo(s) for s in scripts.segments()]
    IDX = {d["id"]: i for i, d in enumerate(SEGS)}
    return EP


def paint(canvas, d, t):
    k = K(canvas, d, t)
    scenes.draw(k)
    KEYWORDS.update(k.kw)


def frame(sid, t, surface):
    """One frame of segment sid at time t. A segment opens on a cross fade from the one before."""
    i = IDX[sid]
    d = SEGS[i]
    c = surface.getCanvas()
    c.save()
    c.scale(U, U)
    c.clear(col(PAPER))
    if i > 0 and t < XF:
        prev = SEGS[i - 1]
        paint(c, prev, prev["T"] - 1e-3)
        c.saveLayerAlpha(None, int(255 * eio(t / XF)))
        paint(c, d, t)
        c.restore()
    else:
        paint(c, d, t)
    c.restore()


def render_seg(sid):
    d = SEGS[IDX[sid]]
    vid = EP.build_dir / "video"
    vid.mkdir(parents=True, exist_ok=True)
    out = vid / f"{sid}.mp4"
    ff = subprocess.Popen(
        ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", f"{W}x{H}",
         "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "17",
         "-pix_fmt", "yuv420p", "-video_track_timescale", "15360", str(out)], stdin=subprocess.PIPE)
    arr = np.zeros((H, W, 4), dtype=np.uint8)
    surface = skia.Surface(arr)
    for i in range(d["frames"]):
        frame(sid, i / FPS, surface)
        ff.stdin.write(arr.tobytes())
    ff.stdin.close()
    assert ff.wait() == 0, f"ffmpeg failed on {sid}"
    return sid, d["frames"], sorted(KEYWORDS)


def narration():
    """One wav, sample exact against the frame counts (800 samples a frame)."""
    parts = []
    for d in SEGS:
        total = d["frames"] * SR // FPS
        buf = np.zeros(total, dtype=np.int16)
        if d["text"]:
            with wave.open(str(engine.AUD / f"{d['id']}.wav")) as w:
                assert w.getframerate() == SR and w.getnchannels() == 1
                a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16)
            s = round(d["pre"] * SR)
            a = a[: total - s]
            buf[s:s + len(a)] = a
        parts.append(buf)
    out = EP.build_dir / "narration.wav"
    with wave.open(str(out), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(np.concatenate(parts).tobytes())
    return out


def stamp(t):
    """A WebVTT time. Whole milliseconds first, so 59.9996 s carries into the minute and never reads 60.000."""
    ms = round(t * 1000)
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    sec, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{sec:02d}.{ms:03d}"


def cues_of(d):
    """Split a segment's words into caption cues at sentence ends and long commas."""
    ws = d["words"]
    cues, cur, quote = [], [], False
    for i, w in enumerate(ws):
        cur.append(w)
        if w["w"] == '"':
            quote = not quote
        nxt = ws[i + 1]["w"] if i + 1 < len(ws) else None
        text = "".join(x["w"] + x["ws"] for x in cur)
        stop = w["w"] in ".?!;:" and nxt != "." and not (nxt == '"' and quote)
        closing = w["w"] == '"' and not quote and len(cur) > 1 and cur[-2]["w"] in ".?!"
        comma = w["w"] == "," and len(text) > 40
        if nxt is None or stop or closing or comma:
            cues.append(cur)
            cur = []
    return cues


def timed(c, first=True):
    xs = [x for x in c if x["s"] is not None]
    return xs[0]["s"] if first else xs[-1]["e"]


def vtt():
    """Captions from the word timings; the text is the narration, word for word."""
    lines, start, count = ["WEBVTT", ""], 0.0, 0
    for d in SEGS:
        if d["text"]:
            cues = [c for c in cues_of(d)]
            assert "".join(x["w"] + x["ws"] for c in cues for x in c).split() == d["text"].split(), d["id"]
            # a cue of punctuation alone joins the cue before it
            merged = []
            for c in cues:
                if merged and all(x["s"] is None for x in c):
                    merged[-1] += c
                else:
                    merged.append(c)
            for j, c in enumerate(merged):
                s = start + d["pre"] + timed(c)
                e = start + d["pre"] + timed(c, False) + 0.3
                if j + 1 < len(merged):
                    e = min(e, start + d["pre"] + timed(merged[j + 1]))
                count += 1
                lines += [str(count), f"{stamp(s)} --> {stamp(e)}", "".join(x["w"] + x["ws"] for x in c).strip(), ""]
        start += d["frames"] / FPS
    EP.captions.parent.mkdir(parents=True, exist_ok=True)
    EP.captions.write_text("\n".join(lines))
    return count, start


def save(arr, path, small=True):
    im = skia.Image.fromarray(arr)
    (im.resize(960, 540) if small else im).save(str(path))


def stills(ids, fracs=(0.03, 0.2, 0.4, 0.6, 0.8, 0.97)):
    stills_dir = EP.build_dir / "stills"
    stills_dir.mkdir(parents=True, exist_ok=True)
    arr = np.zeros((H, W, 4), dtype=np.uint8)
    surface = skia.Surface(arr)
    for sid in ids:
        d = SEGS[IDX[sid]]
        for f in fracs:
            frame(sid, d["T"] * f, surface)
            save(arr, stills_dir / f"{sid}-{int(f * 100):03d}.png")
    print("stills ok:", ids)


def at(pairs):
    stills_dir = EP.build_dir / "stills"
    stills_dir.mkdir(parents=True, exist_ok=True)
    arr = np.zeros((H, W, 4), dtype=np.uint8)
    surface = skia.Surface(arr)
    for sid, t in zip(pairs[::2], pairs[1::2]):
        t = float(t)
        if t < 0:
            t += SEGS[IDX[sid]]["T"]
        frame(sid, t, surface)
        save(arr, stills_dir / f"{sid}-t{t:05.2f}.png")
    print("ok")


def sweep():
    """Every frame time of every segment must draw: run them all at a coarse step, no output."""
    arr = np.zeros((H, W, 4), dtype=np.uint8)
    surface = skia.Surface(arr)
    for d in SEGS:
        t = 0.0
        while t < d["T"]:
            frame(d["id"], t, surface)
            t += 0.25
    print("sweep ok:", len(SEGS), "segments;", len(KEYWORDS), "keywords and part cards, none over 4 words")


def probe(out):
    pr = json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json",
                                    str(out)], check=True, capture_output=True, text=True).stdout)
    v = next(s for s in pr["streams"] if s["codec_type"] == "video")
    a = next(s for s in pr["streams"] if s["codec_type"] == "audio")
    assert (v["codec_name"], v["width"], v["height"]) == ("h264", 1920, 1080), v
    assert a["codec_name"] == "aac", a
    return v, a, float(pr["format"]["duration"])


def render():
    t0 = time.time()
    ids = [d["id"] for d in SEGS]
    with Pool(8, initializer=use, initargs=(EP.course, EP.episode)) as pool:
        done = pool.map(render_seg, ids, chunksize=1)
    t_frames = time.time() - t0
    wav = narration()
    lst = EP.build_dir / "concat.txt"
    lst.write_text("".join(f"file 'video/{s}.mp4'\n" for s in ids))
    out = EP.mp4
    out.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(lst),
                    "-i", str(wav), "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac",
                    "-b:a", "160k", "-ar", "48000", "-movflags", "+faststart", str(out)], check=True)
    cues, total = vtt()
    v, a, dur = probe(out)
    frames = sum(f for _, f, _ in done)
    kws = sorted({kw for _, _, ks in done for kw in ks})
    (EP.build_dir / "keywords.json").write_text(json.dumps(kws, indent=1))
    assert abs(dur - frames / FPS) < 0.2, (dur, frames / FPS)
    assert int(v["nb_frames"]) == frames, (v["nb_frames"], frames)
    print(f"ok: {out.name} {v['width']}x{v['height']} {v['codec_name']}+{a['codec_name']} "
          f"{dur:.2f}s {frames} frames, {cues} captions, {len(kws)} keywords")
    print(f"render time: frames {t_frames:.1f}s, total {time.time() - t0:.1f}s")


def windows():
    """Each segment's start, and the window its narration fills, in episode time."""
    out, start = [], 0.0
    for d in SEGS:
        out.append((d, start, start + d["pre"], start + d["pre"] + d["dur"]))
        start += d["frames"] / FPS
    return out, start


def final():
    """One frame per segment, pulled from the finished MP4, at a moment that shows what the plan stages."""
    chk = EP.build_dir / "check"
    chk.mkdir(parents=True, exist_ok=True)
    win, _ = windows()
    n = 0
    for d, s0, t0, t1 in win:
        for tag, t in (("a", s0 + d["T"] * 0.5), ("b", max(s0, t1 - 0.25)), ("c", s0 + d["T"] - 0.45)):
            p = chk / f"{d['id']}-{tag}.png"
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{t:.3f}", "-i",
                            str(EP.mp4), "-frames:v", "1", "-vf", "scale=960:540", str(p)], check=True)
            assert p.stat().st_size > 5000, p
            n += 1
    print("final frames:", n, "for", len(win), "segments")


def check():
    """The spec's checks, measured on the MP4 and captions.vtt as they are on disk."""
    out = EP.mp4
    win, total = windows()
    # 1. ffprobe
    v, a, dur = probe(out)
    assert abs(dur - total) < 0.2, (dur, total)
    lo, hi = getattr(scripts, "DURATION_RANGE", (0, 1e9))
    assert lo <= dur <= hi, f"duration {dur:.1f}s is outside the planned {lo} to {hi} s"
    print(f"1 ffprobe: {v['codec_name']} {v['width']}x{v['height']} {v['pix_fmt']} {v['r_frame_rate']} fps, "
          f"{a['codec_name']} {a['sample_rate']} Hz {a['channels']} ch, {dur:.2f} s "
          f"({int(dur // 60)} min {dur % 60:.0f} s), {out.stat().st_size / 1e6:.1f} MB")
    # 2. the captions rejoin exactly to the narration; the story narration is the lecture, word for word
    vtt = EP.captions.read_text()
    cues = checks.check_captions(vtt, SEGS, scripts.story(), getattr(scripts, "UNTOLD", None),
                                getattr(scripts, "UNTOLD_LEAD", None), getattr(scripts, "UNTOLD_INSIDE", None))
    print(f"2 captions: {cues} cues rejoin to the narration; every told panel equals lecture.json /story word for word "
          f"(less the words the script leaves untold); the comparison's controls are in tests/test_captions.py")
    # 3. speech present in every narration window; a silent stretch of each segment is the control
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(out), "-f", "s16le", "-ac", "1", "-ar",
                          "16000", "-"], check=True, capture_output=True).stdout
    pcm = np.frombuffer(raw, dtype=np.int16).astype(np.float64)
    rms = lambda t0, t1: float(np.sqrt(np.mean(pcm[int(t0 * 16000):int(t1 * 16000)] ** 2)))
    low, quiet, n, hq, hn = 1e9, 0.0, 0, 0.0, 0
    for d, s0, t0, t1 in win:
        if not d["text"]:
            assert rms(s0, s0 + d["T"]) < 30, d["id"]
            continue
        r, q = rms(t0, t1), rms(t1 + 0.15, s0 + d["T"] - 0.05)
        assert r > 500, (d["id"], r)
        assert q < 30, (d["id"], q)
        low, quiet, n = min(low, r), max(quiet, q), n + 1
        for word, k_, sec in d["holds"]:      # second control: each hold spliced into a narration is silent
            ends = [x["e"] for x in d["words"] if x["e"] is not None and engine_norm(x["w"]) == word.lower()]
            h0 = t0 + ends[k_ - 1] + 0.45
            h = rms(h0, h0 + sec - 0.7)
            assert h < 30, (d["id"], word, h)
            hq, hn = max(hq, h), hn + 1
    print(f"3 speech: present in all {n} narration windows (lowest RMS {low:.0f} of 32768); "
          f"control, the silence after each: highest RMS {quiet:.1f}; the {hn} holds inside narrations: highest RMS {hq:.1f}; "
          f"the title card is silent")
    # 4. the plan's silence, and keywords
    sil = scripts.staged_silence(SEGS, scripts.END_CARD) + scripts.END_CARD
    kws = json.loads((EP.build_dir / "keywords.json").read_text())
    assert all(len(kw.replace(",", " ").split()) <= 4 for kw in kws)
    print(f"4 pace: {sil - scripts.END_CARD:.1f} s of staged silence plus a {scripts.END_CARD:.0f} s end card; "
          f"{len(kws)} keywords and part cards, none over 4 words")
    print("all checks pass")


def poster():
    """The poster: the title card fully shown, at the episode's POSTER_T in segment one, 1920 x 1080."""
    arr = np.zeros((H, W, 4), dtype=np.uint8)
    surface = skia.Surface(arr)
    d = SEGS[0]
    assert 0 < scripts.POSTER_T < d["T"], scripts.POSTER_T
    frame(d["id"], scripts.POSTER_T, surface)
    EP.poster.parent.mkdir(parents=True, exist_ok=True)
    skia.Image.fromarray(arr).save(str(EP.poster))
    assert EP.poster.stat().st_size > 5000, EP.poster
    print("poster ok:", EP.poster)


def kit():
    """Generate the kit's SVGs and rasterise each to a sprite, once for every episode."""
    subprocess.run(["node", str(paths.KIT_GEN / "build.mjs")], check=True)
    subprocess.run(["node", str(paths.PACKAGE / "lls_video" / "raster.mjs")], check=True)


def main(argv):
    usage = "usage: python -m lls_video.build kit|render|sweep|stills|at|final|check|poster COURSE EPISODE [args]"
    if len(argv) < 3 or argv[0] not in {"kit", "render", "sweep", "stills", "at", "final", "check", "poster"}:
        print(usage, file=sys.stderr)
        return 2
    cmd, args = argv[0], argv[3:]
    if cmd == "kit":
        paths.Episode(argv[1], argv[2])      # the names obey the segment rule, though the kit is shared
        kit()
        return 0
    use(argv[1], argv[2])
    if cmd == "stills":
        stills(args or [d["id"] for d in SEGS])
    elif cmd == "at":
        at(args)
    else:
        {"sweep": sweep, "final": final, "check": check, "render": render, "poster": poster}[cmd]()
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
