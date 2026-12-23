// The campus layout (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md): where every island, building,
// road and empty plot stands. A pure function of the catalogue. Each school
// stands on the island of its own slot; nothing is placed by hand for one
// school, so a new school or course is a data change only.
import type { Catalogue } from '../catalogue'
import { frameBox } from './camera'
import type { Box3 } from './iso'
import { dilate, ISLAND_TOP, islandTiles, plotIslandDef, TILE, tileAt, tileBounds, tileKey, type Tiles } from './pieces/ground/island'
import { roadNetwork, waterSpans, type Network, type Span } from './pieces/roads/network'
import { plotMarkers, type PlotMarker } from './pieces/roads/plotMarker'
import { PLACES, type PlaceSpec } from './placeSpecs'
import { freeSlots, isletSite, PITCH, RESERVED_SLOTS, slotCentre, slotOrder, type Point, type Slot } from './slots'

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

export type IslandKind = 'hub' | 'sports' | 'islet' | 'school' | 'plot'
// One island shown: its coast tiles, and the target its land carries (a
// school or an empty plot; the hub, the sports island and the islet carry none).
export type IslandLayout = { id: string; kind: IslandKind; centre: Point; slot?: Slot; tiles: Tiles; hit?: string }

export type DistrictLayout = {
  id: string // school slug
  school: number
  title: string
  slot: Slot
  rect: Rect // the world rectangle around the school's island
  island: IslandLayout
  buildings: BuildingLayout[]
}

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
  islands: IslandLayout[] // the hub, the sports island, the islet, the schools as the catalogue lists them, the empty plots in slot order
  islet: Point // where the olive islet stands (slots.ts isletSite)
  districts: DistrictLayout[]
  buildings: BuildingLayout[]
  roads: RoadLayout[] // one for each prerequisite
  plots: PlotMarker[] // the empty plots, plot 1 first
  network: Network // the trunks and the ring roads
  spans: Span[] // their bridge spans
  frame: Box3 // the campus frame: every island shown, empty plots included (camera.ts frameBox)
  built: Box3 // the built campus: the hub, the sports island, the islet and the school islands, no plot; the first frame and Whole campus fit it
  sea: Rect // the world rectangle around every island, with room for boats and waves
}

// The gap rule: this much water, two coast tiles, between any two islands.
export const ISLAND_GAP = 2 * TILE
// The campus shows this many empty plots.
export const PLOTS = 8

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
const ISLET_PLACE = 'meditation'

// How far an island on a slot may reach from its slot centre. Along x an
// island has a long side, away from the plaza, and a short one toward it, so
// two neighbours always leave the gap: 50 + 8 + 6 is the pitch. An island in
// the plaza's own column is long both ways, and its neighbours are short
// toward it. Along y every island reaches 30 up and 26 down.
const LONG = 50
const SHORT = 6
const UP = 30
const DOWN = 26
export function reachOf(slot: Slot): Rect {
  const c = slotCentre(slot)
  const sx = Math.sign(slot.i)
  return { x0: c.x - (sx > 0 ? SHORT : LONG), y0: c.y - UP, x1: c.x + (sx < 0 ? SHORT : LONG), y1: c.y + DOWN }
}

// The roundabout, or the middle of the plaza: land an island always has at its slot centre.
const middle = (c: Point): Rect => ({ x0: c.x - 1.9, y0: c.y - 1.9, x1: c.x + 1.9, y1: c.y + 1.9 })

// The tile rectangle an island's covers lock, as the island piece counts it: each cover and one coast tile round it.
function lockedBounds(covers: Rect[]): Rect {
  const lo = (v: number) => (Math.round(v / TILE) - 1.5) * TILE
  const hi = (v: number) => (Math.round(v / TILE) + 1.5) * TILE
  return {
    x0: Math.min(...covers.map((r) => lo(r.x0))),
    y0: Math.min(...covers.map((r) => lo(r.y0))),
    x1: Math.max(...covers.map((r) => hi(r.x1))),
    y1: Math.max(...covers.map((r) => hi(r.y1))),
  }
}

