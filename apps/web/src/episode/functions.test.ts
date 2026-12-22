// Function plot geometry (docs/specs/figures.md; ticket LLS-72 step 4).
import type { FunctionAxis, FunctionPlot } from '@lelastslice/course-format/types'
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { TICK_FONT, curvePaths, plotFrame, pointRows } from './functions'
import { tickLabels } from './plotPaper'

const episodeCss = readFileSync(join(import.meta.dirname, 'episode.css'), 'utf8')

const FIXTURE_X: FunctionAxis = { label: 'x', min: 0, max: 4, grid: 1 }
const FIXTURE_Y: FunctionAxis = { label: 'y', min: 0, max: 16, grid: 4 }

const frameOf = () => plotFrame(FIXTURE_X, FIXTURE_Y)

const hasSlantedBridge = (pieces: ReturnType<typeof curvePaths>, f: ReturnType<typeof plotFrame>) => {
  for (const piece of pieces) {
    for (let i = 1; i < piece.points.length; i++) {
      const a = f.fromPlot(piece.points[i - 1]![0]!, piece.points[i - 1]![1]!)
      const b = f.fromPlot(piece.points[i]![0]!, piece.points[i]![1]!)
      if (a.x < 0.3 && b.x > 0.3) return true
    }
  }
  return false
}

describe('the frame gives each axis its own scale', () => {
  it('is 340 wide and maps each axis range to the inner box', () => {
    const f = frameOf()
    expect(f.width).toBe(340)
    expect(f.height).toBe(274)
    expect(f.inner).toEqual({ left: 44, top: 24, width: 280, height: 210 })
    expect(f.px(FIXTURE_X.min)).toBeCloseTo(44, 10)
    expect(f.px(FIXTURE_X.max)).toBeCloseTo(324, 10)
    expect(f.py(FIXTURE_Y.max)).toBeCloseTo(24, 10)
    expect(f.py(FIXTURE_Y.min)).toBeCloseTo(234, 10)
  })
})

describe('a curve passes exactly through its values', () => {
  it('plots x squared through (2, 4) with no jitter', () => {
    const f = frameOf()
    const pieces = curvePaths('x^2', f, FIXTURE_X)
    const pts = pieces.flatMap((p) => p.points)
    const wantX = Number(f.px(2).toFixed(2))
    const wantY = Number(f.py(4).toFixed(2))
    expect(pts.some(([x, y]) => Number(x.toFixed(2)) === wantX && Number(y.toFixed(2)) === wantY)).toBe(true)
  })
})

