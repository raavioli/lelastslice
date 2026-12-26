// The shared piece harness. Test support only: nothing at runtime imports it.
//
// Every piece under pieces/ follows five rules (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Piece
// catalogue"): count, depth, pick, determinism, reduced motion. A piece's own
// test hands its spec to checkPiece, which runs all five and throws an Error
// that starts with the name of the rule that broke, then adds what is special
// to that piece.
//
//   it('follows the five piece rules', () => {
//     checkPiece({ name: 'buoy', build: () => buoy(site), elements: 4 })
//   })
import { vi } from 'vitest'
import { compareBoxes, depthSort } from '../depth'
import type { DrawItem } from '../drawlist'
import { screenBounds, type Box3 } from '../iso'
import { pickAt } from '../pick'

// A piece as the harness builds it. A piece that does not move ignores the flag.
export type PieceBuild = (opts: { reducedMotion: boolean }) => DrawItem[]

export type PieceSpec = {
  name: string
  build: PieceBuild
  // Count: the drawn SVG elements of the piece's catalogue row, exactly, or an
  // upper bound for a piece whose row says "at most".
  elements: number | { atMost: number }
  // Depth: a ground sheet says the height things stand at; no item may rise above it.
  ground?: { top: number }
  // Depth: other boxes the piece must sort against, such as a bus on a span.
  probes?: { id: string; box: Box3 }[]
  // Depth: [a, b] means a paints before b, by a separating axis. Ids of items or probes.
  before?: [string, string][]
  // Depth: how far, in iso units, a painted point may lie outside its box (the wobble).
  slack?: number
  // Pick: item id to the hit it must carry. Every other item must be inert scenery.
  hits?: Record<string, string>
  // Pick: the hits this piece carries the accessible name of. Default: every hit in `hits`.
  named?: string[]
  // Reduced motion: a mover says which of its items move. Leave out for a still piece.
  moves?: (item: DrawItem) => boolean
}

export const PIECE_CHECKS = ['count', 'depth', 'pick', 'determinism', 'reduced motion'] as const
type Check = (typeof PIECE_CHECKS)[number]

const EPS = 1e-6
const SLACK = 0.05

function fail(check: Check, message: string): never {
  throw new Error(`${check}: ${message}`)
}

// One shape is one SVG element, and a hatched polygon is two (SvgScene ShapeEl).
export function drawnElements(items: DrawItem[]): number {
  let n = 0
  for (const it of items) for (const s of it.shapes) n += s.kind === 'poly' && s.hatch ? 2 : 1
  return n
}

function count(spec: PieceSpec, items: DrawItem[]): void {
  if (items.length === 0) fail('count', `${spec.name} has no items`) // rule: piece-not-empty
  const seen = new Set<string>()
  for (const it of items) {
    if (seen.has(it.id)) fail('count', `${spec.name} repeats the item id ${it.id}`) // rule: piece-unique-ids
    seen.add(it.id)
  }
  const n = drawnElements(items)
  const drew = `${spec.name} draws ${n} elements, its catalogue row says`
  if (typeof spec.elements === 'number') {
    if (n !== spec.elements) fail('count', `${drew} ${spec.elements}`) // rule: piece-count-exact
  } else {
    if (n > spec.elements.atMost) fail('count', `${drew} at most ${spec.elements.atMost}`) // rule: piece-count-at-most
  }
}

// The points a shape paints, as [x, y] pairs in iso units.
function paintedPoints(it: DrawItem): [number, number][] {
  const out: [number, number][] = []
  for (const s of it.shapes) {
    if (s.kind === 'text') out.push([s.m[4], s.m[5]])
    else for (let i = 0; i < s.pts.length; i += 2) out.push([s.pts[i]!, s.pts[i + 1]!])
  }
  return out
}

// Two boxes that share volume: no axis separates them, so compareBoxes falls back to centre depth.
const interpenetrate = (a: Box3, b: Box3) =>
  a.x < b.x + b.w - EPS && b.x < a.x + a.w - EPS && a.y < b.y + b.d - EPS && b.y < a.y + a.d - EPS && a.z < b.z + b.h - EPS && b.z < a.z + a.h - EPS

