// The canvas renderer's pure half: a draw list plus a camera in, a flat list of
// pixel space drawing commands out. No canvas is touched here; replay.ts
// executes the commands. Pixel = (p - cam.c) * cam.s + viewport / 2.
import type { Cam } from '../camera'
import { fadeOf } from '../fade'
import type { DrawItem, Paint, Shape, Stroke } from '../drawlist'
import { INK } from '../drawlist'
import type { ShownLabel } from '../labels'

export type Matrix = [number, number, number, number, number, number]
export type PxStroke = {
  color: string
  width: number // screen px
  dash: number[] | null // screen px
  join: 'round' | 'miter'
  cap: 'round' | 'butt'
}
// A ground pattern with its tile-space-to-screen matrix; cell is in world units.
export type PxFill = string | { pattern: 'checker' | 'grid'; a: string; b: string; cell: number; m: Matrix }

export type Cmd =
  | { op: 'clear'; color: string; w: number; h: number }
  | { op: 'poly'; pts: number[]; fill: PxFill | null; stroke: PxStroke | null; alpha: number }
  | { op: 'line'; pts: number[]; stroke: PxStroke; alpha: number }
  | { op: 'hatch'; clip: number[]; segs: number[]; spacing: number; alpha: number; color: string; width: number }
  | { op: 'text'; text: string; m: Matrix; size: number; font: 'body' | 'display'; fill: string; alpha: number }
  | { op: 'label'; text: string; x: number; y: number; size: number; font: 'body' | 'display'; fill: string; halo: { color: string; width: number } }

export type Scene = {
  items: DrawItem[]
  cam: Cam
  vw: number
  vh: number
  open: number[] // openness per building (fade.ts)
  marked: ReadonlySet<string> // target ids drawn with the selection highlight
  channel: { index: number; alpha: number } | null // the switching channel's flicker
}

export const PAPER = '#f8f0df'
const BASIL = '#3e7c4f'
export const HATCH_SPACING = 6
const HATCH_ANGLE = (40 * Math.PI) / 180
const GLYPH = 100 // text is drawn at this size and scaled by its matrix

type Bounds = { x0: number; y0: number; x1: number; y1: number }
const boundsCache = new WeakMap<DrawItem, Bounds>()

// Iso bounds of everything an item paints, cached per item.
export function boundsOf(it: DrawItem): Bounds {
  let b = boundsCache.get(it)
  if (b) return b
  b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }
  for (const s of it.shapes) {
    if (s.kind === 'text') {
      // Text extent is unknown without a font; take a generous box from its origin.
      const w = s.text.length * s.size
      for (const [px, py] of [[0, -s.size], [w, s.size]] as const) {
        const x = s.m[0] * px + s.m[2] * py + s.m[4]
        const y = s.m[1] * px + s.m[3] * py + s.m[5]
        b.x0 = Math.min(b.x0, x), b.x1 = Math.max(b.x1, x), b.y0 = Math.min(b.y0, y), b.y1 = Math.max(b.y1, y)
      }
      continue
    }
    for (let i = 0; i < s.pts.length; i += 2) {
      const x = s.pts[i]!
      const y = s.pts[i + 1]!
      b.x0 = Math.min(b.x0, x), b.x1 = Math.max(b.x1, x), b.y0 = Math.min(b.y0, y), b.y1 = Math.max(b.y1, y)
    }
  }
  boundsCache.set(it, b)
  return b
}

function pxStroke(s: Stroke, k: number, forceInk?: boolean): PxStroke {
  const iso = s.unit === 'iso'
  const marked = forceInk && s.color === INK
  return {
    color: marked ? BASIL : s.color,
    width: marked ? 3 : iso ? s.width * k : s.width,
    dash: s.dash ? s.dash.map((d) => (iso ? d * k : d)) : null,
    join: s.join ?? 'round',
    cap: s.cap ?? 'butt',
  }
}

