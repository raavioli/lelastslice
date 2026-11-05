// A vector plot (docs/specs/figures.md, "Web"): arrows from the origin on a
// grid drawn by hand, a tip the learner drags with a pointer or moves with
// the arrow keys, and readouts that follow. Plain SVG and pointer events.
import type { PlotColour, VectorPlot } from '@lelastslice/course-format/types'
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { jitterPts } from '../iso/jitter'
import { arcPath, decimalsOf, formatNumber, layout, length, place, readoutLines, steps, type Vec } from './vectors'

const COLOUR: Record<PlotColour, string> = { tomato: 'var(--tomato)', basil: 'var(--basil)', olive: 'var(--olive)', ink: 'var(--ink)' }
/** The live region speaks once a tip has been still this long. */
const SETTLE_MS = 500
const KEYS: Record<string, Vec> = { ArrowRight: { x: 1, y: 0 }, ArrowLeft: { x: -1, y: 0 }, ArrowUp: { x: 0, y: 1 }, ArrowDown: { x: 0, y: -1 } }
const HEAD = 14

type Layout = ReturnType<typeof layout>

const points = (p: number[]) => p.map((n) => n.toFixed(1)).join(' ')

/** The values a grid line falls on along one axis, from min to max. */
function gridValues(min: number, max: number, grid: number): number[] {
  const out: number[] = []
  for (let i = Math.ceil(min / grid - 1e-9); i <= Math.floor(max / grid + 1e-9); i++) out.push(Number((i * grid).toPrecision(12)))
  return out
}

/** The grid, the axes and their numbers: drawn once, wobbled by hand. */
function Paper({ plot, l }: { plot: VectorPlot; l: Layout }) {
  const { x, y, grid } = plot.axes
  const xs = gridValues(x.min, x.max, grid)
  const ys = gridValues(y.min, y.max, grid)
  const d = decimalsOf(grid)
  const every = (n: number) => Math.max(1, Math.ceil(n / 10))
  const line = (pts: number[], axis: boolean, key: string) => (
    <polyline key={key} className={axis ? 'plot-axis' : 'plot-grid'} points={points(jitterPts(pts, axis ? 1.4 : 1, false))} />
  )
  return (
    <g>
      {xs.filter((v) => v !== 0).map((v) => line([l.px(v), l.py(y.min), l.px(v), l.py(y.max)], false, `x${v}`))}
      {ys.filter((v) => v !== 0).map((v) => line([l.px(x.min), l.py(v), l.px(x.max), l.py(v)], false, `y${v}`))}
      {line([l.px(x.min), l.py(0), l.px(x.max), l.py(0)], true, 'x-axis')}
      {line([l.px(0), l.py(y.min), l.px(0), l.py(y.max)], true, 'y-axis')}
      {xs.map((v, i) => i % every(xs.length) === 0 && (
        <text key={`tx${v}`} className="plot-tick" x={l.px(v)} y={l.py(y.min) + 22} textAnchor="middle">{formatNumber(v, d)}</text>
      ))}
      {ys.map((v, i) => i % every(ys.length) === 0 && (
        <text key={`ty${v}`} className="plot-tick" x={l.px(x.min) - 10} y={l.py(v) + 5} textAnchor="end">{formatNumber(v, d)}</text>
      ))}
      <text className="plot-axis-label" x={l.px(x.max) - 4} y={l.py(0) - 8} textAnchor="end">{x.label}</text>
      <text className="plot-axis-label" x={l.px(0) + 8} y={l.py(y.max) + 18}>{y.label}</text>
    </g>
  )
}