// Two boxes whose projections can share a pixel: only then does their paint order show.
function meet(a: Box3, b: Box3): boolean {
  const [p, q] = [screenBounds(a), screenBounds(b)]
  return p.x < q.x + q.w - EPS && q.x < p.x + p.w - EPS && p.y < q.y + q.h - EPS && q.y < p.y + p.h - EPS
}

function depth(spec: PieceSpec, items: DrawItem[]): void {
  const slack = spec.slack ?? SLACK
  for (const it of items) {
    const b = it.box
    const r = screenBounds(b)
    const finite = [b.x, b.y, b.z, b.w, b.d, b.h].every(Number.isFinite) && b.w >= 0 && b.d >= 0 && b.h >= 0
    if (!finite) fail('depth', `${it.id} has a box that is not a box`) // rule: piece-box-finite
    for (const [x, y] of paintedPoints(it)) {
      const out = !(x >= r.x - slack && x <= r.x + r.w + slack && y >= r.y - slack && y <= r.y + r.h + slack)
      if (out) fail('depth', `${it.id} paints outside its box, at ${x}, ${y}`) // rule: piece-box-bounds-paint
    }
  }

  const all = [...items.map((it) => ({ id: it.id, box: it.box })), ...(spec.probes ?? [])]

  if (spec.ground) {
    const top = spec.ground.top
    for (const it of items) {
      const rises = it.box.z + it.box.h
      if (rises > top + EPS) fail('depth', `${it.id} rises to ${rises}, above the ground top ${top}`) // rule: piece-ground-below-top
    }
    // Something standing anywhere on the sheet paints after every item of it.
    const x0 = Math.min(...items.map((it) => it.box.x))
    const y0 = Math.min(...items.map((it) => it.box.y))
    const x1 = Math.max(...items.map((it) => it.box.x + it.box.w))
    const y1 = Math.max(...items.map((it) => it.box.y + it.box.d))
    const standing = { id: 'something standing on it', box: { x: x0, y: y0, z: top, w: x1 - x0, d: y1 - y0, h: 4 } }
    paintsBefore([...all, standing], items.map((it): [string, string] => [it.id, standing.id]))
  }

  paintsBefore(all, spec.before ?? [])
}

function paintsBefore(all: { id: string; box: Box3 }[], pairs: [string, string][]): void {
  if (pairs.length === 0) return
  const at = new Map(all.map((e, i) => [e.id, i]))
  const order = depthSort(all.map((e) => e.box))
  const rank = new Map(order.map((index, place) => [index, place]))
  for (const [a, b] of pairs) {
    for (const id of [a, b]) if (!at.has(id)) fail('depth', `no item or probe called ${id}`) // rule: piece-before-known-ids
    const ia = at.get(a)!
    const ib = at.get(b)!
    const [ba, bb] = [all[ia]!.box, all[ib]!.box]
    if (interpenetrate(ba, bb)) fail('depth', `${a} and ${b} overlap, so centre depth would decide`) // rule: piece-split-boxes-disjoint
    if (compareBoxes(ba, bb) !== -1) fail('depth', `${a} must paint before ${b}, but no axis puts it behind`) // rule: piece-before-by-axis
    if (meet(ba, bb) && rank.get(ia)! > rank.get(ib)!) fail('depth', `${a} must paint before ${b}, but depthSort paints it after`) // rule: piece-before-in-depthsort
  }
}

