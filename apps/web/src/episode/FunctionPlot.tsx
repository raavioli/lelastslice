// A function plot (docs/specs/figures.md, "Web"): curves from small
// expressions, marked points, a legend, and alt text. Static: no control,
// no hint, no live region. Curves are never jittered, so a slope stays true.
import type { FunctionPlot } from '@lelastslice/course-format/types'
import { parseExpr } from '@lelastslice/course-format/expr'
import { useId } from 'react'
import { curvePaths, plotFrame, pointRows } from './functions'
import { COLOUR, PlotPaper } from './plotPaper'

const pathOf = (pts: [number, number][]) => pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`).join(' ')

export function FunctionPlotFigure({ plot }: { plot: FunctionPlot }) {
  const clip = useId()
  const caption = useId()
  const frame = plotFrame(plot.axes.x, plot.axes.y)
  const rows = pointRows(plot)
  const { inner } = frame
  const clampX = (v: number) => Math.min(frame.width - 10, Math.max(10, v))
  const clampY = (v: number) => Math.min(frame.height - 8, Math.max(16, v))

  return (
    <figure className="figure figure-function" aria-labelledby={plot.caption ? caption : undefined}>
      <svg className="plot" viewBox={`0 0 ${frame.width.toFixed(1)} ${frame.height.toFixed(1)}`} role="img" aria-label={plot.alt}>
        {/* rule: plot-aria-hidden */}
        <g aria-hidden="true">
          <defs>
            <clipPath id={clip}>
              <rect x={inner.left} y={inner.top} width={inner.width} height={inner.height} />
            </clipPath>
          </defs>
          <PlotPaper frame={frame} x={plot.axes.x} y={plot.axes.y} />
          <g clipPath={`url(#${clip})`}>
            {plot.functions.map((fn) => (
              <g key={fn.id} style={{ color: COLOUR[fn.colour] }}>
                {curvePaths(fn.expr, frame, plot.axes.x).map((piece, i) =>
                  piece.points.length === 0 ? null : (
                    <path
                      key={i}
                      className="plot-curve"
                      // rule: curve-never-jittered
                      d={pathOf(piece.points)}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={3}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      // rule: curve-dashed
                      strokeDasharray={fn.dashed ? '8 6' : undefined}
                    />
                  ),
                )}
              </g>
            ))}
          </g>
          {(plot.points ?? []).map((pt) => {
            const fn = plot.functions.find((f) => f.id === pt.on)
            if (!fn) return null
            const parsed = parseExpr(fn.expr)
            if (!parsed.ok) return null
            const y = parsed.evaluate(pt.x)
            if (!Number.isFinite(y)) return null
            const cx = frame.px(pt.x)
            const cy = frame.py(y)
            return (
              <g key={`${pt.on}:${pt.x}:${pt.label}`} style={{ color: COLOUR[fn.colour] }}>
                <circle className="plot-point" cx={cx} cy={cy} r={5} />
                {/* rule: point-label-right-half: a dot in the right half has its label to its left, ending at the dot */}
                <text
                  className="plot-label"
                  x={cx > inner.left + inner.width / 2 ? Math.max(10, cx - 8) : clampX(cx + 8)}
                  y={clampY(cy - 8)}
                  textAnchor={cx > inner.left + inner.width / 2 ? 'end' : 'start'}
                >
                  {pt.label}
                </text>
              </g>
            )
          })}
        </g>
      </svg>
      <ul className="plot-readouts" aria-label="Legend">
        {plot.functions.map((fn) => (
          <li key={fn.id} className="readout-vector">
            <span className="readout-swatch" aria-hidden="true" style={{ background: COLOUR[fn.colour] }} />
            {/* rule: legend-dashed-words */}
            {fn.dashed ? `${fn.label} (dashed)` : fn.label}
          </li>
        ))}
        {rows.map((r) => (
          <li key={r.label}>
            <span className="readout-name">{r.label}</span> <span className="readout-value">{r.value}</span>
          </li>
        ))}
      </ul>
      {plot.caption && <figcaption id={caption}>{plot.caption}</figcaption>}
    </figure>
  )
}