describe('a curve breaks where it has no finite value', () => {
  it('ln(x) on minus 2 to 4 starts after 0', () => {
    const x: FunctionAxis = { label: 'x', min: -2, max: 4, grid: 1 }
    const y: FunctionAxis = { label: 'y', min: -4, max: 4, grid: 1 }
    const f = plotFrame(x, y)
    const pieces = curvePaths('ln(x)', f, x)
    const xs = pieces.flatMap((p) => p.points.map((pt) => f.fromPlot(pt[0], pt[1]).x))
    expect(xs.length).toBeGreaterThan(0)
    expect(Math.min(...xs)).toBeGreaterThan(0)
  })

  it('sqrt(x) on minus 1 to 1 has finite coords and starts at x 0 or after', () => {
    const x: FunctionAxis = { label: 'x', min: -1, max: 1, grid: 0.5 }
    const y: FunctionAxis = { label: 'y', min: 0, max: 2, grid: 0.5 }
    const f = plotFrame(x, y)
    const pieces = curvePaths('sqrt(x)', f, x)
    for (const p of pieces) {
      for (const [px, py] of p.points) {
        expect(Number.isFinite(px)).toBe(true)
        expect(Number.isFinite(py)).toBe(true)
      }
    }
    const xs = pieces.flatMap((p) => p.points.map((pt) => f.fromPlot(pt[0], pt[1]).x))
    expect(xs.length).toBeGreaterThan(0)
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0)
  })

  it('1/x on minus 4 to 4 gives two pieces and no segment crosses x 0', () => {
    const x: FunctionAxis = { label: 'x', min: -4, max: 4, grid: 1 }
    const y: FunctionAxis = { label: 'y', min: -8, max: 8, grid: 2 }
    const f = plotFrame(x, y)
    const pieces = curvePaths('1/x', f, x)
    expect(pieces).toHaveLength(2)
    const x0 = f.px(0)
    for (const p of pieces) {
      const plotXs = p.points.map((pt) => f.fromPlot(pt[0], pt[1]).x)
      expect(plotXs.every((v) => v < 0) || plotXs.every((v) => v > 0)).toBe(true)
      for (let i = 1; i < p.points.length; i++) {
        const a = p.points[i - 1]![0]!
        const b = p.points[i]![0]!
        expect(a === x0 || b === x0 || (a < x0 && b < x0) || (a > x0 && b > x0)).toBe(true)
      }
    }
  })

  it('1/(x-0.5) on a wide y range gives two pieces', () => {
    const x: FunctionAxis = { label: 'x', min: -4, max: 4, grid: 1 }
    const y: FunctionAxis = { label: 'y', min: -100, max: 100, grid: 20 }
    const f = plotFrame(x, y)
    expect(curvePaths('1/(x-0.5)', f, x)).toHaveLength(2)
  })

  it('0.1/(x-0.13) gives two pieces on a moderate y range', () => {
    const x: FunctionAxis = { label: 'x', min: -1, max: 1, grid: 0.1 }
    const y: FunctionAxis = { label: 'y', min: -10, max: 10, grid: 2 }
    const f = plotFrame(x, y)
    expect(curvePaths('0.1/(x-0.13)', f, x)).toHaveLength(2)
  })

  it('abs(x-0.3)/(x-0.3) gives two pieces with no bridge across 0.3', () => {
    const x: FunctionAxis = { label: 'x', min: -1, max: 1, grid: 0.2 }
    const y: FunctionAxis = { label: 'y', min: -2, max: 2, grid: 0.5 }
    const f = plotFrame(x, y)
    const pieces = curvePaths('abs(x-0.3)/(x-0.3)', f, x)
    expect(pieces).toHaveLength(2)
    expect(hasSlantedBridge(pieces, f)).toBe(false)
  })

  it('exp(300*x) ends at the band with at least two points', () => {
    const f = frameOf()
    const pieces = curvePaths('exp(300*x)', f, FIXTURE_X)
    expect(pieces.length).toBeGreaterThanOrEqual(1)
    const first = pieces[0]!
    expect(first.points.length).toBeGreaterThanOrEqual(2)
    const ys = first.points.map((pt) => f.fromPlot(pt[0], pt[1]).y)
    // The piece ends where the curve crosses the band edge (the y range plus one y span), not at the next sample.
    const edge = FIXTURE_Y.max + (FIXTURE_Y.max - FIXTURE_Y.min)
    expect(Math.max(...ys)).toBeLessThanOrEqual(edge + 1e-6)
    expect(ys.at(-1)!).toBeCloseTo(edge, 0)
  })

  it('1/x on a tall y range breaks at its infinite sample, each piece reaching the band edge', () => {
    const x: FunctionAxis = { label: 'x', min: -4, max: 4, grid: 1 }
    const y: FunctionAxis = { label: 'y', min: -100, max: 100, grid: 20 }
    const f = plotFrame(x, y)
    const pieces = curvePaths('1/x', f, x)
    expect(pieces).toHaveLength(2)
    for (const p of pieces) for (const [px, py] of p.points) expect(Number.isFinite(px) && Number.isFinite(py)).toBe(true)
    // The band is the y range plus one y span: -300 to 300. The left piece runs down to -300, the right one starts at 300.
    const yOf = (pt: [number, number]) => f.fromPlot(pt[0], pt[1]).y
    expect(yOf(pieces[0]!.points.at(-1)!)).toBeCloseTo(-300, 0)
    expect(yOf(pieces[1]!.points[0]!)).toBeCloseTo(300, 0)
  })

  // Pass 4 (Opus): ln(x) on y -5..5 starts at an infinite sample whose neighbours never leave the band, and the edge
  // interpolation gave NaN, so the whole path failed to draw. It must start at a real point close to the asymptote.
  it('ln(x) from its infinite first sample starts at a finite point close to the asymptote, deep below the range', () => {
    const x: FunctionAxis = { label: 'x', min: 0, max: 4, grid: 1 }
    const y: FunctionAxis = { label: 'y', min: -5, max: 5, grid: 1 }
    const f = plotFrame(x, y)
    const pieces = curvePaths('ln(x)', f, x)
    expect(pieces).toHaveLength(1)
    for (const [px, py] of pieces[0]!.points) expect(Number.isFinite(px) && Number.isFinite(py)).toBe(true)
    const first = f.fromPlot(pieces[0]!.points[0]![0], pieces[0]!.points[0]![1])
    expect(first.x).toBeLessThan(0.001)
    expect(first.y).toBeLessThan(-10)
  })

  it('on a tall y range ln(x) still plunges to the band edge at its asymptote, not stopping mid frame', () => {
    const x: FunctionAxis = { label: 'x', min: 0, max: 4, grid: 1 }
    const y: FunctionAxis = { label: 'y', min: -100, max: 100, grid: 20 }
    const f = plotFrame(x, y)
    const first = f.fromPlot(...(curvePaths('ln(x)', f, x)[0]!.points[0]! as [number, number]))
    expect(first.x).toBeLessThan(0.001)
    expect(first.y).toBeCloseTo(-300, 0) // the band edge: the y range plus one y span
  })

  it('a curve that enters the band from outside starts at the band edge, with at least two points', () => {
    const f = frameOf()
    const pieces = curvePaths('exp(300*(4-x))', f, FIXTURE_X)
    expect(pieces.length).toBeGreaterThanOrEqual(1)
    const last = pieces.at(-1)!
    expect(last.points.length).toBeGreaterThanOrEqual(2)
    const edge = FIXTURE_Y.max + (FIXTURE_Y.max - FIXTURE_Y.min)
    expect(f.fromPlot(last.points[0]![0], last.points[0]![1]).y).toBeCloseTo(edge, 0)
  })

  it('smooth curves stay one piece', () => {
    const x: FunctionAxis = { label: 'x', min: -4, max: 4, grid: 1 }
    const y: FunctionAxis = { label: 'y', min: -2, max: 2, grid: 0.5 }
    const f = plotFrame(x, y)
    expect(curvePaths('x^2', f, x)).toHaveLength(1)
    // sin is not in the grammar; x^3/16 is smooth and stays inside the band on this range.
    expect(curvePaths('x^3/16', f, x)).toHaveLength(1)
  })
})