// Points likely to lie inside a filled polygon: its centroid and the centroid of each corner.
function candidates(it: DrawItem): [number, number][] {
  const out: [number, number][] = []
  for (const s of it.shapes) {
    if (!(s.kind === 'area' || (s.kind === 'poly' && s.fill !== null))) continue
    const n = s.pts.length / 2
    const p = (k: number): [number, number] => [s.pts[2 * (((k % n) + n) % n)]!, s.pts[2 * (((k % n) + n) % n) + 1]!]
    let cx = 0
    let cy = 0
    for (let k = 0; k < n; k++) {
      const [a, b, c] = [p(k - 1), p(k), p(k + 1)]
      out.push([(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3])
      cx += b[0] / n
      cy += b[1] / n
    }
    out.push([cx, cy])
  }
  return out
}

function pick(spec: PieceSpec, items: DrawItem[]): void {
  const hits = spec.hits ?? {}
  const ids = new Set(items.map((it) => it.id))
  for (const id of Object.keys(hits)) if (!ids.has(id)) fail('pick', `no item called ${id}`) // rule: piece-hits-known-ids

  for (const it of items) {
    const want = hits[it.id]
    if (want === undefined) {
      if (it.hit !== undefined) fail('pick', `${it.id} is scenery, so it must carry no hit`) // rule: piece-scenery-no-hit
      if (it.inert !== true) fail('pick', `${it.id} is scenery, so it must be inert`) // rule: piece-scenery-inert
    } else {
      if (it.hit !== want) fail('pick', `${it.id} must carry the hit ${want}`) // rule: piece-place-carries-hit
      if (it.inert) fail('pick', `${it.id} names a place, so it must not be inert`) // rule: piece-place-not-inert
    }
  }

  // The DOM as the pointer meets it: painter's order, inert scenery let through.
  const order = depthSort(items.map((it) => it.box))
  const pointer = order.map((i) => items[i]!).filter((it) => !it.inert)
  const vw = 200
  const vh = 200
  for (const it of pointer) {
    if (it.hit === undefined) continue
    const found = candidates(it).some(([x, y]) => pickAt(pointer, { cx: x, cy: y, s: 8 }, vw, vh, vw / 2, vh / 2, []) === it.hit)
    if (!found) fail('pick', `no point of ${it.id} picks ${it.hit}`) // rule: piece-place-pickable
  }

  const targets = [...new Set(Object.values(hits))]
  const named = new Set(spec.named ?? targets)
  for (const target of targets) {
    const carrying = items.filter((it) => it.hit === target && it.primary === true).length
    const needs = named.has(target) ? 1 : 0
    if (carrying !== needs) fail('pick', `${target} has ${carrying} items carrying its name, it needs exactly ${needs}`) // rule: piece-one-named-item
  }
}

// What a learner sees of an item, without whatever the piece uses to say it moves.
const drawn = (items: DrawItem[]) => JSON.stringify(items.map((it) => [it.id, it.box, it.shapes, it.hit, it.inert, it.primary]))

function reducedMotion(spec: PieceSpec, running: DrawItem[], still: DrawItem[]): void {
  if (!spec.moves) {
    const same = JSON.stringify(running) === JSON.stringify(still)
    if (!same) fail('reduced motion', `${spec.name} does not move, yet it changes under reduced motion`) // rule: piece-still-ignores-motion
    return
  }
  if (!running.some(spec.moves)) fail('reduced motion', `${spec.name} is a mover, but none of its items moves`) // rule: piece-mover-moves
  const moving = still.find(spec.moves)
  if (moving) fail('reduced motion', `${spec.name} still moves ${moving.id} under reduced motion`) // rule: piece-reduced-motion-still
  if (drawn(running) !== drawn(still)) fail('reduced motion', `${spec.name} is drawn differently under reduced motion`) // rule: piece-still-frame-is-draw-list
}

// Runs the five checks on one piece and returns their names. Throws an Error
// starting with the name of the first check that fails.
export function checkPiece(spec: PieceSpec): readonly Check[] {
  // Each build runs under watch: a piece is a pure function of its inputs.
  const random = vi.spyOn(Math, 'random')
  const dateNow = vi.spyOn(Date, 'now')
  const perfNow = vi.spyOn(performance, 'now')
  let builds: DrawItem[][]
  let called: string | undefined
  try {
    builds = [spec.build({ reducedMotion: false }), spec.build({ reducedMotion: false }), spec.build({ reducedMotion: true }), spec.build({ reducedMotion: true })]
    if (perfNow.mock.calls.length > 0) called = 'performance.now'
    if (dateNow.mock.calls.length > 0) called = 'Date.now'
    if (random.mock.calls.length > 0) called = 'Math.random'
  } finally {
    random.mockRestore()
    dateNow.mockRestore()
    perfNow.mockRestore()
  }
  const [running, again, still, stillAgain] = builds as [DrawItem[], DrawItem[], DrawItem[], DrawItem[]]

  count(spec, running)
  depth(spec, running)
  pick(spec, running)

  if (called) fail('determinism', `${spec.name} called ${called}`) // rule: piece-no-clock-no-random
  const same = JSON.stringify(running) === JSON.stringify(again) && JSON.stringify(still) === JSON.stringify(stillAgain)
  if (!same) fail('determinism', `${spec.name} differs between two builds`) // rule: piece-builds-twice-equal

  reducedMotion(spec, running, still)
  return PIECE_CHECKS
}