/** One arrow from the origin to its tip, with its label beyond the tip. */
function Arrow({ tip, colour, label, l }: { tip: Vec; colour: string; label: string; l: Layout }) {
  const o = { x: l.px(0), y: l.py(0) }
  const t = { x: l.px(tip.x), y: l.py(tip.y) }
  const len = Math.hypot(t.x - o.x, t.y - o.y)
  const clampX = (v: number) => Math.min(l.width - 10, Math.max(10, v))
  const clampY = (v: number) => Math.min(l.height - 8, Math.max(16, v))
  if (len < 1) {
    return (
      <g style={{ color: colour }}>
        <circle className="plot-zero" cx={o.x} cy={o.y} r={5} />
        <text className="plot-label" x={clampX(o.x + 12)} y={clampY(o.y - 10)}>{label}</text>
      </g>
    )
  }
  const d = { x: (t.x - o.x) / len, y: (t.y - o.y) / len }
  const n = { x: -d.y, y: d.x }
  const head = Math.min(HEAD, len * 0.6)
  const base = { x: t.x - d.x * head, y: t.y - d.y * head }
  const wing = head / 2
  return (
    <g style={{ color: colour }}>
      <line className="plot-vector" x1={o.x} y1={o.y} x2={base.x + d.x * 2} y2={base.y + d.y * 2} />
      <polygon className="plot-head" points={points([t.x, t.y, base.x + n.x * wing, base.y + n.y * wing, base.x - n.x * wing, base.y - n.y * wing])} />
      <text className="plot-label" x={clampX(t.x + d.x * 20)} y={clampY(t.y + d.y * 20 + 6)} textAnchor="middle">{label}</text>
    </g>
  )
}

