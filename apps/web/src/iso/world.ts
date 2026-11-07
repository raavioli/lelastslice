// The renderer independent world: targets (things you can fly to), the draw
// list (items in painter's order) and labels, built from the catalogue, the
// campus layout, the season each course shows, the learner's progress, each
// course's roadmap and the folders the learner bookmarked.
import type { Catalogue, Course } from '../catalogue'
import { pageUrl } from '../episode/api'
import { roadmapOf, stopState, todayStop, type Roadmap, type StopState } from '../roadmap'
import { depthSort } from './depth'
import { ink, type DrawItem, type Paint, type Shape, type Stroke } from './drawlist'
import { AREAS, classroomFurniture, classroomProps, DESK_H, DESK_ZONE, roadmapLayout, type AreaKind, type DeskFolder, type Furniture, type Prop } from './interior'
import { project, type Box3, type Vec3 } from './iso'
import { jitterShapes } from './jitter'
import { BD, BW, ROAD_W, WALL_H, type BuildingLayout, type CampusLayout, type CivicLayout, type Decor, type DistrictLayout, type Park } from './layout'
import { CIVIC_LABEL_PX, placePart } from './places'
import { block, C, disc, faceRect, faces, faceText, flatRect, floorText, GRASS, line, poly, shade } from './shapes'

export type Level = 'campus' | 'school' | 'course' | 'room' | 'item' | 'road' | 'civic'

export type Target = {
  id: string
  level: Level
  name: string // accessible name
  title: string // breadcrumb text
  frame: Box3 // what the camera frames when flying here
  parent: string | null
  course?: string // the course this target belongs to
  comingSoon?: boolean
  announce?: string // said when a coming soon target is picked
  tip?: string // a tooltip for pointer hover and keyboard focus
  // Clicking this opens a floating window: the Notes (with the TA panel focused for the cubicle) or the Course window.
  opens?: { window: 'notes' | 'course'; ta?: boolean }
  visit?: string // once the camera arrives, the app opens this route (the Registrar, a desk folder's part in the Episode window)
}

export type Label = {
  id: string
  level: 'school' | 'course' | 'room' | 'item'
  text: string
  at: Vec3
  ref: string // target whose on screen size decides visibility
  building: number // -1 when not inside a building
  civic?: boolean // a civic building has no rooms to hand over to, so its name stays however close the camera comes
  minPx?: number // a room label shows from this screen width of its ref (default 90); a course label (default 50)
}

export type Seasons = Record<string, number> // course id to 0 based season

export type World = {
  targets: Map<string, Target>
  items: DrawItem[] // painter's order
  labels: Label[]
  buildings: { id: string; box: Box3 }[]
  buildMs: number
}

// Height layers. Flat ground decals each get their own thin z slice so no two
// boxes interpenetrate; everything standing starts at STAND.
const Z_LAWN = 0
const Z_SQUARE = 0.0013 // a park's gravel square, over its lawn and under the walkways
const Z_WALK = 0.002
const Z_PLAZA = 0.006
const Z_ROAD = 0.01
const STAND = 0.05
const SLAB_TOP = 0.28
const FZ = 0.32 // interior floor level for standing things
const WT = 0.4 // wall thickness
const FOOT = 0.4 // footing left standing when front walls fade

// Wobble amplitude (iso units) by how big the thing is drawn.
const AMP = { ground: 0.5, lawn: 0.3, road: 0.12, hedge: 0.18, tree: 0.12, building: 0.22, sign: 0.08, floor: 0.06, furniture: 0.04, prop: 0.018 }

export type Part = { items: DrawItem[]; targets: Map<string, Target>; labels: Label[] }

const item = (id: string, box: Box3, shapes: Shape[], amp: number, extra: Partial<DrawItem> = {}): DrawItem => ({
  id,
  box,
  shapes: jitterShapes(shapes, amp),
  ...extra,
})

const boxRectOf = (b: Box3) => ({ x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.d })

const pad = (b: Box3, m: number): Box3 => ({ x: b.x - m, y: b.y - m, z: b.z, w: b.w + 2 * m, d: b.d + 2 * m, h: b.h })

// Arrows painted on a road, pointing from the prerequisite to the course that needs it.
export function roadArrows(pts: [number, number][]): { at: [number, number]; dir: [number, number] }[] {
  const out: { at: [number, number]; dir: [number, number] }[] = []
  const lens = pts.slice(1).map((b, i) => Math.hypot(b[0] - pts[i]![0], b[1] - pts[i]![1]))
  const total = lens.reduce((a, b) => a + b, 0)
  for (let d = 3; d < total - 2; d += 6) {
    let acc = 0
    for (let i = 0; i < lens.length; i++) {
      const len = lens[i]!
      if (d <= acc + len) {
        const a = pts[i]!
        const b = pts[i + 1]!
        const dir: [number, number] = [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])]
        const t = d - acc
        out.push({ at: [a[0] + dir[0] * t, a[1] + dir[1] * t], dir })
        break
      }
      acc += len
    }
  }
  return out
}

// ---------------------------------------------------------------- campus

function campusPart(cat: Catalogue, layout: CampusLayout): Part {
  const items: DrawItem[] = []
  const targets = new Map<string, Target>()
  const labels: Label[] = []
  const g = layout.ground
  const ground: Box3 = { x: g.x0, y: g.y0, z: -1.6, w: g.x1 - g.x0, d: g.y1 - g.y0, h: 1.6 - 0.001 }
  const reach = [...layout.districts.map((d) => d.rect), ...layout.parks.map((p) => p.rect), ...layout.civics.map((c) => boxRectOf(c.box))].reduce(
    (r, d) => ({ x0: Math.min(r.x0, d.x0), y0: Math.min(r.y0, d.y0), x1: Math.max(r.x1, d.x1), y1: Math.max(r.y1, d.y1) }),
    layout.plaza,
  )
  targets.set('campus', {
    id: 'campus',
    level: 'campus',
    name: 'Whole campus',
    title: 'Campus',
    frame: { x: reach.x0, y: reach.y0, z: 0, w: reach.x1 - reach.x0, d: reach.y1 - reach.y0, h: 6 },
    parent: null,
  })

  items.push(
    item(
      'ground',
      ground,
      // One flat sheet, no slab sides and no outline: the grass runs on into the backdrop.
      [flatRect(g.x0, g.y0, g.x1, g.y1, ground.z + ground.h, GRASS, null)],
      AMP.ground,
    ),
  )

  // Plaza with its paving and dashed ring.
  const p = layout.plaza
  const pz = Z_PLAZA + 0.002
  items.push(
    item(
      'plaza',
      { x: p.x0, y: p.y0, z: Z_PLAZA, w: p.x1 - p.x0, d: p.y1 - p.y0, h: 0.002 },
      [
        flatRect(p.x0, p.y0, p.x1, p.y1, pz, { pattern: 'grid', a: C.doughTint, b: C.dough, cell: 4 }),
        ringLine(0, 0, pz, 13.5, { color: C.dough, width: 0.45, unit: 'iso', dash: [2, 1.4] }),
      ],
      AMP.lawn,
    ),
  )
  items.push(fountain())
  for (const [lx, ly] of [
    [p.x0 + 2, p.y0 + 2],
    [p.x1 - 2.5, p.y0 + 2],
    [p.x0 + 2, p.y1 - 2.5],
    [p.x1 - 2.5, p.y1 - 2.5],
  ] as const) {
    items.push(lamp(lx, ly))
  }

  layout.walkways.forEach((w, i) => {
    const z = Z_WALK + i * 0.0002
    const shapes = segRects(w.pts, 3, z + 0.0001, C.doughTint, { color: C.inkSoft, width: 1, unit: 'px', join: 'round' })
    items.push(item(w.id, boundsOf(w.pts, 1.5, z, 0.0001), shapes, AMP.road))
  })

  layout.districts.forEach((d) => districtPart(d, items, targets, labels))
  for (const pk of layout.parks) items.push(...parkGround(pk))
  layout.decor.forEach((k, i) => items.push(decorItem(k, i)))
  return { items, targets, labels }
}

// A park's lawn and its gravel square: flat decals, not clickable.
function parkGround(p: Park): DrawItem[] {
  const r = p.rect
  const q = p.square
  return [
    item(`${p.id}/lawn`, { x: r.x0, y: r.y0, z: Z_LAWN, w: r.x1 - r.x0, d: r.y1 - r.y0, h: 0.001 }, [flatRect(r.x0, r.y0, r.x1, r.y1, Z_LAWN + 0.001, { pattern: 'checker', a: C.basilTint, b: shade(C.basilTint, -0.25), cell: 4 }, null)], AMP.lawn),
    item(`${p.id}/square`, { x: q.x0, y: q.y0, z: Z_SQUARE, w: q.x1 - q.x0, d: q.y1 - q.y0, h: 0.0003 }, [flatRect(q.x0, q.y0, q.x1, q.y1, Z_SQUARE + 0.0003, { pattern: 'grid', a: C.doughTint, b: C.dough, cell: 2 }, ink(1))], AMP.lawn),
  ]
}

