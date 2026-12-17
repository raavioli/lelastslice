"""A recorder of what a scene draws, in frame units (1200 x 675), for the frame rules of LLS-124 round 1.

record(sc, seg, t) draws one frame of the real scene and returns every shape it drew: kind (spr, rect, text,
line), name, box (x0, y0, x1, y1) in frame units after the camera, alpha, and the label that drew it (keyword, tag,
namecard, partcard, bubble) or None. Sprites are stubbed as in test_sequences_scenes; word times are synthetic.
"""
import skia

from lls_video import engine
from test_sequences_scenes import info

PEOPLE = ("customer-a", "customer-b", "shift-manager", "line-cook", "head-chef", "head-office-analyst", "head-office-analyst-seated")
SHOWN = 0.6          # an alpha at which a thing reads as there
FW, FH = 1200.0, 675.0


def check_times(seg):
    """The three moments build.final() pulls a frame at: half way, the end of the narration, the end less 0.45 s."""
    d = info(seg)
    return [d["T"] * 0.5, max(0.0, d["pre"] + d["dur"] - 0.25), d["T"] - 0.45]


def _map(c, x0, y0, x1, y1):
    """A box in the canvas's current units, in frame units, cut to the clip in force (a clipped thing is only as big as what shows)."""
    m = c.getTotalMatrix()
    r = skia.Rect.MakeLTRB(x0, y0, x1, y1)
    r = m.mapRect(r)
    b = c.getDeviceClipBounds()
    if (b.left(), b.top(), b.right(), b.bottom()) == (0, 0, 240, 135):      # the whole surface: nothing clipped, and a thing off the frame is still off it
        l, t, rr, bb = r.left(), r.top(), r.right(), r.bottom()
    else:
        l, t, rr, bb = max(r.left(), b.left()), max(r.top(), b.top()), min(r.right(), b.right()), min(r.bottom(), b.bottom())
    if rr <= l or bb <= t:
        return None
    return (l / 0.2, t / 0.2, rr / 0.2, bb / 0.2)


def record(sc, seg, t):
    shapes, state = [], {"label": None, "lid": 0, "layer": 1.0, "mute": False}
    K = engine.K
    def add(kind, name, box, a, fill=None):
        if box is not None and not state["mute"]:
            shapes.append((kind, name, box, a * state["layer"], state["label"], fill, state["lid"] if state["label"] else None))

    saved = {n: getattr(K, n) for n in ("spr", "rect", "text", "line", "layer", "keyword", "tag", "namecard", "partcard", "bubble", "tile")}

    def spr(self, name, x, y, s=1.0, a=1.0, rot=0.0, flip=False, anchor="bc", sx=1.0, sy=1.0, tint=None, clip=None):
        if a > 0.003:
            m = engine.manifest()[name]
            w, h = m["w"], m["h"]
            ax, ay = {"bc": (w / 2, h), "c": (w / 2, h / 2), "tl": (0, 0)}.get(anchor, anchor) if isinstance(anchor, str) else anchor
            fx = -1 if flip else 1
            xs = sorted([x + fx * s * sx * (0 - ax), x + fx * s * sx * (w - ax)])
            add("spr", name, _map(self.c, xs[0], y + s * sy * (0 - ay), xs[1], y + s * sy * (h - ay)), a)
        return saved["spr"](self, name, x, y, s, a, rot, flip, anchor, sx, sy, tint, clip)

    def rect(self, x, y, w, h, fill=None, r=0.0, a=1.0, stroke=None, sw=3.0):
        if a > 0.003:
            add("rect", "stroke" if not fill else "fill", _map(self.c, x, y, x + w, y + h), a, fill)
        return saved["rect"](self, x, y, w, h, fill, r, a, stroke, sw)

    def text(self, s, x, y, size, color=engine.INK, kind="hand", align="c", a=1.0, rot=0.0, scale=1.0):
        if a > 0.003 and s:
            wd = self.font(kind, size).measureText(s) * scale
            ox = {"c": -wd / 2, "l": 0, "r": -wd}[align]
            add("text", s, _map(self.c, x + ox, y - size * 0.8 * scale, x + ox + wd, y + size * 0.25 * scale), a)
        return saved["text"](self, s, x, y, size, color, kind, align, a, rot, scale)

    def line(self, pts, color=engine.INK, sw=3.0, a=1.0, dash=None, p=1.0):
        if a > 0.003 and p > 0:
            xs, ys = [q[0] for q in pts], [q[1] for q in pts]
            h = max(sw / 2, 1.0)             # a stroke has a width: a straight line is a thin box, never an empty one
            add("line", "line", _map(self.c, min(xs) - h, min(ys) - h, max(xs) + h, max(ys) + h), a * p)
        return saved["line"](self, pts, color, sw, a, dash, p)

    def tile(self, x, y, w, h, face="item", a=1.0):
        """A tile is vector shapes; it is recorded as one sprite named tile-<face>, as it was when it was a kit sprite."""
        if a > 0.003 and w > 1:
            add("spr", f"tile-{face}", _map(self.c, x, y, x + w, y + h), a)
        state["mute"] = True
        try:
            return saved["tile"](self, x, y, w, h, face, a)
        finally:
            state["mute"] = False

    def layer(self, a):
        old = state["layer"]
        state["layer"] = old * min(1.0, max(0.0, a))
        inner = saved["layer"](self, a)
        inner.__enter__()
        try:
            yield
        finally:
            inner.__exit__(None, None, None)
            state["layer"] = old

    from contextlib import contextmanager
    layer = contextmanager(layer)

    def labelled(name):
        def f(self, *a, **kw):
            old = state["label"]
            state["label"] = name
            state["lid"] += 1
            try:
                return saved[name](self, *a, **kw)
            finally:
                state["label"] = old
        return f

    for n, f in (("spr", spr), ("rect", rect), ("text", text), ("line", line), ("layer", layer), ("tile", tile)):
        setattr(K, n, f)
    for n in ("keyword", "tag", "namecard", "partcard", "bubble"):
        setattr(K, n, labelled(n))
    try:
        surf = skia.Surface(240, 135)
        c = surf.getCanvas()
        c.scale(0.2, 0.2)
        k = K(c, info(seg), t)
        sc.draw(k)
    finally:
        for n, f in saved.items():
            setattr(K, n, f)
    return [dict(kind=kd, name=nm, box=bx, a=al, label=lb, fill=fl, lid=li) for kd, nm, bx, al, lb, fl, li in shapes]