export function VectorPlotFigure({ plot }: { plot: VectorPlot }) {
  const l = useMemo(() => layout(plot.axes), [plot.axes])
  const paper = useMemo(() => <Paper plot={plot} l={l} />, [plot, l])
  const [at, setAt] = useState<Record<string, Vec>>(() => Object.fromEntries(plot.vectors.map((v) => [v.id, { x: v.x, y: v.y }])))
  const [last, setLast] = useState<string | null>(null)
  const [held, setHeld] = useState<{ id: string; pointer: number; dx: number; dy: number } | null>(null)
  const [said, setSaid] = useState('')
  const svg = useRef<SVGSVGElement>(null)
  const hint = useId()
  const caption = useId()

  const tipOf = (id: string): Vec => at[id] ?? { x: 0, y: 0 }
  const labelOf = (id: string) => plot.vectors.find((v) => v.id === id)?.label ?? id
  const d = decimalsOf(steps(plot).small)
  const coords = (p: Vec) => `(${formatNumber(p.x, d)}, ${formatNumber(p.y, d)})`
  const lines = readoutLines(plot, at)

  const move = (id: string, to: (p: Vec) => Vec) => {
    setAt((prev) => {
      const next = place(plot, to(prev[id] ?? { x: 0, y: 0 }))
      const now = prev[id]
      return now && now.x === next.x && now.y === next.y ? prev : { ...prev, [id]: next }
    })
    setLast(id)
  }

  // Say the readouts once the tip has settled, not on every step.
  const text = last === null ? '' : [`${labelOf(last)} ${coords(tipOf(last))}.`, ...lines.map((r) => `${r.label}: ${r.value}.`)].join(' ')
  useEffect(() => {
    if (!text) return
    const t = setTimeout(() => setSaid(text), SETTLE_MS)
    return () => clearTimeout(t)
  }, [text])

  /** A client point in plot terms: through the screen matrix in a browser, or the box as a fallback. */
  const toPlot = (clientX: number, clientY: number): Vec | null => {
    const el = svg.current
    if (!el) return null
    const ctm = typeof el.getScreenCTM === 'function' ? el.getScreenCTM() : null
    if (ctm && typeof DOMPoint === 'function') {
      const p = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse())
      return l.fromView(p.x, p.y)
    }
    const r = el.getBoundingClientRect()
    const s = Math.min(r.width / l.width, r.height / l.height)
    if (!(s > 0)) return null
    return l.fromView((clientX - r.left - (r.width - l.width * s) / 2) / s, (clientY - r.top - (r.height - l.height * s) / 2) / s)
  }
  const live = useRef({ toPlot, move })
  live.current = { toPlot, move }

  // While a tip is held, the window follows the pointer that grabbed it, so a
  // fast move that leaves the small tip keeps dragging it. A move with no
  // button down means the release happened where the page could not see it.
  useEffect(() => {
    if (!held) return
    const onMove = (e: globalThis.PointerEvent) => {
      if (e.pointerId !== held.pointer) return
      if (e.buttons === 0) {
        setHeld(null)
        return
      }
      const p = live.current.toPlot(e.clientX, e.clientY)
      if (p) live.current.move(held.id, () => ({ x: p.x + held.dx, y: p.y + held.dy }))
    }
    const onUp = (e: globalThis.PointerEvent) => {
      if (e.pointerId === held.pointer) setHeld(null)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
  }, [held])

  const grab = (id: string) => (e: PointerEvent<SVGGElement>) => {
    if (e.button !== 0) return
    e.preventDefault()
    // Focused so the keys carry on from here, without the ring the keyboard shows.
    e.currentTarget.focus({ focusVisible: false })
    const p = toPlot(e.clientX, e.clientY)
    if (!p) return
    const tip = tipOf(id)
    setHeld({ id, pointer: e.pointerId, dx: tip.x - p.x, dy: tip.y - p.y })
  }

  const key = (id: string) => (e: KeyboardEvent<SVGGElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    const dir = KEYS[e.key]
    if (!dir) return
    e.preventDefault()
    const { small, big } = steps(plot)
    const s = e.shiftKey ? big : small
    move(id, (p) => ({ x: p.x + dir.x * s, y: p.y + dir.y * s }))
  }

  const draggable = plot.vectors.filter((v) => v.draggable)
  const o = { x: l.px(0), y: l.py(0) }
  return (
    <figure className="figure figure-plot" aria-labelledby={plot.caption ? caption : undefined}>
      <svg ref={svg} className={held ? 'plot plot-held' : 'plot'} viewBox={`0 0 ${l.width.toFixed(1)} ${l.height.toFixed(1)}`} role="group" aria-label={plot.alt}>
        <g aria-hidden="true">
          {paper}
          {(plot.arcs ?? []).map((arc, i) => {
            const [a, b] = arc.between.map(tipOf) as [Vec, Vec]
            if (length(a) === 0 || length(b) === 0) return null
            const r = Math.min(56, Math.max(14, 0.35 * Math.min(length(a), length(b)) * l.k))
            return <path key={i} className="plot-arc" d={arcPath(o, a, b, r)} />
          })}
          {plot.vectors.map((v) => (
            <Arrow key={v.id} tip={tipOf(v.id)} colour={COLOUR[v.colour]} label={v.label} l={l} />
          ))}
        </g>
        {draggable.map((v) => {
          const tip = tipOf(v.id)
          return (
            <g
              key={v.id}
              className="plot-tip"
              role="slider"
              tabIndex={0}
              aria-label={`Tip of ${v.label}`}
              aria-valuetext={`x ${formatNumber(tip.x, d)}, y ${formatNumber(tip.y, d)}`}
              aria-valuenow={tip.x}
              aria-valuemin={plot.axes.x.min}
              aria-valuemax={plot.axes.x.max}
              aria-describedby={hint}
              transform={`translate(${l.px(tip.x).toFixed(1)} ${l.py(tip.y).toFixed(1)})`}
              style={{ color: COLOUR[v.colour] }}
              onPointerDown={grab(v.id)}
              onKeyDown={key(v.id)}
            >
              <circle className="plot-tip-hit" r={22} />
              <circle className="plot-focus" r={15} />
              <circle className="plot-tip-dot" r={8} />
            </g>
          )
        })}
      </svg>
      {draggable.length > 0 && (
        <p id={hint} className="plot-hint no-print">
          {`Drag the dot at the tip of ${draggable.map((v) => v.label).join(' or ')}, or press Tab to reach it and move it with the arrow keys; hold Shift for bigger steps.`}
        </p>
      )}
      <ul className="plot-readouts" aria-label="Readouts">
        {plot.vectors.map((v) => (
          <li key={v.id} className="readout-vector">
            <span className="readout-swatch" aria-hidden="true" style={{ background: COLOUR[v.colour] }} />
            <span className="readout-name">{v.label}</span> <span className="readout-value">{coords(tipOf(v.id))}</span>
          </li>
        ))}
        {lines.map((r, i) => (
          <li key={i}>
            <span className="readout-name">{r.label}</span> <span className="readout-value">{r.value}</span>
          </li>
        ))}
      </ul>
      <p className="sr-only" aria-live="polite" data-testid="plot-said">
        {said}
      </p>
      {plot.caption && <figcaption id={caption}>{plot.caption}</figcaption>}
    </figure>
  )
}
