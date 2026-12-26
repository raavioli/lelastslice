// The campus amenities in the draw list: a Library, a Stadium, a Swimming
// Pool, a Hang Out deck, a Pizza Center and a Coffee Shop. Each is a landmark
// with a recognisable shape, built from the same primitives as the course
// buildings and the Registrar's Office, and a floating window behind it
// (target.visit). Nothing fades: none has a classroom.
//
// Every place is drawn in its own local frame: u runs along the door face
// (left to right as the viewer reads it), v from the back (0) to the door
// face, z up. Frame maps that to the world for a door on x or on y, so one
// drawing serves both.
import { placePicture, type ArtAsset } from '../art/manifest'
import { ink, type DrawItem, type Paint, type Shape, type Stroke } from './drawlist'
import { project, ZS, type Box3 } from './iso'
import type { CivicLayout } from './layout'
import { buildingNameSpots } from './names'
import { block as hatchedBlock, C, disc, faceRect, faces, faceText, line, poly, shade, type Faces } from './shapes'
import type { Credit, Label, Part, Target } from './world'

const STAND = 0.05
const WALL_H = 3.6 // the civic building height, as layout.ts has it
// A place is drawn as the A4 stills draw it: crisp outlines with no wobble, and every face one flat colour with no
// hatching (spec, "The A4 look", items 2 and 3).
const block = (b: Box3, f: Faces, opts: { stroke?: Stroke | null } = {}): Shape[] => hatchedBlock(b, f, { ...opts, hatch: false }) // rule: place-faces-flat
const WATER = '#8fc3dd' // pool water: the one blue on the campus
// A civic label shows from this screen width of its building; the smallest, the Coffee Shop, is 24 px wide on a phone's whole campus view.
export const CIVIC_LABEL_PX = 20
const WOOD = shade(C.dough, 0.18)
// The Library's roof, as the stills have it: stone, lighter on the face toward +y.
const STONE: Faces = { top: shade(C.paper, 0.12), left: C.paperLight, right: shade(C.paper, 0.1) }
// A roof in the reds of the stills: its top, its face toward +y, its face toward +x.
const RED: Faces = { top: C.roofSide, left: C.roof, right: C.roofShade } // rule: place-roofs-in-roof-reds
const THIN = ink(0.8)

type V3 = [number, number, number]
const r3 = (n: number) => Math.round(n * 1000) / 1000

class Frame {
  readonly lu: number
  readonly lv: number
  private readonly bx: number
  private readonly by: number
  private readonly onY: boolean
  constructor(readonly c: CivicLayout) {
    this.onY = c.door === 'y'
    this.lu = this.onY ? c.box.w : c.box.d
    this.lv = this.onY ? c.box.d : c.box.w
    this.bx = c.box.x
    this.by = c.box.y
  }
  pt(u: number, v: number, z: number): V3 {
    return this.onY ? [this.bx + u, this.by + v, z] : [this.bx + v, this.by + this.lu - u, z]
  }
  box(u: number, v: number, z: number, du: number, dv: number, h: number): Box3 {
    return this.onY ? { x: this.bx + u, y: this.by + v, z, w: du, d: dv, h } : { x: this.bx + v, y: this.by + this.lu - u - du, z, w: dv, d: du, h }
  }
  // A vertical rectangle facing the viewer on the plane at depth v (the door face by default).
  face(u0: number, u1: number, z0: number, z1: number, fill: Paint, stroke: Stroke | null = ink(0.8), v = this.lv): Shape {
    return this.onY ? faceRect('y', this.by + v, this.bx + u0, this.bx + u1, z0, z1, fill, stroke) : faceRect('x', this.bx + v, this.by + this.lu - u1, this.by + this.lu - u0, z0, z1, fill, stroke)
  }
  text(u: number, z: number, text: string, size: number, fill = C.ink, v = this.lv): Shape {
    return this.onY ? faceText('y', this.bx + u, this.by + v, z, text, size, fill, 'display') : faceText('x', this.bx + v, this.by + this.lu - u, z, text, size, fill, 'display')
  }
  // A vertical rectangle on the plane of the side the viewer also sees, spanning depth v0..v1.
  side(v0: number, v1: number, z0: number, z1: number, fill: Paint, stroke: Stroke | null = ink(0.8)): Shape {
    return this.onY ? faceRect('x', this.bx + this.lu, this.by + v0, this.by + v1, z0, z1, fill, stroke) : faceRect('y', this.by + this.lu, this.bx + v0, this.bx + v1, z0, z1, fill, stroke)
  }
  flat(u0: number, v0: number, u1: number, v1: number, z: number, fill: Paint, stroke: Stroke | null = ink(0.8)): Shape {
    return poly([this.pt(u0, v0, z), this.pt(u1, v0, z), this.pt(u1, v1, z), this.pt(u0, v1, z)], fill, stroke)
  }
  disc(u: number, v: number, z: number, r: number, fill: Paint, stroke: Stroke | null = ink(0.8)): Shape {
    const [x, y] = this.pt(u, v, z)
    return disc(x, y, z, r, fill, stroke)
  }
  // A circle standing on the door face plane (a sign), centred at u, z.
  ring(u: number, z: number, r: number, fill: Paint | null, stroke = ink(0.9), v = this.lv, n = 22): Shape {
    return poly(Array.from({ length: n }, (_, i): V3 => this.pt(u + r * Math.cos((2 * Math.PI * i) / n), v, z + r * Math.sin((2 * Math.PI * i) / n))), fill, stroke)
  }
  // Which way a local direction looks in the world: true when the viewer sees a surface facing it.
  facesViewer(du: number, dv: number): boolean {
    const a = this.pt(0, 0, 0)
    const b = this.pt(du, dv, 0)
    return b[0] - a[0] + (b[1] - a[1]) > 1e-9
  }
  // The side face colour for a surface facing local (du, dv): +y is the lighter face, +x the darker.
  shadeOf(du: number, dv: number, base: string): string {
    const a = this.pt(0, 0, 0)
    const b = this.pt(du, dv, 0)
    return Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]) ? shade(base, 0.22) : base
  }
  // The local u of the end of the building the viewer sees.
  get sideU(): number {
    return this.onY ? this.lu : 0
  }
}