function decorItem(k: Decor, i: number): DrawItem {
  const b = k.box
  switch (k.kind) {
    case 'tree':
      return tree(b.x + b.w / 2, b.y + b.d / 2)
    case 'lamp':
      return lamp(b.x + 0.05, b.y + 0.05)
    case 'bench':
      return item(`bench-${i}`, b, benchShapes(b), AMP.sign)
    case 'notice':
      return item(`notice-${i}`, b, noticeShapes(b), AMP.sign)
  }
}

// A park bench: a slatted seat on two legs, its back to the viewer's left.
function benchShapes(b: Box3): Shape[] {
  const legH = 0.45
  const legs: Box3[] = [
    { x: b.x + 0.15, y: b.y, z: b.z, w: 0.2, d: b.d - 0.2, h: legH },
    { x: b.x + b.w - 0.35, y: b.y, z: b.z, w: 0.2, d: b.d - 0.2, h: legH },
  ]
  const seat: Box3 = { x: b.x, y: b.y, z: b.z + legH, w: b.w, d: b.d - 0.2, h: 0.12 }
  const back: Box3 = { x: b.x, y: b.y + b.d - 0.2, z: b.z, w: b.w, d: 0.2, h: b.h }
  return [...legs.flatMap((l) => block(l, faces(C.inkSoft), { hatch: false })), ...block(seat, faces(C.dough)), ...block(back, faces(C.olive))]
}

// The notice board: posters pinned on a board on two legs, facing +y.
function noticeShapes(b: Box3): Shape[] {
  const legH = 1.0
  const board: Box3 = { ...b, z: b.z + legH, h: b.h - legH }
  const legs: Box3[] = [
    { x: b.x + 0.3, y: b.y, z: b.z, w: 0.2, d: b.d, h: legH },
    { x: b.x + b.w - 0.5, y: b.y, z: b.z, w: 0.2, d: b.d, h: legH },
  ]
  const at = b.y + b.d
  const out: Shape[] = [...legs.flatMap((l) => block(l, faces(C.olive), { hatch: false })), ...block(board, faces(shade(C.dough, 0.2)))]
  const posters = [C.paperLight, C.tomatoTint, C.cheese, C.basilTint]
  const pw = (b.w - 0.5) / posters.length
  posters.forEach((c, j) => {
    const u = b.x + 0.25 + j * pw
    const top = board.z + board.h - 0.15 - (j % 2) * 0.15
    out.push(faceRect('y', at, u + 0.06, u + pw - 0.06, top - 0.9, top, c, ink(0.7)))
    out.push(disc(u + pw / 2, at + 0.02, top - 0.08, 0.06, C.tomato, null))
  })
  return out
}

function districtPart(d: DistrictLayout, items: DrawItem[], targets: Map<string, Target>, labels: Label[]) {
  const r = d.rect
  targets.set(d.id, {
    id: d.id,
    level: 'school',
    name: `School: ${d.title}`,
    title: d.title,
    frame: { x: r.x0, y: r.y0, z: 0, w: r.x1 - r.x0, d: r.y1 - r.y0, h: 4 },
    parent: 'campus',
  })
  // Mown lawn, a decal: clicking it flies to the school.
  items.push(
    item(
      `${d.id}/lawn`,
      { x: r.x0, y: r.y0, z: Z_LAWN, w: r.x1 - r.x0, d: r.y1 - r.y0, h: 0.001 },
      [flatRect(r.x0, r.y0, r.x1, r.y1, Z_LAWN + 0.001, { pattern: 'checker', a: C.basilTint, b: shade(C.basilTint, 0.07), cell: 4 }, ink(1))],
      AMP.lawn,
      { hit: d.id },
    ),
  )
  d.hedges.forEach((h, i) => {
    items.push(item(`${d.id}/hedge-${i}`, h, hedgeShapes(h), AMP.hedge))
  })
  // Gate: two posts and a beam across the gap.
  const [gx, gy] = d.gate
  const alongX = d.hedges.length > 0 && isAlongX(d)
  const gate: Box3 = alongX ? { x: gx - 2, y: gy - 0.25, z: STAND, w: 4, d: 0.5, h: 2.0 } : { x: gx - 0.25, y: gy - 2, z: STAND, w: 0.5, d: 4, h: 2.0 }
  items.push(item(`${d.id}/gate`, gate, gateShapes(gate, alongX), AMP.sign))
  // Signboard with the school name: the district's named button.
  items.push(item(`${d.id}/sign`, d.sign, signShapes(d.sign, d.title), AMP.sign, { hit: d.id, primary: true }))
  // The school's name sits on its signboard's face, by the gate.
  const sg = d.sign
  const front = sg.w > sg.d ? { x: sg.x + sg.w / 2, y: sg.y + sg.d } : { x: sg.x + sg.w, y: sg.y + sg.d / 2 }
  labels.push({ id: `${d.id}/label`, level: 'school', text: d.title, at: { ...front, z: sg.z + sg.h - 0.35 }, ref: d.id, building: -1 })
}

function isAlongX(d: DistrictLayout): boolean {
  return d.side === 'n' || d.side === 's' || d.side === 'nw' || d.side === 'ne' || d.side === 'se' || d.side === 'sw'
}

function hedgeShapes(h: Box3): Shape[] {
  return block(h, { top: shade(C.basil, -0.15), left: C.basil, right: shade(C.basil, 0.25) })
}

function gateShapes(b: Box3, alongX: boolean): Shape[] {
  const post = 0.5
  const posts: Box3[] = alongX
    ? [
        { x: b.x, y: b.y, z: b.z, w: post, d: b.d, h: 1.7 },
        { x: b.x + b.w - post, y: b.y, z: b.z, w: post, d: b.d, h: 1.7 },
      ]
    : [
        { x: b.x, y: b.y, z: b.z, w: b.w, d: post, h: 1.7 },
        { x: b.x, y: b.y + b.d - post, z: b.z, w: b.w, d: post, h: 1.7 },
      ]
  const beam: Box3 = { ...b, z: b.z + 1.7, h: 0.3 }
  return [...posts.flatMap((q) => block(q, faces(C.olive), { hatch: false })), ...block(beam, faces(C.tomato))]
}

function signShapes(b: Box3, title: string): Shape[] {
  const faceY = b.w > b.d
  const legH = 1.0
  const board: Box3 = { ...b, z: b.z + legH, h: b.h - legH }
  const legs: Box3[] = faceY
    ? [
        { x: b.x + 0.3, y: b.y, z: b.z, w: 0.2, d: b.d, h: legH },
        { x: b.x + b.w - 0.5, y: b.y, z: b.z, w: 0.2, d: b.d, h: legH },
      ]
    : [
        { x: b.x, y: b.y + 0.3, z: b.z, w: b.w, d: 0.2, h: legH },
        { x: b.x, y: b.y + b.d - 0.5, z: b.z, w: b.w, d: 0.2, h: legH },
      ]
  const out: Shape[] = [...legs.flatMap((l) => block(l, faces(C.olive), { hatch: false })), ...block(board, faces(C.dough))]
  const size = Math.min(0.62, (Math.max(b.w, b.d) - 0.6) / (title.length * 0.47))
  if (faceY) {
    out.push(faceRect('y', b.y + b.d, b.x + 0.15, b.x + b.w - 0.15, board.z + 0.12, board.z + board.h - 0.12, C.paperLight))
    out.push(faceText('y', b.x + 0.3, b.y + b.d, board.z + board.h / 2 - size * 0.35, title, size, C.ink, 'display'))
  } else {
    out.push(faceRect('x', b.x + b.w, b.y + 0.15, b.y + b.d - 0.15, board.z + 0.12, board.z + board.h - 0.12, C.paperLight))
    out.push(faceText('x', b.x + b.w, b.y + b.d - 0.3, board.z + board.h / 2 - size * 0.35, title, size, C.ink, 'display'))
  }
  return out
}

function tree(x: number, y: number): DrawItem {
  const seed = ((Math.round(x * 7) * 31 + Math.round(y * 13)) >>> 0) % 100 / 100
  const rad = 1.0 + seed * 0.6
  const top = project(x, y, 2.4 + rad)
  const R = rad * Math.SQRT2 * 0.82
  const circle = (cx: number, cy: number, rr: number, fill: string, stroke: Stroke | null): Shape => {
    const pts: number[] = []
    for (let i = 0; i < 16; i++) {
      const a = (2 * Math.PI * i) / 16
      pts.push(cx + rr * Math.cos(a), cy + rr * Math.sin(a))
    }
    return { kind: 'poly', pts, fill, stroke }
  }
  return item(
    `tree-${Math.round(x)}-${Math.round(y)}`,
    { x: x - 1.2, y: y - 1.2, z: STAND, w: 2.4, d: 2.4, h: 5.5 },
    [
      disc(x + 0.6, y + 0.6, STAND, rad * 0.85, shade(C.basilTint, 0.18), null),
      ...block({ x: x - 0.25, y: y - 0.25, z: STAND, w: 0.5, d: 0.5, h: 2.4 }, faces(shade(C.dough, 0.35)), { hatch: false }),
      circle(top.x, top.y, R, C.basil, ink()),
      circle(top.x - R * 0.3, top.y - R * 0.3, R * 0.45, shade(C.basil, -0.2), null),
    ],
    AMP.tree,
    { inert: true },
  )
}

