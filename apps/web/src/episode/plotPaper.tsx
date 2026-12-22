// Shared plot paper: grid, axes and ticks (docs/specs/figures.md; ticket LLS-72 step 4).
import type { FunctionAxis, PlotColour } from '@lelastslice/course-format/types'
import { jitterPts } from '../iso/jitter'
import { decimalsOf, formatNumber } from './vectors'
import { TICK_FONT, type PlotFrame } from './functions'

export const COLOUR: Record<PlotColour, string> = {
  tomato: 'var(--tomato)',
  basil: 'var(--basil)',
  olive: 'var(--olive)',
  ink: 'var(--ink)',
}

/** The values a grid line falls on along one axis, from min to max. */
export function gridValues(min: number, max: number, grid: number): number[] {
  const out: number[] = []
  for (let i = Math.ceil(min / grid - 1e-9); i <= Math.floor(max / grid + 1e-9); i++) out.push(Number((i * grid).toPrecision(12)))
  return out
}

const TICK_STRIDE_BASE = [1, 2, 5]

function tickStrideMultipliers(): number[] {
  const out: number[] = []
  for (let pow = 1; pow <= 1_000_000; pow *= 10) {
    for (const base of TICK_STRIDE_BASE) out.push(base * pow)
  }
  return out
}

/** Tick numbers to draw: at most six per axis; zero is always included when it lies in range. */
export function tickLabels(min: number, max: number, grid: number): number[] {
  const eps = 1e-9
  for (const k of tickStrideMultipliers()) {
    const step = k * grid
    const labels: number[] = []
    const start = Math.ceil(min / step - eps) * step
    for (let v = start; v <= max + eps; v = Number((v + step).toPrecision(12))) {
      labels.push(Number(v.toPrecision(12)))
    }
    if (labels.length <= 6) return labels // rule: tick-stride
  }
  const all = gridValues(min, max, grid)
  return all.length <= 6 ? all : [all[0]!]
}

const points = (p: number[]) => p.map((n) => n.toFixed(1)).join(' ')

function axisCoord(min: number, max: number): number {
  if (min <= 0 && 0 <= max) return 0
  return min > 0 ? min : max
}

type PaperProps = {
  frame: PlotFrame
  x: FunctionAxis
  y: FunctionAxis
  /** When false, upright grid lines are omitted (LLS-73). Default true. */
  xs?: boolean
}

/** Wobbled grid, axis lines, tick numbers and axis labels for one scale per axis. */
export function PlotPaper({ frame, x, y, xs = true }: PaperProps) {
  const l = frame
  const xGrid = gridValues(x.min, x.max, x.grid)
  const yGrid = gridValues(y.min, y.max, y.grid)
  const xTicks = tickLabels(x.min, x.max, x.grid)
  const yTicks = tickLabels(y.min, y.max, y.grid)
  const dx = decimalsOf(x.grid)
  const dy = decimalsOf(y.grid)
  const xAxisY = axisCoord(y.min, y.max)
  const yAxisX = axisCoord(x.min, x.max)
  const line = (pts: number[], axis: boolean, key: string) => (
    <polyline key={key} className={axis ? 'plot-axis' : 'plot-grid'} points={points(jitterPts(pts, axis ? 1.4 : 1, false))} />
  )
  const tickSet = (vals: number[]) => new Set(vals)
  return (
    <g>
      {xs &&
        xGrid
          .filter((v) => v !== 0)
          .map((v) => line([l.px(v), l.py(y.min), l.px(v), l.py(y.max)], false, `x${v}`))}
      {yGrid
        .filter((v) => v !== 0)
        .map((v) => line([l.px(x.min), l.py(v), l.px(x.max), l.py(v)], false, `y${v}`))}
      {line([l.px(x.min), l.py(xAxisY), l.px(x.max), l.py(xAxisY)], true, 'x-axis')}
      {line([l.px(yAxisX), l.py(y.min), l.px(yAxisX), l.py(y.max)], true, 'y-axis')}
      {xGrid.map((v) =>
        tickSet(xTicks).has(v) ? (
          <text key={`tx${v}`} className="plot-tick" fontSize={TICK_FONT} x={l.px(v)} y={l.py(y.min) + 22} textAnchor={v >= x.max - x.grid / 2 ? 'end' : v <= x.min + x.grid / 2 ? 'start' : 'middle'}>
            {formatNumber(v, dx)}
          </text>
        ) : null,
      )}
      {yGrid.map((v) =>
        tickSet(yTicks).has(v) ? (
          <text key={`ty${v}`} className="plot-tick" fontSize={TICK_FONT} x={l.inner.left - 4} y={l.py(v) + 5} textAnchor="end">
            {formatNumber(v, dy)}
          </text>
        ) : null,
      )}
      <text className="plot-axis-label" x={l.width - 4} y={l.py(xAxisY) - 8} textAnchor="end">
        {x.label}
      </text>
      {/* rule: y-label-right-half: a y axis in the right half has its label to its left, ending at the axis */}
      <text
        className="plot-axis-label"
        x={l.px(yAxisX) > l.inner.left + l.inner.width / 2 ? l.px(yAxisX) - 8 : l.px(yAxisX) + 8}
        y={l.py(y.max) + 18}
        textAnchor={l.px(yAxisX) > l.inner.left + l.inner.width / 2 ? 'end' : 'start'}
      >
        {y.label}
      </text>
    </g>
  )
}