"""The drawing engine every episode shares: kit sprites, text, overlays and time helpers.

Every picture on screen is a kit piece, rasterised by raster.mjs to
packages/video/build/sprites/. This file only places, moves, clips, tints and fades those
pieces, and lays words and numbers over them. Coordinates are scene units:
the frame is 1200 x 675, and one unit is one kit unit (1.6 px at 1080p).
"""
import json
import math
from contextlib import contextmanager

import skia

from lls_video import paths

SPR = paths.BUILD / "sprites"
AUD = None        # the episode's narration folder; set by configure() before seginfo()
W, H, FPS = 1920, 1080, 30
U = 1.6
SW, SH = 1200.0, 675.0
XF = 0.4          # every segment opens with a cross fade from the last frame of the one before


def configure(ep):
    """Point the engine at one episode's narration (build/<course>/<episode>/audio)."""
    global AUD
    AUD = ep.build_dir / "audio"


def col(hx, a=255):
    hx = hx.lstrip("#")
    return skia.Color(int(hx[0:2], 16), int(hx[2:4], 16), int(hx[4:6], 16), a)


PAPER, PAPERL, INK, SOFT = "#F8F0DF", "#FAF6EF", "#2B2B2B", "#5A5650"
TOM, CHEESE, BASIL, OLIVE, DOUGH = "#C4472F", "#F2CF5B", "#3E7C4F", "#7A7F3A", "#E8C07D"
WHITE, WOOD, CRUST, STEEL, SOOT = "#FFFDF8", "#D9B577", "#C98B3E", "#DCD5C6", "#3A2A24"
CHALK = "#FFFDF8"

_MAN = None
_IMG = {}
_TF = {}
SAMPLING = skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kLinear)


def manifest():
    global _MAN
    if _MAN is None:
        _MAN = json.loads((SPR / "manifest.json").read_text())
    return _MAN


def image(name):
    if name not in _IMG:
        im = skia.Image.open(str(SPR / f"{name}.png"))
        assert im is not None, name
        _IMG[name] = im.withDefaultMipmaps() or im
    return _IMG[name]


def typeface(kind):
    if kind not in _TF:
        path = {"hand": "patrickhand/PatrickHand-Regular.ttf",
                "head": "lilitaone/LilitaOne-Regular.ttf"}[kind]
        tf = skia.Typeface.MakeFromFile(str(paths.FONTS / path))
        assert tf is not None, path
        _TF[kind] = tf
    return _TF[kind]


def clamp(x, a=0.0, b=1.0):
    return a if x < a else b if x > b else x


def eo(p):      # ease out
    p = clamp(p)
    return 1 - (1 - p) ** 3


def eio(p):     # ease in and out
    p = clamp(p)
    return 4 * p ** 3 if p < 0.5 else 1 - (-2 * p + 2) ** 3 / 2


def back(p):    # a small overshoot, for things that land or pop
    p = clamp(p)
    c = 1.70158
    return 1 + (c + 1) * (p - 1) ** 3 + c * (p - 1) ** 2


def lerp(a, b, p):
    return a + (b - a) * p


def norm(w):
    return w.lower().strip(":;,.?!\"")


def seginfo(sg):
    """A script segment plus its narration timings: pre, dur, post, T, frames, words."""
    d = dict(sg)
    if sg["text"]:
        a = json.loads((AUD / f"{sg['id']}.json").read_text())
        assert a["text"] == sg["text"], sg["id"]
        d["dur"], d["words"] = a["dur"], a["words"]
    else:
        d["dur"], d["words"] = 0.0, []
    d["T"] = d["pre"] + d["dur"] + d["post"]
    d["frames"] = round(d["T"] * FPS)
    return d