describe('an expression that does not parse draws nothing and does not throw', () => {
  it('returns an empty list', () => {
    const f = frameOf()
    expect(curvePaths('2x', f, FIXTURE_X)).toEqual([])
  })
})

describe("a point's row is computed", () => {
  it('formats coordinates to at most two decimals on integer grids', () => {
    const plot: Pick<FunctionPlot, 'axes' | 'functions' | 'points'> = {
      axes: { x: FIXTURE_X, y: FIXTURE_Y },
      functions: [{ id: 'curve', label: 'x squared', expr: 'x^2', colour: 'tomato', dashed: false }],
      points: [
        { label: 'half', on: 'curve', x: 0.5 },
        { label: 'mid', on: 'curve', x: 1.5 },
      ],
    }
    expect(pointRows(plot)).toEqual([
      { label: 'half', value: 'x 0.5, y 0.25' },
      { label: 'mid', value: 'x 1.5, y 2.25' },
    ])
  })

  it('still formats at most two decimals when the grid is finer', () => {
    const plot: Pick<FunctionPlot, 'axes' | 'functions' | 'points'> = {
      axes: {
        x: { label: 'x', min: 0, max: 4, grid: 0.005 },
        y: { label: 'y', min: 0, max: 16, grid: 4 },
      },
      functions: [{ id: 'curve', label: 'ln', expr: 'ln(x)', colour: 'tomato', dashed: false }],
      points: [{ label: 'P', on: 'curve', x: 2 }],
    }
    expect(pointRows(plot)[0]?.value).toBe('x 2, y 0.69')
  })
})

describe('tick text is 7.5pt or more when the figure is 6 cm wide', () => {
  it('scales TICK_FONT to at least 7.5pt at print width', () => {
    const f = frameOf()
    const pt = TICK_FONT * (((6 / 2.54) * 72) / f.width)
    expect(pt).toBeGreaterThanOrEqual(7.5)
  })

  it('draws plot ticks at TICK_FONT', () => {
    const plotPaperSource = readFileSync(join(import.meta.dirname, 'plotPaper.tsx'), 'utf8')
    expect(plotPaperSource).toContain('fontSize={TICK_FONT}')
    expect(episodeCss).not.toMatch(/\.plot-tick\s*\{[^}]*font-size:/)
  })
})

describe('tick labels use the smallest fitting stride', () => {
  it('labels symmetric multiples on a dense grid', () => {
    expect(tickLabels(-5, 5, 1)).toEqual([-4, -2, 0, 2, 4])
    expect(tickLabels(-10, 10, 2)).toEqual([-8, -4, 0, 4, 8])
    expect(tickLabels(0, 40, 1)).toEqual([0, 10, 20, 30, 40])
  })
})