function lamp(x: number, y: number): DrawItem {
  const h = 4.2
  return item(
    `lamp-${x}-${y}`,
    { x, y, z: STAND, w: 0.5, d: 0.5, h },
    [
      line([[x + 0.25, y + 0.25, STAND], [x + 0.25, y + 0.25, STAND + h - 0.8]], ink(1.6)),
      ...block({ x: x - 0.05, y: y - 0.05, z: STAND + h - 0.8, w: 0.6, d: 0.6, h: 0.8 }, faces(C.cheese), { hatch: false }),
    ],
    AMP.sign,
  )
}

function fountain(): DrawItem {
  // A pizza slice basin, tip toward the viewer, crust along the arc.
  const tip: [number, number] = [4.6, 4.6]
  const R = 12.5
  const slice: [number, number][] = [tip]
  for (let k = 0; k <= 10; k++) {
    const a = ((225 - 22 + (44 * k) / 10) * Math.PI) / 180
    slice.push([tip[0] + R * Math.cos(a), tip[1] + R * Math.sin(a)])
  }
  const z0 = STAND
  const H = 1.1
  const n = slice.length
  const cx = slice.reduce((s, q) => s + q[0], 0) / n
  const cy = slice.reduce((s, q) => s + q[1], 0) / n
  const shapes: Shape[] = []
  for (let i = 0; i < n; i++) {
    const a = slice[i]!
    const b = slice[(i + 1) % n]!
    let nx = b[1] - a[1]
    let ny = a[0] - b[0]
    if (nx * ((a[0] + b[0]) / 2 - cx) + ny * ((a[1] + b[1]) / 2 - cy) < 0) {
      nx = -nx
      ny = -ny
    }
    if (nx + ny <= 0) continue
    const right = nx > ny
    shapes.push(poly([[a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z0 + H], [a[0], a[1], z0 + H]], right ? shade(C.dough, 0.2) : C.dough, ink(), right))
  }
  const top = slice.map(([x, y]): [number, number, number] => [x, y, z0 + H])
  const water = slice.map(([x, y]): [number, number, number] => {
    const sx = tip[0] + (x - tip[0]) * 0.8
    const sy = tip[1] + (y - tip[1]) * 0.8
    return [cx + (sx - cx) * 0.86, cy + (sy - cy) * 0.86, z0 + H]
  })
  shapes.push(poly(top, C.dough), poly(water, C.water))
  const wx = water.reduce((s, q) => s + q[0], 0) / water.length
  const wy = water.reduce((s, q) => s + q[1], 0) / water.length
  shapes.push(
    disc(wx - 2.2, wy + 0.6, z0 + H, 0.9, C.tomato),
    disc(wx + 1.8, wy - 2.6, z0 + H, 0.9, C.tomato),
    disc(wx + 2.4, wy + 2.6, z0 + H, 0.8, C.tomato),
    disc(wx - 3.4, wy - 3.4, z0 + H, 0.5, C.basil),
  )
  shapes.push(...block({ x: wx - 0.6, y: wy - 0.6, z: z0 + H, w: 1.2, d: 1.2, h: 1.8 }, faces(C.dough), { hatch: false }))
  // Jets: an ink edge under a bright water stroke, so they read at campus zoom.
  const ends = [
    [-4.4, -1.4],
    [-1.4, -4.4],
    [3.2, 0.8],
    [0.8, 3.2],
    [-2.8, 2.6],
    [2.6, -2.8],
  ]
  for (const [dx, dy] of ends) {
    const arc: [number, number, number][] = []
    for (let i = 0; i <= 10; i++) {
      const t = i / 10
      const px = wx + dx! * t
      const py = wy + dy! * t
      const pz = z0 + H + 2.4 + 3.2 * t * (1 - t) * 1.6 - 2.4 * t
      arc.push([px, py, pz])
    }
    shapes.push(line(arc, { color: C.ink, width: 5, unit: 'px', cap: 'round', join: 'round' }))
    shapes.push(line(arc, { color: '#9cc9d3', width: 3.2, unit: 'px', cap: 'round', join: 'round' }))
    const end = arc[arc.length - 1]!
    shapes.push(disc(end[0], end[1], end[2], 0.35, '#e6f1f3', ink(1)))
  }
  const xs = slice.map((q) => q[0])
  const ys = slice.map((q) => q[1])
  const x0 = Math.min(...xs)
  const y0 = Math.min(...ys)
  return item('fountain', { x: x0, y: y0, z: z0, w: Math.max(...xs) - x0, d: Math.max(...ys) - y0, h: 5 }, shapes, AMP.sign)
}

// A dashed ring lying flat (for the plaza).
function ringLine(x: number, y: number, z: number, rad: number, stroke: Stroke): Shape {
  const list: [number, number, number][] = []
  for (let i = 0; i <= 48; i++) {
    const a = (2 * Math.PI * i) / 48
    list.push([x + rad * Math.cos(a), y + rad * Math.sin(a), z])
  }
  return line(list, stroke)
}

// Flat rectangles under each segment of a polyline.
function segRects(pts: [number, number][], width: number, z: number, fill: Paint, stroke: Stroke | null): Shape[] {
  const h = width / 2
  const out: Shape[] = []
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!
    const b = pts[i]!
    out.push(flatRect(Math.min(a[0], b[0]) - h, Math.min(a[1], b[1]) - h, Math.max(a[0], b[0]) + h, Math.max(a[1], b[1]) + h, z, fill, stroke))
  }
  return out
}

function boundsOf(pts: [number, number][], half: number, z: number, h: number): Box3 {
  const xs = pts.map((p) => p[0])
  const ys = pts.map((p) => p[1])
  const x0 = Math.min(...xs) - half
  const y0 = Math.min(...ys) - half
  return { x: x0, y: y0, z, w: Math.max(...xs) + half - x0, d: Math.max(...ys) + half - y0, h }
}

// ---------------------------------------------------------------- roads

function roadsPart(layout: CampusLayout): Part {
  const items: DrawItem[] = []
  const targets = new Map<string, Target>()
  const byId = new Map(layout.buildings.map((b) => [b.id, b]))
  layout.roads.forEach((road, i) => {
    const from = byId.get(road.from)!
    const to = byId.get(road.to)!
    const z = Z_ROAD + i * 0.002
    // Run the road up to each door.
    const stub = (b: BuildingLayout): [number, number] => (b.door === 'y' ? [b.doorPt[0], b.box.y + b.box.d] : [b.box.x + b.box.w, b.doorPt[1]])
    const pts: [number, number][] = [stub(from), ...road.pts, stub(to)]
    const k = 2 / Math.sqrt(5) // axis aligned strips project to this screen width per world unit
    const list = pts.map(([x, y]): [number, number, number] => [x, y, z + 0.001])
    const shapes: Shape[] = [
      line(list, { color: C.ink, width: ROAD_W * k + 0.08, unit: 'iso', join: 'miter' }),
      line(list, { color: C.cheese, width: (ROAD_W - 0.25) * k, unit: 'iso', join: 'miter' }),
      line(list, { color: C.tomato, width: 0.1, unit: 'iso', dash: [0.6, 0.5] }),
    ]
    for (const a of roadArrows(road.pts)) {
      const [ax, ay] = a.at
      const [dx, dy] = a.dir
      const px = -dy
      const py = dx
      shapes.push(
        poly(
          [
            [ax + dx * 0.8, ay + dy * 0.8, z + 0.001],
            [ax - dx * 0.5 + px * 0.75, ay - dy * 0.5 + py * 0.75, z + 0.001],
            [ax - dx * 0.1, ay - dy * 0.1, z + 0.001],
            [ax - dx * 0.5 - px * 0.75, ay - dy * 0.5 - py * 0.75, z + 0.001],
          ],
          C.tomato,
          ink(1),
        ),
      )
    }
    const fb = from.box
    const tb = to.box
    const x0 = Math.min(fb.x, tb.x)
    const y0 = Math.min(fb.y, tb.y)
    targets.set(road.id, {
      id: road.id,
      level: 'road',
      name: `Prerequisite road: ${from.title} to ${to.title}`,
      title: `${from.title} to ${to.title}`,
      frame: { x: x0, y: y0, z: 0, w: Math.max(fb.x + fb.w, tb.x + tb.w) - x0, d: Math.max(fb.y + fb.d, tb.y + tb.d) - y0, h: WALL_H },
      parent: 'campus',
    })
    items.push(item(road.id, boundsOf(pts, ROAD_W / 2, z, 0.0015), shapes, AMP.road, { hit: road.id, primary: true }))
  })
  return { items, targets, labels: [] }
}

// ---------------------------------------------------------------- buildings