type Made = { id: string; box: Box3; shapes: Shape[]; primary?: boolean }

// ---------------------------------------------------------------- library

// A stone hall with a flat stone roof and a green dome, and a columned portico under a
// pediment, reached by three steps.
function library(f: Frame): Made[] {
  const { lu, lv } = f
  const out: Made[] = []
  const STEPS_D = 2.4
  const PORT_D = 2.6
  const PW = 5 // half the width of the portico
  const slabD = lv - STEPS_D
  const bodyD = slabD - PORT_D
  const mid = lu / 2
  const z0 = STAND + 0.4
  const stone = { top: C.paperLight, left: shade(C.dough, 0.05), right: shade(C.dough, 0.25) }
  const slab = f.box(0, 0, STAND, lu, slabD, 0.4)
  out.push({ id: 'slab', box: slab, shapes: block(slab, stone) })
  for (let k = 0; k < 3; k++) {
    const b = f.box(mid - PW + 0.4, slabD + k * 0.8, STAND, 2 * PW - 0.8, 0.8, 0.4 - 0.13 * k)
    out.push({ id: `step-${k}`, box: b, shapes: block(b, stone) })
  }
  const body = f.box(0, 0, z0, lu, bodyD, WALL_H - z0)
  const shapes = block(body, { top: C.paperLight, left: C.doughTint, right: shade(C.doughTint, 0.15) })
  shapes.push(f.face(mid - 1.1, mid + 1.1, z0, z0 + 2.4, shade(C.dough, 0.25), ink(0.8), bodyD))
  shapes.push(f.face(mid - 3.2, mid + 3.2, z0 + 2.55, z0 + 3.05, C.paperLight, ink(0.8), bodyD))
  shapes.push(f.text(mid - 1.5, z0 + 2.62, 'Library', 0.4, C.ink, bodyD))
  // Tall windows either side of the portico, a shelf of books across each.
  for (const s of [-1, 1]) {
    for (let u = mid + s * (PW + 1.9); u > 1 && u < lu - 1; u += s * 2.6) {
      shapes.push(f.face(u - 0.7, u + 0.7, z0 + 0.7, z0 + 2.3, C.glass, ink(0.8), bodyD)) // rule: place-windows-glass
      shapes.push(f.face(u - 0.7, u + 0.7, z0 + 1.5, z0 + 1.56, C.tomato, null, bodyD))
    }
  }
  for (let k = 0; k < 3; k++) {
    const v = ((k + 0.5) * bodyD) / 3
    shapes.push(f.side(v - 0.6, v + 0.6, z0 + 0.7, z0 + 2.3, C.glass))
    shapes.push(f.side(v - 0.6, v + 0.6, z0 + 1.5, z0 + 1.56, C.tomato, null))
  }
  out.push({ id: 'body', box: body, shapes })
  const COLS = 4
  for (let k = 0; k < COLS; k++) {
    const u = mid - PW + 0.6 + ((2 * PW - 1.2 - 0.9) * k) / (COLS - 1)
    const col = f.box(u, bodyD + PORT_D - 1.1, z0, 0.9, 0.9, WALL_H - z0)
    out.push({ id: `column-${k}`, box: col, shapes: block(col, faces(C.paperLight)) })
  }
  // The pediment over the columns: a gable whose triangle faces the door.
  const PH = 2.0
  const pv1 = bodyD + PORT_D + 0.3
  const pu0 = mid - PW - 0.4
  const pu1 = mid + PW + 0.4
  const ped = f.box(pu0, bodyD, WALL_H, pu1 - pu0, pv1 - bodyD, PH)
  const uvis = f.sideU === 0 ? pu0 : pu1
  out.push({
    id: 'pediment',
    box: ped,
    shapes: [
      poly([f.pt(uvis, bodyD, WALL_H), f.pt(uvis, pv1, WALL_H), f.pt(mid, pv1, WALL_H + PH), f.pt(mid, bodyD, WALL_H + PH)], f.sideU === 0 ? STONE.left : STONE.right),
      poly([f.pt(pu0, pv1, WALL_H), f.pt(pu1, pv1, WALL_H), f.pt(mid, pv1, WALL_H + PH)], C.doughTint, ink()),
      f.ring(mid, WALL_H + PH * 0.34, 0.42, C.glass, ink(0.8), pv1),
    ],
  })
  // The flat roof over the hall, the building's named button at campus zoom.
  const roof = f.box(-0.3, -0.3, WALL_H, lu + 0.6, bodyD + 0.3, 0.5)
  out.push({ id: 'roof', box: roof, shapes: block(roof, STONE), primary: true }) // rule: library-roof-stone
  // A drum and dome on the roof.
  const DR = 2.4
  const dz = WALL_H + 0.5
  const drum = f.box(mid - DR, bodyD / 2 - DR, dz, 2 * DR, 2 * DR, 1.0)
  const [cx, cy] = f.pt(mid, bodyD / 2, 0)
  const top = project(cx, cy, dz + 1.0)
  const R = DR * Math.SQRT2
  const dome: number[] = []
  for (let i = 0; i <= 20; i++) {
    const a = (Math.PI * i) / 20
    dome.push(r3(top.x + R * Math.cos(a)), r3(top.y - R * 0.95 * Math.sin(a)))
  }
  const domeShape: Shape = { kind: 'poly', pts: dome, fill: shade(C.basil, -0.15), stroke: ink(1) }
  const rib: Shape = { kind: 'line', pts: [r3(top.x), r3(top.y), r3(top.x), r3(top.y - R * 0.95)], stroke: ink(0.7) }
  const dh = (R * 0.95) / ZS + 0.2
  out.push({ id: 'dome', box: { ...drum, h: 1.0 + dh }, shapes: [...block(drum, { top: C.paperLight, left: C.doughTint, right: shade(C.doughTint, 0.15) }), domeShape, rib] })
  return out
}