// One island: the crooked tile set round what it must cover. Its coast may
// wander one coast tile past its covers, and no further than `reach`.
function land(covers: Rect[], seed: number, reach?: Rect): Tiles {
  const b = lockedBounds(covers)
  const grown: Rect = { x0: b.x0 - TILE, y0: b.y0 - TILE, x1: b.x1 + TILE, y1: b.y1 + TILE }
  let envelope = grown
  if (reach) envelope = { x0: Math.max(grown.x0, reach.x0), y0: Math.max(grown.y0, reach.y0), x1: Math.min(grown.x1, reach.x1), y1: Math.min(grown.y1, reach.y1) } // rule: island-in-its-reach
  const centre = { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 }
  return islandTiles({ centre, radius: 0.42 * Math.max(b.x1 - b.x0, b.y1 - b.y0), seed, cover: covers, envelope })
}

/** Whether two islands break the gap rule: a tile of one within two coast tiles of a tile of the other. */
export function tooClose(a: Tiles, b: Tiles): boolean {
  const near = dilate(dilate(a))
  for (const k of b) if (near.has(k)) return true // rule: gap-two-coast-tiles
  return false
}

const key = (s: Slot) => `${s.i},${s.j}`
const warned = new Set<string>() // amenities already reported as having no lot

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