export function buildingPart(b: BuildingLayout, index: number): Part {
  const items: DrawItem[] = []
  const targets = new Map<string, Target>()
  const labels: Label[] = []
  const { x: bx, y: by } = b.box
  const id = b.id
  targets.set(id, { id, level: 'course', name: `Course: ${b.title}`, title: b.title, frame: b.box, parent: id.split('/')[0]!, course: id, opens: { window: 'course' } })

  items.push(item(`${id}/slab`, { x: bx, y: by, z: STAND, w: BW, d: BD, h: SLAB_TOP - STAND }, block({ x: bx, y: by, z: STAND, w: BW, d: BD, h: SLAB_TOP - STAND }, { top: C.paperLight, left: shade(C.dough, 0.05), right: shade(C.dough, 0.25) }), AMP.building, { hit: id }))
  // Back walls: the dollhouse backdrop.
  const backX: Box3 = { x: bx, y: by, z: FZ, w: BW, d: WT, h: WALL_H - FZ }
  const backY: Box3 = { x: bx, y: by + WT, z: FZ, w: WT, d: BD - WT, h: WALL_H - FZ }
  items.push(item(`${id}/wall-bx`, backX, backWall(backX, true), AMP.building))
  items.push(item(`${id}/wall-by`, backY, backWall(backY, false), AMP.building))
  // Front walls fade as the camera comes in; their footings stay.
  const fy: Box3 = { x: bx + WT, y: by + BD - WT, z: FZ + FOOT, w: BW - 2 * WT, d: WT, h: WALL_H - FZ - FOOT }
  const fx: Box3 = { x: bx + BW - WT, y: by + WT, z: FZ + FOOT, w: WT, d: BD - WT, h: WALL_H - FZ - FOOT }
  items.push(item(`${id}/foot-fy`, { ...fy, z: FZ, h: FOOT }, block({ ...fy, z: FZ, h: FOOT }, faces(shade(C.dough, 0.1)), { hatch: false }), AMP.building))
  items.push(item(`${id}/foot-fx`, { ...fx, z: FZ, h: FOOT }, block({ ...fx, z: FZ, h: FOOT }, faces(shade(C.dough, 0.1)), { hatch: false }), AMP.building))
  items.push(item(`${id}/wall-fy`, fy, frontWall(fy, 'y', b.door === 'y' ? b.title : null), AMP.building, { hit: id, fade: { building: index, part: 'front' } }))
  items.push(item(`${id}/wall-fx`, fx, frontWall(fx, 'x', b.door === 'x' ? b.title : null), AMP.building, { hit: id, fade: { building: index, part: 'front' } }))
  // Roof: the course's named button at campus zoom.
  const o = 0.7
  const rh = Math.min(8, BD * 0.32)
  const roof: Box3 = { x: bx - o, y: by - o, z: WALL_H, w: BW + 2 * o, d: BD + 2 * o, h: rh }
  items.push(item(`${id}/roof`, roof, roofShapes(roof), AMP.building, { hit: id, primary: true, fade: { building: index, part: 'roof' } }))
  // The course's name sits on the roof's front slope, halfway down.
  labels.push({ id: `${id}/label`, level: 'course', text: b.title, at: { x: bx + BW / 2, y: roof.y + (roof.d * 3) / 4, z: WALL_H + rh / 2 }, ref: id, building: index })

  // The classroom: one floor, the desk area's rug, the fixed furniture.
  const ix = bx + WT
  const iy = by + WT
  const world = (q: Box3): Box3 => ({ x: ix + q.x, y: iy + q.y, z: FZ + q.z, w: q.w, d: q.d, h: q.h })
  const fl: Box3 = { x: ix, y: iy, z: SLAB_TOP, w: BW - 2 * WT, d: BD - 2 * WT, h: 0.02 }
  items.push(item(`${id}/floor`, fl, [flatRect(fl.x, fl.y, fl.x + fl.w, fl.y + fl.d, fl.z + fl.h, { pattern: 'checker', a: C.paperLight, b: C.doughTint, cell: 1 }, ink(0.8))], AMP.floor, { hit: id }))
  const rug: Box3 = { ...world(DESK_ZONE), z: SLAB_TOP + 0.02, h: 0.002 }
  items.push(item(`${id}/desks/rug`, rug, [flatRect(rug.x, rug.y, rug.x + rug.w, rug.y + rug.d, rug.z + rug.h, { pattern: 'grid', a: C.basilTint, b: shade(C.basil, -0.3), cell: 1 }, ink(0.8))], AMP.floor, { hit: `${id}/room/desks`, primary: true }))
  const NAMES: Record<AreaKind, string> = {
    lecture: '', // named by the roadmap and progress: channelPart
    desks: `Your desk: notes, reminders and bookmarks, ${b.title}`,
    teacher: `Teacher's desk: tests, ${b.title}`,
    whiteboard: '', // named by today's lesson: channelPart
    ta: `TA: opening soon, ${b.title}`,
  }
  for (const a of AREAS) {
    const rid = `${id}/room/${a.kind}`
    if (a.kind !== 'lecture' && a.kind !== 'whiteboard') {
      targets.set(rid, {
        id: rid,
        level: 'room',
        name: NAMES[a.kind],
        title: a.title,
        frame: world(a.frame),
        parent: id,
        course: id,
        ...(a.kind === 'ta' ? { comingSoon: true, announce: `TA room, ${b.title}: coming soon`, opens: { window: 'notes' as const, ta: true } } : {}),
        ...(a.kind === 'desks' ? { opens: { window: 'notes' as const } } : {}),
      })
    }
    const [lx, ly, lz] = a.label
    // The teacher's desk is labelled for what is on it, small as it is on a phone.
    const tests = a.kind === 'teacher'
    labels.push({ id: `${rid}/label`, level: 'room', text: tests ? 'Tests' : a.title, at: { x: ix + lx, y: iy + ly, z: FZ + lz }, ref: rid, building: index, ...(tests ? { minPx: 40 } : {}) })
  }
  // The one item of each part that carries its name. The screen and the
  // whiteboard change with the learner's progress: channelPart draws them.
  const PRIMARY = new Set(['teacherdesk', 'tadesk'])
  for (const f of classroomFurniture()) {
    if (DRAWN_BY_CHANNEL.has(f.kind)) continue
    const wb = world(f.box)
    items.push(item(`${id}/${f.id}`, wb, furnitureShapes(f, wb), AMP.furniture, { hit: `${id}/room/${f.area}`, ...(PRIMARY.has(f.kind) ? { primary: true } : {}) }))
  }
  return { items, targets, labels }
}

const DRAWN_BY_CHANNEL = new Set(['screen', 'whiteboard'])

function backWall(b: Box3, alongX: boolean): Shape[] {
  const top = b.z + b.h
  const out = block(b, { top: C.inkSoft, left: C.paperLight, right: C.doughTint }, { hatch: !alongX })
  if (alongX) {
    out.push(faceRect('y', b.y + b.d, b.x + WT, b.x + b.w, b.z + 0.9, b.z + 1.8, C.tomatoTint, ink(0.8)))
    out.push(faceRect('y', b.y + b.d, b.x + WT, b.x + b.w, top - 0.25, top, C.tomato, ink(0.8)))
  } else {
    out.push(faceRect('x', b.x + b.w, b.y, b.y + b.d, b.z + 0.9, b.z + 1.8, C.tomatoTint, ink(0.8)))
    out.push(faceRect('x', b.x + b.w, b.y, b.y + b.d, top - 0.25, top, C.tomato, ink(0.8)))
  }
  return out
}

function frontWall(b: Box3, face: 'x' | 'y', title: string | null): Shape[] {
  const at = face === 'y' ? b.y + b.d : b.x + b.w
  const u0 = face === 'y' ? b.x : b.y
  const u1 = face === 'y' ? b.x + b.w : b.y + b.d
  const z0 = b.z
  const out = block(b, { top: C.paperLight, left: C.doughTint, right: shade(C.doughTint, 0.15) })
  const mid = (u0 + u1) / 2
  const step = 3.4
  const count = Math.floor((u1 - u0 - 1.5) / step)
  const start = mid - ((count - 1) * step) / 2
  for (let k = 0; k < count; k++) {
    const u = start + k * step
    if (title !== null && Math.abs(u - mid) < 2.4) continue
    out.push(faceRect(face, at, u - 0.7, u + 0.7, z0 + 0.6, z0 + 1.7, C.basilTint, ink(0.8)))
    out.push(faceRect(face, at, u - 0.03, u + 0.03, z0 + 0.6, z0 + 1.7, C.ink, null))
  }
  if (title !== null) {
    out.push(faceRect(face, at, mid - 0.8, mid + 0.8, z0, z0 + 1.7, shade(C.dough, 0.25), ink(0.8)))
    for (let k = 0; k < 6; k++) {
      const a = mid - 1.3 + (k * 2.6) / 6
      out.push(faceRect(face, at, a, a + 2.6 / 6, z0 + 1.75, z0 + 2.15, k % 2 === 0 ? C.tomato : C.paperLight, ink(0.6)))
    }
    // Name board over the door.
    const size = Math.min(0.5, 4.4 / (title.length * 0.47))
    out.push(faceRect(face, at, mid - 2.6, mid + 2.6, z0 + 2.2, z0 + 2.8, C.paperLight, ink(0.8)))
    out.push(face === 'y' ? faceText('y', mid - 2.4, at, z0 + 2.35, title, size, C.ink, 'display') : faceText('x', at, mid + 2.4, z0 + 2.35, title, size, C.ink, 'display'))
  }
  return out
}