// ---------------------------------------------------------------- stadium

const FORE = 2.6 // the forecourt in front of the bowl
const TOWER_TOP = 5.2 // the top of the floodlight towers; 7.0 before the lot came down to 20 by 14 (doc-19 section 6)

function stadium(f: Frame): Made[] {
  const { lu, lv } = f
  const out: Made[] = []
  const bv = lv - FORE
  const cu = lu / 2
  const cv = bv / 2
  const a = lu / 2 - 0.2
  const b = bv / 2 - 0.2
  const N = 24
  const ringAt = (inset: number, z: number): V3[] => Array.from({ length: N }, (_, i): V3 => f.pt(cu + (a - inset) * Math.cos((2 * Math.PI * i) / N), cv + (b - inset) * Math.sin((2 * Math.PI * i) / N), z))
  const seen = (i: number) => {
    const t = (2 * Math.PI * (i + 0.5)) / N
    return f.facesViewer(Math.cos(t) / a, Math.sin(t) / b)
  }
  const RIM = 2.3
  const TIERS: [number, number][] = [[0, RIM], [1.2, 1.75], [2.4, 1.2], [3.6, 0.75]]
  const GROUND = STAND + 0.01
  // The pitch, a flat decal at the bottom of the bowl.
  const ia = a - 3.6
  const ib = b - 3.6
  const k = 0.68
  const pu = ia * k
  const pvv = ib * k
  const longU = pu >= pvv
  const L = longU ? pu : pvv
  const W = longU ? pvv : pu
  const P = (s: number, t: number, z = GROUND + 0.001): V3 => (longU ? f.pt(cu + s, cv + t, z) : f.pt(cu + t, cv + s, z))
  const pitch = f.box(cu - (longU ? L : W), cv - (longU ? W : L), STAND, 2 * (longU ? L : W), 2 * (longU ? W : L), 0.01)
  const white: Stroke = { color: C.paperLight, width: 1.3, unit: 'px', join: 'round' }
  const pitchShapes: Shape[] = [
    poly([P(-L, -W), P(L, -W), P(L, W), P(-L, W)], { pattern: 'checker', a: shade(C.basil, -0.25), b: shade(C.basil, -0.1), cell: 1.2 }, ink(1)),
    line([P(0, -W), P(0, W)], white),
    line([P(-L, -W * 0.5), P(-L * 0.78, -W * 0.5), P(-L * 0.78, W * 0.5), P(-L, W * 0.5)], white),
    line([P(L, -W * 0.5), P(L * 0.78, -W * 0.5), P(L * 0.78, W * 0.5), P(L, W * 0.5)], white),
    poly(Array.from({ length: 18 }, (_, i) => P(W * 0.4 * Math.cos((2 * Math.PI * i) / 18), W * 0.4 * Math.sin((2 * Math.PI * i) / 18))), null, white),
  ]
  for (const e of [-1, 1]) pitchShapes.push(line([P(e * L, -W * 0.18, 0), P(e * L, -W * 0.18, 1.1), P(e * L, W * 0.18, 1.1), P(e * L, W * 0.18, 0)], ink(1.2)))
  out.push({ id: 'pitch', box: pitch, shapes: pitchShapes })

  // The bowl: far tiers first (seen from inside), then the near wall and rim.
  const quad = (r0: V3[], r1: V3[], i: number, fill: string, stroke = ink(0.7)): Shape => poly([r0[i]!, r0[(i + 1) % N]!, r1[(i + 1) % N]!, r1[i]!], fill, stroke)
  const shapes: Shape[] = []
  const tower = (u: number, v: number): Shape[] => [
    line([f.pt(u, v, STAND), f.pt(u, v, 4.4)], ink(1.8)),
    poly([f.pt(u - 0.7, v, 4.4), f.pt(u + 0.7, v, 4.4), f.pt(u + 0.7, v, TOWER_TOP), f.pt(u - 0.7, v, TOWER_TOP)], C.cheese, ink(0.9)),
  ]
  const corners: [number, number][] = [[0.4, 0.4], [lu - 0.4, 0.4], [0.4, bv - 0.4], [lu - 0.4, bv - 0.4]]
  const depthOf = (c: [number, number]) => f.pt(c[0], c[1], 0)[0] + f.pt(c[0], c[1], 0)[1]
  const sorted = [...corners].sort((p, q) => depthOf(p) - depthOf(q))
  for (const c of sorted.slice(0, 2)) shapes.push(...tower(...c))
  for (let t = 0; t < TIERS.length - 1; t++) {
    const r0 = ringAt(TIERS[t]![0], TIERS[t]![1])
    const r1 = ringAt(TIERS[t + 1]![0], TIERS[t + 1]![1])
    for (let i = 0; i < N; i++) if (!seen(i)) shapes.push(quad(r0, r1, i, (i + t) % 2 === 0 ? C.tomato : C.cheese, ink(0.6)))
  }
  const base = ringAt(0, STAND + 0.01)
  const rim = ringAt(0, RIM)
  const inner = ringAt(1.0, RIM)
  for (let i = 0; i < N; i++) {
    if (!seen(i)) continue
    const t = (2 * Math.PI * (i + 0.5)) / N
    shapes.push(quad(base, rim, i, f.shadeOf(Math.cos(t) / a, Math.sin(t) / b, C.doughTint), ink(0.9)))
    shapes.push(quad(rim, inner, i, C.paperLight, ink(0.8)))
  }
  for (const c of sorted.slice(2)) shapes.push(...tower(...c))
  const bowl = f.box(0, 0, STAND + 0.02, lu, bv, TOWER_TOP - STAND - 0.02)
  out.push({ id: 'bowl', box: bowl, shapes, primary: true })

  // The entrance gate in the forecourt, with the name across it.
  const gu = Math.min(3.4, lu / 2 - 1)
  const gate = f.box(cu - gu, lv - 1.8, STAND, 2 * gu, 0.8, 3.6)
  const gs: Shape[] = []
  for (const s of [-1, 1]) gs.push(...block(f.box(cu + s * gu - (s < 0 ? 0 : 0.7), lv - 1.8, STAND, 0.7, 0.8, 2.6), faces(C.olive)))
  gs.push(...block(f.box(cu - gu, lv - 1.8, STAND + 2.6, 2 * gu, 0.8, 1.0), { top: C.paperLight, left: C.roof, right: C.roofShade }))
  gs.push(f.text(cu - gu + 0.7, STAND + 2.85, 'Stadium', 0.52, C.paperLight, lv - 1.0))
  out.push({ id: 'gate', box: gate, shapes: gs })
  return out
}