class K:
    """One frame: a canvas, a time inside the segment, and the segment's word times."""

    def __init__(self, canvas, d, t):
        self.c, self.d, self.t = canvas, d, t
        self.id = d["id"]
        self.n0 = d["pre"]                 # narration starts
        self.n1 = d["pre"] + d["dur"]      # narration ends
        self.T = d["T"]
        self.kw = []                       # keywords shown, for the 4 word check

    # ---- time
    def w(self, word, n=1, off=0.0):
        """Segment time at which the n-th saying of word starts."""
        k = 0
        for x in self.d["words"]:
            if x["s"] is not None and norm(x["w"]) == word.lower():
                k += 1
                if k == n:
                    return self.n0 + x["s"] + off
        raise KeyError(f"{self.id}: word {word!r} #{n} is not spoken")

    def we(self, word, n=1, off=0.0):
        k = 0
        for x in self.d["words"]:
            if x["s"] is not None and norm(x["w"]) == word.lower():
                k += 1
                if k == n:
                    return self.n0 + x["e"] + off
        raise KeyError(f"{self.id}: word {word!r} #{n} is not spoken")

    def p(self, t0, dur=0.4):
        return clamp((self.t - t0) / dur)

    def span(self, t0, t1, fin=0.3, fout=0.25):
        """0..1 presence between t0 and t1 with a fade each side (t1 None: stays)."""
        a = self.p(t0, fin)
        if t1 is not None:
            a *= 1 - self.p(t1, fout)
        return a

    # ---- camera
    @contextmanager
    def cam(self, cx=600.0, cy=337.5, z=1.0):
        self.c.save()
        self.c.translate(SW / 2, SH / 2)
        self.c.scale(z, z)
        self.c.translate(-cx, -cy)
        try:
            yield
        finally:
            self.c.restore()

    @contextmanager
    def layer(self, a):
        """Draw a group at one opacity."""
        if a >= 0.999:
            yield
            return
        self.c.saveLayerAlpha(None, int(255 * clamp(a)))
        try:
            yield
        finally:
            self.c.restore()

    # ---- sprites
    def spr(self, name, x, y, s=1.0, a=1.0, rot=0.0, flip=False, anchor="bc", sx=1.0, sy=1.0,
            tint=None, clip=None):
        """Draw kit piece `name`. anchor: bc, c, tl, or (ax, ay) in the piece's own units.
        clip: (x0, y0, x1, y1) in the piece's own units. tint: flat recolour, alpha kept."""
        if a <= 0.003:
            return
        m = manifest()[name]
        w, h = m["w"], m["h"]
        ax, ay = {"bc": (w / 2, h), "c": (w / 2, h / 2), "tl": (0, 0)}.get(anchor, anchor) if isinstance(anchor, str) else anchor
        c = self.c
        c.save()
        c.translate(x, y)
        if rot:
            c.rotate(rot)
        c.scale(s * sx * (-1 if flip else 1), s * sy)
        c.translate(-ax, -ay)
        if clip:
            c.clipRect(skia.Rect.MakeLTRB(*clip), True)
        paint = skia.Paint(AntiAlias=True)
        paint.setAlphaf(clamp(a))
        if tint:
            paint.setColorFilter(skia.ColorFilters.Blend(col(tint), skia.BlendMode.kSrcIn))
        c.drawImageRect(image(name), skia.Rect.MakeWH(w, h), SAMPLING, paint)
        c.restore()

    # ---- plain shapes (rooms, cards for words, guide marks)
    def rect(self, x, y, w, h, fill=None, r=0.0, a=1.0, stroke=None, sw=3.0):
        if a <= 0.003:
            return
        rr = skia.Rect.MakeXYWH(x, y, w, h)
        if fill:
            p = skia.Paint(AntiAlias=True, Color=col(fill))
            p.setAlphaf(clamp(a))
            self.c.drawRoundRect(rr, r, r, p)
        if stroke:
            p = skia.Paint(AntiAlias=True, Color=col(stroke), Style=skia.Paint.kStroke_Style, StrokeWidth=sw)
            p.setStrokeJoin(skia.Paint.kRound_Join)
            p.setAlphaf(clamp(a))
            self.c.drawRoundRect(rr, r, r, p)

    TILE_TINT = {"item": "#F4E2BD", "letter": "#D3E4D6", "word": "#F3D3C9"}

    def tile(self, x, y, w, h, face="item", a=1.0):
        """One tile of a row, top left (x, y), w wide and h tall, drawn as vector shapes: the body and its border keep
        the same stroke width at every width, so a narrow tile is as crisp as a wide one (a stretched sprite
        squeezes its border). The item face is a white oval; the item's picture is laid centred on it by the caller."""
        if a <= 0.003 or w <= 1:
            return
        self.rect(x, y, w, h, self.TILE_TINT[face], r=min(16.0, w / 3, h / 3), a=a, stroke=INK, sw=3.0)
        if face == "item":
            ow, oh = min(h * 0.9, w - 6), min(h * 0.9, h - 6)
            if ow > 4 and oh > 4:
                self.rect(x + (w - ow) / 2, y + (h - oh) / 2, ow, oh, WHITE, r=min(ow, oh) / 2, a=a, stroke=INK, sw=2.0)
        elif face == "letter":
            side = min(h * 0.62, w * 0.62)
            self.rect(x + (w - side) / 2, y + (h - side) / 2, side, side, WHITE, r=6, a=a, stroke=INK, sw=2.0)
        elif face == "word":
            half = max(4.0, min(w * 0.3, 60.0))
            cx, cy = x + w / 2, y + h / 2
            self.line([(cx - half, cy - 8), (cx + half, cy - 8)], SOFT, 3.0, a=a)
            self.line([(cx - half, cy + 10), (cx + half * 0.5, cy + 10)], SOFT, 3.0, a=a)

    def line(self, pts, color=INK, sw=3.0, a=1.0, dash=None, p=1.0):
        """A polyline, drawn on up to fraction p of its length."""
        if a <= 0.003 or p <= 0:
            return
        path = skia.Path()
        path.moveTo(*pts[0])
        for q in pts[1:]:
            path.lineTo(*q)
        paint = skia.Paint(AntiAlias=True, Color=col(color), Style=skia.Paint.kStroke_Style, StrokeWidth=sw)
        paint.setStrokeCap(skia.Paint.kRound_Cap)
        paint.setStrokeJoin(skia.Paint.kRound_Join)
        paint.setAlphaf(clamp(a))
        if p < 1:
            total = skia.PathMeasure(path, False).getLength()
            paint.setPathEffect(skia.DashPathEffect.Make([total * p, total], 0))
        elif dash:
            paint.setPathEffect(skia.DashPathEffect.Make(list(dash), 0))
        self.c.drawPath(path, paint)

    def wash(self, a, color=PAPER):
        if a > 0.003:
            p = skia.Paint(Color=col(color))
            p.setAlphaf(clamp(a))
            self.c.drawRect(skia.Rect.MakeLTRB(-3000, -3000, 6000, 6000), p)

    # ---- words
    def font(self, kind, size):
        return skia.Font(typeface(kind), size)

    def tw(self, s, size, kind="hand"):
        return self.font(kind, size).measureText(s)

    def text(self, s, x, y, size, color=INK, kind="hand", align="c", a=1.0, rot=0.0, scale=1.0):
        """Text with its baseline at y."""
        if a <= 0.003 or not s:
            return
        f = self.font(kind, size)
        wd = f.measureText(s)
        ox = {"c": -wd / 2, "l": 0, "r": -wd}[align]
        p = skia.Paint(AntiAlias=True, Color=col(color))
        p.setAlphaf(clamp(a))
        c = self.c
        c.save()
        c.translate(x, y)
        if rot:
            c.rotate(rot)
        if scale != 1.0:
            c.scale(scale, scale)
        c.drawString(s, ox, 0, f, p)
        c.restore()

    def num(self, s, x, y, size, t0, color=INK, t1=None, align="c", kind="hand"):
        """A number or short label that pops in at t0 (a spoken cue)."""
        a = self.span(t0, t1, 0.18)
        if a > 0:
            self.text(s, x, y, size, color, kind, align, a, scale=lerp(0.6, 1.0, back(self.p(t0, 0.3))))

    def keyword(self, s, t0, t1=None, y=64, size=50, color=INK):
        """The one big keyword of the moment, at most 4 words, top centre."""
        assert len(s.split()) <= 4, s
        self.kw.append(s)
        a = self.span(t0, t1, 0.3)
        if a <= 0:
            return
        wd = self.tw(s, size, "head")
        dy = lerp(-14, 0, eo(self.p(t0, 0.3)))
        self.rect(600 - wd / 2 - 26, y - size + 2 + dy, wd + 52, size + 22, PAPERL, r=16, a=a * 0.94, stroke=INK, sw=3)
        self.text(s, 600, y + 9 + dy, size, color, "head", "c", a)

    def tag(self, s, x, y, t0, t1=None, size=26, color=INK, fill=PAPERL, align="c"):
        """A small label on a paper pill."""
        a = self.span(t0, t1, 0.25)
        if a <= 0:
            return
        wd = self.tw(s, size, "head")
        x0 = {"c": x - wd / 2, "l": x, "r": x - wd}[align]
        k = lerp(0.7, 1.0, back(self.p(t0, 0.3)))
        c = self.c
        c.save()
        c.translate(x0 + wd / 2, y - size * 0.35)
        c.scale(k, k)
        c.translate(-(x0 + wd / 2), -(y - size * 0.35))
        self.rect(x0 - 12, y - size - 2, wd + 24, size + 16, fill, r=10, a=a, stroke=INK, sw=2.5)
        self.text(s, x0, y + 3, size, color, "head", "l", a)
        c.restore()

    def namecard(self, name, tagline, x, y, t0, t1):
        """A name card: the name on a tomato band, the tag under it. Top left at (x, y)."""
        a = self.span(t0, t1, 0.3, 0.3)
        if a <= 0:
            return
        wd = max(self.tw(name, 36, "head"), self.tw(tagline, 27, "hand")) + 44
        dx = lerp(-40, 0, eo(self.p(t0, 0.35)))
        with self.layer(a):
            self.rect(x + dx, y, wd, 96, PAPERL, r=12, stroke=INK, sw=3)
            self.c.save()
            self.c.clipRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(x + dx, y, wd, 96), 12, 12), True)
            self.rect(x + dx, y, wd, 52, TOM)
            self.c.restore()
            self.rect(x + dx, y, wd, 96, None, r=12, stroke=INK, sw=3)
            self.text(name, x + dx + 22, y + 39, 36, WHITE, "head", "l")
            self.text(tagline, x + dx + 22, y + 83, 27, INK, "hand", "l")

    def partcard(self, s, t0, t1, over=False):
        """A silent part card. Alone it takes the frame; `over` it is a band and the picture goes on."""
        assert len(s.replace(",", "").split()) <= 4, s
        self.kw.append(s)
        a = self.span(t0, t1, 0.25, 0.25)
        if a <= 0:
            return
        if not over:
            self.wash(a * 0.96)
        size = 64 if not over else 50
        wd = self.tw(s, size, "head")
        cy = 337 if not over else 96
        dx = lerp(-120, 0, eo(self.p(t0, 0.35))) + lerp(0, 120, eio(self.p(t1 - 0.05, 0.3)))
        hh = size + 46
        with self.layer(a):
            self.rect(600 - wd / 2 - 48 + dx, cy - hh / 2, wd + 96, hh, TOM, r=18, stroke=INK, sw=4)
            self.text(s, 600 + dx, cy + size * 0.36, size, WHITE, "head", "c")

    def bubble(self, s, x, y, t0, t1, tail=0.3, size=34, maxw=330, box=None):
        """A speech bubble whose tail tip is at (x, y). It sits above the tip, or at box=(left, top)."""
        a = self.span(t0, t1, 0.2, 0.2)
        if a <= 0:
            return
        words, lines, cur = s.split(), [], ""
        for wd in words:
            if cur and self.tw(cur + " " + wd, size) > maxw:
                lines.append(cur)
                cur = wd
            else:
                cur = (cur + " " + wd).strip()
        lines.append(cur)
        bw = max(self.tw(ln, size) for ln in lines) + 44
        bh = len(lines) * (size + 4) + 30
        if box:
            bx, by = box
        else:
            bx, by = clamp(x - bw * tail, 14, SW - bw - 14), y - 30 - bh
        # the tail runs from the tip to the nearest point of the bubble's edge
        nx, ny = clamp(x, bx + 30, bx + bw - 30), clamp(y, by + 20, by + bh - 20)
        if abs(x - nx) > abs(y - ny):
            base = [(nx, ny - 16), (nx, ny + 16)]
        else:
            base = [(nx - 18, ny), (nx + 18, ny)]
        k = lerp(0.6, 1.0, back(self.p(t0, 0.3)))
        c = self.c
        with self.layer(a):
            c.save()
            c.translate(x, y)
            c.scale(k, k)
            c.translate(-x, -y)
            path = skia.Path()
            path.addRoundRect(skia.Rect.MakeXYWH(bx, by, bw, bh), 20, 20)
            tl = skia.Path()
            tl.moveTo(x, y)
            tl.lineTo(*base[0])
            tl.lineTo(*base[1])
            tl.close()
            path = skia.Op(path, tl, skia.PathOp.kUnion_PathOp)
            c.drawPath(path, skia.Paint(AntiAlias=True, Color=col(WHITE)))
            st = skia.Paint(AntiAlias=True, Color=col(INK), Style=skia.Paint.kStroke_Style, StrokeWidth=3.5)
            st.setStrokeJoin(skia.Paint.kRound_Join)
            c.drawPath(path, st)
            for i, ln in enumerate(lines):
                self.text(ln, bx + bw / 2, by + 15 + (i + 1) * (size + 4) - 9, size, INK, "hand", "c")
            c.restore()

    # ---- people
    def who(self, name, x, base, s=0.85, a=1.0, walk=0.0, flip=False, lean=0.0, t_off=0.0):
        """A character standing at (x, base). walk: 0..1 while it is walking (bob and sway)."""
        ph = (self.t + t_off) * 2 * math.pi
        if walk > 0:
            bob = -abs(math.sin(ph * 1.6)) * 9 * walk
            rot = math.sin(ph * 1.6) * 2.6 * walk + lean
            self.spr(name, x, base + bob, s, a, rot=rot, flip=flip)
        else:
            breathe = 1 + 0.006 * math.sin(ph * 0.45)
            self.spr(name, x, base, s, a, rot=lean, flip=flip, sy=breathe)


def walk(k, x0, x1, t0, dur):
    """Position along a walk from x0 to x1, and how much the walker is moving (0..1)."""
    p = k.p(t0, dur)
    moving = 1.0 if 0 < p < 1 else 0.0
    if moving:
        moving = min(1.0, p / 0.12, (1 - p) / 0.12)
    return lerp(x0, x1, eio(p) * 0.5 + p * 0.5), moving
