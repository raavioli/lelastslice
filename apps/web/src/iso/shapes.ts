// Shape builders: world geometry in, draw list shapes (iso units) out.
import { ink, type Paint, type Shape, type Stroke } from './drawlist'
import { project, ZS, type Box3 } from './iso'

// House palette (the-look tokens.css; brand/README.md).
export const C = {
  paper: '#f8f0df',
  paperLight: '#faf6ef',
  ink: '#2b2b2b',
  inkSoft: '#5a5650',
  tomato: '#c4472f',
  cheese: '#f2cf5b',
  basil: '#3e7c4f',
  olive: '#7a7f3a',
  dough: '#e8c07d',
  tomatoTint: '#f3d3c9',
  basilTint: '#d3e4d6',
  doughTint: '#f4e2bd',
  water: '#cfe1e4',
  // The island campus (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Piece catalogue").
  sea: '#a3d2da',
  seaDeep: '#92c7d1',
  lawn: '#c5deb1',
  lawnDark: '#aed29f',
  leaf: '#5fa069',
  glass: '#bfe3ea',
  // The A4 look (the same spec, "The A4 look"): a roof's lit slope, its slope toward +x, its far slope; lit brick.
  roof: '#c4472f', // rule: roof-reds-are-tokens
  roofSide: '#ac432e',
  roofShade: '#963f2e',
  brick: '#d1715d',
  // The peninsula ground (LLS-171 slice 1, spec section 5): sand, shallows, quay stone, the second tree greens, bark.
  sand: '#f1dcae',
  shallows: '#bfe0e2',
  stone: '#ddd4c0',
  stoneSide: '#bfb49d',
  stoneDark: '#a2977f',
  leafLight: '#8fc486',
  pine: '#2f6a48',
  pineLight: '#4d8a5c',
  bark: '#7b5a3c',
}

// Blend a colour toward ink (t > 0) or toward paper (t < 0).
export function shade(hex: string, t: number): string {
  const to = t >= 0 ? [43, 43, 43] : [250, 246, 239]
  const k = Math.abs(t)
  const n = parseInt(hex.slice(1), 16)
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v, i) => Math.round(v + (to[i]! - v) * k))
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`
}

const r3 = (n: number) => Math.round(n * 1000) / 1000

export function flat(list: [number, number, number][]): number[] {
  const out: number[] = []
  for (const [x, y, z] of list) {
    const p = project(x, y, z)
    out.push(r3(p.x), r3(p.y))
  }
  return out
}

export const poly = (list: [number, number, number][], fill: Paint | null, stroke: Stroke | null = ink(), hatch = false): Shape => ({
  kind: 'poly',
  pts: flat(list),
  fill,
  stroke,
  ...(hatch ? { hatch } : {}),
})

export const line = (list: [number, number, number][], stroke: Stroke): Shape => ({ kind: 'line', pts: flat(list), stroke })

export type Faces = { top: Paint; left: Paint; right: Paint }

// Two shades for the side faces: +y ("left") at base, +x ("right") darker.
export const faces = (base: string, top?: string): Faces => ({ top: top ?? shade(base, -0.35), left: base, right: shade(base, 0.22) })

// The three faces a viewer at +x +y +z sees: +y (left), +x (right), top.
export function block(b: Box3, f: Faces, opts: { hatch?: boolean; stroke?: Stroke | null } = {}): Shape[] {
  const { x, y, z, w, d, h } = b
  const s = opts.stroke === undefined ? ink() : opts.stroke
  return [
    poly([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]], f.left, s),
    poly([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]], f.right, s, opts.hatch ?? true),
    poly([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]], f.top, s),
  ]
}

// A horizontal rectangle at height z.
export const flatRect = (x0: number, y0: number, x1: number, y1: number, z: number, fill: Paint, stroke: Stroke | null = ink()): Shape =>
  poly([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], fill, stroke)

// A rectangle on a vertical face: face 'y' is the plane y = at (spanning x),
// face 'x' is the plane x = at (spanning y).
export function faceRect(face: 'x' | 'y', at: number, u0: number, u1: number, z0: number, z1: number, fill: Paint, stroke: Stroke | null = ink(0.8)): Shape {
  const list: [number, number, number][] =
    face === 'y'
      ? [[u0, at, z0], [u1, at, z0], [u1, at, z1], [u0, at, z1]]
      : [[at, u1, z0], [at, u0, z0], [at, u0, z1], [at, u1, z1]]
  return poly(list, fill, stroke)
}

// A circle lying flat at height z (a 2:1 ellipse on screen), as a polygon.
export function disc(x: number, y: number, z: number, rad: number, fill: Paint, stroke: Stroke | null = ink(), n = 18): Shape {
  const c = project(x, y, z)
  const rx = rad * Math.SQRT2
  const ry = rx / 2
  const pts: number[] = []
  for (let i = 0; i < n; i++) {
    const a = (2 * Math.PI * i) / n
    pts.push(r3(c.x + rx * Math.cos(a)), r3(c.y + ry * Math.sin(a)))
  }
  return { kind: 'poly', pts, fill, stroke }
}

// Text painted on a vertical face, reading left to right as seen by the viewer.
// (x, y, z) is the left end of the baseline.
export function faceText(face: 'x' | 'y', x: number, y: number, z: number, text: string, size: number, fill: string, font: 'body' | 'display' = 'body'): Shape {
  const o = project(x, y, z)
  // Face 'y': text x runs along world +x (1, 0.5); face 'x': along world -y (1, -0.5).
  const b = face === 'y' ? 0.5 : -0.5
  return { kind: 'text', text, m: [1, b, 0, r3(ZS), r3(o.x), r3(o.y)], size, font, fill }
}

// Text lying flat on the ground plane, reading along world +x.
export function floorText(x: number, y: number, z: number, text: string, size: number, fill: string): Shape {
  const o = project(x, y, z)
  return { kind: 'text', text, m: [1, 0.5, -1, 0.5, r3(o.x), r3(o.y)], size, font: 'display', fill }
}
