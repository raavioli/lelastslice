// The numbers and the geometry of a vector plot (docs/specs/figures.md,
// "Web"). Readouts compute as the episodes teach: the dot product is the sum
// of the products of matching entries, the length is the square root of a
// vector dotted with itself, the cosine is the dot product over the product
// of the lengths, and the angle is its arc cosine.
import type { PlotAxis, VectorPlot } from '@lelastslice/course-format/types'

export type Vec = { x: number; y: number }

export const dot = (a: Vec, b: Vec) => a.x * b.x + a.y * b.y
export const length = (a: Vec) => Math.sqrt(dot(a, a))

/** The cosine of the angle between two vectors; null when either has zero length. */
export function cosine(a: Vec, b: Vec): number | null {
  const la = length(a)
  const lb = length(b)
  if (la === 0 || lb === 0) return null
  return dot(a, b) / (la * lb)
}

/** The angle, in degrees, of a cosine; a cosine rounding just past 1 or -1 is held to it. */
export const angleOf = (cos: number) => (Math.acos(Math.min(1, Math.max(-1, cos))) * 180) / Math.PI

/** The angle between two vectors in degrees, 0 to 180; null when either has zero length. */
export function angleDegrees(a: Vec, b: Vec): number | null {
  const c = cosine(a, b)
  return c === null ? null : angleOf(c)
}

/** A number rounded to at most `decimals` places, without trailing zeros or a minus zero. */
export function formatNumber(n: number, decimals: number): string {
  const r = Number(n.toFixed(decimals))
  return String(r === 0 ? 0 : r)
}

const tidy = (n: number) => Number(n.toPrecision(12))

/** The places after the point a step needs, so 0.1 needs 1 and 0.05 needs 2. */
export function decimalsOf(step: number): number {
  for (let d = 0; d < 10; d++) if (Math.abs(Number(step.toFixed(d)) - step) < 1e-12) return d
  return 10
}

/** How far an arrow key moves a tip: a tenth of the grid, or 1 with snap; Shift moves five of those. */
export function steps(plot: VectorPlot): { small: number; big: number } {
  const small = plot.snap ? 1 : tidy(plot.axes.grid / 10)
  return { small, big: tidy(small * 5) }
}

function onStep(v: number, axis: PlotAxis, step: number): number {
  const d = decimalsOf(step)
  // The ends of the range, pulled in to the nearest step inside it; the
  // origin is always in range, so lo <= 0 <= hi.
  const lo = Math.ceil(axis.min / step - 1e-9) * step
  const hi = Math.floor(axis.max / step + 1e-9) * step
  const q = Math.round(v / step) * step
  return Number(Math.min(hi, Math.max(lo, q)).toFixed(d))
}

/** Where a tip moved to `p` lands: on the small step, inside the ranges. */
export function place(plot: VectorPlot, p: Vec): Vec {
  const { small } = steps(plot)
  return { x: onStep(p.x, plot.axes.x, small), y: onStep(p.y, plot.axes.y, small) }
}

export type ReadoutLine = { label: string; value: string }

/** Each readout's name and value, for the tips at `at` (by vector id). */
export function readoutLines(plot: VectorPlot, at: Record<string, Vec>): ReadoutLine[] {
  const label = (id: string) => plot.vectors.find((v) => v.id === id)?.label ?? id
  const tip = (id: string): Vec => at[id] ?? { x: 0, y: 0 }
  return (plot.readouts ?? []).map((r) => {
    if (r.kind === 'length') return { label: `Length of ${label(r.of)}`, value: formatNumber(length(tip(r.of)), 2) }
    const [a, b] = r.between
    const both = `${label(a)} and ${label(b)}`
    const [u, v] = [tip(a), tip(b)]
    switch (r.kind) {
      case 'angle': {
        const deg = angleDegrees(u, v)
        return { label: `Angle between ${both}`, value: deg === null ? 'no angle' : `${formatNumber(deg, 1)} degrees` }
      }
      case 'cosine': {
        const c = cosine(u, v)
        return { label: `Cosine of the angle between ${both}`, value: c === null ? 'no angle' : formatNumber(c, 3) }
      }
      case 'dot':
        return { label: `Dot product of ${both}`, value: formatNumber(dot(u, v), 2) }
    }
  })
}

/** The longer axis spans this many view units; everything else scales with it. */
const SPAN = 360
const PAD = { left: 40, right: 24, top: 24, bottom: 40 }

/** The view box of a plot, with both axes at one scale, and the maps between plot and view. */
export function layout(axes: VectorPlot['axes']) {
  const sx = axes.x.max - axes.x.min
  const sy = axes.y.max - axes.y.min
  const k = SPAN / Math.max(sx, sy)
  return {
    k,
    pad: PAD,
    width: PAD.left + sx * k + PAD.right,
    height: PAD.top + sy * k + PAD.bottom,
    px: (x: number) => PAD.left + (x - axes.x.min) * k,
    py: (y: number) => PAD.top + (axes.y.max - y) * k,
    fromView: (vx: number, vy: number): Vec => ({ x: tidy(axes.x.min + (vx - PAD.left) / k), y: tidy(axes.y.max - (vy - PAD.top) / k) }),
  }
}

const r2 = (n: number) => Number(n.toFixed(2))

/**
 * An arc of radius r around the view point o, from the direction of a to the
 * direction of b (both in plot terms, y up), the short way round.
 */
export function arcPath(o: Vec, a: Vec, b: Vec, r: number): string {
  const ta = Math.atan2(a.y, a.x)
  let turn = Math.atan2(b.y, b.x) - ta
  if (turn > Math.PI) turn -= 2 * Math.PI
  if (turn <= -Math.PI) turn += 2 * Math.PI
  const at = (t: number) => `${r2(o.x + r * Math.cos(t))} ${r2(o.y - r * Math.sin(t))}`
  // The view's y runs down, so turning anticlockwise in the plot is sweep 0.
  return `M ${at(ta)} A ${r} ${r} 0 0 ${turn > 0 ? 0 : 1} ${at(ta + turn)}`
}
