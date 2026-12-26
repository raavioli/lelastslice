// The annex sites (the campus catalogue spec, backlog/docs/specs): where a planned school stands when no land slot is free for it. Six
// rects of 23 by 17 on the open lawn, fixed data like the pond and the houses, in the order a school takes them. Each was found free
// with every land slot holding a school of four halls, 2 units clear of everything that stands there but trees, and displacing no
// tree; annex.test.ts holds them to that, so they are proved clear and never found at run time. An annex site in use is one more plot
// of the layout (layout.ts), with a slab for each course of its school and no signpost.
import type { Rect } from './island'

export const ANNEX_SITES: Rect[] = [
  { x0: 31, y0: 38, x1: 54, y1: 55 }, // rule: annex-clear-of-the-campus
  { x0: -57, y0: 44, x1: -34, y1: 61 },
  { x0: 34, y0: -25, x1: 57, y1: -8 },
  { x0: 31, y0: -82, x1: 54, y1: -65 },
  { x0: -102, y0: 28, x1: -79, y1: 45 },
  { x0: 48, y0: 108, x1: 71, y1: 125 },
]
