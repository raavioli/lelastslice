import type { Catalogue } from '../catalogue'
import type { Box3 } from './iso'

export const T = 8 // campus tile, world units
export const BW = 20 // every course building's footprint, x
export const BD = 14 // and y
export const WALL_H = 3.6
export const ROAD_W = 2.5

export type Rect = { x0: number; y0: number; x1: number; y1: number }
export type Side = 'n' | 's' | 'w' | 'e' | 'nw' | 'se' | 'ne' | 'sw'

export type BuildingLayout = {
  id: string // school slug / course slug
  school: number
  course: number
  slug: string
  title: string
  box: Box3
  door: 'x' | 'y' // the visible face carrying the door
  doorPt: [number, number] // where roads start, just outside the door
}

export type DistrictLayout = {
  id: string // school slug
  school: number
  title: string
  rect: Rect
  side: Side
  gate: [number, number]
  sign: Box3
  hedges: Box3[]
  buildings: BuildingLayout[]
}

export type RoadLayout = { id: string; from: string; to: string; pts: [number, number][] }
export type Walkway = { id: string; pts: [number, number][] }

// A small park fills a quadrant around the plaza that has no school: a
// gravel square with a notice board, benches, lamps and trees.
export type Park = { id: string; side: Side; rect: Rect; square: Rect }
// Decoration, generated from the layout (never hand placed). box: the world
// bounds it is drawn in; boxes never overlap each other, a district, the plaza
// or a road.
export type DecorKind = 'tree' | 'lamp' | 'bench' | 'notice'
export type Decor = { kind: DecorKind; box: Box3 }

// A civic building that belongs to no school: the Registrar's Office. It has
// the fixed building size and a door, and a walkway of its own to the plaza.
export type CivicLayout = {
  id: string
  title: string
  box: Box3
  door: 'x' | 'y'
  doorPt: [number, number]
}

export type CampusLayout = {
  plaza: Rect
  registrar: CivicLayout
  ground: Rect
  districts: DistrictLayout[]
  parks: Park[]
  buildings: BuildingLayout[]
  roads: RoadLayout[]
  walkways: Walkway[]
  decor: Decor[]
}

const PLAZA_HALF = 2 * T
const GAP = T // between the plaza and a district
const LOT_W = 4 * T // one course building's lot
const LOT_D = 3 * T
const MARGIN = T / 2 // district edge to its lots
const HEDGE_IN = 1 // hedge inset from the district edge
const HEDGE_T = 0.8
const HEDGE_H = 0.9
const GATE_W = 4
const CELL = 2 // road routing grid
const BLOCK_PAD = 1 // roads keep this far from walls (plus half a cell)

const SIDES: Side[] = ['n', 's', 'w', 'e', 'nw', 'se', 'ne', 'sw']
const OUT: Record<Side, [number, number]> = {
  n: [0, -1],
  s: [0, 1],
  w: [-1, 0],
  e: [1, 0],
  nw: [-1, -1],
  se: [1, 1],
  ne: [1, -1],
  sw: [-1, 1],
}
// The face of each building that carries its door: a visible face (+x or +y),
// the one that looks most toward the plaza.
const DOOR: Record<Side, 'x' | 'y'> = { n: 'y', s: 'x', w: 'x', e: 'y', nw: 'y', se: 'y', ne: 'y', sw: 'x' }

const snap = (v: number) => Math.round(v / T) * T
const overlaps = (a: Rect, b: Rect) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1
const boxRect = (b: Box3): Rect => ({ x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.d })

// A district on side n or s runs along x; on w or e it turns to run along y,
// so every district lies along the plaza instead of reaching away from it.
function gridOf(side: Side, n: number): { cols: number; rows: number } {
  const long = n <= 2 ? n : Math.ceil(Math.sqrt(n))
  const short = Math.ceil(n / long)
  return side === 'w' || side === 'e' ? { cols: short, rows: long } : { cols: long, rows: short }
}