function roofShapes(b: Box3): Shape[] {
  const { x, y, z, w, d, h } = b
  const zr = z + h
  const ym = y + d / 2
  const out: Shape[] = [
    poly([[x, y, z], [x + w, y, z], [x + w, ym, zr], [x, ym, zr]], shade(C.tomato, 0.25)),
    poly([[x + w - 0.7, y + 0.7, z], [x + w - 0.7, y + d - 0.7, z], [x + w - 0.7, ym, zr - 0.5]], shade(C.doughTint, 0.15), ink(), true),
    poly([[x, ym, zr], [x + w, ym, zr], [x + w, y + d, z], [x, y + d, z]], C.tomato),
  ]
  for (let k = 1; k < 6; k++) {
    const t = k / 6
    const yy = ym + (y + d - ym) * t
    const zz = zr + (z - zr) * t
    const list: [number, number, number][] = []
    for (let i = 0; i <= 30; i++) list.push([x + 0.3 + ((w - 0.6) * i) / 30, yy, zz + (i % 2 === 0 ? 0 : 0.12)])
    out.push(line(list, ink(0.8)))
  }
  return out
}

function furnitureShapes(f: Furniture, b: Box3): Shape[] {
  switch (f.kind) {
    case 'platform':
      return block(b, { top: C.doughTint, left: C.dough, right: shade(C.dough, 0.25) })
    case 'studentdesk':
      return deskShapes(b)
    case 'studentchair':
      return chairShapes(b, 'back')
    case 'notepad':
      return notepadShapes(b)
    case 'sticky':
      return stickyShapes(b)
    case 'teacherdesk':
      return teacherDeskShapes(b)
    case 'teacherchair':
      return chairShapes(b, 'front')
    case 'pizza':
      return pizzaShapes(b)
    case 'tapartx':
      return taPartitionShapes(b, true)
    case 'taparty':
      return taPartitionShapes(b, false)
    case 'tadesk':
      return taDeskShapes(b)
    case 'tachair':
      return taChairShapes(b)
    case 'talaptop':
      return taLaptopShapes(b)
    case 'talamp':
      return taLampShapes(b)
    case 'taplate':
      return taPlateShapes(b)
  }
  return block(b, faces(C.dough))
}

// The teacher's desk: a solid wooden desk, "Tests" painted on its front.
function teacherDeskShapes(b: Box3): Shape[] {
  const at = b.y + b.d
  const mid = b.x + b.w / 2
  return [
    ...block(b, { top: shade(C.dough, -0.2), left: C.dough, right: shade(C.dough, 0.25) }),
    faceRect('y', at, b.x + 0.15, b.x + b.w - 0.15, b.z + b.h - 0.2, b.z + b.h - 0.08, C.tomato, null),
    faceRect('y', at, mid - 0.85, mid + 0.85, b.z + 0.12, b.z + 0.52, C.paperLight, ink(0.8)),
    faceText('y', mid - 0.62, at, b.z + 0.2, 'Tests', 0.36, C.tomato, 'display'),
  ]
}

// A chair: legs, seat and back. 'back' puts the backrest toward the viewer
// (a student facing the front); 'front' toward the wall (the teacher, facing the class).
function chairShapes(b: Box3, rest: 'back' | 'front'): Shape[] {
  const seatZ = b.z + 0.45
  const legs = [
    [0.05, 0.05],
    [b.w - 0.13, 0.05],
    [0.05, b.d - 0.13],
    [b.w - 0.13, b.d - 0.13],
  ].map(([dx, dy]): Box3 => ({ x: b.x + dx!, y: b.y + dy!, z: b.z, w: 0.08, d: 0.08, h: 0.45 }))
  const seat: Box3 = { ...b, z: seatZ, h: 0.07 }
  const back: Box3 = rest === 'back' ? { ...b, y: b.y + b.d - 0.1, d: 0.1, z: seatZ + 0.07, h: b.z + b.h - seatZ - 0.07 } : { ...b, d: 0.1, z: seatZ + 0.07, h: b.z + b.h - seatZ - 0.07 }
  const seatShapes = block(seat, faces(C.tomato), { hatch: false })
  const backShapes = block(back, faces(C.tomato))
  const legShapes = legs.flatMap((l) => block(l, faces(C.inkSoft), { hatch: false, stroke: null }))
  return rest === 'back' ? [...legShapes, ...seatShapes, ...backShapes] : [...legShapes, ...backShapes, ...seatShapes]
}

// A small pizza on its board, for charm.
function pizzaShapes(b: Box3): Shape[] {
  const cx = b.x + b.w / 2
  const cy = b.y + b.d / 2
  const z = b.z + b.h
  return [
    ...block({ ...b, h: 0.03 }, faces(shade(C.dough, 0.2)), { hatch: false }),
    disc(cx, cy, z, 0.31, C.dough),
    disc(cx, cy, z, 0.25, C.tomato, null),
    disc(cx - 0.08, cy - 0.05, z, 0.06, C.cheese, null),
    disc(cx + 0.09, cy + 0.06, z, 0.06, C.cheese, null),
    disc(cx + 0.05, cy - 0.12, z, 0.045, C.basil, null),
    disc(cx - 0.1, cy + 0.11, z, 0.045, C.basil, null),
  ]
}

// The student's whiteboard on the x = 0 wall (its face is +x; u runs along y,
// and the viewer's left is high y): sticky notes, a pinned bookmark ribbon
// and marker scribbles. A placeholder until the classroom canvas.
// The whiteboard: today's lesson in marker, its stop number big, and an
// "Open lesson" button drawn under it; or a line saying every published
// lesson is done.
export type Today = { label: string; lesson: string } | null

// Where the whiteboard's text goes on its face (u along y, read from high to
// low; z up): the heading, the stop number big, the lesson in lines to the
// right of it (as the viewer reads), and the "Open lesson" button under the
// number, clear of the lesson's lines however long the lesson is: the lesson
// shrinks until it fits in three lines (60 characters at most). Without a
// lesson, one line says all are done.
export type BoardText = { text: string; u: number; z: number; size: number; font: 'body' | 'display'; color: string }
export type BoardFace = { u0: number; u1: number; z0: number; z1: number }
export function whiteboardLayout(f: BoardFace, lesson: string | null, label = ''): { lines: BoardText[]; button: BoardFace & { label: BoardText } } {
  const lines: BoardText[] = [{ text: "Today's lesson", u: f.u1 - 0.25, z: f.z1 - 0.38, size: 0.28, font: 'display', color: C.tomato }]
  const button = { u0: f.u1 - 1.3, u1: f.u1 - 0.15, z0: f.z0 + 0.12, z1: f.z0 + 0.5, label: { text: 'Open lesson', u: f.u1 - 0.22, z: f.z0 + 0.24, size: 0.16, font: 'display' as const, color: C.paperLight } }
  if (lesson === null) {
    lines.push({ text: 'Every published lesson is done', u: f.u1 - 0.25, z: f.z1 - 0.85, size: 0.24, font: 'body', color: C.basil })
    return { lines, button }
  }
  const NUMBER = 0.5
  lines.push({ text: label, u: f.u1 - 0.25, z: f.z1 - 0.95, size: NUMBER, font: 'display', color: C.ink })
  // The lesson starts after the number, however long it is, and takes the largest size that fits in three
  // lines above the bottom of the board (a character is about 0.55 of its size wide).
  const start = Math.min(f.u1 - 1.4, f.u1 - 0.25 - label.length * NUMBER * 0.55 - 0.15)
  const top = f.z1 - 0.78
  for (const size of [0.24, 0.2, 0.17, 0.14, 0.12]) {
    const n = Math.floor((start - f.u0 - 0.05) / (size * 0.55))
    const fit = wrap(lesson, n)
    const gap = size + 0.08
    // wrap gives a word longer than a line a line of its own, so each line's length is checked too.
    if (fit.length <= 3 && fit.every((ln) => ln.length <= n) && top - (fit.length - 1) * gap - 0.05 >= f.z0 + 0.05) {
      fit.forEach((ln, i) => lines.push({ text: ln, u: start, z: top - i * gap, size, font: 'body', color: C.ink }))
      return { lines, button }
    }
  }
  // Longer than any size fits (the schema stops at 60 characters, so it does not happen): the smallest, all lines.
  wrap(lesson, Math.floor((start - f.u0 - 0.05) / (0.12 * 0.55))).forEach((ln, i) => lines.push({ text: ln, u: start, z: top - i * 0.2, size: 0.12, font: 'body', color: C.ink }))
  return { lines, button }
}

function whiteboardShapes(b: Box3, today: Today): Shape[] {
  const ledge: Box3 = { ...b, h: 0.1 }
  const board: Box3 = { ...b, z: b.z + 0.1, h: b.h - 0.1, w: 0.1 }
  const at = board.x + board.w
  const face = { u0: board.y + 0.1, u1: board.y + board.d - 0.1, z0: board.z + 0.1, z1: board.z + board.h - 0.1 }
  const out: Shape[] = [...block(board, faces(C.inkSoft), { hatch: false }), faceRect('x', at, face.u0, face.u1, face.z0, face.z1, C.paperLight, ink(0.8))]
  const l = whiteboardLayout(face, today ? today.lesson : null, today?.label)
  for (const t of l.lines) out.push(faceText('x', at, t.u, t.z, t.text, t.size, t.color, t.font))
  if (today) {
    const k = l.button
    out.push(faceRect('x', at, k.u0, k.u1, k.z0, k.z1, C.basil, ink(0.8)))
    out.push(faceText('x', at, k.label.u, k.label.z, k.label.text, k.label.size, k.label.color, k.label.font))
  }
  // The marker ledge, with two markers on it.
  out.push(...block(ledge, faces(C.dough), { hatch: false }))
  out.push(...block({ x: ledge.x + 0.1, y: ledge.y + 1.0, z: ledge.z + ledge.h, w: 0.08, d: 0.5, h: 0.06 }, faces(C.basil), { hatch: false }))
  out.push(...block({ x: ledge.x + 0.1, y: ledge.y + 1.7, z: ledge.z + ledge.h, w: 0.08, d: 0.5, h: 0.06 }, faces(C.tomato), { hatch: false }))
  return out
}

