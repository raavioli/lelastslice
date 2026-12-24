// The lighthouse: one on the campus, at a fixed place on the tip of the peninsula (LLS-171 slice 1; backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md,
// "Lighthouse" row of the piece catalogue and the lighthouse rule). Ported
// from the mockup generator scratch/lls-briefs/gen-a4.mjs lines 600 to 611
// (lighthouse) and its placing at lines 699 and 715.
import type { DrawItem } from '../../drawlist'
import { ink } from '../../drawlist'
import { project, ZS } from '../../iso'
import { C, disc, flat, flatRect, shade } from '../../shapes'
import { ISLAND_TOP, joinRings, TILE } from './island'

const BASE = 0.6 // the height of the stone base
const GALLERY = 9 // the height of the gallery, where the tower ends
const LANTERN = 10.4 // the height of the lantern's top
const ROOF = 1.9 // the rise of the roof, in iso units
const thin = () => ink(0.8)
// The radius of the tower at a height: it narrows as it rises.
const radius = (z: number) => 1.5 - 0.055 * z

/**
 * The lighthouse standing at a world point on the island top: 8 shapes in two
 * inert items. The tower is one item, one coast tile wide. The beam of its
 * lamp is another, with its own high box, so the tower's box stays narrow.
 */
export function lighthouse(o: { x: number; y: number; id?: string }): DrawItem[] {
  const id = o.id ?? 'lighthouse'
  const { x, y } = o
  const foot = project(x, y, ISLAND_TOP)
  const r3 = (v: number) => Math.round(v * 1000) / 1000
  const up = (z: number) => foot.y - z * ZS
  // The front half of the tower's round section at a height, from the left edge to the right edge.
  const arc = (z: number, n = 8): number[] => {
    const out: number[] = []
    for (let k = 0; k <= n; k++) {
      const a = Math.PI - (Math.PI * k) / n
      out.push(r3(foot.x + radius(z) * Math.SQRT2 * Math.cos(a)), r3(up(z) + radius(z) * Math.SQRT1_2 * Math.sin(a)))
    }
    return out
  }
  const reverse = (pts: number[]) => {
    const out: number[] = []
    for (let k = pts.length - 2; k >= 0; k -= 2) out.push(pts[k]!, pts[k + 1]!)
    return out
  }
  // A band of the tower between two heights, from its top left corner round: top arc, then the bottom arc back.
  const band = (z0: number, z1: number) => [...arc(z1), ...reverse(arc(z0))]
  // The red bands as one ring: the step from one to the next runs up the tower's left edge, under its outline.
  const lower = band(1.8, 3.4)
  const upper = band(5, 6.6)
  const upperFromBelow = [...upper.slice(-2), ...upper.slice(0, -2)]

  const w = 1.25 * Math.SQRT2
  const eave = up(LANTERN)
  const roof = [foot.x - w, eave, foot.x, eave - ROOF, foot.x + w, eave]
  for (let k = 1; k < 6; k++) {
    const t = k / 6
    roof.push(foot.x + w - 2 * w * t, eave + 2 * t * (1 - t) * 0.6)
  }
  const lamp = up(9.7)
  const z0 = ISLAND_TOP
  const half = TILE / 2

  return [
    {
      id,
      box: { x: x - half, y: y - half, z: z0, w: TILE, d: TILE, h: LANTERN + ROOF / ZS + 0.1 },
      shapes: [
        // The two sides of the stone base that face the viewer, as one ring.
        { kind: 'poly', pts: flat([[x - half, y + half, z0], [x + half, y + half, z0], [x + half, y - half, z0], [x + half, y - half, z0 + BASE], [x + half, y + half, z0 + BASE], [x - half, y + half, z0 + BASE]]), fill: shade(C.paper, 0.25), stroke: thin() }, // rule: lighthouse-base-side
        flatRect(x - half, y - half, x + half, y + half, z0 + BASE, C.paper, thin()), // rule: lighthouse-base-top
        { kind: 'poly', pts: band(BASE, GALLERY), fill: C.paperLight, stroke: ink() }, // rule: lighthouse-tower
        { kind: 'poly', pts: joinRings([lower, upperFromBelow]), fill: C.tomato, stroke: thin() }, // rule: lighthouse-bands
        disc(x, y, z0 + GALLERY, 1.55, C.inkSoft, thin()), // rule: lighthouse-gallery
        { kind: 'poly', pts: [...arc(LANTERN, 1), ...reverse(arc(GALLERY))], fill: C.cheese, stroke: thin() }, // rule: lighthouse-lantern
        { kind: 'poly', pts: roof.map(r3), fill: C.tomato, stroke: ink() }, // rule: lighthouse-roof
      ],
      inert: true,
    },
    {
      id: `${id}/beam`,
      // The beam points to the left of the screen, which is toward +y and -x: its box lies past the tower along y.
      box: { x: x - 3.5, y: y + half, z: z0 + 9.2, w: 3.5 + 0.7 * w / 2 + 0.2, d: 5.5, h: 1.5 },
      // The cheese colour at about a third strength (the last two digits are the opacity), so the sea shows through.
      shapes: [{ kind: 'poly', pts: [foot.x - 0.7 * w, lamp, foot.x - 11, lamp - 1.6, foot.x - 11, lamp + 2.2].map(r3), fill: `${C.cheese}59`, stroke: null }], // rule: lighthouse-beam
      inert: true,
    },
  ]
}
