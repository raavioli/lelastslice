// The shadows: one sun, and one shadow sheet under everything that stands (LLS-171 ground slice, spec section 6, "Shadows"). A shadow falls
// `h * SUN` from its caster: to the right on screen and a little toward the viewer, on the side of a wall that is drawn dark. All the rings
// are laid in one polygon at one alpha, so where two shadows overlap the ink is laid once. Nothing that moves casts, and a ring that would
// reach the water is left out whole, since a ground sheet cannot be clipped.
import { type DrawItem, type Shape } from '../../drawlist'
import { project } from '../../iso'
import { C } from '../../shapes'
import { ISLAND_TOP, joinRings, type Rect } from './island'
import { onLand, sheetBox } from './land'

export const SUN = { x: 0.62, y: -0.34 } // rule: sun-from-the-screen-left
export const SHADOW_ALPHA = 0.2
export type Caster = { id: string; h: number } & ({ rect: Rect } | { at: [number, number]; r: number; n?: number } | { at: [number, number]; rx: number; ry: number; n?: number })

/** The ground outline of a caster and its shadow, in world x and y, wound so that its signed area is above 0. */
export function shadowRing(c: Caster): [number, number][] {
  const [a, b] = [SUN.x * c.h, SUN.y * c.h]
  if ('rect' in c) {
    const { x0, y0, x1, y1 } = c.rect
    return [[x0, y1], [x0, y0], [x0 + a, y0 + b], [x1 + a, y0 + b], [x1 + a, y1 + b], [x1, y1]]
  }
  const n = c.n ?? 8
  const [rx, ry] = 'r' in c ? [c.r, c.r] : [c.rx, c.ry]
  return Array.from({ length: n }, (_, i): [number, number] => [c.at[0] + a + rx * Math.cos((2 * Math.PI * i) / n), c.at[1] + b + ry * Math.sin((2 * Math.PI * i) / n)])
}

/** The shadow sheet: one inert polygon of ink at one alpha, or nothing when no ring lies on the land. */
export function shadows(casters: Caster[]): DrawItem[] {
  const rings = casters
    .map(shadowRing)
    .filter((r) => r.every(([x, y]) => onLand(x, y))) // rule: shadow-stays-on-land
  if (rings.length === 0) return []
  const projected = rings.map((r) => r.flatMap(([x, y]) => { const p = project(x, y, ISLAND_TOP); return [p.x, p.y] }))
  const shapes: Shape[] = [{ kind: 'poly', pts: joinRings(projected), fill: C.ink, stroke: null, alpha: SHADOW_ALPHA }] // rule: shadow-is-one-polygon
  return [{ id: 'shadows', box: sheetBox(rings.flat().map(([x, y]) => ({ x, y })), ISLAND_TOP), shapes, inert: true }]
}