function placeDistrict(side: Side, w: number, d: number, placed: Rect[]): Rect {
  const dist = PLAZA_HALF + GAP
  // Centred on the plaza along its edge: try the grid line either side of centre.
  const along = (size: number) => [Math.floor(-size / 2 / T) * T, Math.ceil(-size / 2 / T) * T]
  let xs: number[]
  let ys: number[]
  if (side === 'n' || side === 's') xs = along(w)
  else if (side === 'w' || side === 'nw' || side === 'sw') xs = [-dist - w]
  else xs = [dist]
  if (side === 'w' || side === 'e') ys = along(d)
  else if (side === 'n' || side === 'nw' || side === 'ne') ys = [-dist - d]
  else ys = [dist]
  const tries = xs.flatMap((x0) => ys.map((y0): Rect => ({ x0, y0, x1: x0 + w, y1: y0 + d })))
  const free = tries.find((r) => !placed.some((p) => overlaps(p, r)))
  if (free) return free
  const [ox, oy] = OUT[side]
  let r = tries[0]!
  while (placed.some((p) => overlaps(p, r))) {
    r = { x0: r.x0 + ox * T, y0: r.y0 + oy * T, x1: r.x1 + ox * T, y1: r.y1 + oy * T }
  }
  return r
}

// The side of a district's edge that faces the plaza, and the gate on it.
function gateOf(side: Side, r: Rect): { gate: [number, number]; along: 'x' | 'y'; at: number } {
  const cx = snap((r.x0 + r.x1) / 2)
  const cy = snap((r.y0 + r.y1) / 2)
  const mid = HEDGE_IN + HEDGE_T / 2
  switch (side) {
    case 'n':
    case 'nw':
    case 'ne':
      return { gate: [side === 'n' ? cx : side === 'nw' ? r.x1 - LOT_W / 2 : r.x0 + LOT_W / 2, r.y1 - mid], along: 'x', at: r.y1 - mid }
    case 's':
    case 'se':
    case 'sw':
      return { gate: [side === 's' ? cx : side === 'sw' ? r.x1 - LOT_W / 2 : r.x0 + LOT_W / 2, r.y0 + mid], along: 'x', at: r.y0 + mid }
    case 'w':
      return { gate: [r.x1 - mid, cy], along: 'y', at: r.x1 - mid }
    case 'e':
      return { gate: [r.x0 + mid, cy], along: 'y', at: r.x0 + mid }
  }
}

// Hedge boxes around a district, leaving the given gaps (intervals along each side).
function hedgesFor(r: Rect, gaps: { along: 'x' | 'y'; at: number; from: number; to: number }[]): Box3[] {
  const x0 = r.x0 + HEDGE_IN
  const y0 = r.y0 + HEDGE_IN
  const x1 = r.x1 - HEDGE_IN
  const y1 = r.y1 - HEDGE_IN
  const sides = [
    { along: 'x' as const, at: y0 + HEDGE_T / 2, lo: x0, hi: x1 },
    { along: 'x' as const, at: y1 - HEDGE_T / 2, lo: x0, hi: x1 },
    { along: 'y' as const, at: x0 + HEDGE_T / 2, lo: y0 + HEDGE_T, hi: y1 - HEDGE_T },
    { along: 'y' as const, at: x1 - HEDGE_T / 2, lo: y0 + HEDGE_T, hi: y1 - HEDGE_T },
  ]
  const out: Box3[] = []
  for (const s of sides) {
    let parts: [number, number][] = [[s.lo, s.hi]]
    for (const g of gaps) {
      if (g.along !== s.along || Math.abs(g.at - s.at) > HEDGE_T) continue
      parts = parts.flatMap(([a, b]): [number, number][] => {
        if (g.to <= a || g.from >= b) return [[a, b]]
        return [
          [a, Math.max(a, g.from)],
          [Math.min(b, g.to), b],
        ]
      })
    }
    for (const [a, b] of parts) {
      if (b - a < 0.6) continue
      out.push(
        s.along === 'x'
          ? { x: a, y: s.at - HEDGE_T / 2, z: 0.05, w: b - a, d: HEDGE_T, h: HEDGE_H }
          : { x: s.at - HEDGE_T / 2, y: a, z: 0.05, w: HEDGE_T, d: b - a, h: HEDGE_H },
      )
    }
  }
  return out
}

