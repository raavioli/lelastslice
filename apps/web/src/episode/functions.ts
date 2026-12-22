// Function plot curves and frame (docs/specs/figures.md; ticket LLS-72 step 4).
import { parseExpr } from '@lelastslice/course-format/expr'
import type { FunctionAxis, FunctionPlot } from '@lelastslice/course-format/types'
import { formatNumber } from './vectors'

export const TICK_FONT = 16

const INNER = { width: 280, height: 210 }
const PAD = { left: 44, right: 16, top: 24 }

export type PlotFrame = {
  width: number
  height: number
  inner: { left: number; top: number; width: number; height: number }
  xMin: number
  xMax: number
  yMin: number
  yMax: number
  px: (x: number) => number
  py: (y: number) => number
  fromPlot: (vx: number, vy: number) => { x: number; y: number }
}

/** The view box for a function plot: each axis has its own scale. */
export function plotFrame(x: FunctionAxis, y: FunctionAxis, bottom = 40): PlotFrame {
  const inner = { left: PAD.left, top: PAD.top, width: INNER.width, height: INNER.height }
  const width = PAD.left + inner.width + PAD.right
  const height = PAD.top + inner.height + bottom
  const px = (xv: number) => inner.left + ((xv - x.min) / (x.max - x.min)) * inner.width
  const py = (yv: number) => inner.top + ((y.max - yv) / (y.max - y.min)) * inner.height
  const fromPlot = (vx: number, vy: number) => ({
    x: x.min + ((vx - inner.left) / inner.width) * (x.max - x.min),
    y: y.max - ((vy - inner.top) / inner.height) * (y.max - y.min),
  })
  return { width, height, inner, xMin: x.min, xMax: x.max, yMin: y.min, yMax: y.max, px, py, fromPlot }
}

export type CurvePiece = { points: [number, number][] }

const SAMPLES = 281

type Sample = { xv: number; yv: number }

function inBand(y: number, yLo: number, yHi: number): boolean {
  return y >= yLo && y <= yHi
}

/** rule: curve-break-bisect */
function intervalBreaks(
  evalFn: (x: number) => number,
  xa: number,
  ya: number,
  xb: number,
  yb: number,
  ySpan: number,
): boolean {
  if (Math.abs(yb - ya) <= ySpan / 8) return false
  let loX = xa
  let loY = ya
  let hiX = xb
  let hiY = yb
  const total = Math.abs(yb - ya)
  for (let i = 0; i < 10; i++) {
    const midX = (loX + hiX) / 2
    const midY = evalFn(midX)
    if (!Number.isFinite(midY)) return true
    const changeLo = Math.abs(midY - loY)
    const changeHi = Math.abs(hiY - midY)
    if (changeLo >= changeHi) {
      hiX = midX
      hiY = midY
    } else {
      loX = midX
      loY = midY
    }
  }
  return Math.abs(hiY - loY) > total / 2
}

/** rule: curve-band-edge */
function bandCrossing(
  evalFn: (x: number) => number,
  a: Sample,
  b: Sample,
  yLo: number,
  yHi: number,
): { xv: number; yv: number } | null {
  let ax = a.xv
  let ay = a.yv
  let bx = b.xv
  let by = b.yv
  const edge =
    (inBand(ay, yLo, yHi) && by > yHi) || (!inBand(ay, yLo, yHi) && by > yHi && ay <= yHi)
      ? yHi
      : (inBand(ay, yLo, yHi) && by < yLo) || (!inBand(ay, yLo, yHi) && by < yLo && ay >= yLo)
        ? yLo
        : ay > yHi || by > yHi
          ? yHi
          : yLo
  for (let i = 0; i < 10; i++) {
    const midX = (ax + bx) / 2
    const midY = evalFn(midX)
    if (!Number.isFinite(midY)) return null
    const aIn = inBand(ay, yLo, yHi)
    const mIn = inBand(midY, yLo, yHi)
    if (aIn === mIn) {
      ax = midX
      ay = midY
    } else {
      bx = midX
      by = midY
    }
  }
  // rule: band-edge-finite: an end still infinite after the bisection (a pole whose neighbours never left the band,
  // as ln(x) at 0) cannot be interpolated. Take the x of the closest real point found (within 1/1024 of a sample
  // step of the asymptote) and the band edge the curve heads for, so the curve plunges off the frame instead of
  // stopping mid frame or carrying a NaN.
  if (!Number.isFinite(ay) || !Number.isFinite(by)) {
    if (Number.isFinite(by) && inBand(by, yLo, yHi)) return { xv: bx, yv: edge }
    if (Number.isFinite(ay) && inBand(ay, yLo, yHi)) return { xv: ax, yv: edge }
    return null
  }
  const denom = by - ay
  if (Math.abs(denom) < 1e-15) return { xv: bx, yv: edge }
  const t = (edge - ay) / denom
  if (t < 0 || t > 1) return { xv: bx, yv: edge }
  return { xv: ax + t * (bx - ax), yv: edge }
}