// ---------------------------------------------------------------- pool

function pool(f: Frame): Made[] {
  const { lu, lv } = f
  const out: Made[] = []
  const deck = f.box(0, 0, STAND, lu, lv, 0.3)
  out.push({ id: 'deck', box: deck, shapes: block(deck, { top: { pattern: 'checker', a: C.paperLight, b: C.doughTint, cell: 1 }, left: shade(C.dough, 0.05), right: shade(C.dough, 0.25) }), primary: true })
  const z = STAND + 0.3
  const wu0 = 1.6
  const wu1 = lu - 1.6
  const wv0 = 2.6
  const wv1 = lv - 4.2
  const water = f.box(wu0, wv0, z, wu1 - wu0, wv1 - wv0, 0.14)
  out.push({ id: 'water', box: water, shapes: block(water, { top: { pattern: 'grid', a: WATER, b: shade(WATER, 0.3), cell: 1 }, left: shade(C.paperLight, 0), right: shade(C.paperLight, 0.12) }) })
  const zl = z + 0.14
  const LANES = 4
  for (let k = 1; k <= LANES - 1; k++) {
    const v = wv0 + ((wv1 - wv0) * k) / LANES
    const pts: V3[] = [f.pt(wu0 + 0.15, v, zl + 0.02), f.pt(wu1 - 0.15, v, zl + 0.02)]
    const shapes: Shape[] = [line(pts, ink(1.1))]
    for (let i = 0; i < 9; i++) shapes.push(f.disc(wu0 + 0.7 + ((wu1 - wu0 - 1.4) * i) / 8, v, zl + 0.02, 0.17, i % 2 === 0 ? C.tomato : C.paperLight, ink(0.6)))
    out.push({ id: `lane-${k - 1}`, box: f.box(wu0 + 0.1, v - 0.2, zl, wu1 - wu0 - 0.2, 0.4, 0.06), shapes })
  }
  // The diving board at the back, a ladder at the side.
  const board = f.box(lu / 2 - 0.5, 0.3, z, 1, 2.0, 0.5)
  out.push({ id: 'board', box: board, shapes: [...block(board, faces(C.olive)), f.flat(lu / 2 - 0.5, 0.3, lu / 2 + 0.5, 2.3, z + 0.5, C.cheese, ink(0.8))] })
  // Loungers and a parasol on the front apron, and a sign.
  for (let k = 0; k < 2; k++) {
    const b = f.box(1.2 + k * 3, lv - 2.6, z, 1.1, 2.2, 0.35)
    out.push({ id: `lounger-${k}`, box: b, shapes: [...block(b, faces(k ? C.cheese : C.tomatoTint)), f.flat(1.2 + k * 3 + 0.1, lv - 2.5, 1.2 + k * 3 + 1.0, lv - 1.2, z + 0.35, C.paperLight, ink(0.6))] })
  }
  const para = f.box(lu - 5.2, lv - 3.0, z, 2.2, 2.2, 2.8)
  const pu = lu - 4.1
  const pv = lv - 1.9
  const canopy: V3[] = Array.from({ length: 12 }, (_, i) => f.pt(pu + 1.1 * Math.cos((2 * Math.PI * i) / 12), pv + 1.1 * Math.sin((2 * Math.PI * i) / 12), z + 2.4))
  out.push({
    id: 'umbrella',
    box: para,
    shapes: [line([f.pt(pu, pv, z), f.pt(pu, pv, z + 2.8)], ink(1.4)), poly(canopy, C.tomato, ink(0.9)), poly([f.pt(pu, pv, z + 2.8), canopy[0]!, canopy[3]!], C.paperLight, ink(0.7)), poly([f.pt(pu, pv, z + 2.8), canopy[6]!, canopy[9]!], C.paperLight, ink(0.7))],
  })
  const sign = f.box(lu - 2.6, lv - 1.0, z, 2.2, 0.4, 1.7)
  out.push({
    id: 'sign',
    box: sign,
    shapes: [...block(sign, faces(C.olive)), f.face(lu - 2.5, lu - 0.5, z + 0.5, z + 1.5, C.paperLight, ink(0.8), lv - 0.6), f.text(lu - 2.3, z + 0.82, 'Pool', 0.5, C.ink, lv - 0.6)],
  })
  return out
}