class Heap {
  private a: [number, number][] = []
  get size() {
    return this.a.length
  }
  push(p: number, v: number) {
    const a = this.a
    a.push([p, v])
    let i = a.length - 1
    while (i > 0) {
      const j = (i - 1) >> 1
      if (a[j]![0] <= a[i]![0]) break
      ;[a[i], a[j]] = [a[j]!, a[i]!]
      i = j
    }
  }
  pop(): number {
    const a = this.a
    const top = a[0]!
    const last = a.pop()!
    if (a.length > 0) {
      a[0] = last
      let i = 0
      for (;;) {
        const l = 2 * i + 1
        let m = i
        if (l < a.length && a[l]![0] < a[m]![0]) m = l
        if (l + 1 < a.length && a[l + 1]![0] < a[m]![0]) m = l + 1
        if (m === i) break
        ;[a[i], a[m]] = [a[m]!, a[i]!]
        i = m
      }
    }
    return top[1]
  }
}

type Grid = { x0: number; y0: number; nx: number; ny: number; blocked: Uint8Array; hedge: Uint8Array; used: Uint8Array }

// A* over grid cells with a turn penalty, so roads come out as clean L and Z shapes.
function route(g: Grid, from: [number, number], to: [number, number]): [number, number][] | null {
  const cell = (p: [number, number]) => [Math.floor((p[0] - g.x0) / CELL), Math.floor((p[1] - g.y0) / CELL)] as const
  const [sx, sy] = cell(from)
  const [tx, ty] = cell(to)
  const N = g.nx * g.ny
  const dist = new Float64Array(N * 5).fill(Infinity)
  const prev = new Int32Array(N * 5).fill(-1)
  const DX = [1, -1, 0, 0]
  const DY = [0, 0, 1, -1]
  const heap = new Heap()
  const start = (sy * g.nx + sx) * 5 + 4
  dist[start] = 0
  heap.push(0, start)
  const h = (x: number, y: number) => 0.7 * (Math.abs(x - tx) + Math.abs(y - ty))
  let goal = -1
  while (heap.size > 0) {
    const s = heap.pop()
    const c = Math.floor(s / 5)
    const dir = s % 5
    const x = c % g.nx
    const y = Math.floor(c / g.nx)
    if (x === tx && y === ty) {
      goal = s
      break
    }
    for (let k = 0; k < 4; k++) {
      const nx = x + DX[k]!
      const ny = y + DY[k]!
      if (nx < 0 || ny < 0 || nx >= g.nx || ny >= g.ny) continue
      const nc = ny * g.nx + nx
      const end = nx === tx && ny === ty
      if (g.blocked[nc] && !end) continue
      const step = (g.used[nc] ? 0.7 : 1) + (g.hedge[nc] ? 3 : 0) + (dir !== 4 && dir !== k ? 3 : 0)
      const ns = nc * 5 + k
      const nd = dist[s]! + step
      if (nd < dist[ns]!) {
        dist[ns] = nd
        prev[ns] = s
        heap.push(nd + h(nx, ny), ns)
      }
    }
  }
  if (goal < 0) return null
  const cells: [number, number][] = []
  for (let s = goal; s >= 0; s = prev[s]!) {
    const c = Math.floor(s / 5)
    cells.push([g.x0 + (c % g.nx) * CELL + CELL / 2, g.y0 + Math.floor(c / g.nx) * CELL + CELL / 2])
  }
  cells.reverse()
  // Keep only the corners.
  const pts: [number, number][] = [cells[0]!]
  for (let i = 1; i < cells.length - 1; i++) {
    const a = pts[pts.length - 1]!
    const b = cells[i]!
    const c = cells[i + 1]!
    const straight = (a[0] === b[0] && b[0] === c[0]) || (a[1] === b[1] && b[1] === c[1])
    if (!straight) pts.push(b)
  }
  if (cells.length > 1) pts.push(cells[cells.length - 1]!)
  return pts
}

