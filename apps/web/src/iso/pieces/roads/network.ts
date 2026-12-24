// The road network as data: two trunk roads and half of ring road 1, six fixed roads on the peninsula (LLS-171 slice 1;
// backlog/docs/specs/doc-14 - LLS-171-Campus-peninsula-ground.md, "Roads"). Nothing is drawn here: the road ground draws it.
//
// Ported from the design generator, scratch/lls-briefs/gen-a4.mjs: the road widths (line 539).

/** The island top above the water, where roads lie and things stand (gen-a4.mjs line 30). */
export const ZI = 1.5
/** Half the carriageway: it is 4 world units wide (gen-a4.mjs line 539). */
export const RHW = 2
/** From a road's centre line to the outside of its kerb: 5.4 world units across both (gen-a4.mjs line 539). */
export const RE = RHW + 0.7
/** From a road's centre line to the outside of its ink edge (gen-a4.mjs line 548). */
export const EDGE = RE + 0.22

export type Axis = 'x' | 'y'

/** One straight road along a lattice line: `at` is its place across, `from` and `to` its ends along. */
export type Road = { id: string; kind: 'trunk' | 'ring'; axis: Axis; at: number; from: number; to: number }

export type Network = {
  /** The largest of |i| and |j| of a ring road drawn. */
  reach: number
  /** The ring roads drawn, lowest first. */
  rings: number[]
  roads: Road[]
}

/**
 * The roads of the peninsula (LLS-171 slice 1): fixed data, six roads. Both trunks run from the west end of the crust to the
 * east coast and from the mainland to the south coast; half of ring road 1 stays, four stretches, over the land.
 */
export function roadNetwork(): Network {
  const roads: Road[] = [
    { id: 'trunk/x', kind: 'trunk', axis: 'x', at: 0, from: -132, to: 114 },
    { id: 'trunk/y', kind: 'trunk', axis: 'y', at: 0, from: -206, to: 93 },
    { id: 'ring/1/x/low', kind: 'ring', axis: 'x', at: -64, from: -64, to: 0 },
    { id: 'ring/1/y/low', kind: 'ring', axis: 'y', at: -64, from: -64, to: 0 },
    { id: 'ring/1/x/high', kind: 'ring', axis: 'x', at: 64, from: 0, to: 64 },
    { id: 'ring/1/y/high', kind: 'ring', axis: 'y', at: 64, from: 0, to: 64 },
  ] // rule: six-roads-on-the-peninsula
  return { reach: 1, rings: [1], roads }
}