export function buildCommands(sc: Scene): Cmd[] {
  const { cam, vw, vh } = sc
  const k = cam.s
  const tx = vw / 2 - cam.cx * k
  const ty = vh / 2 - cam.cy * k
  const out: Cmd[] = [{ op: 'clear', color: PAPER, w: vw, h: vh }]
  const roofs = new Map<number, ReturnType<typeof fadeOf>>()
  const fronts = new Map<number, ReturnType<typeof fadeOf>>()
  const fadeFor = (it: DrawItem) => {
    const f = it.fade!
    const cache = f.part === 'roof' ? roofs : fronts
    let v = cache.get(f.building)
    if (!v) cache.set(f.building, (v = fadeOf(f.part, sc.open[f.building] ?? 0)))
    return v
  }
  const margin = 24 // stroke widths and wobble, px

  for (const it of sc.items) {
    let alpha = 1
    let lift = 0
    if (it.fade) {
      const f = fadeFor(it)
      alpha = f.opacity
      lift = f.lift
    }
    if (it.channel !== undefined && sc.channel && sc.channel.index === it.channel) alpha *= sc.channel.alpha
    if (alpha <= 0.001) continue
    const b = boundsOf(it)
    const dy = -lift * k
    if (b.x1 * k + tx < -margin || b.x0 * k + tx > vw + margin || b.y1 * k + ty + dy < -margin || b.y0 * k + ty + dy > vh + margin) continue
    const mark = it.primary === true && it.hit !== undefined && sc.marked.has(it.hit)
    const flat = (pts: number[]) => {
      const o = new Array<number>(pts.length)
      for (let i = 0; i < pts.length; i += 2) {
        o[i] = pts[i]! * k + tx
        o[i + 1] = pts[i + 1]! * k + ty + dy
      }
      return o
    }
    for (const s of it.shapes) {
      if (s.kind === 'poly') {
        const pts = flat(s.pts)
        out.push({
          op: 'poly',
          pts,
          fill: s.fill === null ? null : paintOf(s.fill, k, tx, ty + dy),
          stroke: s.stroke ? pxStroke(s.stroke, k, mark) : null,
          alpha,
        })
        if (s.hatch) out.push(hatchOf(pts, tx, ty + dy, vw, vh, alpha))
      } else if (s.kind === 'line') {
        out.push({ op: 'line', pts: flat(s.pts), stroke: pxStroke(s.stroke, k), alpha })
      } else {
        out.push(textOf(s, k, tx, ty + dy, alpha))
      }
    }
  }
  return out
}

function paintOf(p: Paint, k: number, tx: number, ty: number): PxFill {
  if (typeof p === 'string') return p
  // The ground matrix [1 0.5 -1 0.5 0 0] in iso units, then the camera.
  return { pattern: p.pattern, a: p.a, b: p.b, cell: p.cell, m: [k, 0.5 * k, -k, 0.5 * k, tx, ty] }
}

function textOf(s: Extract<Shape, { kind: 'text' }>, k: number, tx: number, ty: number, alpha: number): Cmd {
  const [a, b, c, d, e, f] = s.m
  const g = s.size / GLYPH
  return { op: 'text', text: s.text, m: [a * g * k, b * g * k, c * g * k, d * g * k, e * k + tx, f * k + ty], size: GLYPH, font: s.font, fill: s.fill, alpha }
}

// Diagonal ink lines at a fixed screen density: lines 6 px apart, turned 40 degrees,
// anchored at the iso origin (as the SVG pattern is), clipped to the polygon.
function hatchOf(clip: number[], ox: number, oy: number, vw: number, vh: number, alpha: number): Cmd {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (let i = 0; i < clip.length; i += 2) {
    x0 = Math.min(x0, clip[i]!), x1 = Math.max(x1, clip[i]!), y0 = Math.min(y0, clip[i + 1]!), y1 = Math.max(y1, clip[i + 1]!)
  }
  x0 = Math.max(x0, 0), y0 = Math.max(y0, 0), x1 = Math.min(x1, vw), y1 = Math.min(y1, vh)
  const segs: number[] = []
  if (x1 > x0 && y1 > y0) {
    const ex = [Math.cos(HATCH_ANGLE), Math.sin(HATCH_ANGLE)] as const // across the lines
    const ey = [-Math.sin(HATCH_ANGLE), Math.cos(HATCH_ANGLE)] as const // along the lines
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity
    for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] as const) {
      const u = (x - ox) * ex[0] + (y - oy) * ex[1]
      const v = (x - ox) * ey[0] + (y - oy) * ey[1]
      u0 = Math.min(u0, u), u1 = Math.max(u1, u), v0 = Math.min(v0, v), v1 = Math.max(v1, v)
    }
    // The SVG tile clips its line to its own right half: 0.5 px wide, hugging the tile edge.
    for (let i = Math.ceil((u0 - 0.5) / HATCH_SPACING); i * HATCH_SPACING <= u1; i++) {
      const u = i * HATCH_SPACING + 0.25
      segs.push(ox + u * ex[0] + v0 * ey[0], oy + u * ex[1] + v0 * ey[1], ox + u * ex[0] + v1 * ey[0], oy + u * ex[1] + v1 * ey[1])
    }
  }
  return { op: 'hatch', clip, segs, spacing: HATCH_SPACING, alpha: 0.32 * alpha, color: INK, width: 0.5 }
}

// Label sizes and halos match iso.css (.lbl-*).
const LABEL_SIZE: Record<string, number> = { school: 22, course: 19, room: 17, item: 13 }
export function labelCommands(labels: ShownLabel[]): Cmd[] {
  return labels.map((l) => ({
    op: 'label',
    text: l.text,
    x: l.x,
    y: l.y,
    size: LABEL_SIZE[l.level] ?? 14,
    font: l.level === 'item' ? 'body' : 'display',
    fill: INK,
    halo: l.focus ? { color: '#f2cf5b', width: 9 } : { color: '#faf6ef', width: l.level === 'item' ? 3 : 4 },
  }))
}