// Words in lines of at most n characters (a longer word has a line of its own).
function wrap(text: string, n: number): string[] {
  const out: string[] = []
  for (const w of text.split(' ')) {
    const last = out[out.length - 1]
    if (last !== undefined && last.length + 1 + w.length <= n) out[out.length - 1] = `${last} ${w}`
    else out.push(w)
  }
  return out
}

// A low cubicle partition: a painted panel with a cap along its top. The one on
// the +x side carries the pinned "opening soon" card, face on to the viewer.
function taPartitionShapes(b: Box3, card: boolean): Shape[] {
  const out = block(b, { top: shade(C.dough, -0.2), left: C.basilTint, right: shade(C.basilTint, 0.18) }, { hatch: false })
  const cap = 0.1
  if (!card) {
    out.push(faceRect('y', b.y + b.d, b.x + 0.1, b.x + b.w - 0.1, b.z + b.h - cap - 0.03, b.z + b.h - 0.03, C.dough, ink(0.6)))
    return out
  }
  const at = b.x + b.w
  const u0 = b.y + 0.2
  const u1 = b.y + b.d - 0.2
  out.push(faceRect('x', at, b.y + 0.05, b.y + b.d - 0.05, b.z + b.h - cap - 0.03, b.z + b.h - 0.03, C.dough, ink(0.6)))
  out.push(faceRect('x', at, u0, u1, b.z + 0.2, b.z + 0.92, C.paperLight, { color: C.tomato, width: 2, unit: 'px' }))
  out.push(faceRect('x', at, (u0 + u1) / 2 - 0.05, (u0 + u1) / 2 + 0.05, b.z + 0.9, b.z + 1.0, C.tomato, ink(0.6))) // the pin
  out.push(faceText('x', at, u1 - 0.1, b.z + 0.58, 'opening', 0.29, C.tomato, 'display'))
  out.push(faceText('x', at, u1 - 0.1, b.z + 0.3, 'soon', 0.29, C.tomato, 'display'))
  return out
}

function taDeskShapes(b: Box3): Shape[] {
  const at = b.x + b.w
  return [
    ...block(b, { top: shade(C.dough, -0.2), left: C.dough, right: shade(C.dough, 0.25) }),
    faceRect('x', at, b.y + 0.25, b.y + b.d - 0.25, b.z + 0.45, b.z + 0.65, shade(C.dough, 0.12), ink(0.7)),
    faceRect('x', at, b.y + b.d / 2 - 0.15, b.y + b.d / 2 + 0.15, b.z + 0.52, b.z + 0.58, C.cheese, ink(0.6)),
    faceRect('x', at, b.y + 0.25, b.y + b.d - 0.25, b.z + 0.1, b.z + 0.38, shade(C.dough, 0.12), ink(0.7)),
  ]
}

// The TA's chair faces the wall (-x): seat, a short post and a backrest toward the viewer.
function taChairShapes(b: Box3): Shape[] {
  const seatZ = b.z + 0.45
  const seat: Box3 = { ...b, z: seatZ, h: 0.07 }
  const back: Box3 = { ...b, x: b.x + b.w - 0.1, w: 0.1, z: seatZ + 0.07, h: b.z + b.h - seatZ - 0.07 }
  const post: Box3 = { x: b.x + b.w / 2 - 0.05, y: b.y + b.d / 2 - 0.05, z: b.z, w: 0.1, d: 0.1, h: 0.45 }
  const foot: Box3 = { x: b.x + 0.05, y: b.y + 0.05, z: b.z, w: b.w - 0.1, d: b.d - 0.1, h: 0.04 }
  return [...block(foot, faces(C.inkSoft), { hatch: false, stroke: null }), ...block(post, faces(C.inkSoft), { hatch: false, stroke: null }), ...block(seat, faces(C.tomato), { hatch: false }), ...block(back, faces(C.tomato))]
}

// A laptop: a flat base and a screen standing at its back (the wall side), facing the viewer.
function taLaptopShapes(b: Box3): Shape[] {
  const base: Box3 = { ...b, h: 0.04 }
  const lid: Box3 = { x: b.x, y: b.y, z: b.z + 0.04, w: 0.06, d: b.d, h: b.h - 0.04 }
  const at = lid.x + lid.w
  return [
    ...block(base, faces(C.inkSoft), { hatch: false }),
    ...block(lid, faces(C.inkSoft), { hatch: false }),
    faceRect('x', at, b.y + 0.06, b.y + b.d - 0.06, lid.z + 0.05, lid.z + lid.h - 0.05, C.water, ink(0.6)),
    faceText('x', at, b.y + b.d - 0.12, lid.z + 0.2, 'Hi!', 0.2, C.basil, 'display'),
  ]
}

// A desk lamp: weighted foot, upright arm and a cone shade.
function taLampShapes(b: Box3): Shape[] {
  const cx = b.x + b.w / 2
  const cy = b.y + b.d / 2
  const foot: Box3 = { ...b, h: 0.05 }
  const pole: Box3 = { x: cx - 0.025, y: cy - 0.025, z: b.z + 0.05, w: 0.05, d: 0.05, h: b.h - 0.25 }
  const shade_: Box3 = { x: b.x + 0.02, y: b.y + 0.02, z: b.z + b.h - 0.22, w: b.w - 0.04, d: b.d - 0.04, h: 0.22 }
  return [...block(foot, faces(C.inkSoft), { hatch: false }), ...block(pole, faces(C.inkSoft), { hatch: false, stroke: null }), ...block(shade_, faces(C.cheese), { hatch: false })]
}

// A little name plate on the desk's front edge: "TA" on a stand.
function taPlateShapes(b: Box3): Shape[] {
  const at = b.x + b.w
  return [...block(b, faces(C.paperLight), { hatch: false }), faceText('x', at, b.y + b.d - 0.08, b.z + 0.05, 'TA', 0.2, C.tomato, 'display')]
}

// ---------------------------------------------------------------- channels

// What changes in one classroom: the lecture screen, drawn as the course
// roadmap with each stop in its state; the whiteboard, naming today's lesson;
// the folders the learner bookmarked, on their desk; and the selected
// season's test. Rebuilt only when its channel changes.
export type ChannelView = { season: number; done: Set<string>; started: Set<string>; roadmap: Roadmap | null; folders: DeskFolder[] }

export function channelPart(b: BuildingLayout, index: number, course: Course, view: ChannelView): Part {
  const items: DrawItem[] = []
  const targets = new Map<string, Target>()
  const labels: Label[] = []
  const ix = b.box.x + WT
  const iy = b.box.y + WT
  const world = (q: Box3): Box3 => ({ x: ix + q.x, y: iy + q.y, z: FZ + q.z, w: q.w, d: q.d, h: q.h })
  const [schoolSlug = '', courseSlug = ''] = b.id.split('/')
  const map = view.roadmap ?? roadmapOf(course)
  const sets = { done: view.done, started: view.started }
  const furniture = classroomFurniture()
  const area = (k: AreaKind) => AREAS.find((a) => a.kind === k)!

  // The lecture screen: the roadmap. One target; it opens the Roadmap window.
  const states = map.seasons.map((s, si) => s.stops.map((stop) => stopState(b.id, course, si, stop, sets)))
  const total = states.reduce((n, s) => n + s.length, 0)
  const doneCount = states.flat().filter((x) => x === 'done').length
  const lecture = area('lecture')
  targets.set(`${b.id}/room/lecture`, {
    id: `${b.id}/room/lecture`,
    level: 'room',
    name: `Roadmap: ${total} stops, ${doneCount} done, ${course.title}`,
    title: lecture.title,
    frame: world(lecture.frame),
    parent: b.id,
    course: b.id,
    opens: { window: 'course' },
  })
  const screen = furniture.find((f) => f.kind === 'screen')!
  const sb = world(screen.box)
  items.push(item(`${b.id}/${screen.id}`, sb, roadmapShapes(sb, map, states, (x, z) => [ix + x, FZ + z]), AMP.furniture, { hit: `${b.id}/room/lecture`, primary: true, channel: index }))

  // The whiteboard: today's lesson, which it opens; the roadmap once every published lesson is done.
  const today = todayStop(b.id, course, map, view.done)
  const wbArea = area('whiteboard')
  const todayLabel = today ? `${today.season + 1}.${today.stop.number}` : ''
  targets.set(`${b.id}/room/whiteboard`, {
    id: `${b.id}/room/whiteboard`,
    level: 'room',
    name: today ? `Whiteboard: today's lesson, ${todayLabel}, ${today.stop.lesson}, ${course.title}` : `Whiteboard: every published lesson done, ${course.title}`,
    title: wbArea.title,
    frame: world(wbArea.frame),
    parent: b.id,
    course: b.id,
    ...(today?.stop.episode ? { visit: pageUrl(schoolSlug, courseSlug, today.stop.episode, 'lecture') } : { opens: { window: 'course' as const } }),
  })
  const board = furniture.find((f) => f.kind === 'whiteboard')!
  const bb = world(board.box)
  items.push(item(`${b.id}/${board.id}`, bb, whiteboardShapes(bb, today ? { label: todayLabel, lesson: today.stop.lesson } : null), AMP.furniture, { hit: `${b.id}/room/whiteboard`, primary: true, channel: index }))

  // The desk folders and the tests. A folder opens its part's page, once the camera is there.
  const PAGE = { sheet: 'handout', cards: 'deck' } as const
  const page = (p: Prop) => (p.slug && (p.kind === 'sheet' || p.kind === 'cards') ? { visit: pageUrl(schoolSlug, courseSlug, p.slug, PAGE[p.kind]) } : {})
  for (const p of classroomProps(b.id, course, view.season, view.done, view.folders)) {
    const wb = world(p.box)
    targets.set(p.id, { id: p.id, level: 'item', name: p.name, title: p.title, frame: pad(wb, 0.5), parent: `${b.id}/room/${p.area}`, course: b.id, ...(p.tip ? { tip: p.tip } : {}), ...page(p) })
    items.push(item(p.id, wb, propShapes(p, wb), AMP.prop, { hit: p.id, primary: true, channel: index }))
    // The tests are named as soon as the classroom opens: room level labels.
    if (p.area === 'teacher') labels.push({ id: `${p.id}/label`, level: 'room', text: p.title, at: { x: wb.x + wb.w / 2, y: wb.y, z: wb.z + wb.h + 0.3 }, ref: p.id, building: index })
  }
  return { items, targets, labels }
}

