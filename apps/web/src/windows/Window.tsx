// One floating window: a Paper card with a title bar to drag it by, buttons
// to minimise, maximise and close it, and grips on its edges and corners.
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { Button, Paper } from '../design'
import { moveRect, resizeRect, type Edge, type Rect } from './geometry'
import { useWindows } from './WindowsProvider'
import { TITLES, type WinId } from './store'

/** Height of the tab bar under a phone sheet. */
export const TAB_H = 48
const KEY_STEP = 16
const EDGES: Edge[] = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }

type Drag = { kind: 'move' | Edge; start: Rect; x: number; y: number }

export function Window({ id, title, describedBy, children }: { id: WinId; title?: string; describedBy?: string; children: ReactNode }) {
  const w = useWindows()
  const win = w.state.wins[id]
  const name = title ?? TITLES[id]
  const isFront = w.front === id
  const hidden = win.minimised || (w.sheet && !isFront)
  const el = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const [live, setLive] = useState<Rect | null>(null)

  // What had focus before the window opened gets it back when the window closes.
  const opener = useRef<Element | null | undefined>(undefined)
  if (opener.current === undefined) opener.current = document.activeElement
  useEffect(
    () => () => {
      const o = opener.current as HTMLElement | null
      if (o && o !== document.body && o.isConnected && document.activeElement === document.body) o.focus({ preventScroll: true })
    },
    [],
  )

  // Focus moves into the window when it opens or comes to the front (unless it is already inside).
  const nonce = w.state.intent?.id === id ? w.state.intent.nonce : 0
  useEffect(() => {
    const node = el.current
    if (isFront && !hidden && node && !node.contains(document.activeElement)) node.focus({ preventScroll: true })
  }, [isFront, hidden, nonce])

  const full: Rect = { x: 0, y: 0, w: w.bounds.w, h: w.sheet ? Math.max(0, w.bounds.h - TAB_H) : w.bounds.h }
  const rect = w.sheet || win.maximised ? full : (live ?? win.rect ?? full)
  const fixed = w.sheet || win.maximised

  const begin = (kind: Drag['kind']) => (e: PointerEvent) => {
    if (e.button !== 0 || fixed || !win.rect) return
    if (kind === 'move' && (e.target as HTMLElement).closest('button')) return
    e.stopPropagation()
    w.focus(id)
    ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
    drag.current = { kind, start: win.rect, x: e.clientX, y: e.clientY }
  }
  const next = (e: PointerEvent): Rect | null => {
    const d = drag.current
    if (!d) return null
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    return d.kind === 'move' ? moveRect(d.start, dx, dy, w.bounds) : resizeRect(d.start, d.kind, dx, dy, w.bounds)
  }
  const track = (e: PointerEvent) => {
    const r = next(e)
    if (r) setLive(r)
  }
  const end = (e: PointerEvent) => {
    const r = next(e)
    drag.current = null
    setLive(null)
    if (r) w.setRect(id, r)
  }
  const handlers = (kind: Drag['kind']) => ({ onPointerDown: begin(kind), onPointerMove: track, onPointerUp: end, onPointerCancel: end })

  // Alt+arrows move the window, Alt+Shift+arrows resize it (text fields keep their own Alt+arrow).
  const onKeyDown = (e: KeyboardEvent) => {
    const a = ARROWS[e.key]
    if (!e.altKey || !a || fixed || !win.rect) return
    const t = e.target as HTMLElement
    if (t.matches('input, textarea, select, [contenteditable]')) return
    e.preventDefault()
    const [dx, dy] = [a[0] * KEY_STEP, a[1] * KEY_STEP]
    w.setRect(id, e.shiftKey ? { ...win.rect, w: win.rect.w + dx, h: win.rect.h + dy } : { ...win.rect, x: win.rect.x + dx, y: win.rect.y + dy })
  }

  const z = w.state.order.indexOf(id)
  const hint = `hint-${id}`
  return (
    <div
      ref={el}
      role="dialog"
      aria-modal="false"
      aria-labelledby={`title-${id}`}
      aria-describedby={describedBy ? `${hint} ${describedBy}` : hint}
      tabIndex={-1}
      hidden={hidden}
      className={`win win-${id}${isFront ? ' win-front' : ''}${fixed ? ' win-fixed' : ''}`}
      style={{ transform: `translate3d(${rect.x}px, ${rect.y}px, 0)`, width: `${rect.w}px`, height: `${rect.h}px`, zIndex: 10 + Math.max(0, z) }}
      onPointerDownCapture={() => w.focus(id)}
      onKeyDown={onKeyDown}
    >
      <Paper tape className="win-paper">
        <div className="win-bar" data-testid="titlebar" {...handlers('move')}>
          <h2 id={`title-${id}`}>{name}</h2>
          <div className="win-buttons">
            {!w.sheet && (
              <>
                <Button className="win-btn" aria-label={`Minimise ${name}`} onClick={() => w.minimise(id)}>
                  _
                </Button>
                <Button className="win-btn" aria-label={`${win.maximised ? 'Restore' : 'Maximise'} ${name}`} onClick={() => w.toggleMaximise(id)}>
                  {win.maximised ? '[-]' : '[ ]'}
                </Button>
              </>
            )}
            <Button className="win-btn" aria-label={`Close ${name}`} onClick={() => w.close(id)}>
              x
            </Button>
          </div>
        </div>
        <p id={hint} className="sr-only">
          Alt with the arrow keys moves this window. Alt and Shift with the arrow keys resizes it. F6 switches between windows. Escape closes the front window; while a desk folder tooltip shows, the first Escape only dismisses it.
        </p>
        <div className="win-body">{children}</div>
      </Paper>
      {!fixed && EDGES.map((edge) => <div key={edge} className={`win-grip win-grip-${edge}`} data-testid={`resize-${edge}`} aria-hidden="true" {...handlers(edge)} />)}
    </div>
  )
}