export function buildCampusLayout(c: Catalogue, amenities: PlaceSpec[] = PLACES): CampusLayout {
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

  // The schools, each on the island of the slot its data gives. A school with no slot is not drawn, and neither is a hidden one (the web drops it before this, catalogue.ts drawnSchools).
  const held = new Map<string, string>()
  const districts: DistrictLayout[] = []
  const buildings: BuildingLayout[] = []
  c.schools.forEach((school, si) => {
    const slot = school.slot
    if (!slot) return // rule: school-only-at-a-slot
    if (RESERVED_SLOTS.some((r) => r.i === slot.i && r.j === slot.j)) throw new Error(`School "${school.slug}" is on the reserved slot (${slot.i}, ${slot.j})`)
    if (held.has(key(slot))) throw new Error(`Schools "${held.get(key(slot))}" and "${school.slug}" share the slot (${slot.i}, ${slot.j})`)
    held.set(key(slot), school.slug)
    const centre = slotCentre(slot) // rule: school-takes-its-slot
    const lots = schoolLots(slot, school.courses.length)
    const own: BuildingLayout[] = school.courses.map((co, ci) => {
      const r = lotRect(centre, lots[ci]!, BW, BD)
      return { id: `${school.slug}/${co.slug}`, school: si, course: ci, slug: co.slug, title: co.title, box: boxOf(r), ...doorOf(r) }
    })
    buildings.push(...own)
    const covers = [middle(centre), ...own.map((b) => ({ x0: b.box.x, y0: b.box.y, x1: b.box.x + b.box.w, y1: b.box.y + b.box.d }))]
    // Past four halls an island outgrows its reach: the covers are kept whole, and only the coast is held in.
    const tiles = land(covers, slot.i * 97 + slot.j * 13 + 11, reachOf(slot))
    const island: IslandLayout = { id: school.slug, kind: 'school', centre, slot, tiles, hit: school.slug }
    districts.push({ id: school.slug, school: si, title: school.title, slot, rect: tileBounds(tiles), island, buildings: own })
  })
  const schoolSlots = districts.map((d) => d.slot)

  // The civic buildings: the Registrar and the amenities of the hub and the sports island, each on its own lot.
  const plaza: Rect = { x0: -PLAZA_HALF, y0: -PLAZA_HALF, x1: PLAZA_HALF, y1: PLAZA_HALF }
  const civicAt = (id: string, title: string, r: Rect): CivicLayout => ({ id, title, box: boxOf(r), ...doorOf(r) })
  const homeOf = { hub: slotCentre(HUB), sports: slotCentre(SPORTS) }
  const registrar = civicAt('registrar', "Registrar's Office", lotRect(homeOf.hub, CIVIC_LOTS.registrar!.lot, BW, BD))
  const onIsland: Record<'hub' | 'sports', Rect[]> = { hub: [plaza, rectOfBox(registrar.box)], sports: [middle(homeOf.sports)] }
  const places: (CivicLayout | null)[] = amenities.map((spec) => {
    if (spec.id === ISLET_PLACE) return null // placed below, once the islet has its site
    const home = CIVIC_LOTS[spec.id]
    if (!home || spec.id === 'registrar') {
      // A page that cannot place an amenity should still show the campus: leave it off, and say so once.
      if (!warned.has(spec.id)) {
        warned.add(spec.id)
        console.warn(`No lot for ${spec.title}: left off the campus`)
      }
      return undefined as unknown as null
    }
    const r = lotRect(homeOf[home.on], home.lot, spec.w, spec.d)
    onIsland[home.on].push(r)
    return civicAt(spec.id, spec.title, r)
  })

  const hub: IslandLayout = { id: 'hub', kind: 'hub', centre: homeOf.hub, slot: HUB, tiles: land(onIsland.hub, 3, reachOf(HUB)) }
  const sports: IslandLayout = { id: 'sports', kind: 'sports', centre: homeOf.sports, slot: SPORTS, tiles: land(onIsland.sports, 7, reachOf(SPORTS)) }

  // The empty plots: the first free slots in slot order. A plot island is three coast tiles wide, short toward both neighbours.
  const plots = plotMarkers(freeSlots(schoolSlots, PLOTS))
  const plotIslands: IslandLayout[] = plots.map((p) => {
    const def = plotIslandDef(p.slot)
    const centre = slotCentre(p.slot)
    const tiles = islandTiles({ ...def, envelope: { ...def.envelope!, x0: centre.x - SHORT } }) // rule: plot-short-both-ways
    return { id: p.hit, kind: 'plot', centre, slot: p.slot, tiles, hit: p.hit }
  })

  // The olive islet: the first site of the rule at which it keeps the gap from every island shown.
  const others = [hub, sports, ...districts.map((d) => d.island), ...plotIslands]
  const isletSpec = amenities.find((a) => a.id === ISLET_PLACE) ?? PLACES.find((a) => a.id === ISLET_PLACE)!
  const isletRect = (at: Point): Rect => ({ x0: at.x - isletSpec.w / 2, y0: at.y - isletSpec.d / 2, x1: at.x + isletSpec.w / 2, y1: at.y + isletSpec.d / 2 })
  const isletTiles = (at: Point) => land([isletRect(at)], 5)
  const islet = isletSite(schoolSlots, (at) => {
    const tiles = isletTiles(at)
    let keeps = true
    if (others.some((o) => tooClose(o.tiles, tiles))) keeps = false // rule: islet-keeps-the-gap
    return keeps
  })
  const isletIsland: IslandLayout = { id: 'islet', kind: 'islet', centre: islet, tiles: isletTiles(islet) }
  const placed = places.map((p, k) => (p === null ? civicAt(amenities[k]!.id, amenities[k]!.title, isletRect(islet)) : p)).filter((p): p is CivicLayout => p !== undefined)
  const civics = [registrar, ...placed]
  const islands = [hub, sports, isletIsland, ...districts.map((d) => d.island), ...plotIslands]

  // The roads: both trunks, the ring roads the slots shown need, and a bridge span over every stretch of water.
  const network = roadNetwork([SPORTS, ...schoolSlots, ...plots.map((p) => p.slot)])
  const dry = new Set<string>()
  for (const isl of islands) for (const k of isl.tiles) dry.add(k)
  const spans = waterSpans(network, (x, y) => dry.has(tileKey(...tileAt(x, y))))

  // A road for each prerequisite: from the door to the island's slot centre, along the trunk and ring roads to the
  // other island's slot centre, and to the door there.
  const byId = new Map(buildings.map((b) => [b.id, b]))
  const centreOf = new Map(districts.flatMap((d) => d.buildings.map((b) => [b.id, d.island.centre] as const)))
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

  const boxes = islands.map((i): Box3 => {
    const b = tileBounds(i.tiles)
    return { x: b.x0, y: b.y0, z: 0, w: b.x1 - b.x0, d: b.y1 - b.y0, h: ISLAND_TOP + (i.kind === 'plot' ? 0 : WALL_H) }
  })
  const frame = frameBox(boxes) // rule: frame-includes-the-plots
  // What stands: the first view is the campus as built, so a phone shows its islands larger and not a third of the screen.
  const built = frameBox(boxes.filter((_, k) => islands[k]!.kind !== 'plot')) // rule: built-frame-leaves-out-the-plots
  const SEA = 3 * T
  const sea: Rect = {
    x0: Math.min(...boxes.map((b) => b.x)) - SEA,
    y0: Math.min(...boxes.map((b) => b.y)) - SEA,
    x1: Math.max(...boxes.map((b) => b.x + b.w)) + SEA,
    y1: Math.max(...boxes.map((b) => b.y + b.d)) + SEA,
  }
  return { plaza, registrar, places: placed, civics, islands, islet, districts, buildings, roads, plots, network, spans, frame, built, sea }
}

const rectOfBox = (b: Box3): Rect => ({ x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.d })

// Kept for the validator's reader: the order schools take slots in is slots.ts slotOrder.
export { slotOrder }
