// Picking by the draw list: a click in CSS pixels becomes an iso point, and the
// frontmost painted shape there decides the target. Test support: the world
// tests use it to prove a target is in plain sight and clickable. hitTest
// (hit.ts) is the model but two things differ from the DOM: it skips items
// without a target (so a tree in front of a building does not block the click)
// and it ignores strokes (so a road, which is a wide line, cannot be picked).
// Faded parts that are no longer clickable (a lifted roof) are skipped, as the
// SVG pointer-events do.
import type { Cam } from './camera'
import { fadeOf } from './fade'
import type { DrawItem, Shape } from './drawlist'

export const clickable = (it: DrawItem, open: number[]): boolean =>
  !it.fade || fadeOf(it.fade.part, open[it.fade.building] ?? 0).interactive

function inside(pts: number[], x: number, y: number): boolean {
  let hit = false
  for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) {
    const yi = pts[i + 1]!
    const yj = pts[j + 1]!
    if (yi > y !== yj > y && x < ((pts[j]! - pts[i]!) * (y - yi)) / (yj - yi) + pts[i]!) hit = !hit
  }
  return hit
}

// Whether (x, y) is within r of the polyline (or the closed ring).
function near(pts: number[], x: number, y: number, r: number, close: boolean): boolean {
  const n = pts.length / 2
  const last = close ? n : n - 1
  for (let k = 0; k < last; k++) {
    const ax = pts[2 * k]!
    const ay = pts[2 * k + 1]!
    const bx = pts[2 * ((k + 1) % n)]!
    const by = pts[2 * ((k + 1) % n) + 1]!
    const dx = bx - ax
    const dy = by - ay
    const len2 = dx * dx + dy * dy
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len2))
    const ex = ax + t * dx - x
    const ey = ay + t * dy - y
    if (ex * ex + ey * ey <= r * r) return true
  }
  return false
}

function paints(s: Shape, x: number, y: number, k: number): boolean {
  if (s.kind === 'text' || s.kind === 'image') return false // an image paints nothing the pointer meets: its item's area does
  if (s.kind === 'area') return inside(s.pts, x, y)
  const half = s.stroke
  const r = half ? (half.unit === 'px' ? half.width / k : half.width) / 2 : 0
  if (s.kind === 'poly') {
    if (s.fill !== null && inside(s.pts, x, y)) return true
    return half !== null && near(s.pts, x, y, r, true)
  }
  return near(s.pts, x, y, r, false)
}

export function pickAt(items: DrawItem[], cam: Cam, vw: number, vh: number, px: number, py: number, open: number[]): string | null {
  const x = (px - vw / 2) / cam.s + cam.cx
  const y = (py - vh / 2) / cam.s + cam.cy
  for (let k = items.length - 1; k >= 0; k--) {
    const it = items[k]!
    if (it.fade && !clickable(it, open)) continue
    for (let j = it.shapes.length - 1; j >= 0; j--) {
      if (paints(it.shapes[j]!, x, y, cam.s)) return it.hit ?? null
    }
  }
  return null
}