def shown(shapes, thr=SHOWN):
    return [s for s in shapes if s["a"] >= thr]


def word_time(seg, word, n=1, off=0.0):
    """Segment time of the n-th saying of word, as the synthetic timings of test_sequences_scenes have it."""
    d, k = info(seg), 0
    for x in d["words"]:
        if engine.norm(x["w"]) == word.lower():
            k += 1
            if k == n:
                return d["pre"] + x["s"] + off
    raise KeyError(word)


def texts_named(shapes, name, thr=SHOWN):
    return [s for s in shown(shapes, thr) if s["kind"] == "text" and s["name"] == name]


def hit(a, b, pad=0.0):
    return a[0] < b[2] - pad and b[0] < a[2] - pad and a[1] < b[3] - pad and b[1] < a[3] - pad


def inside(a, b, pad=0.0):
    return a[0] >= b[0] - pad and a[1] >= b[1] - pad and a[2] <= b[2] + pad and a[3] <= b[3] + pad


def screens(shapes):
    """The screens drawn: for each dashboard, kiosk or video call sprite, the box of the whole piece and of its inner screen."""
    out = []
    for s in shapes:
        x0, y0, x1, y1 = s["box"]
        if s["kind"] != "spr" or s["a"] < SHOWN:
            continue
        w, h = x1 - x0, y1 - y0
        if s["name"] == "dashboard":
            f = w / 760.0
            out.append((s["name"], (x0 + 10 * f, y0 + 10 * f, x0 + 750 * f, y0 + 440 * f), (x0 + 36 * f, y0 + 34 * f, x0 + 724 * f, y0 + 416 * f)))
        elif s["name"] in ("kiosk", "kiosk-menu"):
            f = w / 360.0
            out.append((s["name"], (x0 + 36 * f, y0 + 16 * f, x0 + 324 * f, y0 + 366 * f), (x0 + 64 * f, y0 + 44 * f, x0 + 296 * f, y0 + 338 * f)))
        elif s["name"] == "video-call-window":
            f = w / 360.0
            out.append((s["name"], (x0 + 8 * f, y0 + 8 * f, x0 + 352 * f, y0 + 252 * f), (x0 + 8 * f, y0 + 42 * f, x0 + 352 * f, y0 + 252 * f)))
    return out


def on_bezel(shapes):
    """Everything drawn that touches a screen's frame without lying wholly inside its glass: (what, which screen)."""
    bad = []
    scr = screens(shapes)
    for s in shown(shapes):
        if s["name"] in PEOPLE or s["name"] in ("dashboard", "kiosk", "kiosk-menu", "video-call-window") or s["kind"] == "line":
            continue          # a line may run into a screen (a pointer); the outline check and the per scene checks read lines
        if s["kind"] == "rect" and (s["box"][2] - s["box"][0] > FW or s["box"][3] - s["box"][1] > FH):
            continue
        for nm, outer, glass in scr:
            if inside(outer, s["box"]) and s["kind"] in ("line", "rect", "spr") and s["name"] != "fill":
                continue          # an outline drawn round the whole screen is not on its bezel
            if hit(s["box"], outer) and not inside(s["box"], glass, 1.0):
                bad.append((s["kind"], s["name"], nm))
    return bad


def labels_clear(shapes):
    """No label (keyword, tag, part card, name card, bubble) lies over another label, a word, or a screen: (what, over what)."""
    bad = []
    sh = shown(shapes, 0.25)
    labs = [s for s in sh if s["label"] and s["kind"] == "rect" and s["name"] == "fill"]
    for L in labs:
        for s in sh:
            if s is L or (s.get("lid") is not None and s.get("lid") == L.get("lid")):
                continue          # a label's own parts
            if s["kind"] == "rect" and (s["box"][2] - s["box"][0] > FW or s["box"][3] - s["box"][1] > FH):
                continue
            if s["kind"] == "spr" and s["name"] in ("dashboard", "kiosk", "kiosk-menu", "video-call-window"):
                if any(inside(L["box"], glass, 1.0) for nm, outer, glass in screens([s])):
                    continue          # a label wholly on the glass belongs to the screen
            if s["kind"] in ("text", "spr", "rect") and not (s["kind"] == "spr" and s["name"] in PEOPLE) and hit(L["box"], s["box"], 1.0):
                if s["kind"] == "rect" and s["label"] is None and s["name"] == "fill" and inside(L["box"], s["box"]):
                    continue          # the label sits on a panel it belongs to
                bad.append((L["label"], s["kind"], s["name"]))
    return bad
