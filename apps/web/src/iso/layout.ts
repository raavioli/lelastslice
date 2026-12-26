// The campus layout (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, for the lattice, the lots and the roads; the
// ground is the one peninsula of LLS-171 slice 1, backlog/docs/specs/ the peninsula ground): where every yard, building, road and
// empty plot stands. A pure function of the catalogue. Each school stands on the slot its data gives; nothing is placed by hand
// for one school, so a new school or course is a data change only.
import type { Catalogue } from '../catalogue'
import { frameBox } from './camera'
import type { PlanOnMap } from './planSites'
import { ANNEX_SITES } from './pieces/ground/annex'
import { MAX_SLABS, slabGrid, slabRings, YARD_STRIP } from './pieces/ground/slabs'
import type { Box3 } from './iso'
import { ISLAND_TOP } from './pieces/ground/island'
import { LAND_RING, LAND_SLOTS, MAINLAND_Y } from './pieces/ground/land'
import { roadNetwork, type Network } from './pieces/roads/network'
import { plotMarkers, type PlotMarker } from './pieces/roads/plotMarker'
import { PLACES, type PlaceSpec } from './placeSpecs'
import { freeLandSlots, PITCH, RESERVED_SLOTS, slotCentre, slotOrder, type Point, type Slot } from './slots'

export const T = 8 // the layout tile, world units: two coast tiles
export const BW = 20 // every course building's footprint, x
export const BD = 14 // and y
export const WALL_H = 3.6
export const ROAD_W = 2.5 // a prerequisite road

export type Rect = { x0: number; y0: number; x1: number; y1: number }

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
  slot: Slot
  centre: Point // the roundabout, the centre of the slot
  rect: Rect // the school's yard: the world rectangle round its roundabout and its halls
  buildings: BuildingLayout[]
}

/** The lot of an open school's yard that holds the slabs of its courses still to come (the campus catalogue spec, section 4 item 5). */
export type SlabLot = { school: string; code: string; title: string; n: number; shown: number; rect: Rect }

export type RoadLayout = { id: string; from: string; to: string; pts: [number, number][] }

// A civic building that belongs to no school: the Registrar's Office or one of
// the amenities (placeSpecs.ts). It has a footprint and a door.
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
  places: CivicLayout[] // the amenities, in placeSpecs order
  civics: CivicLayout[] // the Registrar, then the amenities
  districts: DistrictLayout[]
  yards: { id: string; rect: Rect; hit: string }[] // one for each school drawn: the dark lawn under its halls, carrying the school's hit
  buildings: BuildingLayout[]
  roads: RoadLayout[] // one for each prerequisite
  plots: PlotMarker[] // the plots, plot 1 first: the free land slots, then the annex sites a planned school takes
  plotRects: Rect[] // the ground of each plot, in the same order
  slabs: SlabLot[] // the slabs of each open school of fewer than four halls that has courses still to come, in plan order
  network: Network // the trunks and the ring roads
  frame: Box3 // the campus frame: the whole land, the mainland and the plots included (camera.ts frameBox)
  built: Box3 // the built campus: the land without the neck and the mainland, and everything that stands; the first frame and Whole campus fit it
  sea: Rect // the world rectangle round the land, with room for boats and waves
}

const PLAZA_HALF = T
const HUB: Slot = { i: 0, j: 0 }
const SPORTS: Slot = { i: 1, j: 0 }

// A lot: where one building stands beside the two lattice lines through its
// island's slot centre. `qx` and `qy` say on which side of each line, and `a`
// how far its near wall is from the line along y.
type Lot = { qx: 1 | -1; qy: 1 | -1; a: number }
// A wall with a door is this far from the lattice line it faces, so the door's canopy, board and pots stay off the kerb.
const DOOR_SIDE = 4.4
// The back wall of a building on the other side of that line: clear of the kerb.
const BACK_SIDE = 3.9
// A side wall is this far from the line along y; its eaves stay off the kerb.
const SIDE = 4
// From one column of halls to the next, outward: a hall and room for two eaves.
const COLUMN = BW + 1.5
// The door point is this far out from the door.
const DOOR_OUT = 2
// The slabs of a school start this far in front of its halls: past the road that runs from their doors (2 out, 3 either side).
const SLAB_FRONT = 5.4

const r2 = (v: number) => Math.round(v * 100) / 100