// The Registrar's Office stands near the plaza, clear of every district and
// park by REG_CLEAR, joined to the plaza by a walkway that crosses no lot.
// Candidates lie on a half tile grid; the shortest walkway wins, ties going to
// the back of the campus (low y, then low x) so it never stands in front of
// the plaza.
const REG_CLEAR = T
const REG_PLAZA_GAP = 2

function registrarDoor(r: Rect): 'x' | 'y' {
  const x = (r.x0 + r.x1) / 2
  const y = (r.y0 + r.y1) / 2
  // The visible face that looks most toward the plaza, as DOOR does for districts.
  return y <= -Math.abs(x) ? 'y' : y >= Math.abs(x) ? 'x' : x < 0 ? 'x' : 'y'
}

function placeRegistrar(
  plaza: Rect,
  placed: Rect[],
  buildings: BuildingLayout[],
  walk: (id: string, from: [number, number], along: 'x' | 'y') => Walkway,
): { civic: CivicLayout; along: 'x' | 'y' } {
  const grow = (r: Rect, m: number): Rect => ({ x0: r.x0 - m, y0: r.y0 - m, x1: r.x1 + m, y1: r.y1 + m })
  const lots = placed.filter((r) => r !== plaza)
  const blockers = [...lots, ...buildings.map((b) => boxRect(b.box))]
  const span = Math.max(...placed.map((r) => Math.max(Math.abs(r.x0), Math.abs(r.y0), Math.abs(r.x1), Math.abs(r.y1)))) + 3 * T
  const step = T / 2
  let best: { score: number; civic: CivicLayout; along: 'x' | 'y' } | null = null
  for (let y0 = -span; y0 <= span; y0 += step) {
    for (let x0 = -span; x0 <= span; x0 += step) {
      const r: Rect = { x0, y0, x1: x0 + BW, y1: y0 + BD }
      if (overlaps(grow(r, REG_PLAZA_GAP), plaza) || lots.some((l) => overlaps(grow(r, REG_CLEAR), l))) continue
      const door = registrarDoor(r)
      const doorPt: [number, number] = door === 'y' ? [x0 + BW / 2, r.y1 + 2] : [r.x1 + 2, y0 + BD / 2]
      // Straight toward the plaza first, else the other way round.
      for (const along of door === 'y' ? (['x', 'y'] as const) : (['y', 'x'] as const)) {
        const w = walk('walk:registrar', doorPt, along)
        let len = 0
        let clear = true
        for (let i = 1; i < w.pts.length; i++) {
          const a = w.pts[i - 1]!
          const b = w.pts[i]!
          len += Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1])
          const strip: Rect = { x0: Math.min(a[0], b[0]) - 1.5, y0: Math.min(a[1], b[1]) - 1.5, x1: Math.max(a[0], b[0]) + 1.5, y1: Math.max(a[1], b[1]) + 1.5 }
          if (blockers.some((l) => overlaps(strip, l)) || overlaps(strip, r)) clear = false
        }
        if (!clear) continue
        // Strictly better only, so the first candidate scanned (the back) keeps a tie.
        if (!best || len < best.score) {
          best = { score: len, along, civic: { id: 'registrar', title: "Registrar's Office", box: { x: x0, y: y0, z: 0, w: BW, d: BD, h: WALL_H }, door, doorPt } }
        }
        break
      }
    }
  }
  if (!best) throw new Error('No room for the Registrar')
  return best
}