// ---------------------------------------------------------------- hang out

function hangout(f: Frame): Made[] {
  const { lu, lv } = f
  const out: Made[] = []
  const deck = f.box(0, 0, STAND, lu, lv, 0.35)
  const dshapes = block(deck, { top: WOOD, left: shade(WOOD, 0.2), right: shade(WOOD, 0.4) })
  for (let k = 1; k < lu; k++) dshapes.push(line([f.pt(k, 0, STAND + 0.35), f.pt(k, lv, STAND + 0.35)], ink(0.4)))
  out.push({ id: 'deck', box: deck, shapes: dshapes, primary: true })
  const z = STAND + 0.35
  // Four benches round a low table, and a beanbag or two.
  const bench = (id: string, u: number, v: number, du: number, dv: number, backAt: 'back' | 'front' | 'left' | 'right'): Made => {
    const seat = f.box(u, v, z + 0.45, du, dv, 0.15)
    const legs = [f.box(u + 0.15, v + 0.1, z, 0.2, dv - 0.2, 0.45), f.box(u + du - 0.35, v + 0.1, z, 0.2, dv - 0.2, 0.45)]
    const back =
      backAt === 'back' ? f.box(u, v, z + 0.6, du, 0.18, 0.8) : backAt === 'front' ? f.box(u, v + dv - 0.18, z + 0.6, du, 0.18, 0.8) : backAt === 'left' ? f.box(u, v, z + 0.6, 0.18, dv, 0.8) : f.box(u + du - 0.18, v, z + 0.6, 0.18, dv, 0.8)
    return {
      id,
      box: f.box(u, v, z, du, dv, 1.4),
      shapes: [...legs.flatMap((l) => block(l, faces(C.inkSoft))), ...block(seat, faces(C.dough)), ...block(back, faces(C.olive))],
    }
  }
  const cu = lu / 2
  const cv = lv / 2 + 0.2
  out.push(bench('bench-0', cu - 2.6, cv - 3.6, 5.2, 1.3, 'back'))
  out.push(bench('bench-1', cu - 2.6, cv + 2.2, 5.2, 1.3, 'front'))
  out.push(bench('bench-2', 1.2, cv - 1.3, 1.3, 2.6, 'left'))
  out.push(bench('bench-3', lu - 2.5, cv - 1.3, 1.3, 2.6, 'right'))
  const table = f.box(cu - 1.0, cv - 0.8, z, 2, 1.6, 0.7)
  out.push({ id: 'table', box: table, shapes: [...block({ ...table, h: 0.6, d: table.d, w: table.w }, faces(C.dough)), f.disc(cu, cv, z + 0.7, 0.45, C.paperLight, ink(0.6))] })
  // String lights: four posts and a ring of cord with bulbs.
  const POST = 3.5
  const pc: [number, number][] = [[0.6, 0.6], [lu - 0.9, 0.6], [0.6, lv - 0.9], [lu - 0.9, lv - 0.9]]
  pc.forEach(([u, v], k) => {
    const b = f.box(u, v, z, 0.3, 0.3, POST)
    out.push({ id: `post-${k}`, box: b, shapes: block(b, faces(C.olive)) })
  })
  const top = z + POST
  const ends = pc.map(([u, v]) => [u + 0.15, v + 0.15] as [number, number])
  const cords: [[number, number], [number, number]][] = [[ends[0]!, ends[1]!], [ends[1]!, ends[3]!], [ends[3]!, ends[2]!], [ends[2]!, ends[0]!], [ends[0]!, ends[3]!], [ends[1]!, ends[2]!]]
  const ls: Shape[] = []
  cords.forEach(([p, q], ci) => {
    const list: V3[] = []
    const SAG = ci < 4 ? 0.5 : 0.9
    for (let i = 0; i <= 12; i++) {
      const t = i / 12
      list.push(f.pt(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, top - SAG * Math.sin(Math.PI * t)))
    }
    ls.push(line(list, ink(0.8)))
    for (let i = 1; i < 12; i += 2) {
      const t = i / 12
      ls.push(f.disc(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, top - SAG * Math.sin(Math.PI * t) - 0.12, 0.13, (i + ci) % 4 === 1 ? C.cheese : (i + ci) % 4 === 3 ? C.tomatoTint : C.paperLight, ink(0.5)))
    }
  })
  out.push({ id: 'lights', box: f.box(0.4, 0.4, top, lu - 0.8, lv - 0.8, 0.2), shapes: ls })
  const sign = f.box(lu - 4.6, lv - 0.7, z, 3.6, 0.35, 1.4)
  out.push({
    id: 'sign',
    box: sign,
    shapes: [...block(sign, faces(C.olive)), f.face(lu - 4.5, lu - 1.1, z + 0.35, z + 1.3, C.paperLight, ink(0.8), lv - 0.35), f.text(lu - 4.3, z + 0.62, 'Hang Out', 0.5, C.ink, lv - 0.35)],
  })
  return out
}