function lotRect(c: Point, lot: Lot, w: number, d: number): Rect {
  const x0 = lot.qx > 0 ? c.x + lot.a : c.x - lot.a - w
  const y0 = lot.qy > 0 ? c.y + BACK_SIDE : c.y - DOOR_SIDE - d
  return { x0: r2(x0), y0: r2(y0), x1: r2(x0 + w), y1: r2(y0 + d) }
}

// Every building's door is on its face toward +y, a face the viewer sees.
const doorOf = (r: Rect): { door: 'y'; doorPt: [number, number] } => ({ door: 'y', doorPt: [r2((r.x0 + r.x1) / 2), r2(r.y1 + DOOR_OUT)] })
const boxOf = (r: Rect): Box3 => ({ x: r.x0, y: r.y0, z: ISLAND_TOP, w: r2(r.x1 - r.x0), d: r2(r.y1 - r.y0), h: WALL_H })

// The lots of a school island, in the order its courses take them. An island
// west or east of the plaza keeps its halls on its side away from the plaza,
// two to a column, so its other side stays short and its neighbour toward
// the plaza has room. An island in the plaza's own column has no such
// neighbour and builds on both sides, the far side from the plaza first.
// Four halls fit inside the gap rule; a fifth and later ones take lots
// further out, where the rule is no longer promised.
function schoolLots(slot: Slot, n: number): Lot[] {
  const sx = Math.sign(slot.i) as -1 | 0 | 1
  const far = slot.j < 0 ? -1 : 1
  const out: Lot[] = []
  for (let k = 0; k < n; k++) {
    if (sx !== 0) out.push({ qx: sx, qy: k % 2 === 0 ? -1 : 1, a: SIDE + COLUMN * Math.floor(k / 2) })
    else out.push({ qx: k % 2 === 0 ? -1 : 1, qy: (k % 4 < 2 ? far : -far) as 1 | -1, a: SIDE + COLUMN * Math.floor(k / 4) })
  }
  return out
}

// Where each civic building stands: its island and its lot there. The hub has
// the plaza in its middle, so its lots start past the plaza's edge.
const HUB_SIDE = PLAZA_HALF + 3
const CIVIC_LOTS: Record<string, { on: 'hub' | 'sports'; lot: Lot }> = {
  registrar: { on: 'hub', lot: { qx: 1, qy: -1, a: HUB_SIDE } },
  library: { on: 'hub', lot: { qx: -1, qy: -1, a: HUB_SIDE } },
  hangout: { on: 'hub', lot: { qx: -1, qy: 1, a: HUB_SIDE } },
  coffee: { on: 'hub', lot: { qx: -1, qy: 1, a: HUB_SIDE + 18 } },
  pizza: { on: 'hub', lot: { qx: 1, qy: 1, a: HUB_SIDE } },
  stadium: { on: 'sports', lot: { qx: 1, qy: -1, a: SIDE } },
  pool: { on: 'sports', lot: { qx: 1, qy: 1, a: SIDE } },
}
const MEDITATION_PLACE = 'meditation'
/** Where the Meditation Room stands, by the cove: the centre of its rect, on the lawn. */
export const MEDITATION_SITE: Point = { x: 104, y: 104 }
// A school seats this many halls: its lots inside its yard on the land.
const SEATS = 4
// The yard reaches this far past its roundabout and its halls; a plot's ground this far past the lot of its slot.
const YARD_MARGIN = 5
const PLOT_MARGIN = 1.5

// The roundabout, or the middle of the plaza: land a school always has at its slot centre.
const middle = (c: Point): Rect => ({ x0: c.x - 1.9, y0: c.y - 1.9, x1: c.x + 1.9, y1: c.y + 1.9 })

const key = (s: Slot) => `${s.i},${s.j}`
const warned = new Set<string>() // amenities already reported as having no lot
// A school that cannot be drawn is left off the campus, and the page says so (once for each school in each layout).
const warnOff = (message: string): undefined => void console.warn(message)

