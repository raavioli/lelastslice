import type { DrawItem } from './drawlist'

function inside(pts: number[], x: number, y: number): boolean {
  let hit = false
  for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) {
    const xi = pts[i]!
    const yi = pts[i + 1]!
    const xj = pts[j]!
    const yj = pts[j + 1]!
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit
  }
  return hit
}

// The target under an iso screen point: the frontmost item with a hit id whose
// filled polygon (or the area of a picture) contains the point. For picking without DOM hit testing (the world tests).
export function hitTest(items: DrawItem[], x: number, y: number, skip?: (item: DrawItem) => boolean): string | null {
  for (let k = items.length - 1; k >= 0; k--) {
    const it = items[k]!
    if (!it.hit || skip?.(it)) continue
    for (const s of it.shapes) if (((s.kind === 'poly' && s.fill !== null) || s.kind === 'area') && inside(s.pts, x, y)) return it.hit // rule: picture-area-takes-the-click
  }
  return null
}