// ---------------------------------------------------------------- shops

function shop(f: Frame, kind: 'pizza' | 'coffee'): Made[] {
  const { lu, lv } = f
  const out: Made[] = []
  const pizza = kind === 'pizza'
  const stripe = pizza ? C.tomato : C.basil
  const FRONT = 2.4
  const bodyD = lv - FRONT
  const BODY_TOP = 3.2
  const wall = pizza ? C.doughTint : C.paperLight
  const body = f.box(0, 0, STAND, lu, bodyD, BODY_TOP - STAND)
  const mid = lu / 2
  const shapes = block(body, { top: C.paperLight, left: wall, right: shade(wall, 0.15) })
  // A brick base under the windows, on the door face and on the side the viewer sees, as the halls have.
  shapes.push(f.face(0, lu, STAND, STAND + 0.7, f.shadeOf(0, 1, C.brick), THIN, bodyD)) // rule: place-brick-base
  shapes.push(f.side(0, bodyD, STAND, STAND + 0.7, f.shadeOf(f.sideU === 0 ? -1 : 1, 0, C.brick), THIN))
  shapes.push(f.face(mid - 0.8, mid + 0.8, STAND, STAND + 2.0, shade(pizza ? C.roof : C.basil, 0.25), ink(0.8), bodyD))
  shapes.push(f.disc(mid + 0.45, bodyD, STAND + 1.0, 0.07, C.cheese, ink(0.5)))
  for (const s of [-1, 1]) shapes.push(f.face(mid + s * 2.3 - 0.8, mid + s * 2.3 + 0.8, STAND + 0.7, STAND + 1.8, pizza && s === 1 ? C.cheese : C.glass, ink(0.8), bodyD)) // rule: pizza-oven-window-glows
  const name = pizza ? 'Pizza Center' : 'Coffee Shop'
  shapes.push(f.face(1.0, lu - 1.0, 2.5, 3.1, C.paperLight, ink(0.8), bodyD))
  shapes.push(f.text(mid - name.length * 0.13, 2.62, name, 0.46, C.ink, bodyD))
  for (let k = 0; k < 2; k++) {
    const v = ((k + 0.5) * bodyD) / 2
    shapes.push(f.side(v - 0.7, v + 0.7, STAND + 0.8, STAND + 2.0, C.glass))
  }
  // The kitchen door of the Pizza Center, on the side the viewer sees, between the two side windows.
  if (pizza) shapes.push(f.side(bodyD / 2 - 0.6, bodyD / 2 + 0.6, STAND, STAND + 2.0, shade(C.roof, 0.25), ink(0.8))) // rule: pizza-has-a-kitchen-door
  out.push({ id: 'body', box: body, shapes })

  // The awning: a striped slope from the wall out over the door, with a scalloped edge.
  const A_OUT = FRONT - 0.2
  const awn = f.box(0.3, bodyD, 1.45, lu - 0.6, A_OUT, 0.95)
  const aw: Shape[] = []
  const STRIPES = Math.max(6, Math.round(lu / 1.2) | 1)
  const sw = (lu - 0.6) / STRIPES
  for (let k = 0; k < STRIPES; k++) {
    const u0 = 0.3 + k * sw
    const col = k % 2 === 0 ? stripe : C.paperLight
    aw.push(poly([f.pt(u0, bodyD, 2.4), f.pt(u0 + sw, bodyD, 2.4), f.pt(u0 + sw, bodyD + A_OUT, 1.75), f.pt(u0, bodyD + A_OUT, 1.75)], col, ink(0.7)))
    aw.push(poly([f.pt(u0, bodyD + A_OUT, 1.75), f.pt(u0 + sw, bodyD + A_OUT, 1.75), f.pt(u0 + sw / 2, bodyD + A_OUT, 1.45)], col, ink(0.7)))
  }
  out.push({ id: 'awning', box: awn, shapes: aw })

  const roof = f.box(-0.3, -0.3, BODY_TOP, lu + 0.6, bodyD + 0.6, WALL_H + 0.4 - BODY_TOP)
  out.push({ id: 'roof', box: roof, shapes: block(roof, pizza ? RED : { top: shade(C.basil, 0.1), left: C.basil, right: shade(C.basil, 0.25) }), primary: true })

  // The sign on the roof, at the front edge: a pizza, or a cup.
  const SZ = WALL_H + 0.4
  const R = 1.5
  const su = mid
  const sv = bodyD - 0.2
  const sb = f.box(su - R - 0.2, sv - 0.1, SZ, 2 * R + 0.4, 0.4, 2 * R + 0.9)
  const ss: Shape[] = []
  const cz = SZ + 0.9 + R
  for (const s of [-1, 1]) ss.push(...block(f.box(su + s * (R * 0.55) - 0.1, sv, SZ, 0.2, 0.2, 0.9), faces(C.olive)))
  if (pizza) {
    ss.push(f.ring(su, cz, R, C.dough, ink(1.1), sv + 0.1))
    ss.push(f.ring(su, cz, R * 0.82, C.cheese, ink(0.7), sv + 0.12))
    for (const [du, dz] of [[-0.5, 0.45], [0.55, 0.5], [0.05, -0.15], [-0.6, -0.6], [0.6, -0.55]] as const) ss.push(f.ring(su + du, cz + dz, 0.26, C.tomato, ink(0.6), sv + 0.14, 10))
    for (const a of [0.4, 1.5, 2.6, 3.7, 4.8]) ss.push(line([f.pt(su, sv + 0.15, cz), f.pt(su + R * 0.82 * Math.cos(a), sv + 0.15, cz + R * 0.82 * Math.sin(a))], ink(0.6)))
  } else {
    const at = (du: number, dz: number, d = 0.1): V3 => f.pt(su + du, sv + d, cz + dz)
    // A cup on a saucer, with a handle and steam.
    ss.push(f.disc(su, sv + 0.1, cz - 1.05, 1.1, C.dough, ink(0.9)))
    ss.push(poly([at(-1.1, 0.45), at(1.1, 0.45), at(0.8, -1.05), at(-0.8, -1.05)], C.paperLight, ink(1.1)))
    ss.push(poly([at(-1.1, 0.45), at(1.1, 0.45), at(1.05, 0.2), at(-1.05, 0.2)], C.tomato, ink(0.7)))
    ss.push(f.ring(su + 1.3, cz - 0.3, 0.5, null, ink(1.2), sv + 0.1, 12))
    for (const du of [-0.5, 0.05, 0.6]) {
      const list: V3[] = []
      for (let i = 0; i <= 8; i++) list.push(f.pt(su + du + 0.16 * Math.sin(i * 1.2 + du * 3), sv + 0.1, cz + 0.65 + (1.2 * i) / 8))
      ss.push(line(list, ink(0.9)))
    }
  }
  out.push({ id: 'sign', box: sb, shapes: ss })
  return out
}