// The shortest way along the roads from one slot centre to another, as the lattice points it passes.
function alongRoads(net: Network, from: Point, to: Point): [number, number][] {
  const id = (x: number, y: number) => `${x},${y}`
  const next = new Map<string, [number, number][]>()
  const join = (a: [number, number], b: [number, number]) => {
    next.set(id(...a), [...(next.get(id(...a)) ?? []), b])
    next.set(id(...b), [...(next.get(id(...b)) ?? []), a])
  }
  for (const r of net.roads) {
    const at = (t: number): [number, number] => (r.axis === 'x' ? [t, r.at] : [r.at, t])
    for (let k = Math.ceil(r.from / PITCH); (k + 1) * PITCH <= r.to; k++) join(at(k * PITCH), at((k + 1) * PITCH))
  }
  const prev = new Map<string, [number, number] | null>([[id(from.x, from.y), null]])
  const queue: [number, number][] = [[from.x, from.y]]
  for (let head = 0; head < queue.length; head++) {
    const p = queue[head]!
    if (p[0] === to.x && p[1] === to.y) break
    for (const q of next.get(id(...p)) ?? []) {
      if (prev.has(id(...q))) continue
      prev.set(id(...q), p)
      queue.push(q)
    }
  }
  if (!prev.has(id(to.x, to.y))) throw new Error(`No road from slot centre ${from.x}, ${from.y} to ${to.x}, ${to.y}`)
  const out: [number, number][] = []
  for (let p: [number, number] | null = [to.x, to.y]; p; p = prev.get(id(...p)) ?? null) out.unshift(p)
  return out
}

// From a building's door point to its island's slot centre: to the lattice
// line along y through the centre, then down it. Clear of every lot, which
// all keep off both lines.
function toCentre(doorPt: [number, number], c: Point): [number, number][] {
  return [doorPt, [c.x, doorPt[1]], [c.x, c.y]]
}

// A polyline with no point said twice and no point in the middle of a straight run.
function tidy(pts: [number, number][]): [number, number][] {
  const out: [number, number][] = []
  for (const p of pts) {
    const a = out[out.length - 1]
    if (a && a[0] === p[0] && a[1] === p[1]) continue
    const b = out[out.length - 2]
    if (a && b && ((b[0] === a[0] && a[0] === p[0]) || (b[1] === a[1] && a[1] === p[1]))) out.pop()
    out.push(p)
  }
  return out
}

