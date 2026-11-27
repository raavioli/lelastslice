// The road network as data: two trunk roads, the ring roads, and the bridge
// spans that carry them over water (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Roads and
// bridges"). Pure functions of the slots shown and of where the land is;
// nothing is drawn here. The road ground and the two bridge pieces draw it.
//
// Ported from the design generator, scratch/lls-briefs/gen-a4.mjs: the lattice
// and the six A4 roads (lines 638 to 660), the road widths (line 539) and the
// scan for water under a road (lines 549 to 561).
import { PITCH, type Slot } from '../../slots'

/** The island top above the water, where roads lie and things stand (gen-a4.mjs line 30). */
export const ZI = 1.5
/** Half the carriageway: it is 4 world units wide (gen-a4.mjs line 539). */
export const RHW = 2
/** From a road's centre line to the outside of its kerb: 5.4 world units across both (gen-a4.mjs line 539). */
export const RE = RHW + 0.7
/** From a road's centre line to the outside of its ink edge (gen-a4.mjs line 548). */
export const EDGE = RE + 0.22
/** How far a trunk runs past the centre of the last slot shown. */
export const TRUNK_RUN = 102
/** How far a span reaches onto the land at each end, so no water shows between bridge and shore. */
export const LAND_LAP = 0.5

// Water is looked for every half world unit along a road. Coast tiles are 4
// wide and centred on multiples of 4, and every road lies on a lattice line,
// so each shore falls exactly on one of these steps.
const STEP = 0.5

export type Axis = 'x' | 'y'

/** One straight road along a lattice line: `at` is its place across, `from` and `to` its ends along. */
export type Road = { id: string; kind: 'trunk' | 'ring'; axis: Axis; at: number; from: number; to: number }

export type Network = {
  /** The largest of |i| and |j| over every slot shown. */
  reach: number
  /** Each trunk runs from -half to half. */
  half: number
  /** The ring roads drawn, lowest first. */
  rings: number[]
  roads: Road[]
}

/**
 * On which side of a road another road leaves it. The near side faces the
 * viewer: +y of a road along x, +x of a road along y. A road that crosses
 * leaves on both sides; the next side of a ring road leaves on one.
 */
export type Join = { near: boolean; far: boolean }
export type Junction = Join & { at: number }

/**
 * One bridge span: a stretch of one road over water. It ends on land, at the
 * end of a trunk out at sea, or, with a join, at the centre line of a road
 * that meets it over water.
 */
export type Span = { id: string; road: string; style: 'stone' | 'wood'; axis: Axis; at: number; from: number; to: number; joinFrom?: Join; joinTo?: Join }

/** The roads of a campus that shows these slots: schools, the sports island and the empty plots. */
export function roadNetwork(shown: readonly Slot[]): Network {
  let reach = 1
  for (const s of shown) reach = Math.max(reach, Math.abs(s.i), Math.abs(s.j)) // rule: trunk-reaches-last-slot
  let half = PITCH * reach
  half += TRUNK_RUN // rule: trunk-runs-past-last-slot

  const rings: number[] = []
  rings.push(1) // rule: ring-one-always
  for (let k = 2; k <= reach; k++) {
    const offTrunks = shown.some((s) => Math.max(Math.abs(s.i), Math.abs(s.j)) === k && s.i !== 0 && s.j !== 0)
    if (offTrunks) rings.push(k) // rule: ring-when-off-trunks
  }

  const roads: Road[] = [
    { id: 'trunk/x', kind: 'trunk', axis: 'x', at: 0, from: -half, to: half },
    { id: 'trunk/y', kind: 'trunk', axis: 'y', at: 0, from: -half, to: half },
  ]
  for (const k of rings) {
    const c = PITCH * k
    for (const axis of ['x', 'y'] as const) {
      roads.push({ id: `ring/${k}/${axis}/low`, kind: 'ring', axis, at: -c, from: -c, to: c })
      roads.push({ id: `ring/${k}/${axis}/high`, kind: 'ring', axis, at: c, from: -c, to: c })
    }
  }
  return { reach, half, rings, roads }
}

/** Where other roads meet this one, lowest first, and on which side each leaves. */
export function junctionsOf(road: Road, roads: readonly Road[]): Junction[] {
  const out: Junction[] = []
  for (const o of roads) {
    if (o.axis === road.axis) continue
    if (o.at < road.from || o.at > road.to || road.at < o.from || road.at > o.to) continue
    out.push({ at: o.at, near: o.to > road.at, far: o.from < road.at })
  }
  return out.sort((a, b) => a.at - b.at)
}

const pointOn = (road: { axis: Axis; at: number }, t: number): [number, number] => (road.axis === 'x' ? [t, road.at] : [road.at, t])

/**
 * Every bridge span of the network: one for each unbroken stretch of water
 * under a road, split where another road meets it over water so that each
 * part can stop its rails there.
 */
export function waterSpans(net: Network, isLand: (x: number, y: number) => boolean): Span[] {
  const spans: Span[] = []
  for (const road of net.roads) {
    const wet = (t: number) => !isLand(...pointOn(road, t))
    const junctions = junctionsOf(road, net.roads)
    let style: Span['style'] = 'stone'
    if (road.kind === 'ring') style = 'wood' // rule: ring-span-is-wooden
    const add = (from: number, to: number, joinFrom: Join | undefined, joinTo: Join | undefined) => {
      const id = `${road.id}/span/${spans.filter((s) => s.road === road.id).length}`
      spans.push({ id, road: road.id, style, axis: road.axis, at: road.at, from, to, ...(joinFrom ? { joinFrom } : {}), ...(joinTo ? { joinTo } : {}) })
    }

    const steps = Math.round((road.to - road.from) / STEP)
    let start: number | null = null
    for (let k = 0; k <= steps; k++) {
      const t = road.from + k * STEP
      const isWet = wet(t)
      if (isWet && start === null) start = t
      const last = k === steps
      if (start === null || (isWet && !last)) continue

      // A stretch of water from `start` to `end`. It reaches the land at each end unless the road stops first.
      const end = isWet ? road.to : t
      let from = start
      if (start > road.from) from -= LAND_LAP // rule: span-starts-on-land
      let to = end
      if (!isWet) to += LAND_LAP // rule: span-ends-on-land

      const cuts: Junction[] = []
      for (const j of junctions) if (j.at >= start && j.at <= end && wet(j.at)) cuts.push(j) // rule: span-splits-at-water-junction
      let join: Join | undefined
      for (const j of cuts) {
        const here: Join = { near: j.near, far: j.far }
        if (j.at > from) add(from, j.at, join, here)
        from = j.at
        join = here
      }
      if (to > from) add(from, to, join, undefined)
      start = null
    }
  }
  return spans
}

/**
 * The stretch of its road that a wooden span's plank deck covers. From land
 * to land it is the span. Where a road crosses, the deck stops at that road's
 * kerb. At a corner over water the span along x carries the deck through the
 * corner and the span along y stops at its kerb, so the two never overlap.
 */
export function deckRange(span: Span): [number, number] {
  const reach = (join: Join | undefined): number => {
    if (!join) return 0
    let out = -RE
    if (span.axis === 'x' && !(join.near && join.far)) out = RE // rule: corner-deck-goes-to-span-along-x
    return out
  }
  return [span.from - reach(span.joinFrom), span.to + reach(span.joinTo)]
}
