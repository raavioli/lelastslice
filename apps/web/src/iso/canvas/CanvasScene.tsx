// The canvas renderer: paints the draw list on one HTML canvas and puts the
// accessibility layer (real, focusable, invisible buttons) over it. Labels are
// drawn on the canvas too: they are decoration (aria-hidden in the SVG
// renderer), and drawing them in the same pass keeps them locked to the scene
// with no DOM to update per frame.
import { memo, useEffect, useMemo, useRef, useState, type CSSProperties, type HTMLAttributes, type MouseEvent, type Ref } from 'react'
import type { Cam } from '../camera'
import type { ShownLabel } from '../labels'
import type { World } from '../world'
import { a11yButtons, type A11yButton } from './a11y'
import { channelAlpha, CHANNEL_MS } from './channel'
import { buildCommands, labelCommands } from './commands'
import './canvas.css'
import { pickAt } from './pick'
import { replay } from './replay'

declare global {
  interface Window {
    __isoCanvas?: { buildMs: number[]; replayMs: number[]; commands: number[] }
  }
}

type Props = {
  world: World
  names: Map<string, string>
  cam: Cam
  size: { vw: number; vh: number }
  open: number[]
  labels: ShownLabel[]
  selected: string // the target the mouse picked or the camera is on
  switchIndex: number // building whose channel is flickering, or -1
  onPick: (id: string) => void
  rootRef: Ref<HTMLDivElement>
  rootProps: HTMLAttributes<HTMLDivElement> & Record<`data-${string}`, string | undefined>
}

const px = (v: number) => Math.round(v * 1000) / 1000
const clipPairs = (c: number[]) => {
  const out: string[] = []
  for (let i = 0; i < c.length; i += 2) out.push(`${px(c[i]!)}% ${px(c[i + 1]!)}%`)
  return out.join(', ')
}

const Buttons = memo(function Buttons({ list, onKey }: { list: A11yButton[]; onKey: (hit: string, e: MouseEvent) => void }) {
  return (
    <>
      {list.map((b) => {
        const style: CSSProperties = {
          left: px(b.x),
          top: px(b.y),
          width: px(b.w),
          height: px(b.h),
          ...(b.clip ? { clipPath: `polygon(${clipPairs(b.clip)})` } : {}),
          // Faded parts stay in the accessibility tree but stop taking the mouse.
          ...(b.fade ? ({ pointerEvents: `var(--${b.fade.part === 'roof' ? 'roofpe' : 'wallpe'}-${b.fade.building})` } as unknown as CSSProperties) : {}),
        }
        return (
          <button
            key={b.id}
            type="button"
            data-id={b.id}
            data-hit={b.hit}
            {...(b.fade ? { 'data-fade': `${b.fade.part}:${b.fade.building}` } : {})}
            aria-label={b.name}
            style={style}
            onClick={(e) => onKey(b.hit, e)}
          />
        )
      })}
    </>
  )
})

