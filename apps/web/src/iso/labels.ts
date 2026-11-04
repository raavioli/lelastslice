import type { Cam } from './camera'
import { trailAt } from './focus'
import { project, screenBounds } from './iso'
import type { World } from './world'

export type ShownLabel = { id: string; text: string; x: number; y: number; level: string; focus: boolean }

// Which labels to show, and where on screen. Each level has its own rule:
// schools at campus zoom, courses while their roof is on, rooms once the roof
// is off, and items only for the room the breadcrumb is in.
export function visibleLabels(w: World, cam: Cam, vw: number, vh: number, open: number[], focus: string): ShownLabel[] {
  const out: ShownLabel[] = []
  const trail = new Set(trailAt(w.targets, cam, vw, vh))
  const sizeOf = (id: string) => {
    const t = w.targets.get(id)
    return t ? screenBounds(t.frame) : null
  }
  for (const l of w.labels) {
    const r = sizeOf(l.ref)
    if (!r) continue
    const width = r.w * cam.s
    const o = l.building >= 0 ? (open[l.building] ?? 0) : 0
    let show = false
    if (l.level === 'school') show = width > 60 && width < 0.7 * vw
    else if (l.level === 'course') show = o < 0.3 && width > (l.minPx ?? 50) && (l.civic === true || width < 0.8 * vw)
    else if (l.level === 'room') show = o > 0.5 && width > (l.minPx ?? 90) && width < 1.3 * vw
    else {
      // Only the room the breadcrumb is in, once it is big on screen.
      const room = w.targets.get(l.ref)?.parent ?? ''
      const rr = sizeOf(room)
      show = o > 0.5 && trail.has(room) && rr !== null && rr.w * cam.s > 420
    }
    if (!show) continue
    const p = project(l.at.x, l.at.y, l.at.z)
    const x = (p.x - cam.cx) * cam.s + vw / 2
    const y = (p.y - cam.cy) * cam.s + vh / 2
    if (x < -80 || y < -40 || x > vw + 80 || y > vh + 40) continue
    out.push({ id: l.id, text: l.text, x, y, level: l.level, focus: l.ref === focus })
  }
  return declutter(out, vw)
}

// Font sizes match iso.css; a hand lettered character is about half an em wide.
const FONT: Record<string, number> = { school: 22, course: 19, room: 17, item: 13 }
const EDGE_MARGIN = 10 // a school or course name keeps this far from the viewport edge
const RANK: Record<string, number> = { school: 0, course: 1, room: 2, item: 3 }

// A school or course name that finds its anchor taken moves aside, but never
// further than a line up or down or half its width sideways: past that it would
// float away from its building and name the wrong one. If none of these spots
// is free it is dropped at this zoom, and shows when the camera comes closer.
const MOVES: [number, number][] = [
  [0, 0],
  [0, -1],
  [0, 1],
  [-0.5, 0],
  [0.5, 0],
  [-0.5, -1],
  [0.5, -1],
  [-0.5, 1],
  [0.5, 1],
]

// Greedy map labelling: place the focused label, then by level. A school or
// course name that would overlap one already placed moves to the nearest free
// spot; a room or item name there is dropped.
function declutter(list: ShownLabel[], vw: number): ShownLabel[] {
  const order = [...list].sort((a, b) => Number(b.focus) - Number(a.focus) || RANK[a.level]! - RANK[b.level]!)
  const placed: { x0: number; x1: number; y0: number; y1: number }[] = []
  const keep = new Map<ShownLabel, ShownLabel>()
  for (const l of order) {
    const f = FONT[l.level] ?? 14
    const w = l.text.length * f * 0.5 + 6
    const moves = l.level === 'school' || l.level === 'course' ? MOVES : MOVES.slice(0, 1)
    for (const [mx, my] of moves) {
      // A school or course name stays inside the viewport, never cut off at its edge.
      const edge = l.level === 'school' || l.level === 'course'
      const x = edge ? Math.max(w / 2 + EDGE_MARGIN, Math.min(vw - w / 2 - EDGE_MARGIN, l.x + mx * w)) : l.x + mx * w
      const y = l.y + my * (f + 4)
      const r = { x0: x - w / 2, x1: x + w / 2, y0: y - f - 2, y1: y + 2 }
      if (placed.some((p) => r.x0 < p.x1 && p.x0 < r.x1 && r.y0 < p.y1 && p.y0 < r.y1)) continue
      placed.push(r)
      keep.set(l, { ...l, x, y })
      break
    }
  }
  return list.flatMap((l) => keep.get(l) ?? [])
}
