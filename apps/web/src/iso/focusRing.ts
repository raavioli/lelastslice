// The keyboard focus ring of a campus button (backlog/docs/specs doc-5, "Keyboard reach and accessible names"):
// one HTML box laid over the stage, so a roof or a nearer building cannot cover it and the camera cannot shrink it.

/** A box in stage coordinates, in CSS pixels. */
export type Rect = { left: number; top: number; width: number; height: number }

export const MIN = 24 // rule: focus-ring-min-size
export const GAP = 2
export const EDGE = 7 // rule: focus-ring-halo-inside-stage

const SMALLEST = MIN + 2 * GAP // the smallest ring, 28

// Hold the span [a, b] inside [EDGE, end - EDGE]: cut it to fit, then widen to the smallest ring by sliding inward.
function inside(a: number, b: number, end: number): [number, number] {
  const lo = EDGE
  const hi = end - EDGE
  a = Math.max(a, lo)
  b = Math.min(b, hi)
  if (b - a < SMALLEST) {
    const mid = Math.min(Math.max((a + b) / 2, lo + SMALLEST / 2), hi - SMALLEST / 2)
    return [mid - SMALLEST / 2, mid + SMALLEST / 2]
  }
  return [a, b]
}

/**
 * The ring for a button: its box cut to the stage, grown to at least MIN by MIN about its centre, GAP on every side,
 * and held EDGE inside the stage. A button wholly out of the stage gets the smallest ring at the stage edge nearest to it.
 * Both boxes are in the same coordinates; the stage's own left and top are ignored (pass it at 0, 0).
 */
export function ringBox(button: Rect, stage: Rect): Rect {
  const x1 = Math.max(button.left, 0)
  const x2 = Math.min(button.left + button.width, stage.width)
  const y1 = Math.max(button.top, 0)
  const y2 = Math.min(button.top + button.height, stage.height)
  if (x2 <= x1 || y2 <= y1) {
    const cx = button.left + button.width / 2
    const cy = button.top + button.height / 2
    const [l, r] = inside(cx - SMALLEST / 2, cx + SMALLEST / 2, stage.width)
    const [t, b] = inside(cy - SMALLEST / 2, cy + SMALLEST / 2, stage.height)
    return { left: l, top: t, width: r - l, height: b - t }
  }
  const grow = (a: number, b: number) => {
    const half = (Math.max(b - a, MIN) + 2 * GAP) / 2
    const mid = (a + b) / 2
    return [mid - half, mid + half] as const
  }
  const [l, r] = inside(...grow(x1, x2), stage.width)
  const [t, b] = inside(...grow(y1, y2), stage.height)
  return { left: l, top: t, width: r - l, height: b - t }
}
