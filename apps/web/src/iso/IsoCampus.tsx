import { Profiler, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Catalogue } from '../catalogue'
import './iso.css'
import { ease, flight, frameCam, MAX_S, MIN_S, type Cam } from './camera'
import { fadeOf, openness } from './fade'
import { trailAt, trailTo } from './focus'
import { buildCampusLayout } from './layout'
import { NARROW, targetCam, targetView } from './overlay'
import { visibleLabels } from './labels'
import { CanvasScene } from './canvas/CanvasScene'
import { Remote } from './Remote'
import { remoteReducer, type RemoteAction } from './remoteState'
import { SvgDefs, SvgScene } from './svg/SvgScene'
import { assemble, buildingPart, campusPart, channelPart, coursesOf, registrarPart, roadsPart, type Part } from './world'

// Timings the screenshot script reads back.
type Perf = { buildMs: number[]; commits: { phase: string; ms: number }[]; frames: number[] }
declare global {
  interface Window {
    __iso?: Perf
  }
}

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
const n3 = (v: number) => Math.round(v * 1000) / 1000

// onVisit: a target with a route (the Registrar's Office) opens it once the
// camera has flown there.
export function IsoCampus({ catalogue, done, onVisit }: { catalogue: Catalogue; done: Set<string>; onVisit?: (path: string) => void }) {
  const visitRef = useRef(onVisit)
  visitRef.current = onVisit
  // ?renderer=svg|canvas picks the renderer; only SVG exists so far.
  const renderer = useMemo(() => {
    const r = new URLSearchParams(window.location.search).get('renderer')
    return r === 'canvas' ? 'canvas' : 'svg'
  }, [])

  // The world: static parts once, each course's channel part per season.
  const layout = useMemo(() => buildCampusLayout(catalogue), [catalogue])
  const courses = useMemo(() => coursesOf(catalogue, layout), [catalogue, layout])
  const fixed = useMemo(
    () => ({ campus: campusPart(catalogue, layout), roads: roadsPart(layout), civic: registrarPart(layout.registrar), buildings: layout.buildings.map((b, i) => buildingPart(b, i)) }),
    [catalogue, layout],
  )
  const [seasons, setSeasons] = useState<Record<string, number>>({})
  const channelCache = useRef(new Map<string, Part>())
  const perf = useRef<Perf>({ buildMs: [], commits: [], frames: [] })
  const world = useMemo(() => {
    const t0 = performance.now()
    const channels = layout.buildings.map((b, i) => {
      const s = seasons[b.id] ?? 0
      const key = `${b.id}:${s}`
      let part = channelCache.current.get(key)
      if (!part) {
        part = channelPart(b, i, courses[i]!, s, done)
        channelCache.current.set(key, part)
      }
      return part
    })
    const w = assemble({ ...fixed, channels }, layout.buildings.map((b) => ({ id: b.id, box: b.box })), t0)
    perf.current.buildMs.push(w.buildMs)
    return w
  }, [fixed, layout, courses, seasons, done])
  const names = useMemo(() => new Map([...world.targets].map(([id, t]) => [id, t.name])), [world])
  useEffect(() => {
    window.__iso = perf.current
  }, [])

  const wrap = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const cvRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<{ vw: number; vh: number } | null>(null)
  const [cam, setCam] = useState<Cam>({ cx: 0, cy: 0, s: 4 })
  const camRef = useRef(cam)
  camRef.current = cam
  const [focus, setFocus] = useState('campus')
  const focusRef = useRef(focus)
  focusRef.current = focus
  const [moving, setMoving] = useState(false)
  const [ui, setUi] = useState({ buffer: '', guide: false })
  const [switching, setSwitching] = useState<string | null>(null)
  const [announce, setAnnounce] = useState('')
  // The HTML panel a target opens (the whiteboard placeholder), by target id.
  const [panel, setPanel] = useState<string | null>(null)
  const panelClose = useRef<HTMLButtonElement>(null)
  const anim = useRef<number | null>(null)

  useLayoutEffect(() => {
    const el = wrap.current
    if (!el) return
    const measure = () => {
      const b = el.getBoundingClientRect()
      if (b.width <= 0 || b.height <= 0) return
      setSize((old) => {
        if (!old) setCam(frameCam(world.targets.get('campus')!.frame, b.width, b.height, 1))
        return old && old.vw === b.width && old.vh === b.height ? old : { vw: b.width, vh: b.height }
      })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
    // The first campus frame only; later rebuilds keep the camera.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const stop = () => {
    if (anim.current !== null) cancelAnimationFrame(anim.current)
    anim.current = null
    setMoving(false)
  }

  const flyTo = useCallback(
    (id: string) => {
      const t = world.targets.get(id)
      if (!t || !size) return
      setFocus(id)
      if (t.comingSoon) setAnnounce(t.announce ?? t.name)
      setPanel(t.panel ? id : null)
      const goal = targetCam(t, size.vw, size.vh)
      if (anim.current !== null) cancelAnimationFrame(anim.current)
      const arrive = () => {
        if (t.visit) visitRef.current?.(t.visit)
      }
      if (reducedMotion()) {
        setCam(goal)
        arrive()
        return
      }
      const path = flight(camRef.current, goal, size.vw)
      const ms = Math.max(450, Math.min(2400, path.length * 520))
      const start = performance.now()
      let last = start
      setMoving(true)
      const tick = (now: number) => {
        perf.current.frames.push(now - last)
        last = now
        const k = Math.min(1, (now - start) / ms)
        setCam(path.at(ease(k)))
        if (k < 1) anim.current = requestAnimationFrame(tick)
        else {
          anim.current = null
          setCam(goal)
          setMoving(false)
          arrive()
        }
      }
      anim.current = requestAnimationFrame(tick)
    },
    [world, size],
  )

  // After a wheel or drag settles, the breadcrumb follows the camera.
  const settle = useRef<number | undefined>(undefined)
  const settleSoon = useCallback(() => {
    window.clearTimeout(settle.current)
    settle.current = window.setTimeout(() => {
      if (!size) return
      // Judge the view by the part of the map the last flight framed into.
      const last = world.targets.get(focusRef.current)
      const view = last ? targetView(last, size.vw, size.vh) : undefined
      const trail = trailAt(world.targets, camRef.current, size.vw, size.vh, view)
      setFocus(trail[trail.length - 1]!)
    }, 160)
  }, [world, size])
  useEffect(() => () => window.clearTimeout(settle.current), [])

  useEffect(() => {
    const svg = (svgRef.current ?? cvRef.current) as HTMLElement | null
    if (!svg || !size) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      stop()
      const b = svg.getBoundingClientRect()
      const mx = e.clientX - b.left - size.vw / 2
      const my = e.clientY - b.top - size.vh / 2
      const k = Math.exp(-e.deltaY * 0.0022)
      const floor = Math.max(MIN_S, frameCam(world.targets.get('campus')!.frame, size.vw, size.vh, 1).s * 0.8)
      setCam((c) => {
        const s = Math.max(floor, Math.min(MAX_S, c.s * k))
        const px = c.cx + mx / c.s
        const py = c.cy + my / c.s
        return { cx: px - mx / s, cy: py - my / s, s }
      })
      settleSoon()
    }
    svg.addEventListener('wheel', onWheel, { passive: false })
    return () => svg.removeEventListener('wheel', onWheel)
  }, [size, world, settleSoon])

  const drag = useRef<{ x: number; y: number; moved: number } | null>(null)
  const dragged = useRef(false)

  // Drag to pan: the same handlers serve either renderer's root element.
  const pointer = {
    onPointerDown: (e: React.PointerEvent) => {
      drag.current = { x: e.clientX, y: e.clientY, moved: 0 }
      dragged.current = false
    },
    onPointerMove: (e: React.PointerEvent) => {
      const d = drag.current
      if (!d || e.buttons === 0) return
      const dx = e.clientX - d.x
      const dy = e.clientY - d.y
      d.x = e.clientX
      d.y = e.clientY
      d.moved += Math.abs(dx) + Math.abs(dy)
      if (d.moved > 4 && !dragged.current) {
        dragged.current = true
        stop()
      }
      if (dragged.current) setCam((c) => ({ ...c, cx: c.cx - dx / c.s, cy: c.cy - dy / c.s }))
    },
    onPointerUp: () => {
      if (drag.current && dragged.current) settleSoon()
      drag.current = null
    },
    onPointerLeave: () => {
      if (drag.current && dragged.current) settleSoon()
      drag.current = null
    },
  }

  const onPick = useCallback(
    (id: string) => {
      if (dragged.current) return
      flyTo(id)
    },
    [flyTo],
  )

  // The course the remote drives: the one in the breadcrumb, if any.
  const trail = trailTo(world.targets, focus)
  const courseId = trail.find((id) => world.targets.get(id)?.level === 'course') ?? null
  const course = courseId ? courses[layout.buildings.findIndex((b) => b.id === courseId)] : undefined

  const onRemote = useCallback(
    (a: RemoteAction) => {
      if (!courseId || !course) return
      const cur = seasons[courseId] ?? 0
      const next = remoteReducer({ channel: cur + 1, count: course.seasons.length, buffer: ui.buffer, guide: ui.guide }, a)
      setUi({ buffer: next.buffer, guide: next.guide })
      if (next.channel - 1 !== cur) {
        setSeasons((s) => ({ ...s, [courseId]: next.channel - 1 }))
        if (!reducedMotion()) {
          setSwitching(courseId)
          window.setTimeout(() => setSwitching((c) => (c === courseId ? null : c)), 400)
        }
      }
    },
    [courseId, course, seasons, ui],
  )

  // The panel takes focus when it opens, and Escape closes it.
  useEffect(() => {
    if (!panel) return
    panelClose.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPanel(null)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [panel])

  // Typed digits commit after a pause.
  useEffect(() => {
    if (!ui.buffer) return
    const t = window.setTimeout(() => onRemote({ type: 'flush' }), 1200)
    return () => window.clearTimeout(t)
  }, [ui.buffer, onRemote])

  // Keyboard channel changes while a course is open.
  useEffect(() => {
    if (!courseId) return
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return
      if (e.key === 'PageUp' || e.key === 'PageDown' || e.key === '[' || e.key === ']') {
        e.preventDefault()
        onRemote({ type: e.key === 'PageUp' || e.key === ']' ? 'up' : 'down' })
      } else if (e.key === 'Escape' && ui.guide) {
        onRemote({ type: 'guide', open: false })
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [courseId, onRemote, ui.guide])

  // Roof and wall fades, as CSS variables, so the scene itself never re-renders for the camera.
  // Opacity and pointer events only: a faded roof keeps its button in the accessibility tree.
  const open = useMemo(() => (size ? world.buildings.map((b) => openness(b.box, cam, size.vw, size.vh)) : world.buildings.map(() => 0)), [world, cam, size])
  const vars: Record<string, string> = {}
  open.forEach((t, i) => {
    const roof = fadeOf('roof', t)
    const front = fadeOf('front', t)
    vars[`--roof-${i}`] = String(n3(roof.opacity))
    vars[`--lift-${i}`] = `${n3(-roof.lift)}px`
    vars[`--roofpe-${i}`] = roof.interactive ? 'auto' : 'none'
    vars[`--wall-${i}`] = String(n3(front.opacity))
    vars[`--wallpe-${i}`] = front.interactive ? 'auto' : 'none'
  })

  const labels = size ? visibleLabels(world, cam, size.vw, size.vh, open, focus) : []
  const switchIndex = switching ? layout.buildings.findIndex((b) => b.id === switching) : -1

  return (
    <div className="iso" data-renderer={renderer}>
      <div className="toolbar">
        <button type="button" onClick={() => flyTo(trail[trail.length - 2] ?? 'campus')} disabled={trail.length <= 1}>
          Back out
        </button>
        <button type="button" onClick={() => flyTo('campus')}>
          Whole campus
        </button>
        <nav aria-label="Breadcrumb">{trail.map((id) => world.targets.get(id)?.title ?? id).join(' / ')}</nav>
      </div>
      <div className="stage" ref={wrap}>
        {size && (
          <Profiler id="iso" onRender={(_id, phase, ms) => perf.current.commits.push({ phase, ms })}>
            {renderer === 'canvas' ? (
              <CanvasScene
                world={world}
                names={names}
                cam={cam}
                size={size}
                open={open}
                labels={labels}
                selected={focus}
                switchIndex={switchIndex}
                onPick={onPick}
                rootRef={cvRef}
                rootProps={{
                  'data-moving': moving ? 'true' : 'false',
                  'data-focus': focus,
                  'data-switch': switching ?? undefined,
                  style: vars as React.CSSProperties,
                  ...pointer,
                }}
              />
            ) : (
              <svg
                ref={svgRef}
                role="group"
                aria-label="Campus map"
                width={size.vw}
                height={size.vh}
                data-moving={moving ? 'true' : 'false'}
                data-focus={focus}
                {...(switching ? { 'data-switch': switching } : {})}
                style={vars as React.CSSProperties}
                {...pointer}
              >
                {switchIndex >= 0 && <style>{`.iso svg [data-ch="${switchIndex}"] { animation: ch-in 380ms steps(5) both; }`}</style>}
                <SvgDefs items={world.items} s={cam.s} />
                <rect width={size.vw} height={size.vh} style={{ fill: 'var(--paper)' }} />
                <g transform={`translate(${n3(size.vw / 2 - cam.cx * cam.s)} ${n3(size.vh / 2 - cam.cy * cam.s)}) scale(${n3(cam.s)})`}>
                  <SvgScene items={world.items} names={names} selected={focus} onPick={onPick} />
                </g>
                <g className="labels" aria-hidden="true">
                  {labels.map((l) => (
                    <text key={l.id} x={n3(l.x)} y={n3(l.y)} className={`lbl lbl-${l.level}${l.focus ? ' lbl-focus' : ''}`} textAnchor="middle">
                      {l.text}
                    </text>
                  ))}
                </g>
              </svg>
            )}
          </Profiler>
        )}
        {course && courseId && (
          <Remote
            course={course.title}
            seasons={course.seasons}
            channel={(seasons[courseId] ?? 0) + 1}
            buffer={ui.buffer}
            guide={ui.guide}
            switching={switching === courseId}
            folded={size !== null && size.vw < NARROW}
            onAction={onRemote}
          />
        )}
        {panel && (
          <div role="dialog" aria-label="Whiteboard" className="board-panel">
            <h2>Your whiteboard</h2>
            <p>Put up bookmarks, reminders and notes for this course here.</p>
            <p>It arrives with the classroom canvas, your own space for the course.</p>
            <button ref={panelClose} type="button" onClick={() => setPanel(null)}>
              Close
            </button>
          </div>
        )}
        <div role="status" aria-label="Announcements" className="sr-only">
          {announce}
        </div>
      </div>
    </div>
  )
}