// The roadmap on the screen's face: a header band, one room per season with
// its number, and a square per stop, its state told by shape first: done is
// filled with a tick, started is half filled, open is an empty square, and a
// stop still to come is a short bar. `at` maps interior x and z to the world.
function roadmapShapes(b: Box3, map: Roadmap, states: StopState[][], at: (x: number, z: number) => [number, number]): Shape[] {
  const face = b.y + b.d
  const l = roadmapLayout(map)
  const rect = (r: { x0: number; x1: number; z0: number; z1: number }) => {
    const [u0, z0] = at(r.x0, r.z0)
    const [u1, z1] = at(r.x1, r.z1)
    return { u0, u1, z0, z1 }
  }
  const out: Shape[] = [...block(b, faces(C.inkSoft), { hatch: false }), faceRect('y', face, b.x + 0.1, b.x + b.w - 0.1, b.z + 0.1, b.z + b.h - 0.1, C.paperLight, ink(0.8))]
  const h = rect(l.header)
  out.push(faceRect('y', face, h.u0, h.u1, h.z0, h.z1, C.tomato, null))
  out.push(faceText('y', h.u0 + 0.12, face, h.z0 + 0.08, 'Roadmap', 0.24, C.paperLight, 'display'))
  for (const r of l.rooms) {
    const q = rect(r)
    const published = states[r.season]!.some((x) => x !== 'coming')
    out.push(faceRect('y', face, q.u0, q.u1, q.z0, q.z1, published ? C.paperLight : C.doughTint, ink(0.6)))
    out.push(faceText('y', q.u0 + 0.06, face, q.z1 - 0.2, String(r.season + 1), 0.16, C.ink, 'display'))
  }
  for (const s of l.stops) {
    const q = rect(s)
    const st = states[s.season]![s.index]!
    const size = q.u1 - q.u0
    if (st === 'coming') {
      const mid = (q.z0 + q.z1) / 2
      out.push(faceRect('y', face, q.u0 + size * 0.15, q.u1 - size * 0.15, mid - size * 0.1, mid + size * 0.1, C.inkSoft, null))
      continue
    }
    out.push(faceRect('y', face, q.u0, q.u1, q.z0, q.z1, st === 'done' ? C.basilTint : C.paperLight, ink(1)))
    if (st === 'started') out.push(faceRect('y', face, q.u0, q.u1, q.z0, (q.z0 + q.z1) / 2, C.cheese, ink(0.6)))
    if (st === 'done') {
      out.push(line([[q.u0 + size * 0.2, face, q.z0 + size * 0.5], [q.u0 + size * 0.42, face, q.z0 + size * 0.25], [q.u0 + size * 0.82, face, q.z0 + size * 0.78]], { color: C.basil, width: 2.4, unit: 'px', cap: 'round', join: 'round' }))
    }
  }
  return out
}

// The learner's desk: four legs and a top.
function deskShapes(b: Box3): Shape[] {
  const topZ = b.z + DESK_H - 0.08
  const legs = [
    [0.08, 0.08],
    [b.w - 0.18, 0.08],
    [0.08, b.d - 0.18],
    [b.w - 0.18, b.d - 0.18],
  ].map(([dx, dy]): Box3 => ({ x: b.x + dx!, y: b.y + dy!, z: b.z, w: 0.1, d: 0.1, h: topZ - b.z }))
  return [
    ...legs.flatMap((l) => block(l, faces(C.inkSoft), { hatch: false, stroke: null })),
    ...block({ ...b, z: topZ, h: 0.08 }, { top: shade(C.dough, -0.25), left: C.dough, right: shade(C.dough, 0.25) }),
  ]
}

// The notes: a lined notepad lying on the desk.
function notepadShapes(b: Box3): Shape[] {
  const top = b.z + b.h
  const out: Shape[] = [...block(b, faces(C.paperLight), { hatch: false })]
  out.push(flatRect(b.x, b.y, b.x + b.w, b.y + 0.12, top, C.tomato, ink(0.6)))
  for (const t of [0.35, 0.5, 0.65, 0.8]) out.push(line([[b.x + 0.1, b.y + b.d * t, top], [b.x + b.w - 0.1, b.y + b.d * t, top]], ink(0.5)))
  return out
}

// The reminders: a sticky note with two scribbled lines.
function stickyShapes(b: Box3): Shape[] {
  const top = b.z + b.h
  return [
    ...block(b, faces(C.cheese), { hatch: false }),
    line([[b.x + 0.08, b.y + b.d * 0.4, top], [b.x + b.w - 0.1, b.y + b.d * 0.4, top]], ink(0.7)),
    line([[b.x + 0.08, b.y + b.d * 0.65, top], [b.x + b.w - 0.18, b.y + b.d * 0.65, top]], ink(0.7)),
  ]
}

function propShapes(p: Prop, b: Box3): Shape[] {
  const at = b.y + b.d
  const x0 = b.x
  const x1 = b.x + b.w
  const y0 = b.y
  const y1 = b.y + b.d
  const z0 = b.z
  const z1 = b.z + b.h
  switch (p.kind) {
    case 'sheet':
    case 'cards': {
      // A labelled folder lying on the desk: a tab, a paper sticker with the
      // episode number big on it and what the folder holds beneath.
      const cheat = p.kind === 'sheet'
      const colour = cheat ? C.tomato : C.cheese
      const out: Shape[] = [...block(b, { top: colour, left: shade(colour, 0.15), right: shade(colour, 0.3) }, { hatch: false })]
      out.push(flatRect(x0 + 0.06, y0 - 0.0, x0 + 0.44, y0 + 0.17, z1, colour, ink(1)))
      out.push(flatRect(x0 + 0.07, y0 + 0.2, x1 - 0.07, y1 - 0.05, z1, C.paperLight, ink(0.8)))
      out.push(floorText(x0 + 0.13, y0 + 0.46, z1, p.label ?? '', (p.label ?? '').length > 4 ? 0.27 : 0.34, C.ink))
      out.push(floorText(x0 + 0.13, y0 + 0.6, z1, cheat ? 'Cheat' : 'Cards', 0.17, C.inkSoft))
      if (p.done) out.push(disc(x1 - 0.2, y0 + 0.36, z1, 0.09, C.basil, ink(0.8)))
      return out
    }
    case 'seasontest':
    case 'final': {
      // A stack of exam papers: sheet edges on the sides, a coloured header
      // and the title on the top sheet.
      const head = p.kind === 'final' ? C.cheese : C.tomato
      const out: Shape[] = [...block(b, { top: C.paperLight, left: shade(C.paperLight, 0.06), right: shade(C.paperLight, 0.2) }, { hatch: false })]
      for (const t of [0.25, 0.5, 0.75]) {
        out.push(line([[x0, y1, z0 + (z1 - z0) * t], [x1, y1, z0 + (z1 - z0) * t]], ink(0.5)))
        out.push(line([[x1, y0, z0 + (z1 - z0) * t], [x1, y1, z0 + (z1 - z0) * t]], ink(0.5)))
      }
      out.push(flatRect(x0 + 0.06, y0 + 0.06, x1 - 0.06, y0 + 0.28, z1, head, ink(0.6)))
      out.push(floorText(x0 + 0.1, y0 + 0.62, z1, p.title, 0.17, C.ink))
      if (p.kind === 'final') out.push(disc(x1 - 0.24, y0 + 0.17, z1, 0.1, C.tomato, ink(0.8)))
      return out
    }
  }
}

// ---------------------------------------------------------------- registrar

const PORCH = 2.6 // depth of the columned porch, inside the footprint
const COLUMNS = 6

