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

/**
 * The height of a window's title bar, from its top edge to the rule under it: the paper's top padding (--space-2, 8 px),
 * the bar's own padding (--space-1 above and --space-2 below, 4 and 8 px) and its 44 px buttons (--tap). e2e/polish.spec.ts
 * measures the real bar against it.
 */
export const BAR_H = 64
// Each window opens one title bar lower than the one before, so the title of the window behind shows whole.
const STEP = BAR_H

const OFF_X = 24 // a window opens this far from the right edge
const OFF_Y = 20 // and this far from the top

/**
 * How many windows stack, each one STEP lower than the one before, from the top offset and inside `room` pixels of height: the
 * slots a window of the minimum height still fits in. Every window counts the same slots whatever its height, so a desk window
 * and a usual one opened in turn never wrap onto each other; a window lower in the stack opens shorter instead (see `fitsBelow`).
 */
const stackOf = (room: number) => Math.max(1, Math.floor((room - OFF_Y - MIN_SIZE.h) / STEP) + 1)

/** A window of height `h` opened at `y`: shortened, where it must be, so it ends inside `room` pixels of height. */
const fitsBelow = (h: number, y: number, room: number) => Math.min(h, Math.max(MIN_SIZE.h, room - y))

/**
 * The height a window of height `h` opens at: as asked, but short enough that two stack inside `room` pixels, so the second
 * never covers the first one's title bar (rule: stagger-clears-the-title-bar). Never below the minimum height.
 */
const stackedH = (h: number, room: number) => Math.min(h, Math.max(MIN_SIZE.h, room - OFF_Y - STEP))

/** Where the nth window opens the first time (as tall and wide as `want` asks, where the bounds allow two of them): at the right, so the campus stays in view, each one title bar lower than the last so the title behind it shows whole. */
export function defaultRect(index: number, bounds: Size, want?: Size): Rect {
  const w = Math.min(bounds.w, Math.max(MIN_SIZE.w, want?.w ?? Math.min(560, Math.round(bounds.w * 0.5))))
  const h = stackedH(Math.min(bounds.h, Math.max(MIN_SIZE.h, want?.h ?? Math.min(480, Math.round(bounds.h * 0.7)))), bounds.h)
  // The slots run down and to the left; where the width runs out, clampRect holds the window at the left edge.
  const k = index % stackOf(bounds.h)
  const y = OFF_Y + k * STEP
  return clampRect({ x: bounds.w - w - OFF_X - k * STEP, y, w, h: fitsBelow(h, y, bounds.h) }, bounds)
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
  const y = OFF_Y + (index % stackOf(bounds.h)) * STEP
  return clampRect({ x, y, w, h: fitsBelow(h, y, bounds.h) }, bounds)
}
