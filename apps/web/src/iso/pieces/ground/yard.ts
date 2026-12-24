// The yard and the plot ground: the two ground sheets that carry a click (LLS-171 slice 1, spec section 6, rows 7 and 8). A yard is
// the darker lawn under a school's halls and carries the school's hit; a plot is the soil of an empty plot, a string line and four
// pegs, and carries the plot's hit. Each is the one item that holds its target's accessible name.
import type { DrawItem } from '../../drawlist'
import { C, flat, flatRect, shade } from '../../shapes'
import { ISLAND_TOP, joinRings, type Rect } from './island'
import { sheetBox } from './land'

const WOOD = shade(C.dough, 0.42)
const PEG = 0.8
const corners = (r: Rect) => [{ x: r.x0, y: r.y0 }, { x: r.x1, y: r.y0 }, { x: r.x1, y: r.y1 }, { x: r.x0, y: r.y1 }]

/** A school's yard: its rect in the dark lawn colour, one shape, carrying the school's hit. */
export function yard(o: { slug: string; rect: Rect }): DrawItem[] {
  const { rect: r } = o
  return [
    {
      id: `yard/${o.slug}`,
      box: sheetBox(corners(r), ISLAND_TOP),
      shapes: [flatRect(r.x0, r.y0, r.x1, r.y1, ISLAND_TOP, C.lawnDark, null)],
      hit: o.slug,
      primary: true,
    },
  ]
}

/** An empty plot's ground: soil with a dashed string line, and four pegs at the corners, carrying the plot's hit. */
export function plotGround(o: { n: number; rect: Rect }): DrawItem[] {
  const { rect: r } = o
  const pegs = corners(r).map(({ x, y }) => flat([[x - PEG / 2, y - PEG / 2, ISLAND_TOP], [x + PEG / 2, y - PEG / 2, ISLAND_TOP], [x + PEG / 2, y + PEG / 2, ISLAND_TOP], [x - PEG / 2, y + PEG / 2, ISLAND_TOP]]))
  return [
    {
      id: `plot/${o.n}`,
      box: sheetBox(corners(r), ISLAND_TOP, PEG / 2),
      shapes: [
        flatRect(r.x0, r.y0, r.x1, r.y1, ISLAND_TOP, C.doughTint, { color: C.tomato, width: 1, unit: 'px', dash: [5, 4] }),
        { kind: 'poly', pts: joinRings(pegs), fill: WOOD, stroke: null },
      ],
      hit: `plot:${o.n}`,
      primary: true,
    },
  ]
}
