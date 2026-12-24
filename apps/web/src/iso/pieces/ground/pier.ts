// The pier, once the dock: a wooden deck on posts, from the coast out over the
// water (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Dock" row of the piece catalogue and the
// docks rule; LLS-171 slice 1, spec section 6, "Pier"). Ported from the mockup generator
// scratch/lls-briefs/gen-a4.mjs lines 612 to 618 (pier) and its placing at
// line 735. Length, half width and deck height are the caller's.
import type { DrawItem } from '../../drawlist'
import { ink } from '../../drawlist'
import { project } from '../../iso'
import { C, flat, flatRect, shade } from '../../shapes'
import { joinRings, ribbon } from './island'

const THICK = 0.3
const PX = 1 / 6
const WOOD = shade(C.dough, 0.42)
const PLANK = shade(C.dough, 0.25)

/** Where a pier leaves the coast, and which way it runs. */
export type DockRun = { x: number; y: number; axis: 'x' | 'y'; dir: 1 | -1 }

/** The ferry pier on the east coast, beside Cove Beach. */
export const FERRY_PIER = { id: 'ferry', site: { x: 112, y: 0, axis: 'x', dir: 1 }, length: 38, half: 1.6, deck: 1.5 } as const satisfies PierSpec
/** The marina jetty, out from the quay into the basin. */
export const MARINA_PIER = { id: 'marina', site: { x: -8, y: 96, axis: 'y', dir: 1 }, length: 20, half: 1.1, deck: 0.9 } as const satisfies PierSpec

export type PierSpec = { id: string; site: DockRun; length: number; half: number; deck: number }

/** One pier: one inert item of 4 shapes (deck side, deck top, planks, posts), id `pier/<id>`. */
export function pier(o: PierSpec): DrawItem[] {
  const { site, half: HALF, deck: DECK } = o
  const len = o.length
  const POST_TOP = DECK + 0.9 // rule: pier-post-top-above-deck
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
      id: `pier/${o.id}`,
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
