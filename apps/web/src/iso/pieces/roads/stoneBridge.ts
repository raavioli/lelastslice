// The stone bridge span of a trunk road: stone piers and a stone girder on
// the side facing the viewer, and a red rail along each kerb
// (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Roads and bridges" 3; the "Stone bridge span" row
// of the piece catalogue: 4 shapes). The deck is the road ground itself,
// which the trunk carries across the span.
//
// Ported from bridge2 with the stone style in the design generator,
// scratch/lls-briefs/gen-a4.mjs lines 568 to 598: piers one world unit wide
// about every 6 units (lines 590 to 594), colours on lines 580, 594 and 595.
import type { DrawItem } from '../../drawlist'
import { C, shade } from '../../shapes'
import type { Span } from './network'
import { comb, girder, railRange, spanItems } from './span'

/** 2 in the below item (piers, girder), 1 in the far rail item, 1 in the near rail item. */
export const STONE_BRIDGE_SHAPES = 4

const PIER = shade(C.paper, 0.22)
const GIRDER = shade(C.paper, 0.1)

/** The three items of one stone span: below, far rail, near rail. */
export function stoneBridge(span: Span): DrawItem[] {
  const [g0, g1] = railRange(span, 'near')
  let bays = Math.round((g1 - g0) / 6)
  bays = Math.max(2, bays) // rule: stone-span-has-a-pier
  const piers: number[] = []
  for (let i = 1; i < bays; i++) piers.push(g0 + ((g1 - g0) * i) / bays)
  return spanItems(span, [comb(span, piers, 0.5, PIER), girder(span, GIRDER)], [g0, g1], C.tomato)
}
