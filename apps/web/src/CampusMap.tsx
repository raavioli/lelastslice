import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Button } from './design'
import { fetchCatalogue, type Catalogue } from './catalogue'
import { frameBox, layoutCatalogue, trailTo, viewBoxString, type Box, type LayoutNode } from './layout'

type Load =
  | { state: 'loading' }
  | { state: 'error'; message: string }
  | { state: 'ready'; catalogue: Catalogue }

const FONT: Record<string, number> = { school: 26, course: 20, season: 15, episode: 14 }
const FILL: Record<string, string> = {
  school: 'var(--dough)',
  course: 'var(--paper-light)',
  season: 'var(--basil-tint)',
  episode: 'var(--dough-tint)',
}
const CLICKABLE = new Set(['school', 'course', 'episode'])
const MIN_ZOOM = 0.02

export function CampusMap() {
  const [load, setLoad] = useState<Load>({ state: 'loading' })

  useEffect(() => {
    let live = true
    fetchCatalogue().then(
      (catalogue) => live && setLoad({ state: 'ready', catalogue }),
      (e: unknown) =>
        live && setLoad({ state: 'error', message: e instanceof Error ? e.message : 'Unknown error' }),
    )
    return () => {
      live = false
    }
  }, [])

  if (load.state === 'loading') return <p className="status">Loading the campus...</p>
  if (load.state === 'error') {
    return <p role="alert" className="status error">Could not load the campus: {load.message}</p>
  }
  if (load.catalogue.schools.length === 0) {
    return <p className="status">No schools yet. Check back soon.</p>
  }
  return <MapView catalogue={load.catalogue} />
}

function MapView({ catalogue }: { catalogue: Catalogue }) {
  const root = useMemo(() => layoutCatalogue(catalogue), [catalogue])
  const campusView = useMemo(() => frameBox(root.box), [root])
  const [view, setView] = useState<Box>(campusView)
  const [trail, setTrail] = useState<LayoutNode[]>([])
  const svgRef = useRef<SVGSVGElement>(null)
  const drag = useRef<{ x: number; y: number; moved: number } | null>(null)
  const justDragged = useRef(false)

  const goTo = useCallback(
    (t: LayoutNode[]) => {
      setTrail(t)
      const last = t[t.length - 1]
      setView(last ? frameBox(last.box) : campusView)
    },
    [campusView],
  )

  // Wheel zoom around the cursor; needs a non passive listener to stop page scroll.
  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const r = svg.getBoundingClientRect()
      const fx = r.width > 0 ? (e.clientX - r.left) / r.width : 0.5
      const fy = r.height > 0 ? (e.clientY - r.top) / r.height : 0.5
      const k = e.deltaY < 0 ? 0.85 : 1 / 0.85
      setView((v) => {
        const w = Math.max(v.w * k, campusView.w * MIN_ZOOM)
        const h = (w / v.w) * v.h
        return { x: v.x + (v.w - w) * fx, y: v.y + (v.h - h) * fy, w, h }
      })
    }
    svg.addEventListener('wheel', onWheel, { passive: false })
    return () => svg.removeEventListener('wheel', onWheel)
  }, [campusView])

  const onPointerDown = (e: React.PointerEvent) => {
    drag.current = { x: e.clientX, y: e.clientY, moved: 0 }
    justDragged.current = false
  }
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d || e.buttons === 0) return
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    d.x = e.clientX
    d.y = e.clientY
    d.moved += Math.abs(dx) + Math.abs(dy)
    if (d.moved > 4) justDragged.current = true
    const r = svgRef.current?.getBoundingClientRect()
    const sx = r && r.width > 0 ? view.w / r.width : 1
    const sy = r && r.height > 0 ? view.h / r.height : 1
    setView((v) => ({ ...v, x: v.x - dx * sx, y: v.y - dy * sy }))
  }
  const endDrag = () => {
    drag.current = null
  }

  const crumbs = ['Campus', ...trail.filter((n) => n.kind !== 'season').map((n) => n.title)]

  return (
    <div className="map">
      <div className="toolbar">
        <Button onClick={() => goTo(trail.slice(0, -1))} disabled={trail.length === 0}>
          Back out
        </Button>
        <Button aria-label="Whole campus" onClick={() => goTo([])}>
          Campus
        </Button>
        <nav aria-label="Breadcrumb">{crumbs.join(' / ')}</nav>
      </div>
      <svg
        ref={svgRef}
        className="campus"
        role="img"
        aria-label="Campus map"
        viewBox={viewBoxString(view)}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
        onClickCapture={(e) => {
          if (justDragged.current) {
            justDragged.current = false
            e.stopPropagation()
          }
        }}
      >
        {root.children.map((n) => (
          <Node key={n.id} node={n} onPick={(id) => goTo(trailTo(root, id).filter((t) => t.kind !== 'season'))} />
        ))}
      </svg>
    </div>
  )
}

function Node({ node, onPick }: { node: LayoutNode; onPick: (id: string) => void }) {
  const { box, kind } = node
  const size = FONT[kind] ?? 14
  const clickable = CLICKABLE.has(kind)
  return (
    <g
      onClick={
        clickable
          ? (e) => {
              e.stopPropagation()
              onPick(node.id)
            }
          : undefined
      }
      style={clickable ? { cursor: 'pointer' } : undefined}
    >
      <rect
        x={box.x}
        y={box.y}
        width={box.w}
        height={box.h}
        rx={12}
        filter="url(#ls-wobble)"
        style={{ fill: FILL[kind], stroke: 'var(--ink)' }}
        strokeWidth={kind === 'school' ? 3 : 2}
        strokeLinejoin="round"
      />
      <text x={box.x + 12} y={box.y + size + 8} fontSize={size} style={{ fill: 'var(--ink)' }} className="label">
        {node.title}
      </text>
      {node.children.map((c) => (
        <Node key={c.id} node={c} onPick={onPick} />
      ))}
    </g>
  )
}