// ---------------------------------------------------------------- meditation room

// A garden pavilion at the back right, four posts under a green roof, and a
// still pond with lily pads and stepping stones in front of it. Calm on purpose:
// soft greens, one blue, nothing loud.
function meditation(f: Frame): Made[] {
  const { lu, lv } = f
  const out: Made[] = []
  const grass = f.box(0, 0, STAND, lu, lv, 0.3)
  out.push({ id: 'garden', box: grass, shapes: block(grass, { top: C.basilTint, left: shade(C.basil, -0.1), right: shade(C.basil, 0.15) }), primary: true })
  const z = STAND + 0.3

  // The pond: a stone rim, then the water a little above it, like the pool's.
  const pu0 = 1.0
  const pu1 = 7.0
  const pv0 = 5.2
  const pv1 = lv - 1.6
  const rim = f.box(pu0 - 0.35, pv0 - 0.35, z, pu1 - pu0 + 0.7, pv1 - pv0 + 0.7, 0.16)
  out.push({ id: 'rim', box: rim, shapes: block(rim, faces(C.doughTint)) })
  const water = f.box(pu0, pv0, z + 0.16, pu1 - pu0, pv1 - pv0, 0.06)
  out.push({ id: 'pond', box: water, shapes: block(water, { top: { pattern: 'grid', a: WATER, b: shade(WATER, 0.3), cell: 1.4 }, left: shade(WATER, 0.1), right: shade(WATER, 0.3) }) })
  const zw = z + 0.22
  // Lily pads, a cheese flower on the second, and two ripples.
  const pads: [number, number, number][] = [[2.6, 7.6, 0.55], [5.6, 9.2, 0.45], [4.4, 6.6, 0.4]]
  pads.forEach(([u, v, r], k) => {
    const shapes: Shape[] = [f.disc(u, v, zw + 0.02, r, C.basil, ink(0.6))]
    if (k === 1) shapes.push(f.disc(u, v, zw + 0.06, 0.16, C.cheese, ink(0.5)))
    out.push({ id: `pad-${k}`, box: f.box(u - r, v - r, zw, 2 * r, 2 * r, 0.08), shapes })
  })
  out.push({ id: 'ripple-0', box: f.box(1.8, 10.0, zw, 2.4, 0.6, 0.04), shapes: [line([f.pt(1.9, 10.3, zw + 0.02), f.pt(2.6, 10.1, zw + 0.02), f.pt(3.3, 10.4, zw + 0.02), f.pt(4.0, 10.2, zw + 0.02)], ink(0.5))] })
  out.push({ id: 'ripple-1', box: f.box(6.0, 6.5, zw, 0.8, 0.4, 0.04), shapes: [line([f.pt(6.1, 6.6, zw + 0.02), f.pt(6.7, 6.8, zw + 0.02)], ink(0.5))] })
  // Stepping stones from the pond's edge towards the pavilion.
  const stones: [number, number][] = [[9.0, 8.2], [10.2, 7.0], [11.2, 6.0]]
  stones.forEach(([u, v], k) => {
    out.push({ id: `stone-${k}`, box: f.box(u - 0.5, v - 0.4, z, 1, 0.8, 0.08), shapes: [f.disc(u, v, z + 0.08, 0.5, C.doughTint, ink(0.7))] })
  })

  // The pavilion: a low floor, four posts, a roof with a cap, a cushion to sit on.
  const fu = 7.6
  const fv = 0.8
  const fw = 5.6
  const fd = 4.6
  const floor = f.box(fu, fv, z, fw, fd, 0.25)
  out.push({ id: 'floor', box: floor, shapes: block(floor, { top: WOOD, left: shade(WOOD, 0.2), right: shade(WOOD, 0.4) }) })
  const pz = z + 0.25
  const PH = 2.5
  const posts: [number, number][] = [[fu + 0.3, fv + 0.3], [fu + fw - 0.6, fv + 0.3], [fu + 0.3, fv + fd - 0.6], [fu + fw - 0.6, fv + fd - 0.6]]
  posts.forEach(([u, v], k) => {
    const b = f.box(u, v, pz, 0.3, 0.3, PH)
    out.push({ id: `post-${k}`, box: b, shapes: block(b, faces(C.olive)) })
  })
  const rz = pz + PH
  const roof = f.box(fu - 0.5, fv - 0.5, rz, fw + 1, fd + 1, 0.45)
  out.push({ id: 'roof', box: roof, shapes: block(roof, { top: shade(C.basil, -0.2), left: C.basil, right: shade(C.basil, 0.25) }) })
  const cap = f.box(fu + fw / 2 - 1.2, fv + fd / 2 - 1.0, rz + 0.45, 2.4, 2.0, 0.5)
  out.push({ id: 'cap', box: cap, shapes: block(cap, { top: shade(C.basil, -0.35), left: shade(C.basil, 0.05), right: shade(C.basil, 0.3) }) })
  const cu = fu + fw / 2
  const cv = fv + fd / 2 + 0.2
  out.push({ id: 'cushion', box: f.box(cu - 0.6, cv - 0.5, pz, 1.2, 1.0, 0.18), shapes: [f.disc(cu, cv, pz + 0.18, 0.62, C.tomatoTint, ink(0.7)), f.disc(cu, cv, pz + 0.2, 0.3, C.doughTint, ink(0.4))] })

  // A sign by the path, at the front.
  const sign = f.box(lu - 6.4, lv - 1.0, z, 5.4, 0.4, 1.7)
  out.push({
    id: 'sign',
    box: sign,
    shapes: [...block(sign, faces(C.olive)), f.face(lu - 6.3, lu - 1.1, z + 0.5, z + 1.5, C.paperLight, ink(0.8), lv - 0.6), f.text(lu - 5.9, z + 0.82, 'Meditation', 0.5, C.ink, lv - 0.6)],
  })
  return out
}

