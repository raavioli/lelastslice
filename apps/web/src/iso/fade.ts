import type { Cam } from './camera'
import { screenBounds, type Box3 } from './iso'

const smooth = (t: number) => {
  const c = Math.max(0, Math.min(1, t))
  return c * c * (3 - 2 * c)
}

// How open a building is, 0 (roof on) to 1 (dollhouse), from how much of the
// view it fills. A building far from the view centre stays shut.
export function openness(box: Box3, cam: Cam, vw: number, vh: number): number {
  const r = screenBounds(box)
  const w = r.w * cam.s
  const h = r.h * cam.s
  const dx = Math.abs((r.x + r.w / 2 - cam.cx) * cam.s)
  const dy = Math.abs((r.y + r.h / 2 - cam.cy) * cam.s)
  const near = dx < w / 2 + vw / 4 && dy < h / 2 + vh / 4
  return near ? smooth((w / vw - 0.42) / 0.3) : 0
}

export type FadeStyle = { opacity: number; lift: number; interactive: boolean }

// The roof lifts and fades first; the front walls follow, down to their footings.
export function fadeOf(part: 'roof' | 'front', t: number): FadeStyle {
  if (part === 'roof') return { opacity: 1 - smooth(t / 0.6), lift: t * 7, interactive: t <= 0.3 }
  return { opacity: 1 - smooth((t - 0.3) / 0.6), lift: 0, interactive: t <= 0.5 }
}
