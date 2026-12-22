// Pure window geometry: every rectangle is in the pixels of the area the
// windows float over (the "bounds", origin top left).
export type Rect = { x: number; y: number; w: number; h: number }
export type Size = { w: number; h: number }
export type Edge = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw'

export const MIN_SIZE: Size = { w: 280, h: 160 }

const between = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

/** Fit a rectangle in the bounds: no bigger than they are, no smaller than `min` (unless the bounds are), wholly inside. */
export function clampRect(r: Rect, bounds: Size, min: Size = MIN_SIZE): Rect {
  const w = Math.min(bounds.w, Math.max(min.w, r.w))
  const h = Math.min(bounds.h, Math.max(min.h, r.h))
  return { x: between(r.x, 0, bounds.w - w), y: between(r.y, 0, bounds.h - h), w, h }
}

export function moveRect(r: Rect, dx: number, dy: number, bounds: Size): Rect {
  return clampRect({ ...r, x: r.x + dx, y: r.y + dy }, bounds, { w: 0, h: 0 })
}

/** Drag an edge or corner by (dx, dy) from the rectangle as it was when the drag began. */
export function resizeRect(r: Rect, edge: Edge, dx: number, dy: number, bounds: Size, min: Size = MIN_SIZE): Rect {
  let left = r.x
  let right = r.x + r.w
  let top = r.y
  let bottom = r.y + r.h
  if (edge.includes('w')) left = between(left + dx, 0, right - min.w)
  if (edge.includes('e')) right = between(right + dx, left + min.w, bounds.w)
  if (edge.includes('n')) top = between(top + dy, 0, bottom - min.h)
  if (edge.includes('s')) bottom = between(bottom + dy, top + min.h, bounds.h)
  return { x: left, y: top, w: right - left, h: bottom - top }
}

const STEP = 40

/** Where the nth window opens the first time (as tall and wide as `want` asks, where the bounds allow): at the right, so the campus stays in view, staggered so each title bar shows. */
export function defaultRect(index: number, bounds: Size, want?: Size): Rect {
  const w = Math.min(bounds.w, Math.max(MIN_SIZE.w, want?.w ?? Math.min(560, Math.round(bounds.w * 0.5))))
  const h = Math.min(bounds.h, Math.max(MIN_SIZE.h, want?.h ?? Math.min(480, Math.round(bounds.h * 0.7))))
  const slots = Math.max(1, Math.floor(Math.min(bounds.w - w, bounds.h - h) / STEP) + 1)
  const k = index % slots
  return clampRect({ x: bounds.w - w - 24 - k * STEP, y: 20 + k * STEP, w, h }, bounds)
}

const MARGIN = 16

/** Where the Episode window opens the first time: large enough to read, at the left, the full height (docs/specs/episode-pages.md). */
export function readingRect(bounds: Size): Rect {
  // 62% of the space, but no less than 720 px (or the whole width less a margin, where that is narrower), and no more than 1200 px.
  const w = Math.min(1200, Math.max(Math.round(bounds.w * 0.62), Math.min(bounds.w - 2 * MARGIN, 720)))
  return clampRect({ x: MARGIN, y: MARGIN, w, h: bounds.h - 2 * MARGIN }, bounds)
}

/** Where the nth window opened beside `left` (the Episode window) goes the first time, or null when there is no room for one. */
export function besideRect(left: Rect, index: number, bounds: Size, want?: Size): Rect | null {
  const x = left.x + left.w + MARGIN
  const w = Math.min(defaultRect(0, bounds, want).w, bounds.w - x - MARGIN)
  if (w < MIN_SIZE.w) return null
  const h = defaultRect(0, bounds, want).h
  return clampRect({ x, y: 20 + (index % 4) * STEP, w, h }, bounds)
}