// ---------------------------------------------------------------- the part

const DRAW: Record<string, (f: Frame) => Made[]> = {
  meditation,
  library,
  stadium,
  pool,
  hangout,
  pizza: (f) => shop(f, 'pizza'),
  coffee: (f) => shop(f, 'coffee'),
}

// One amenity: its items, its target (clicking flies there, then opens its
// window) and its label.
export function placePart(c: CivicLayout, art: ArtAsset[] = []): Part {
  const f = new Frame(c)
  // One rule decides: a place is drawn by a picture when the art holds an asset for it, otherwise by its drawing (doc-19 section 3).
  const picture = art.find((a) => a.place === c.id) // rule: art-off-without-files
  const made = picture ? [] : (DRAW[c.id] ?? (() => []))(f)
  const items: DrawItem[] = picture
    ? [placePicture(picture, c)]
    : made.map((m) => ({
        id: `${c.id}/${m.id}`,
        box: m.box,
        shapes: m.shapes, // rule: place-outlines-crisp
        hit: c.id,
        ...(m.primary ? { primary: true } : {}),
      }))
  const credits: Credit[] = picture?.licence === 'icograms-basic' && picture.credit ? [picture.credit] : [] // rule: credit-with-the-art
  const targets = new Map<string, Target>()
  targets.set(c.id, { id: c.id, level: 'civic', name: c.title, title: c.title, frame: c.box, parent: 'campus', visit: `/place/${c.id}` })
  const labels: Label[] = [
    {
      id: `${c.id}/label`,
      level: 'course',
      text: c.title,
      at: { x: c.box.x + c.box.w / 2, y: c.box.y + c.box.d / 2, z: c.box.z },
      spots: buildingNameSpots(items, c.box, c.title),
      ref: c.id,
      building: -1,
      minPx: CIVIC_LABEL_PX,
      civic: true,
    },
  ]
  return { items, targets, labels, credits }
}