/** Polyline pieces for one expression over the x axis range of `frame`. */
export function curvePaths(expr: string, frame: PlotFrame, xAxis: FunctionAxis): CurvePiece[] {
  const parsed = parseExpr(expr)
  if (!parsed.ok) return []
  const evalFn = parsed.evaluate
  const ySpan = frame.yMax - frame.yMin
  const yLo = frame.yMin - ySpan
  const yHi = frame.yMax + ySpan
  const pieces: CurvePiece[] = []
  let current: [number, number][] = []
  let prev: Sample | null = null
  let infiniteAt: number | null = null

  const flush = () => {
    if (current.length > 0) pieces.push({ points: current })
    current = []
  }

  const plotPt = (xv: number, yv: number): [number, number] => [frame.px(xv), frame.py(yv)]

  for (let i = 0; i < SAMPLES; i++) {
    const t = i / (SAMPLES - 1)
    const xv = xAxis.min + t * (xAxis.max - xAxis.min)
    const yv = evalFn(xv)
    if (!Number.isFinite(yv)) {
      // rule: curve-non-finite-edge: at an infinite sample the piece ends at the band edge it was heading for,
      // found by bisection, then breaks; a NaN sample (no edge to head for) just breaks.
      if (prev !== null && inBand(prev.yv, yLo, yHi) && (yv === Infinity || yv === -Infinity)) {
        // The sample's own sign can lie (1/x gives +Infinity at 0 whichever side it comes from): probe just short of it.
        const near = evalFn(xv - (xv - prev.xv) / 1024)
        const cross = bandCrossing(evalFn, prev, { xv, yv: near > prev.yv ? Infinity : -Infinity }, yLo, yHi)
        if (cross) current.push(plotPt(cross.xv, cross.yv))
      }
      infiniteAt = yv === Infinity || yv === -Infinity ? xv : null
      flush()
      prev = null
      continue
    }
    const cur: Sample = { xv, yv }
    if (infiniteAt !== null && inBand(yv, yLo, yHi)) {
      // Coming back from an infinite sample: start at the band edge the curve comes from, probed just past it.
      const near = evalFn(infiniteAt + (xv - infiniteAt) / 1024)
      const cross = bandCrossing(evalFn, { xv: infiniteAt, yv: near > yv ? Infinity : -Infinity }, cur, yLo, yHi)
      if (cross) current.push(plotPt(cross.xv, cross.yv))
    }
    infiniteAt = null
    if (prev !== null) {
      if (intervalBreaks(evalFn, prev.xv, prev.yv, xv, yv, ySpan)) {
        flush()
        if (inBand(yv, yLo, yHi)) current.push(plotPt(xv, yv))
      } else if (inBand(prev.yv, yLo, yHi) && !inBand(yv, yLo, yHi)) {
        const cross = bandCrossing(evalFn, prev, cur, yLo, yHi)
        if (cross) current.push(plotPt(cross.xv, cross.yv))
        flush()
      } else if (!inBand(prev.yv, yLo, yHi) && inBand(yv, yLo, yHi)) {
        // rule: curve-band-entry: a curve coming back into the band starts at the edge, not at the next sample.
        const cross = bandCrossing(evalFn, prev, cur, yLo, yHi)
        if (cross) current.push(plotPt(cross.xv, cross.yv))
        current.push(plotPt(xv, yv))
      } else if (inBand(yv, yLo, yHi)) {
        current.push(plotPt(xv, yv))
      }
    } else if (inBand(yv, yLo, yHi)) {
      current.push(plotPt(xv, yv))
    }
    prev = cur
  }
  flush()
  return pieces
}

export type PointRow = { label: string; value: string }

/** Legend rows for marked points: y is evaluated, never taken from the JSON. */
export function pointRows(plot: Pick<FunctionPlot, 'axes' | 'functions' | 'points'>): PointRow[] {
  return (plot.points ?? []).map((pt) => {
    const fn = plot.functions.find((f) => f.id === pt.on)
    const parsed = fn ? parseExpr(fn.expr) : { ok: false as const, position: 0, message: '' }
    const y = parsed.ok ? parsed.evaluate(pt.x) : Number.NaN
    return { label: pt.label, value: `x ${formatNumber(pt.x, 2)}, y ${formatNumber(y, 2)}` }
  })
}