// A clock face lying on a vertical face of the tower, with its hands.
function clockFace(face: 'x' | 'y', at: number, u: number, z: number, rad: number): Shape[] {
  const pt = (a: number, r: number): [number, number, number] => (face === 'y' ? [u + r * Math.cos(a), at, z + r * Math.sin(a)] : [at, u - r * Math.cos(a), z + r * Math.sin(a)])
  const ring: [number, number, number][] = Array.from({ length: 20 }, (_, i) => pt((2 * Math.PI * i) / 20, rad))
  return [
    poly(ring, C.paperLight, ink(1)),
    line([pt(Math.PI / 2, 0), pt(Math.PI / 2, rad * 0.75)], ink(1.4)),
    line([pt(0, 0), pt(0, rad * 0.55)], ink(1.4)),
  ]
}

// The Registrar's Office: the fixed building footprint, a columned porch on
// the face that looks toward the plaza, a clock tower on the ridge and a
// Registrar sign over the door. Clicking it flies there and opens the
// registration desk (target.visit). It has no classroom, so nothing fades.
export function registrarPart(c: CivicLayout): Part {
  const { x: bx, y: by } = c.box
  const id = c.id
  const onY = c.door === 'y'
  const items: DrawItem[] = []
  const hit = { hit: id }
  const slab: Box3 = { x: bx, y: by, z: STAND, w: BW, d: BD, h: SLAB_TOP - STAND }
  items.push(item(`${id}/slab`, slab, block(slab, { top: C.paperLight, left: shade(C.dough, 0.05), right: shade(C.dough, 0.25) }), AMP.building, hit))

  // The body keeps back from the door face by the porch.
  const body: Box3 = { x: bx, y: by, z: SLAB_TOP, w: onY ? BW : BW - PORCH, d: onY ? BD - PORCH : BD, h: WALL_H - SLAB_TOP }
  const shapes = block(body, { top: C.paperLight, left: C.doughTint, right: shade(C.doughTint, 0.15) })
  // Door face (toward the plaza) and the other visible face.
  const faceAt = onY ? body.y + body.d : body.x + body.w
  const span: [number, number] = onY ? [bx, bx + BW] : [by, by + BD]
  const mid = (span[0] + span[1]) / 2
  const door = c.door
  shapes.push(faceRect(door, faceAt, mid - 0.9, mid + 0.9, SLAB_TOP, SLAB_TOP + 2.1, shade(C.dough, 0.25), ink(0.8)))
  for (const k of [-2, -1, 1, 2]) {
    const u = mid + k * 3.4
    shapes.push(faceRect(door, faceAt, u - 0.6, u + 0.6, SLAB_TOP + 0.8, SLAB_TOP + 2.0, C.basilTint, ink(0.8)))
  }
  // The sign over the door: a long board with the office's name.
  const word = 'Registrar'
  const size = 0.62
  shapes.push(faceRect(door, faceAt, mid - 3.6, mid + 3.6, SLAB_TOP + 2.35, SLAB_TOP + 3.0, C.paperLight, ink(0.8)))
  shapes.push(onY ? faceText('y', mid - 3.4, faceAt, SLAB_TOP + 2.5, word, size, C.ink, 'display') : faceText('x', faceAt, mid + 3.4, SLAB_TOP + 2.5, word, size, C.ink, 'display'))
  // The side face: three windows.
  const other: 'x' | 'y' = onY ? 'x' : 'y'
  const otherAt = onY ? bx + BW : by + BD
  const o0 = onY ? by : bx
  const olen = onY ? body.d : body.w
  for (let k = 0; k < 3; k++) {
    const u = o0 + ((k + 0.5) * olen) / 3
    shapes.push(other === 'x' ? faceRect('x', otherAt, u - 0.6, u + 0.6, SLAB_TOP + 0.8, SLAB_TOP + 2.0, C.basilTint, ink(0.8)) : faceRect('y', otherAt, u - 0.6, u + 0.6, SLAB_TOP + 0.8, SLAB_TOP + 2.0, C.basilTint, ink(0.8)))
  }
  items.push(item(`${id}/body`, body, shapes, AMP.building, hit))

  // Columns across the front of the porch.
  const lo = (onY ? bx : by) + 1.5
  const hi = (onY ? bx + BW : by + BD) - 1.5
  const cw = 0.9
  for (let k = 0; k < COLUMNS; k++) {
    const u = lo + ((hi - lo - cw) * k) / (COLUMNS - 1)
    const col: Box3 = onY
      ? { x: u, y: by + BD - 1.4, z: SLAB_TOP, w: cw, d: cw, h: WALL_H - SLAB_TOP }
      : { x: bx + BW - 1.4, y: u, z: SLAB_TOP, w: cw, d: cw, h: WALL_H - SLAB_TOP }
    items.push(item(`${id}/column-${k}`, col, block(col, faces(C.paperLight), { hatch: false }), AMP.building, hit))
  }

  // Roof, the building's named button at campus zoom.
  const o = 0.7
  const rh = Math.min(8, BD * 0.32)
  const roof: Box3 = { x: bx - o, y: by - o, z: WALL_H, w: BW + 2 * o, d: BD + 2 * o, h: rh }
  items.push(item(`${id}/roof`, roof, roofShapes(roof), AMP.building, { ...hit, primary: true }))

  // The clock tower stands on the ridge; its foot is drawn down to the slope.
  const tw = 3.2
  const cx = bx + BW / 2
  const cy = roof.y + roof.d / 2
  const base = WALL_H + rh
  const th = 3.4
  const tower: Box3 = { x: cx - tw / 2, y: cy - tw / 2, z: base, w: tw, d: tw, h: th }
  const foot: Box3 = { ...tower, z: base - 1.6, h: th + 1.6 }
  const cap: Box3 = { x: tower.x - 0.35, y: tower.y - 0.35, z: base + th, w: tw + 0.7, d: tw + 0.7, h: 0.5 }
  const zc = base + th / 2 + 0.3
  items.push(
    item(
      `${id}/clock`,
      tower,
      [
        ...block(foot, { top: C.paperLight, left: C.doughTint, right: shade(C.doughTint, 0.15) }),
        ...clockFace('y', tower.y + tw, cx, zc, 1.1),
        ...clockFace('x', tower.x + tw, cy, zc, 1.1),
        ...block(cap, faces(C.tomato)),
      ],
      AMP.building,
      hit,
    ),
  )

  const targets = new Map<string, Target>()
  targets.set(id, { id, level: 'civic', name: c.title, title: c.title, frame: c.box, parent: 'campus', visit: '/registrar' })
  const labels: Label[] = [{ id: `${id}/label`, level: 'course', text: c.title, at: { x: cx, y: roof.y + (roof.d * 3) / 4, z: WALL_H + rh / 2 }, ref: id, building: -1, minPx: CIVIC_LABEL_PX, civic: true }]
  return { items, targets, labels }
}

// Every civic building: the Registrar's Office and the amenities (places.ts).
export function civicPart(layout: CampusLayout): Part {
  const parts = [registrarPart(layout.registrar), ...layout.places.map(placePart)]
  return {
    items: parts.flatMap((p) => p.items),
    targets: new Map(parts.flatMap((p) => [...p.targets])),
    labels: parts.flatMap((p) => p.labels),
  }
}

// ---------------------------------------------------------------- assemble

export type Parts = { campus: Part; roads: Part; civic: Part; buildings: Part[]; channels: Part[] }

export function assemble(parts: Parts, buildings: { id: string; box: Box3 }[], t0 = performance.now()): World {
  const all = [parts.campus, parts.roads, parts.civic, ...parts.buildings, ...parts.channels]
  const items = all.flatMap((p) => p.items)
  const order = depthSort(items.map((i) => i.box))
  const targets = new Map<string, Target>()
  for (const p of all) for (const [k, v] of p.targets) targets.set(k, v)
  return {
    targets,
    items: order.map((i) => items[i]!),
    labels: all.flatMap((p) => p.labels),
    buildings,
    buildMs: performance.now() - t0,
  }
}

export function coursesOf(cat: Catalogue, layout: CampusLayout): Course[] {
  return layout.buildings.map((b) => cat.schools[b.school]!.courses[b.course]!)
}

/** What else a campus shows, by course id: progress begun (done counts as begun when this is left out), roadmaps and bookmarked folders. */
export type CampusView = { started?: Set<string>; roadmaps?: Record<string, Roadmap>; folders?: Record<string, DeskFolder[]> }

export function buildWorld(cat: Catalogue, layout: CampusLayout, seasons: Seasons, done: Set<string>, view: CampusView = {}): World {
  const t0 = performance.now()
  const courses = coursesOf(cat, layout)
  const parts: Parts = {
    campus: campusPart(cat, layout),
    roads: roadsPart(layout),
    civic: civicPart(layout),
    buildings: layout.buildings.map((b, i) => buildingPart(b, i)),
    channels: layout.buildings.map((b, i) =>
      channelPart(b, i, courses[i]!, { season: seasons[b.id] ?? 0, done, started: view.started ?? done, roadmap: view.roadmaps?.[b.id] ?? null, folders: view.folders?.[b.id] ?? [] }),
    ),
  }
  return assemble(parts, layout.buildings.map((b) => ({ id: b.id, box: b.box })), t0)
}

export { campusPart, roadsPart }