export function CanvasScene(p: Props) {
  const { world, names, cam, size, open, labels, selected, switchIndex, onPick } = p
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const layerRef = useRef<HTMLDivElement>(null)
  const [keyFocus, setKeyFocus] = useState<string | null>(null)
  const list = useMemo(() => a11yButtons(world.items, names), [world, names])

  // Everything a draw needs, refreshed every render; drawing happens in a frame.
  const latest = useRef({ world, cam, size, open, labels, selected, keyFocus, switchIndex })
  latest.current = { world, cam, size, open, labels, selected, keyFocus, switchIndex }
  const frame = useRef<number | null>(null)
  const drawn = useRef('')
  const drawnItems = useRef<World['items'] | null>(null)
  const flicker = useRef<{ index: number; start: number } | null>(null)
  const cache = useRef(new Map<string, CanvasPattern>())
  const [fontTick, setFontTick] = useState(0)

  const draw = useRef(() => {})
  draw.current = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    const { world: w, cam: c, size: sz, open: o, labels: l, selected: sel, keyFocus: kf, switchIndex: si } = latest.current
    const dpr = window.devicePixelRatio || 1
    // The flicker: alpha from the clock while a switch is running.
    let channel: { index: number; alpha: number } | null = null
    let running = false
    if (si >= 0) {
      if (!flicker.current || flicker.current.index !== si) flicker.current = { index: si, start: performance.now() }
      const elapsed = performance.now() - flicker.current.start
      if (elapsed < CHANNEL_MS) {
        channel = { index: si, alpha: channelAlpha(elapsed) }
        running = true
      }
    } else flicker.current = null
    const sig = [
      c.cx, c.cy, c.s, sz.vw, sz.vh, dpr, sel, kf, channel?.alpha, fontTick,
      o.map(px).join(),
      l.map((x) => `${x.id}@${px(x.x)},${px(x.y)}${x.focus ? 'f' : ''}`).join(';'),
    ].join('|')
    if (sig !== drawn.current || drawnItems.current !== w.items) {
      drawn.current = sig
      drawnItems.current = w.items
      const pw = Math.round(sz.vw * dpr)
      const ph = Math.round(sz.vh * dpr)
      if (canvas.width !== pw) canvas.width = pw
      if (canvas.height !== ph) canvas.height = ph
      canvas.style.width = `${sz.vw}px`
      canvas.style.height = `${sz.vh}px`
      const ctx = canvas.getContext('2d', { alpha: false })
      if (ctx) {
        const marked = new Set([sel])
        if (kf) marked.add(kf)
        const t0 = performance.now()
        const cmds = [...buildCommands({ items: w.items, cam: c, vw: sz.vw, vh: sz.vh, open: o, marked, channel }), ...labelCommands(l)]
        const t1 = performance.now()
        replay(ctx, cmds, {
          dpr,
          cache: cache.current,
          tile: (tw, th) => Object.assign(document.createElement('canvas'), { width: tw, height: th }),
        })
        // Timings the A/B script reads back (window.__isoCanvas), like window.__iso.
        const t = (window.__isoCanvas ??= { buildMs: [], replayMs: [], commands: [] })
        t.buildMs.push(t1 - t0)
        t.replayMs.push(performance.now() - t1)
        t.commands.push(cmds.length)
      }
    }
    if (running) request() // the only loop: the flicker's own 380 ms
  }
  const request = () => {
    if (frame.current !== null) return
    frame.current = requestAnimationFrame(() => {
      frame.current = null
      draw.current()
    })
  }

  // After any render: ask for a frame. draw() skips it when nothing changed.
  useEffect(() => {
    request()
  })
  useEffect(
    () => () => {
      // Clear the handle too: StrictMode runs this cleanup and then the effects again.
      if (frame.current !== null) cancelAnimationFrame(frame.current)
      frame.current = null
    },
    [],
  )

  // Fonts load lazily; redraw once they are in. Also redraw on pixel ratio changes.
  useEffect(() => {
    const fonts = document.fonts
    const redraw = () => setFontTick((n) => n + 1)
    fonts?.load('20px "Patrick Hand"').then(redraw, () => {})
    fonts?.load('20px "Gochi Hand"').then(redraw, () => {})
    fonts?.addEventListener?.('loadingdone', redraw)
    window.addEventListener('resize', request)
    return () => {
      fonts?.removeEventListener?.('loadingdone', redraw)
      window.removeEventListener('resize', request)
    }
  }, [])

  const rootOf = () => layerRef.current?.parentElement as HTMLElement | null
  const pickFromPoint = (clientX: number, clientY: number) => {
    const b = rootOf()?.getBoundingClientRect()
    if (!b) return null
    const l = latest.current
    return pickAt(l.world.items, l.cam, l.size.vw, l.size.vh, clientX - b.left, clientY - b.top, l.open)
  }

  // A pointer hovering a target shows the pointing hand, like the SVG's .hit.
  const hover = useRef<number | null>(null)
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    p.rootProps.onPointerMove?.(e)
    if (e.buttons !== 0 || hover.current !== null) return
    const { clientX, clientY } = e
    hover.current = requestAnimationFrame(() => {
      hover.current = null
      if (canvasRef.current) canvasRef.current.style.cursor = pickFromPoint(clientX, clientY) ? 'pointer' : 'grab'
    })
  }

  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    const id = pickFromPoint(e.clientX, e.clientY)
    if (id) onPick(id)
  }
  // A button's click: a keyboard activation (detail 0) goes to its own target;
  // a mouse click falls through to the root, which picks by the shapes drawn.
  const onButton = (hit: string, e: MouseEvent) => {
    if (e.detail === 0) {
      e.stopPropagation()
      onPick(hit)
    }
  }
  const onFocusIn = (e: React.FocusEvent) => {
    const t = e.target as HTMLElement
    let visible = true
    try {
      visible = t.matches(':focus-visible')
    } catch {
      /* old engines: treat every focus as keyboard focus */
    }
    setKeyFocus(visible ? (t.getAttribute('data-hit') ?? null) : null)
  }

  const k = cam.s
  const layerStyle: CSSProperties = { transform: `translate(${px(size.vw / 2 - cam.cx * k)}px, ${px(size.vh / 2 - cam.cy * k)}px) scale(${px(k)})` }
  const { onPointerMove: _drop, style, ...rest } = p.rootProps
  void _drop
  return (
    <div
      ref={p.rootRef}
      role="group"
      aria-label="Campus map"
      className="cv-root"
      style={{ ...style, width: size.vw, height: size.vh }}
      {...rest}
      onPointerMove={onMove}
      onClick={onClick}
      onFocus={onFocusIn}
      onBlur={() => setKeyFocus(null)}
    >
      <canvas ref={canvasRef} aria-hidden="true" />
      <div ref={layerRef} className="cv-layer" style={layerStyle}>
        <Buttons list={list} onKey={onButton} />
      </div>
    </div>
  )
}
