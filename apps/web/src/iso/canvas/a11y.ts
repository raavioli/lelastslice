// The accessibility layer's model: one entry per item that carries a target's
// accessible name (the SVG renderer's role="button" groups), in draw order, with
// a box in iso units and a clip polygon in percent of that box so the invisible
// button follows the item's shape.
import type { DrawItem } from '../drawlist'
import { boundsOf } from './commands'

export type A11yButton = {
  id: string // draw item id
  hit: string // target id
  name: string
  x: number
  y: number
  w: number
  h: number
  clip: number[] | null // flat percent pairs of the item's largest filled polygon
  fade: DrawItem['fade']
}

function area(pts: number[]): number {
  let a = 0
  for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) a += (pts[j]! + pts[i]!) * (pts[j + 1]! - pts[i + 1]!)
  return Math.abs(a / 2)
}

export function a11yButtons(items: DrawItem[], names: Map<string, string>): A11yButton[] {
  const out: A11yButton[] = []
  for (const it of items) {
    if (!it.hit || !it.primary) continue
    const name = names.get(it.hit)
    if (!name) continue
    let best: number[] | null = null
    let bestArea = 0
    for (const s of it.shapes) {
      if (s.kind !== 'poly' || s.fill === null) continue
      const a = area(s.pts)
      if (a > bestArea) (best = s.pts), (bestArea = a)
    }
    // The box follows the largest filled polygon (text extents are guesses);
    // an item with no fill falls back to everything it paints.
    let b = boundsOf(it)
    if (best) {
      b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }
      for (let i = 0; i < best.length; i += 2) {
        b.x0 = Math.min(b.x0, best[i]!), b.x1 = Math.max(b.x1, best[i]!)
        b.y0 = Math.min(b.y0, best[i + 1]!), b.y1 = Math.max(b.y1, best[i + 1]!)
      }
    }
    const w = Math.max(b.x1 - b.x0, 1e-3)
    const h = Math.max(b.y1 - b.y0, 1e-3)
    const clip = best ? best.map((v, i) => (i % 2 === 0 ? ((v - b.x0) / w) * 100 : ((v - b.y0) / h) * 100)) : null
    out.push({ id: it.id, hit: it.hit, name, x: b.x0, y: b.y0, w, h, clip, fade: it.fade })
  }
  return out
}