export function buildCampusLayout(c: Catalogue): CampusLayout {
  // Course slugs are the keys prerequisites use, so they must be unique.
  const slugs = new Map<string, string>()
  for (const s of c.schools) {
    for (const co of s.courses) {
      if (slugs.has(co.slug)) throw new Error(`Duplicate course slug "${co.slug}"`)
      slugs.set(co.slug, `${s.slug}/${co.slug}`)
    }
  }
  for (const s of c.schools) {
    for (const co of s.courses) {
      for (const p of co.prerequisites ?? []) {
        if (!slugs.has(p)) throw new Error(`Unknown prerequisite "${p}" for course "${co.slug}"`)
      }
    }
  }

  const plaza: Rect = { x0: -PLAZA_HALF, y0: -PLAZA_HALF, x1: PLAZA_HALF, y1: PLAZA_HALF }
  const placed: Rect[] = [plaza]
  const districts: DistrictLayout[] = []
  const buildings: BuildingLayout[] = []
  c.schools.forEach((school, si) => {
    const side = SIDES[si % SIDES.length]!
    const { cols, rows } = gridOf(side, Math.max(1, school.courses.length))
    const rect = placeDistrict(side, cols * LOT_W + 2 * MARGIN, rows * LOT_D + 2 * MARGIN, placed)
    placed.push(rect)
    const g = gateOf(side, rect)
    const own: BuildingLayout[] = school.courses.map((co, ci) => {
      const lx = rect.x0 + MARGIN + (ci % cols) * LOT_W
      const ly = rect.y0 + MARGIN + Math.floor(ci / cols) * LOT_D
      const box: Box3 = { x: lx + (LOT_W - BW) / 2, y: ly + (LOT_D - BD) / 2, z: 0, w: BW, d: BD, h: WALL_H }
      const door = DOOR[side]
      const raw: [number, number] = door === 'y' ? [box.x + BW / 2, box.y + BD + 2] : [box.x + BW + 2, box.y + BD / 2]
      return { id: `${school.slug}/${co.slug}`, school: si, course: ci, slug: co.slug, title: co.title, box, door, doorPt: raw }
    })
    buildings.push(...own)
    // Signboard just inside the gate, facing the viewer.
    const sign: Box3 =
      g.along === 'x'
        ? { x: g.gate[0] + GATE_W / 2 + 0.6, y: g.at + (side.includes('n') ? -1.6 : 1.2), z: 0.05, w: 5.0, d: 0.3, h: 2.4 }
        : { x: g.at + (side === 'w' ? -1.6 : 1.2), y: g.gate[1] - GATE_W / 2 - 5.6, z: 0.05, w: 0.3, d: 5.0, h: 2.4 }
    districts.push({ id: school.slug, school: si, title: school.title, rect, side, gate: g.gate, sign, hedges: [], buildings: own })
  })

  // With three or more schools, a quadrant around the plaza that holds no
  // district gets a park the size of a one course district.
  const parks: Park[] = []
  if (districts.length >= 3) {
    const quadrant = (r: Rect) => {
      const x = (r.x0 + r.x1) / 2
      const y = (r.y0 + r.y1) / 2
      return y <= -Math.abs(x) ? 'n' : y >= Math.abs(x) ? 's' : x < 0 ? 'w' : 'e'
    }
    const held = new Set(districts.map((d) => quadrant(d.rect)))
    for (const side of ['n', 's', 'w', 'e'] as const) {
      if (held.has(side)) continue
      const { cols, rows } = gridOf(side, 1)
      const rect = placeDistrict(side, cols * LOT_W + 2 * MARGIN, rows * LOT_D + 2 * MARGIN, placed)
      placed.push(rect)
      const cx = (rect.x0 + rect.x1) / 2
      const cy = (rect.y0 + rect.y1) / 2
      const hw = Math.min(8, (rect.x1 - rect.x0) / 2 - 6)
      const hd = Math.min(6, (rect.y1 - rect.y0) / 2 - 6)
      parks.push({ id: `park-${side}`, side, rect, square: { x0: cx - hw, y0: cy - hd, x1: cx + hw, y1: cy + hd } })
    }
  }

  // Walkways: from each gate, and each park's square, to the plaza.
  const inner = PLAZA_HALF - 3
  const cl = (v: number) => Math.max(-inner, Math.min(inner, v))
  const walk = (id: string, [gx, gy]: [number, number], along: 'x' | 'y'): Walkway => {
    const pts: [number, number][] = along === 'x' ? [[gx, gy], [gx, cl(gy)], [cl(gx), cl(gy)]] : [[gx, gy], [cl(gx), gy], [cl(gx), cl(gy)]]
    return { id, pts: pts.filter((p, i) => i === 0 || p[0] !== pts[i - 1]![0] || p[1] !== pts[i - 1]![1]) }
  }
  const walkways: Walkway[] = districts.map((d) => walk(`walk:${d.id}`, d.gate, gateOf(d.side, d.rect).along))
  for (const p of parks) {
    const sq = p.square
    const cx = (sq.x0 + sq.x1) / 2
    const cy = (sq.y0 + sq.y1) / 2
    const start: [number, number] = p.side === 'n' ? [cx, sq.y1] : p.side === 's' ? [cx, sq.y0] : p.side === 'w' ? [sq.x1, cy] : [sq.x0, cy]
    walkways.push(walk(`walk:${p.id}`, start, p.side === 'n' || p.side === 's' ? 'x' : 'y'))
  }

  // The Registrar's Office, apart from every district, near the plaza.
  const { civic: registrar, along: registrarAlong } = placeRegistrar(plaza, placed, buildings, walk)
  placed.push(boxRect(registrar.box))

  // The ground hugs what it holds, with a margin of trees all round.
  const bx0 = Math.min(...placed.map((r) => r.x0))
  const by0 = Math.min(...placed.map((r) => r.y0))
  const bx1 = Math.max(...placed.map((r) => r.x1))
  const by1 = Math.max(...placed.map((r) => r.y1))
  const ground: Rect = { x0: snap(bx0 - 2 * T), y0: snap(by0 - 2 * T), x1: snap(bx1 + 2 * T), y1: snap(by1 + 2 * T) }

  // Snap door points to routing cell centres.
  const centre = (v: number, o: number) => o + Math.floor((v - o) / CELL) * CELL + CELL / 2
  for (const b of buildings) b.doorPt = [centre(b.doorPt[0], ground.x0), centre(b.doorPt[1], ground.y0)]
  registrar.doorPt = [centre(registrar.doorPt[0], ground.x0), centre(registrar.doorPt[1], ground.y0)]
  walkways.push(walk('walk:registrar', registrar.doorPt, registrarAlong))

  // Roads: one per prerequisite, routed on a grid that blocks every building.
  const grid: Grid = {
    x0: ground.x0,
    y0: ground.y0,
    nx: (ground.x1 - ground.x0) / CELL,
    ny: (ground.y1 - ground.y0) / CELL,
    blocked: new Uint8Array(((ground.x1 - ground.x0) / CELL) * ((ground.y1 - ground.y0) / CELL)),
    hedge: new Uint8Array(((ground.x1 - ground.x0) / CELL) * ((ground.y1 - ground.y0) / CELL)),
    used: new Uint8Array(((ground.x1 - ground.x0) / CELL) * ((ground.y1 - ground.y0) / CELL)),
  }
  const blocks = [...buildings.map((b) => b.box), registrar.box].map((box) => {
    const r = boxRect(box)
    return { x0: r.x0 - BLOCK_PAD, y0: r.y0 - BLOCK_PAD, x1: r.x1 + BLOCK_PAD, y1: r.y1 + BLOCK_PAD }
  })
  const fullHedges = districts.flatMap((d) => hedgesFor(d.rect, []).map(boxRect))
  // The whole plaza is paving, not road: a road's full width may run along its
  // edge but never onto it. Cells are blocked when a road centred in them would reach in.
  const half = ROAD_W / 2
  const paving: Rect = { x0: plaza.x0 - half, y0: plaza.y0 - half, x1: plaza.x1 + half, y1: plaza.y1 + half }
  for (let y = 0; y < grid.ny; y++) {
    for (let x = 0; x < grid.nx; x++) {
      const r: Rect = { x0: grid.x0 + x * CELL, y0: grid.y0 + y * CELL, x1: grid.x0 + (x + 1) * CELL, y1: grid.y0 + (y + 1) * CELL }
      const i = y * grid.nx + x
      const cx = r.x0 + CELL / 2
      const cy = r.y0 + CELL / 2
      const onPaving = cx > paving.x0 && cx < paving.x1 && cy > paving.y0 && cy < paving.y1
      if (blocks.some((b) => overlaps(b, r)) || onPaving) grid.blocked[i] = 1
      if (fullHedges.some((h) => overlaps(h, r))) grid.hedge[i] = 1
    }
  }
  const byId = new Map(buildings.map((b) => [b.id, b]))
  const roads: RoadLayout[] = []
  for (const school of c.schools) {
    for (const co of school.courses) {
      for (const p of co.prerequisites ?? []) {
        const from = byId.get(slugs.get(p)!)!
        const to = byId.get(`${school.slug}/${co.slug}`)!
        const pts = route(grid, from.doorPt, to.doorPt)
        if (!pts) throw new Error(`No road from ${from.id} to ${to.id}`)
        for (const [x, y] of pts) grid.used[Math.floor((y - grid.y0) / CELL) * grid.nx + Math.floor((x - grid.x0) / CELL)] = 1
        roads.push({ id: `road:${from.id}->${to.id}`, from: from.id, to: to.id, pts })
      }
    }
  }

  // Hedges, cut at the gate and wherever a road or walkway crosses.
  const crossings = [...roads.map((r) => r.pts), ...walkways.map((w) => w.pts)]
  for (const d of districts) {
    const g = gateOf(d.side, d.rect)
    const gaps = [{ along: g.along, at: g.at, from: (g.along === 'x' ? d.gate[0] : d.gate[1]) - GATE_W / 2, to: (g.along === 'x' ? d.gate[0] : d.gate[1]) + GATE_W / 2 }]
    for (const pts of crossings) {
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1]!
        const b = pts[i]!
        const half = ROAD_W / 2 + 0.6
        const seg: Rect = { x0: Math.min(a[0], b[0]) - half, y0: Math.min(a[1], b[1]) - half, x1: Math.max(a[0], b[0]) + half, y1: Math.max(a[1], b[1]) + half }
        const lines = [
          { along: 'x' as const, at: d.rect.y0 + HEDGE_IN + HEDGE_T / 2 },
          { along: 'x' as const, at: d.rect.y1 - HEDGE_IN - HEDGE_T / 2 },
          { along: 'y' as const, at: d.rect.x0 + HEDGE_IN + HEDGE_T / 2 },
          { along: 'y' as const, at: d.rect.x1 - HEDGE_IN - HEDGE_T / 2 },
        ]
        for (const l of lines) {
          // A gap only where the segment actually reaches that hedge line.
          const reaches = l.along === 'x' ? seg.y0 <= l.at && seg.y1 >= l.at : seg.x0 <= l.at && seg.x1 >= l.at
          if (reaches) gaps.push({ ...l, from: l.along === 'x' ? seg.x0 : seg.y0, to: l.along === 'x' ? seg.x1 : seg.y1 })
        }
      }
    }
    d.hedges = hedgesFor(d.rect, gaps)
  }

  const decor = decorate(ground, plaza, districts, parks, roads, walkways, boxRect(registrar.box))
  return { plaza, registrar, ground, districts, parks, buildings, roads, walkways, decor }
}

