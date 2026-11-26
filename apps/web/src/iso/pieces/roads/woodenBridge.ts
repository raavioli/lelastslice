// The wooden bridge span of a ring road: a plank deck on posts, with a wooden
// girder on the side facing the viewer and a wooden rail along each kerb
// (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Roads and bridges" 3; the "Wooden bridge span" row
// of the piece catalogue: 6 shapes). The plank deck is the road here: the
// road ground leaves a wooden span out.
//
// Ported from bridge2 with the wood style in the design generator,
// scratch/lls-briefs/gen-a4.mjs lines 568 to 598: the deck and a plank line
// every 1.2 units (lines 583 to 588), posts about every 3.5 units (lines 590
// to 594), colours on lines 23, 580, 587, 594 and 595.
import { ink, type DrawItem } from '../../drawlist'
import { C, poly, shade } from '../../shapes'
import { deckRange, RE, ZI, type Span } from './network'
import { comb, girder, pointOf, railRange, spanItems, unionPoly } from './span'

/** 4 in the below item (deck, plank lines, posts, girder), 1 in the far rail item, 1 in the near rail item. */
export const WOODEN_BRIDGE_SHAPES = 6

export const WOOD = shade(C.dough, 0.42)
const PLANK_LINE = shade(C.dough, 0.25)
const GIRDER = shade(C.dough, 0.3)
// A plank line is this wide along the road: about 0.8 pixels at the mid zoom, as the generator's stroke.
const PLANK_W = 0.14

/** The three items of one wooden span: below, far rail, near rail. */
export function woodenBridge(span: Span): DrawItem[] {
  const [p0, p1] = deckRange(span)
  const [g0, g1] = railRange(span, 'near')
  const at = (t: number, across: number) => pointOf(span.axis, t, across, ZI)
  const deck = poly([at(p0, span.at + RE), at(p1, span.at + RE), at(p1, span.at - RE), at(p0, span.at - RE)], C.dough, ink(0.8))

  const lines: [number, number, number, number][] = []
  for (let t = p0 + 0.6; t + PLANK_W / 2 < p1; t += 1.2) {
    const [a0, a1] = [t - PLANK_W / 2, t + PLANK_W / 2]
    lines.push(span.axis === 'x' ? [a0, span.at - RE, a1, span.at + RE] : [span.at - RE, a0, span.at + RE, a1])
  }

  let bays = Math.round((g1 - g0) / 3.5)
  bays = Math.max(2, bays) // rule: wooden-span-has-a-middle-post
  const posts: number[] = []
  for (let i = 0; i <= bays; i++) posts.push(g0 + ((g1 - g0) * i) / bays)

  const below = [deck, unionPoly(lines, ZI, PLANK_LINE), comb(span, posts, 0.22, WOOD), girder(span, GIRDER)]
  return spanItems(span, below, [Math.min(p0, g0), Math.max(p1, g1)], WOOD)
}
