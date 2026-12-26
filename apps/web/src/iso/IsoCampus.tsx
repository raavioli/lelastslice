import { Profiler, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { hasEpisodes, type Catalogue } from '../catalogue'
import type { Roadmap } from '../roadmap'
import type { DeskFolder } from './interior'
import './iso.css'
import { bandOf, clampCam, ease, flight, frameCam, MAX_S, MIN_S, type Cam } from './camera'
import { fadeOf, openness } from './fade'
import { trailAt, trailTo } from './focus'
import { buildCampusLayout } from './layout'
import type { PlanOnMap } from './planSites'
import { SchoolCard } from './SchoolCard'
import { targetCam, targetView } from './overlay'
import { visibleLabels } from './labels'
import { useSeasons, useSeasonStore, type SeasonStore } from '../seasonStore'
import { SkyPlane } from './SkyPlane'
import { ringBox } from './focusRing'
import { Backdrop } from './svg/Backdrop'
import { SvgDefs, SvgScene, type TipHandler } from './svg/SvgScene'
import { getArt } from '../art/store'
import type { ArtAsset } from '../art/manifest'
import { assemble, buildingPart, campusPart, channelPart, civicPart, coursesOf, lifeDetailPart, lifeOf, lifePart, roadsPart, type Part } from './world'

// Build, commit and frame timings, kept on window.__iso for a developer to read in the console.
type Perf = { buildMs: number[]; commits: { phase: string; ms: number }[]; frames: number[] }
declare global {
  interface Window {
    __iso?: Perf
  }
}

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
// The camera flight lasts at least MIN_FLIGHT_MS and at most MAX_FLIGHT_MS.
export const MIN_FLIGHT_MS = 450
export const MAX_FLIGHT_MS = 2400
// window.__iso keeps the newest PERF_CAP samples of each of its three arrays, so a long session cannot grow them.
export const PERF_CAP = 100
function record<T>(list: T[], x: T) {
  list.push(x)
  if (list.length > PERF_CAP) list.splice(0, list.length - PERF_CAP)
}
const n3 = (v: number) => Math.round(v * 1000) / 1000

// A click that opens a floating window: Notes (with the TA focused when the
// cubicle was clicked) or the Course window.
export type WindowRequest = { window: 'notes' | 'course'; course: string; ta?: boolean }

// onVisit: a target with a route (the Registrar's Office) opens it once the
// camera has flown there. onOpenWindow: a click on a target that opens a
// window. stopToken: read at take off and on every frame of a flight to a target with a route; if
// it has changed, the flight stops without navigating. The caller makes it change only for a move that must
// stop a flight (Back or Forward), never for a link or a window closing; the campus does not care what it is.
// plan: the planned schools the map shows (planSites.ts): a staked site for each planned school with no drawn school, and the slabs of
// an open school's courses still to come. Left out, the map is as it was before the plan: no site, no slab and no school card.
// seasonStore: which season's test each course's teacher's desk shows (the Roadmap window picks); a season held
// that is not published shows the last published one, and a course with no episode shows no test (testSeason).
// The campus keeps a private store when none is given.
// art: the exported pictures that draw a place in place of its drawing (doc-19); left out, it reads the ones main.tsx loaded, which tests never do.
// done and started: episode ids (school/course/season/episode) finished and begun; roadmaps and folders: by course id, each
// course's roadmap (until it arrives, every season of the catalogue with its published episodes as its stops: roadmapOf)
// and the folders the learner bookmarked, which lie on the desk.
export function IsoCampus({
  catalogue,
  done,
  started,
  roadmaps,
  folders,
  onVisit,
  stopToken,
  onOpenWindow,
  seasonStore,
  plan,
  art,
}: {
  catalogue: Catalogue
  done: Set<string>
  started?: Set<string>
  roadmaps?: Record<string, Roadmap>
  folders?: Record<string, DeskFolder[]>
  onVisit?: (path: string) => void
  stopToken?: () => string
  onOpenWindow?: (r: WindowRequest) => void
  seasonStore?: SeasonStore
  plan?: PlanOnMap
  art?: ArtAsset[]
}) {
  const visitRef = useRef(onVisit)
  visitRef.current = onVisit
  const tokenRef = useRef(stopToken)
  tokenRef.current = stopToken
  const openRef = useRef(onOpenWindow)
  openRef.current = onOpenWindow
  const ownStore = useSeasonStore()
  const store = seasonStore ?? ownStore

  const [cam, setCam] = useState<Cam>({ cx: 0, cy: 0, s: 4 })
  // The zoom band (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md): the far band leaves the near detail out of the draw list. Crossing the split
  // builds the halls again; a camera move inside one band builds nothing.
  const band = bandOf(cam.s)
  // Boats and buses stand still for a learner who asks for reduced motion, and stop where they are while Pause motion is pressed.
  const still = reducedMotion()
  const [paused, setPaused] = useState(false)

  // The world: static parts once, the halls once for each zoom band, each course's channel part per season.
  const layout = useMemo(() => buildCampusLayout(catalogue, undefined, plan), [catalogue, plan])
  // The pan clamp keeps the view centre over the campus frame, which holds every island and every empty plot.
  const groundBox = layout.frame
  const courses = useMemo(() => coursesOf(catalogue, layout), [catalogue, layout])
  const pictures = art ?? getArt()
  const land = useMemo(() => ({ campus: campusPart(catalogue, layout, { reducedMotion: still, art: pictures }), roads: roadsPart(layout), civic: civicPart(layout, pictures) }), [catalogue, layout, still, pictures])
  // A course with no episode has no test, and its hall is built knowing so: its teacher's desk does not say "tests".
  const halls = useMemo(() => layout.buildings.map((b, i) => buildingPart(b, i, band, hasEpisodes(courses[i]!))), [layout, band, courses]) // rule: hall-knows-whether-its-course-has-a-test
  // The life layer: what both bands show in one memo, the near detail in another, each on `still` alone, so crossing a band does not rebuild the
  // life parts. An element whose place in the painter's order changes between the bands is re-inserted and its animation starts again (LLS-171 slice 2).
  const lifeFar = useMemo(() => lifePart({ reducedMotion: still }), [still])
  const lifeNear = useMemo(() => lifeDetailPart({ reducedMotion: still }), [still])
  const fixed = useMemo(() => ({ ...land, buildings: halls, life: lifeOf(band, lifeFar, lifeNear) }), [land, halls, band, lifeFar, lifeNear])
  const seasons = useSeasons(store)
  const channelCache = useRef(new Map<string, Part>())
  const perf = useRef<Perf>({ buildMs: [], commits: [], frames: [] })
  // Progress, a roadmap or a bookmark changing redraws every classroom; a season picked redraws only its own.
  const cacheFor = useRef<unknown[]>([])
  const world = useMemo(() => {
    const t0 = performance.now()
    const inputs = [done, started, roadmaps, folders]
    if (inputs.some((x, k) => x !== cacheFor.current[k])) {
      channelCache.current.clear()
      cacheFor.current = inputs
    }
    const channels = layout.buildings.map((b, i) => {
      const s = seasons[b.id] ?? 0
      const key = `${b.id}:${s}`
      let part = channelCache.current.get(key)
      if (!part) {
        part = channelPart(b, i, courses[i]!, { season: s, done, started: started ?? done, roadmap: roadmaps?.[b.id] ?? null, folders: folders?.[b.id] ?? [] })
        channelCache.current.set(key, part)
      }
      return part
    })
    const w = assemble({ ...fixed, channels }, layout.buildings.map((b) => ({ id: b.id, box: b.box })), t0)
    record(perf.current.buildMs, w.buildMs)
    return w
  }, [fixed, layout, courses, seasons, done, started, roadmaps, folders])
  const names = useMemo(() => new Map([...world.targets].map(([id, t]) => [id, t.name])), [world])
  useEffect(() => {
    window.__iso = perf.current
  }, [])

  const wrap = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const [size, setSize] = useState<{ vw: number; vh: number } | null>(null)
  const camRef = useRef(cam)
  camRef.current = cam
  const [focus, setFocus] = useState('campus')
  const focusRef = useRef(focus)
  focusRef.current = focus
  const [moving, setMoving] = useState(false)
  const [switching, setSwitching] = useState<string | null>(null)
  const [announce, setAnnounce] = useState('')
  // The school card: the planned target it is open for, or none. A pick elsewhere, Back out and Whole campus are all flights, and each clears it.
  const [card, setCard] = useState<string | null>(null)
  const cardRef = useRef<string | null>(null)
  cardRef.current = card
  // How many times a planned site has been picked: the card takes focus on each, even for the site it is already open for.
  const [opens, setOpens] = useState(0)
  const anim = useRef<number | null>(null)
  // False once unmounted, set in a layout effect so it flips before any frame that is due after the commit can run.
  const mounted = useRef(false)
  useLayoutEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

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

  // After a wheel or drag settles, the breadcrumb follows the camera.
  const settle = useRef<number | undefined>(undefined)
  // The map button a target is drawn as, found by its accessible name.
  const focusSite = useCallback(
    (id: string) => {
      const name = world.targets.get(id)?.name
      ;[...(svgRef.current?.querySelectorAll<SVGElement>('[role="button"][aria-label]') ?? [])].find((b) => b.getAttribute('aria-label') === name)?.focus()
    },
    [world],
  )
  const settleSoon = useCallback(() => {
    window.clearTimeout(settle.current)
    settle.current = window.setTimeout(() => {
      if (!size) return
      // Judge the view by the part of the map the last flight framed into.
      const last = world.targets.get(focusRef.current)
      const view = last ? targetView(last, size.vw, size.vh) : undefined
      const trail = trailAt(world.targets, camRef.current, size.vw, size.vh, view)
      const next = trail[trail.length - 1]!
      setFocus(next)
      // The card belongs to the site it opened for: a view settled anywhere else closes it, with focus handed back first.
      const open = cardRef.current
      if (open !== null && open !== next) {
        if (document.querySelector('.school-card')?.contains(document.activeElement)) focusSite(open)
        setCard(null) // rule: card-closes-when-the-view-settles-elsewhere
      }
    }, 160)
  }, [world, size, focusSite])
  const flyTo = useCallback(
    (id: string) => {
      const t = world.targets.get(id)
      if (!t || !size) return
      setFocus(id)
      setCard(t.planned ? id : null)
      if (t.planned) setOpens((n) => n + 1)
      if (t.comingSoon) setAnnounce(t.announce ?? t.name)
      const goal = targetCam(t, size.vw, size.vh)
      if (anim.current !== null) cancelAnimationFrame(anim.current)
      // The token as the flight takes off; a target with a route does not navigate once it has changed.
      const at = t.visit ? tokenRef.current?.() : undefined
      const moved = () => at !== undefined && tokenRef.current?.() !== at
      // tick has just checked that the campus is mounted and the token unchanged; the reduced motion path runs inside a click.
      const arrive = () => {
        if (t.visit) visitRef.current?.(t.visit)
      }
      if (reducedMotion()) {
        setCam(goal)
        arrive()
        return
      }
      const path = flight(camRef.current, goal, size.vw)
      const ms = Math.max(MIN_FLIGHT_MS, Math.min(MAX_FLIGHT_MS, path.length * 520))
      const start = performance.now()
      let last = start
      setMoving(true)
      const tick = (now: number) => {
        if (!mounted.current) return
        if (moved()) {
          // The learner pressed Back or Forward: stop where the camera is, and let the breadcrumb follow it.
          anim.current = null
          setMoving(false)
          settleSoon()
          return
        }
        record(perf.current.frames, now - last)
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
    [world, size, settleSoon],
  )

  useEffect(() => () => window.clearTimeout(settle.current), [])
  // Leaving the campus mid flight cancels the frame, so the flight cannot land and navigate afterwards.
  useEffect(
    () => () => {
      if (anim.current !== null) cancelAnimationFrame(anim.current)
      anim.current = null
    },
    [],
  )

  useEffect(() => {
    const svg = svgRef.current
    if (!svg || !size) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      stop()
      const b = svg.getBoundingClientRect()
      const mx = e.clientX - b.left - size.vw / 2
      const my = e.clientY - b.top - size.vh / 2
      const k = Math.exp(-e.deltaY * 0.0022)
      // The floor keeps the full frame, plots included, so a plot stays reachable (the first frame fits the built campus).
      const floor = Math.max(MIN_S, frameCam(layout.frame, size.vw, size.vh, 1).s * 0.8)
      setCam((c) => {
        const s = Math.max(floor, Math.min(MAX_S, c.s * k))
        const px = c.cx + mx / c.s
        const py = c.cy + my / c.s
        return clampCam({ cx: px - mx / s, cy: py - my / s, s }, groundBox)
      })
      settleSoon()
    }
    svg.addEventListener('wheel', onWheel, { passive: false })
    return () => svg.removeEventListener('wheel', onWheel)
  }, [size, world, settleSoon, groundBox])

  // The lesson tooltip of a desk folder: on pointer hover (a mouse or a pen, never touch) and on
  // keyboard focus (only what the browser calls focus visible: a tap shows nothing, and neither does
  // focus handed back to a folder by a window a mouse closed; focus handed back by an Escape close
  // is focus visible, so the tooltip shows, as it should for a keyboard user). Each trigger keeps its own slot, so a pointer
  // passing over one folder does not lose the focus tooltip of another; the pointer's shows first.
  type Tip = { id: string; text: string; x: number; top: number; bottom: number }
  const [hoverTip, setHoverTip] = useState<Tip | null>(null)
  const [focusTip, setFocusTip] = useState<Tip | null>(null)
  const onTip = useCallback<TipHandler>(
    (id, el, via, pointerType) => {
      const set = via === 'pointer' ? setHoverTip : setFocusTip
      if (!el) {
        set((t) => (t && t.id === id ? null : t))
        return
      }
      const text = world.targets.get(id)?.tip
      const stage = wrap.current
      const allowed = via === 'pointer' ? pointerType === 'mouse' || pointerType === 'pen' : el.matches(':focus-visible')
      if (!text || !stage || !allowed) {
        set((t) => (t && t.id === id ? null : t))
        return
      }
      const b = el.getBoundingClientRect()
      const r = stage.getBoundingClientRect()
      set({ id, text, x: Math.round(b.left + b.width / 2 - r.left), top: Math.round(b.top - r.top), bottom: Math.round(b.bottom - r.top) })
    },
    [world],
  )
  const tip = hoverTip ?? focusTip
  const tipRef = useRef<HTMLDivElement>(null)
  // The camera moving (a wheel, a drag, a flight) or the stage resizing leaves the anchors stale: drop both,
  // before paint, so no frame shows the tooltip at the old place.
  useLayoutEffect(() => {
    setHoverTip(null)
    setFocusTip(null)
  }, [cam, size])
  // A season picked elsewhere rebuilds the desks; React sends no leave or blur to a folder that unmounted,
  // so drop a tooltip whose folder is no longer in the world.
  useLayoutEffect(() => {
    setHoverTip((t) => (t && world.targets.has(t.id) ? t : null))
    setFocusTip((t) => (t && world.targets.has(t.id) ? t : null))
  }, [world])
  // Escape dismisses it and nothing else (WCAG 1.4.13): focus stays, and the key is not passed on to close a window.
  const tipShown = tip !== null
  useEffect(() => {
    if (!tipShown) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      setHoverTip(null)
      setFocusTip(null)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [tipShown])
  // Keep it inside the stage: centred on the folder where it fits, below the folder when there is no room above.
  useLayoutEffect(() => {
    const el = tipRef.current
    const stage = wrap.current
    if (!el || !stage || !tip) return
    const w = el.offsetWidth
    const h = el.offsetHeight
    const PAD = 4
    el.style.left = `${Math.max(PAD, Math.min(tip.x - w / 2, stage.clientWidth - w - PAD))}px`
    const above = tip.top - h - 6
    el.style.top = `${above >= PAD ? above : Math.min(tip.bottom + 6, Math.max(PAD, stage.clientHeight - h - PAD))}px`
  }, [tip])

  // The card closes by Escape or its Close button: focus goes back to the site's button, as it left it.
  const closeCard = useCallback(() => {
    if (card) focusSite(card) // rule: card-returns-focus
    setCard(null)
  }, [card, focusSite])
  const target = card ? world.targets.get(card) : undefined
  const planned = target?.planned && card === focus ? target.planned : undefined
  const block = planned ? [...(plan?.sites ?? []), ...(plan?.more ?? [])].find((s) => s.code === planned.code) : undefined

  const drag = useRef<{ x: number; y: number; moved: number } | null>(null)
  const dragged = useRef(false)
  // True from a pointer down to its up: the focus a press puts on a button is not the keyboard moving on.
  const pointerDown = useRef(false)
  // The press ends without a pointer up when the browser cancels it, a context menu opens, or a key is pressed (the focus after a key is the keyboard's).
  useEffect(() => {
    const clear = () => {
      pointerDown.current = false
    }
    const ends = ['pointercancel', 'contextmenu', 'keydown'] as const // rule: pointer-flag-clears-on-cancel-menu-and-key
    for (const t of ends) window.addEventListener(t, clear, true)
    return () => {
      for (const t of ends) window.removeEventListener(t, clear, true)
    }
  }, [])

  // Drag to pan: the handlers sit on the map's root element.
  const pointer = {
    onPointerDown: (e: React.PointerEvent) => {
      pointerDown.current = true // rule: card-stays-for-a-pointer-focus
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
      if (dragged.current) setCam((c) => clampCam({ ...c, cx: c.cx - dx / c.s, cy: c.cy - dy / c.s }, groundBox))
    },
    onPointerUp: () => {
      pointerDown.current = false
      if (drag.current && dragged.current) settleSoon()
      drag.current = null
    },
    onPointerLeave: () => {
      pointerDown.current = false
      if (drag.current && dragged.current) settleSoon()
      drag.current = null
    },
  }

  const onPick = useCallback(
    (id: string) => {
      if (dragged.current) return
      flyTo(id)
      const t = world.targets.get(id)
      if (t?.opens && t.course) openRef.current?.({ window: t.opens.window, course: t.course, ...(t.opens.ta ? { ta: true } : {}) })
    },
    [flyTo, world],
  )

  const trail = trailTo(world.targets, focus)

  // A season picked elsewhere (the Course window) flickers that classroom like
  // a channel change, unless the user prefers reduced motion.
  const shown = useRef(seasons)
  useEffect(() => {
    const changed = Object.keys(seasons).find((c) => (seasons[c] ?? 0) !== (shown.current[c] ?? 0))
    shown.current = seasons
    if (!changed || reducedMotion()) return
    setSwitching(changed)
    const t = window.setTimeout(() => setSwitching((c) => (c === changed ? null : c)), 400)
    return () => window.clearTimeout(t)
  }, [seasons])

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
  // "Back out" and the breadcrumb are drawn only below the whole campus, where they have somewhere to go.
  // The keyboard focus ring: one box over the stage, placed through its ref, never through state, since the camera
  // changes on every frame of a flight (doc-5, "Keyboard reach and accessible names").
  const markRef = useRef<HTMLDivElement>(null)
  const placeMark = useCallback(() => {
    const mark = markRef.current
    const stage = wrap.current
    const at = document.activeElement
    const on = !!mark && !!stage && at instanceof Element && at.getAttribute('role') === 'button' && !!svgRef.current?.contains(at) && at.matches(':focus-visible')
    if (!mark || !stage) return
    if (!on) {
      mark.hidden = true // rule: focus-ring-hidden-unless-focus-visible
      return
    }
    const r = stage.getBoundingClientRect()
    const b = at.getBoundingClientRect()
    const box = ringBox({ left: b.left - r.left, top: b.top - r.top, width: b.width, height: b.height }, { left: 0, top: 0, width: r.width, height: r.height })
    mark.style.left = `${box.left}px`
    mark.style.top = `${box.top}px`
    mark.style.width = `${box.width}px`
    mark.style.height = `${box.height}px`
    mark.hidden = false // rule: focus-ring-shown-on-focus
  }, [])
  useLayoutEffect(placeMark, [placeMark, cam, size, world]) // rule: focus-ring-follows-camera

  const below = trail.length > 1 // rule: toolbar-below-the-campus-only
  // Back out leaves the page when the trail reaches the campus, by a press, a wheel or a drag: the keyboard focus goes to "Whole campus", not to the page. // rule: focus-leaves-back-out-for-whole-campus
  const wholeRef = useRef<HTMLButtonElement>(null)
  // A stable callback, so its cleanup runs when the button is removed (and once more on mount under StrictMode in development, where the focus guard makes it a no op).
  const backRef = useCallback((node: HTMLButtonElement | null) => {
    if (!node) return
    return () => {
      if (document.activeElement === node) wholeRef.current?.focus()
    }
  }, [])
  const backOut = () => flyTo(trail[trail.length - 2] ?? 'campus')
  const switchIndex = switching ? layout.buildings.findIndex((b) => b.id === switching) : -1

  return (
    <div className="iso">
      <div className="toolbar">
        {below && (
          <button type="button" ref={backRef} onClick={backOut}>
            Back out
          </button>
        )}
        <button type="button" ref={wholeRef} onClick={() => flyTo('campus')}>
          Whole campus
        </button>
        {!still && (
          <button type="button" aria-pressed={paused} onClick={() => setPaused((p) => !p)}>
            Pause motion
          </button>
        )}
        {below && <nav aria-label="Breadcrumb">{trail.map((id) => world.targets.get(id)?.title ?? id).join(' / ')}</nav>}
      </div>
      <div className="stage" ref={wrap}>
        {size && (
          <Profiler id="iso" onRender={(_id, phase, ms) => record(perf.current.commits, { phase, ms })}>
            <svg
              ref={svgRef}
              role="group"
              aria-label="Campus map"
              width={size.vw}
              height={size.vh}
              data-moving={moving ? 'true' : 'false'}
              data-focus={focus}
              data-band={band}
              data-art={world.items.some((it) => it.id.endsWith('/picture')) ? 'picture' : 'drawn'}
              data-motion={paused ? 'paused' : 'running'}
              {...(switching ? { 'data-switch': switching } : {})}
              style={vars as React.CSSProperties}
              onFocus={(e) => {
                placeMark()
                // Focus on any other map button leaves the card behind: it would sit hidden under the docked card on a phone.
                const to = (e.target as Element).getAttribute('aria-label')
                if (!pointerDown.current && cardRef.current !== null && to !== null && to !== world.targets.get(cardRef.current)?.name) setCard(null) // rule: card-closes-when-focus-moves-on
              }}
              onBlur={placeMark}
              onKeyUp={placeMark} // rule: focus-ring-shown-on-key-press
              onKeyDown={(e) => {
                // Tab forward from the site whose card is open goes into the card, not on to the next button of the map, which would close it.
                const open = cardRef.current
                if (e.key !== 'Tab' || e.shiftKey || open === null || (e.target as Element).getAttribute('aria-label') !== world.targets.get(open)?.name) return
                const h = document.querySelector<HTMLElement>('.school-card h2')
                if (!h) return
                e.preventDefault() // rule: tab-from-the-site-enters-its-card
                h.focus()
              }}
              {...pointer}
            >
              {switchIndex >= 0 && <style>{`.iso svg [data-ch="${switchIndex}"] { animation: ch-in 380ms steps(5) both; }`}</style>}
              <SvgDefs items={world.items} s={cam.s} />
              <g transform={`translate(${n3(size.vw / 2 - cam.cx * cam.s)} ${n3(size.vh / 2 - cam.cy * cam.s)}) scale(${n3(cam.s)})`}>
                <Backdrop cam={cam} vw={size.vw} vh={size.vh} frame={layout.frame} />
                <SvgScene items={world.items} names={names} selected={focus} onPick={onPick} onTip={onTip} />
              </g>
              <g className="labels" aria-hidden="true">
                {labels.map((l) => (
                  <text
                    key={l.id}
                    x={n3(l.x)}
                    y={n3(l.y)}
                    className={`lbl lbl-${l.level}${l.focus ? ' lbl-focus' : ''}`}
                    textAnchor="middle"
                    {...(l.px ? { style: { fontSize: `${Math.round(l.px * 100) / 100}px` } } : {})} // rule: school-name-drawn-at-its-size
                  >
                    {l.text}
                  </text>
                ))}
              </g>
            </svg>
          </Profiler>
        )}
        {world.credits && world.credits.length > 0 && (
          <p className="art-credit">
            Isometric art by{' '}
            {world.credits.map((c, i) => (
              <span key={c.href}>
                {i > 0 && ', '}
                <a href={c.href}>{c.name}</a>
              </span>
            ))}
          </p>
        )}
        {/* Before the tooltip: both are z-index 3, and the later one is on top. */}
        {planned && block && <SchoolCard school={planned} tiles={block.tiles} opens={opens} onClose={closeCard} onBack={() => card && focusSite(card)} {...(onVisit ? { onVisit } : {})} />}
        {tip && !moving && (
          <div ref={tipRef} role="tooltip" aria-hidden="true" className="tip" style={{ left: tip.x, top: tip.top }}>
            {tip.text}
          </div>
        )}
        <SkyPlane />
        <div ref={markRef} className="focus-mark" aria-hidden="true" hidden />
        <div role="status" aria-label="Announcements" className="sr-only">
          {announce}
        </div>
      </div>
    </div>
  )
}