const DECOR_Z = 0.05 // decoration stands on the lawn, as signs and gates do
const TREE_R = 1.2 // half a tree's drawn footprint

// Every piece of decoration, generated from the layout: each park's notice
// board, benches, lamps and ring of trees, then trees scattered by a fixed hash
// over the leftover lawn. Nothing lands on a path, a district, the plaza or
// another piece.
function decorate(ground: Rect, plaza: Rect, districts: DistrictLayout[], parks: Park[], roads: RoadLayout[], walkways: Walkway[], office: Rect): Decor[] {
  const strips = (pad: number) => [
    ...roads.flatMap((r) => segStrips(r.pts, ROAD_W / 2 + pad)),
    ...walkways.flatMap((w) => segStrips(w.pts, 1.5 + pad)),
  ]
  const near = strips(0.4)
  const decor: Decor[] = []
  const taken: Rect[] = []
  const put = (kind: DecorKind, box: Box3) => {
    const r = boxRect(box)
    if (near.some((k) => overlaps(k, r)) || taken.some((k) => overlaps(k, r))) return
    decor.push({ kind, box })
    taken.push(r)
  }
  const tree = (x: number, y: number): Box3 => ({ x: x - TREE_R, y: y - TREE_R, z: DECOR_Z, w: 2 * TREE_R, d: 2 * TREE_R, h: 5.5 })

  for (const p of parks) {
    const sq = p.square
    const cx = (sq.x0 + sq.x1) / 2
    const cy = (sq.y0 + sq.y1) / 2
    // The notice board stands at the back of the square, facing the viewer;
    // two benches face it; a lamp in each corner.
    put('notice', { x: cx - 1.8, y: sq.y0 + 0.8, z: DECOR_Z, w: 3.6, d: 0.3, h: 2.6 })
    for (const k of [-1, 1]) put('bench', { x: cx + k * 3.6 - 1.2, y: cy + 0.4, z: DECOR_Z, w: 2.4, d: 0.8, h: 0.9 })
    for (const [lx, ly] of [
      [sq.x0 + 0.5, sq.y0 + 0.5],
      [sq.x1 - 1.1, sq.y0 + 0.5],
      [sq.x0 + 0.5, sq.y1 - 1.1],
      [sq.x1 - 1.1, sq.y1 - 1.1],
    ] as const) {
      put('lamp', { x: lx, y: ly, z: DECOR_Z, w: 0.6, d: 0.6, h: 4.2 })
    }
    // Trees round the square, except along its two front sides (high x, high
    // y), where they would stand between the viewer and the square.
    const ring: Rect = { x0: sq.x0 - 1.5, y0: sq.y0 - 1.5, x1: sq.x1 + 1.5, y1: sq.y1 + 1.5 }
    for (let x = p.rect.x0 + 3; x <= p.rect.x1 - 3; x += 5) {
      for (let y = p.rect.y0 + 3; y <= p.rect.y1 - 3; y += 5) {
        const tx = x + (treeHash(y, x) - 0.5) * 1.2
        const ty = y + (treeHash(x + 1, y - 1) - 0.5) * 1.2
        const b = tree(tx, ty)
        if (overlaps(boxRect(b), ring)) continue
        const inFront = (tx > sq.x1 && ty > sq.y0 - 2) || (ty > sq.y1 && tx > sq.x0 - 2)
        if (inFront) continue
        put('tree', b)
      }
    }
  }

  // Trees on the leftover lawn, kept well clear of paths.
  const keepOut = [plaza, office, ...districts.map((d) => d.rect), ...parks.map((p) => p.rect)]
  const clearOf = strips(1.8)
  for (let x = ground.x0 + T / 2; x < ground.x1; x += T) {
    for (let y = ground.y0 + T / 2; y < ground.y1; y += T) {
      if (treeHash(x, y) > 0.2) continue
      const tx = x + (treeHash(y, x) - 0.5) * 3
      const ty = y + (treeHash(x + 1, y - 1) - 0.5) * 3
      const r: Rect = { x0: tx - 2, y0: ty - 2, x1: tx + 2, y1: ty + 2 }
      if (r.x0 < ground.x0 + 1 || r.y0 < ground.y0 + 1 || r.x1 > ground.x1 - 1 || r.y1 > ground.y1 - 1) continue
      if (keepOut.some((k) => overlaps(k, r)) || clearOf.some((k) => overlaps(k, r))) continue
      put('tree', tree(tx, ty))
    }
  }
  return decor
}

// The ground rectangles a polyline of the given half width covers.
function segStrips(pts: [number, number][], half: number): Rect[] {
  return pts.slice(1).map((b, i) => {
    const a = pts[i]!
    return { x0: Math.min(a[0], b[0]) - half, y0: Math.min(a[1], b[1]) - half, x1: Math.max(a[0], b[0]) + half, y1: Math.max(a[1], b[1]) + half }
  })
}

function treeHash(a: number, b: number): number {
  let h = (Math.round(a * 10) * 374761393 + Math.round(b * 10) * 668265263) | 0
  h = (h ^ (h >>> 13)) * 1274126177
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
