// The dock: a wooden deck on posts, from an island's coast out over the
// water (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Dock" row of the piece catalogue and the
// docks rule). Ported from the mockup generator
// scratch/lls-briefs/gen-a4.mjs lines 612 to 618 (pier) and its placing at
// line 735.
import type { DrawItem } from '../../drawlist'
import { ink } from '../../drawlist'
import { project } from '../../iso'
import { C, flat, flatRect, shade } from '../../shapes'
import type { Point } from '../../slots'
import { crustTiles, joinRings, ribbon, TILE, tileKey, tilesOf, type Tiles } from './island'

/** How far a dock runs out from the coast, in world units. */
export const DOCK_LENGTH = 6
const HALF = 1.1 // half the deck's width
const DECK = 0.9 // the deck top above the water
const THICK = 0.3
const POST_TOP = 1.8
const PX = 1 / 6
const WOOD = shade(C.dough, 0.42)
const PLANK = shade(C.dough, 0.25)

/** Where a dock leaves the coast, and which way it runs. */
export type DockRun = { x: number; y: number; axis: 'x' | 'y'; dir: 1 | -1 }
export type DockSite = DockRun & { i: number; j: number }

/**
 * Where an island's dock starts: the crust tile nearest the other island's
 * centre, ties to the lower j and then the lower i. It runs along x or along
 * y, whichever points more nearly at the other island, from the middle of the
 * tile's edge on that side.
 */
export function dockSite(tiles: Tiles, toward: Point): DockSite {
  let best: [number, number] | undefined
  let least = Infinity
  for (const [i, j] of tilesOf(crustTiles(tiles))) {
    const d = (i * TILE - toward.x) ** 2 + (j * TILE - toward.y) ** 2
    if (d < least) {
      least = d // rule: dock-nearest-crust (tilesOf lists by j then i, so the first of a tie stays)
      best = [i, j]
    }
  }
  if (!best) throw new Error('dock: the island has no crust tile')
  const [i, j] = best
  const [dx, dy] = [toward.x - i * TILE, toward.y - j * TILE]
  const axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y' // rule: dock-axis
  const dir = (axis === 'x' ? dx : dy) >= 0 ? 1 : -1
  return { i, j, axis, dir, x: i * TILE + (axis === 'x' ? (dir * TILE) / 2 : 0), y: j * TILE + (axis === 'y' ? (dir * TILE) / 2 : 0) }
}

/** One dock: one inert item of 4 shapes (deck side, deck top, planks, posts). */
export function dock(o: { id: string; site: DockRun; length?: number }): DrawItem[] {
  const { site } = o
  const len = o.length ?? DOCK_LENGTH
  // A point `t` along the dock from the coast and `c` across it.
  const q = (t: number, c: number, z: number): [number, number, number] => (site.axis === 'x' ? [site.x + site.dir * t, site.y + c, z] : [site.x + c, site.y + site.dir * t, z])
  const [a, b] = [q(0, -HALF, 0), q(len, HALF, 0)]
  const [x0, x1, y0, y1] = [Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1])]
  const iso = (list: [number, number, number][]) => {
    const [p0, p1] = list.map(([x, y, z]) => project(x, y, z))
    return [p0!.x, p0!.y, p1!.x, p1!.y]
  }

  const planks: number[][] = []
  for (let t = 1.2; t < len; t += 1.2) planks.push(ribbon(iso([q(t, -HALF, DECK), q(t, HALF, DECK)]), 0.8 * PX))
  const posts: number[][] = []
  for (let t = 1; t <= len; t += 2.4) for (const c of [-HALF, HALF]) posts.push(ribbon(iso([q(t, c, 0), q(t, c, POST_TOP)]), 2.2 * PX))

  // The posts stand a little outside the deck, across it. Along it the box ends where the deck does: at the coast.
  const [mx, my] = site.axis === 'x' ? [0, 0.2] : [0.2, 0]
  return [
    {
      id: `dock/${o.id}`,
      box: { x: x0 - mx, y: y0 - my, z: 0, w: x1 - x0 + 2 * mx, d: y1 - y0 + 2 * my, h: POST_TOP },
      shapes: [
        // The two sides of the deck that face the viewer, as one ring.
        { kind: 'poly', pts: flat([[x0, y1, DECK - THICK], [x1, y1, DECK - THICK], [x1, y0, DECK - THICK], [x1, y0, DECK], [x1, y1, DECK], [x0, y1, DECK]]), fill: WOOD, stroke: ink(0.8) }, // rule: dock-side
        flatRect(x0, y0, x1, y1, DECK, C.dough), // rule: dock-deck
        { kind: 'poly', pts: joinRings(planks), fill: PLANK, stroke: null }, // rule: dock-planks
        { kind: 'poly', pts: joinRings(posts), fill: WOOD, stroke: null }, // rule: dock-posts
      ],
      inert: true,
    },
  ]
}
