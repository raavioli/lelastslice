// The footpath of the campus: one ground sheet of four rects on the lawn, and the ground people may walk on (LLS-171 slice 2, spec
// section 6, "Footpath"). The south walk runs along the front of the places, with a bay to the kitchen door of the Pizza Center and a
// short path to the door of the Pizza Center and of the Coffee Shop. No path to every door. The four rects are paved in stone flags (PAVER), as the plaza
// is. Scenery, not depth sorted.
import type { DrawItem, Paint } from '../../drawlist'
import { unionPoly } from '../roads/span'
import { ISLAND_TOP, type Rect } from './island'
import { PAVER } from './paving'

export type PathRect = Rect & { id: string }

export const PATHS: PathRect[] = [
  { id: 'south-walk', x0: -40, y0: 16.2, x1: 61.3, y1: 17.8 },
  { id: 'kitchen-bay', x0: 23.4, y0: 2.92, x1: 30.6, y1: 16.2 },
  { id: 'pizza-door', x0: 16.2, y0: 13.9, x1: 17.8, y1: 16.2 },
  { id: 'coffee-door', x0: -34.8, y0: 11.9, x1: -33.2, y1: 16.2 },
]

/** The stone the quay is made of, which people walk on too: the apron and the east side of the basin. */
export const APRON: Rect[] = [{ x0: -32, y0: 92, x1: 32, y1: 96 }, { x0: 28, y0: 92, x1: 32, y1: 134 }]

/** What no tree may stand on or beside: the four rects, and the strip of the lamps and seats beside the south walk. */
export const PATH_KEEP_CLEAR: Rect[] = [...PATHS.map(({ x0, y0, x1, y1 }) => ({ x0, y0, x1, y1 })), { x0: -40, y0: 15, x1: 61.3, y1: 19 }]

const inside = (r: Rect, x: number, y: number) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1

/** Whether a person may walk at a world point: on a path, on the quay, or on the plaza (within 10 of the middle). */
export const walkable = (x: number, y: number): boolean => PATHS.some((r) => inside(r, x, y)) || APRON.some((r) => inside(r, x, y)) || Math.hypot(x, y) <= 10

const PATH_FILL: Paint = PAVER // rule: paths-are-paved

/** The footpath sheet: one shape, the four rects. */
export function paths(): DrawItem[] {
  const x0 = Math.min(...PATHS.map((r) => r.x0))
  const y0 = Math.min(...PATHS.map((r) => r.y0))
  const x1 = Math.max(...PATHS.map((r) => r.x1))
  const y1 = Math.max(...PATHS.map((r) => r.y1))
  return [
    {
      id: 'paths',
      box: { x: x0, y: y0, z: ISLAND_TOP - 0.01, w: x1 - x0, d: y1 - y0, h: 0.01 },
      shapes: [unionPoly(PATHS.map((r) => [r.x0, r.y0, r.x1, r.y1] as const), ISLAND_TOP, PATH_FILL)],
      inert: true,
    },
  ]
}