export function buildCampusLayout(c: Catalogue, amenities: PlaceSpec[] = PLACES, plan?: PlanOnMap): CampusLayout {
  // Course slugs are the keys prerequisites use, so they must be unique.
  const slugs = new Map<string, string>()
  for (const s of c.schools) {
    for (const co of s.courses) {
      if (slugs.has(co.slug)) throw new Error(`Duplicate course slug "${co.slug}"`)
      slugs.set(co.slug, `${s.slug}/${co.slug}`)
    }
  }
  // A prerequisite may name a course of a hidden school: known, and not drawn, so it gets no road. // rule: undrawn-prerequisite-skipped
  const undrawn = new Set(c.undrawn)
  for (const s of c.schools) {
    for (const co of s.courses) {
      for (const p of co.prerequisites ?? []) {
        if (!slugs.has(p) && !undrawn.has(p)) throw new Error(`Unknown prerequisite "${p}" for course "${co.slug}"`)
      }
    }
  }

  // The schools, each on the slot its data gives. A school with no slot is not drawn, and neither is a hidden one (the web drops it before this, catalogue.ts drawnSchools); nor is one on a slot off the peninsula.
  const held = new Map<string, string>()
  const districts: DistrictLayout[] = []
  const buildings: BuildingLayout[] = []
  c.schools.forEach((school, si) => {
    const slot = school.slot
    if (!slot) return // rule: school-only-at-a-slot
    if (RESERVED_SLOTS.some((r) => r.i === slot.i && r.j === slot.j)) throw new Error(`School "${school.slug}" is on the reserved slot (${slot.i}, ${slot.j})`)
    if (held.has(key(slot))) throw new Error(`Schools "${held.get(key(slot))}" and "${school.slug}" share the slot (${slot.i}, ${slot.j})`)
    held.set(key(slot), school.slug)
    if (!LAND_SLOTS.some((l) => l.i === slot.i && l.j === slot.j)) return warnOff(`School "${school.slug}" is on slot (${slot.i}, ${slot.j}), off the peninsula: left off the campus`) // rule: school-on-the-land
    const centre = slotCentre(slot) // rule: school-takes-its-slot
    const lots = schoolLots(slot, school.courses.length)
    const seated = school.courses.slice(0, SEATS) // rule: school-seats-four
    if (seated.length < school.courses.length) warnOff(`School "${school.slug}" seats four courses: ${school.courses.slice(SEATS).map((co) => `"${co.slug}"`).join(', ')} left off the campus`)
    const own: BuildingLayout[] = seated.map((co, ci) => {
      const r = lotRect(centre, lots[ci]!, BW, BD)
      return { id: `${school.slug}/${co.slug}`, school: si, course: ci, slug: co.slug, title: co.title, box: boxOf(r), ...doorOf(r) }
    })
    buildings.push(...own)
    // The yard: the bounds of the roundabout and the halls, grown by 5.
    const covers = [middle(centre), ...own.map((b) => rectOfBox(b.box))]
    const rect: Rect = {
      x0: r2(Math.min(...covers.map((r) => r.x0)) - YARD_MARGIN),
      y0: r2(Math.min(...covers.map((r) => r.y0)) - YARD_MARGIN),
      x1: r2(Math.max(...covers.map((r) => r.x1)) + YARD_MARGIN),
      y1: r2(Math.max(...covers.map((r) => r.y1)) + YARD_MARGIN),
    }
    districts.push({ id: school.slug, school: si, title: school.title, slot, centre, rect, buildings: own })
  })
  const schoolSlots = districts.map((d) => d.slot)
  const yards = districts.map((d) => ({ id: d.id, rect: d.rect, hit: d.id }))

  // The civic buildings: the Registrar and the amenities of the hub, the sports lawn and the Meditation Room, each on its own lot.
  const plaza: Rect = { x0: -PLAZA_HALF, y0: -PLAZA_HALF, x1: PLAZA_HALF, y1: PLAZA_HALF }
  const civicAt = (id: string, title: string, r: Rect): CivicLayout => ({ id, title, box: boxOf(r), ...doorOf(r) })
  const homeOf = { hub: slotCentre(HUB), sports: slotCentre(SPORTS) }
  const registrar = civicAt('registrar', "Registrar's Office", lotRect(homeOf.hub, CIVIC_LOTS.registrar!.lot, BW, BD))
  const placed: CivicLayout[] = []
  for (const spec of amenities) {
    if (spec.id === MEDITATION_PLACE) {
      // The Meditation Room stands by the cove, on the lawn at MEDITATION_SITE.
      placed.push(civicAt(spec.id, spec.title, { x0: MEDITATION_SITE.x - spec.w / 2, y0: MEDITATION_SITE.y - spec.d / 2, x1: MEDITATION_SITE.x + spec.w / 2, y1: MEDITATION_SITE.y + spec.d / 2 }))
      continue
    }
    const home = CIVIC_LOTS[spec.id]
    if (!home || spec.id === 'registrar') {
      // A page that cannot place an amenity should still show the campus: leave it off, and say so once.
      if (!warned.has(spec.id)) {
        warned.add(spec.id)
        console.warn(`No lot for ${spec.title}: left off the campus`)
      }
      continue
    }
    placed.push(civicAt(spec.id, spec.title, lotRect(homeOf[home.on], home.lot, spec.w, spec.d)))
  }

  // The plots: the free land slots, in slot order, then the annex sites; each holds the next planned school, in plan order, and a plot past
  // the last planned school is an empty "new school" plot. A plot's ground is the first lot of its slot, grown by 1.5; an annex site is its rect.
  const sites = plan?.sites ?? [] // rule: plan-is-optional
  const plotSlots = freeLandSlots(schoolSlots)
  const slotPlots = plotSlots.map((slot) => {
    const r = lotRect(slotCentre(slot), schoolLots(slot, 1)[0]!, BW, BD)
    return { slot, rect: { x0: r2(r.x0 - PLOT_MARGIN), y0: r2(r.y0 - PLOT_MARGIN), x1: r2(r.x1 + PLOT_MARGIN), y1: r2(r.y1 + PLOT_MARGIN) } as Rect }
  })
  const room = slotPlots.length + ANNEX_SITES.length
  for (const left of sites.slice(room)) warnOff(`Planned school "${left.title}" has no site left: left off the campus`)
  const annexPlots = ANNEX_SITES.slice(0, Math.max(0, Math.min(sites.length, room) - slotPlots.length)).map((rect) => ({ slot: undefined, rect }))
  const where = [...slotPlots, ...annexPlots] // rule: planned-takes-slots-first
  const plotRects = where.map((w) => w.rect)
  const plots = plotMarkers(where.map((w) => w.slot), plotRects, sites).map((p) => {
    if (!p.planned) return p
    if (p.planned.n > MAX_SLABS) warnOff(`Planned school "${p.planned.title}" has ${p.planned.n} courses: ${MAX_SLABS} slabs drawn`)
    return { ...p, slabs: Math.min(p.planned.n, MAX_SLABS) } // rule: slabs-capped-with-a-warning
  })
  // The slabs of an open school that has courses still to come, in a strip of its yard in front of its halls, where the first camera sees them.
  const slabs: SlabLot[] = []
  for (const m of plan?.more ?? []) {
    const d = districts.find((x) => x.id === m.school)
    if (!d || d.buildings.length >= SEATS) continue // rule: yard-slabs-need-a-free-lot
    const shown = Math.min(m.n, YARD_STRIP.perRow) // rule: yard-slabs-capped-with-a-warning
    if (shown < m.n) warnOff(`Open school "${m.title}" has ${m.n} courses still to come: ${shown} slabs drawn`)
    const y0 = Math.max(...d.buildings.map((b) => b.box.y + b.box.d), d.centre.y + BACK_SIDE) + SLAB_FRONT // rule: yard-slabs-in-front-of-the-halls
    // The rect is symmetric about the middle of the yard, where the road runs, and wide enough for the slabs, which stand off to one side for an odd count.
    const g = slabGrid(shown, YARD_STRIP)
    const probe = slabRings({ x0: d.centre.x, y0, x1: d.centre.x, y1: y0 + g.d }, shown, YARD_STRIP)
    const half = Math.max(d.centre.x - Math.min(...probe.map((q) => q.x0)), Math.max(...probe.map((q) => q.x1)) - d.centre.x) // rule: yard-strip-rect-holds-its-slabs
    slabs.push({ school: m.school, code: m.code, title: m.title, n: m.n, shown, rect: { x0: r2(d.centre.x - half - 0.01), y0: r2(y0), x1: r2(d.centre.x + half + 0.01), y1: r2(y0 + g.d) } })
  }
  const civics = [registrar, ...placed]

  // The roads: both trunks and half of ring road 1, fixed data, all on land.
  const network = roadNetwork()

  // A road for each prerequisite: from the door to the island's slot centre, along the trunk and ring roads to the
  // other island's slot centre, and to the door there.
  const byId = new Map(buildings.map((b) => [b.id, b]))
  const centreOf = new Map(districts.flatMap((d) => d.buildings.map((b) => [b.id, d.centre] as const)))
  const roads: RoadLayout[] = []
  for (const school of c.schools) {
    for (const co of school.courses) {
      for (const p of co.prerequisites ?? []) {
        const from = byId.get(slugs.get(p) ?? '')
        const to = byId.get(`${school.slug}/${co.slug}`)
        if (!from || !to) continue // one of the two schools has no slot, so it is not drawn
        const [ca, cb] = [centreOf.get(from.id)!, centreOf.get(to.id)!]
        const pts = tidy([...toCentre(from.doorPt, ca), ...alongRoads(network, ca, cb), ...toCentre(to.doorPt, cb).reverse()]) // rule: prerequisite-road-follows-the-network
        roads.push({ id: `road:${from.id}->${to.id}`, from: from.id, to: to.id, pts })
      }
    }
  }

  // The frames: the land is one ring, and a ring is not a box, so each point of it goes in as a box of no size at the island top.
  const standing = [...buildings, ...civics].map((b) => b.box)
  const pointBox = (p: { x: number; y: number }): Box3 => ({ x: p.x, y: p.y, z: 0, w: 0, d: 0, h: ISLAND_TOP })
  const frame = frameBox([...LAND_RING.map(pointBox), ...standing]) // rule: frame-includes-the-plots
  // What stands: the first view is the campus as built, so a phone shows the school slice larger and not the neck and the mainland too.
  const built = frameBox([...LAND_RING.filter((p) => p.y >= MAINLAND_Y).map(pointBox), ...standing]) // rule: built-frame-leaves-out-the-mainland
  const SEA = 40
  const xs = LAND_RING.map((p) => p.x)
  const ys = LAND_RING.map((p) => p.y)
  const sea: Rect = { x0: Math.min(...xs) - SEA, y0: Math.min(...ys) - SEA, x1: Math.max(...xs) + SEA, y1: Math.max(...ys) + SEA }
  return { plaza, registrar, places: placed, civics, districts, yards, buildings, roads, plots, plotRects, slabs, network, frame, built, sea }
}

const rectOfBox = (b: Box3): Rect => ({ x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.d })

// Kept for the validator's reader: the order schools take slots in is slots.ts slotOrder.
export { slotOrder }
