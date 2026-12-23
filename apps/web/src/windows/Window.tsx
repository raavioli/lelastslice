// One floating window: a Paper card with a title bar to drag it by, buttons
// to minimise, maximise and close it, and grips on its edges and corners.
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { Button, Paper } from '../design'
import { isField } from './field'
import { moveRect, resizeRect, type Edge, type Rect } from './geometry'
import { useWindows } from './WindowsProvider'
import { TITLES, type WinId } from './store'

/** Height of the tab bar under a phone sheet. */
export const TAB_H = 48
const KEY_STEP = 16
const EDGES: Edge[] = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }

/** A drawn window button icon, in ink: the button's aria-label names it, so the picture is hidden from readers. */
function Icon({ d }: { d: string }) {
  return (
    <svg className="win-icon" viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" focusable="false">
      <path d={d} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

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

  // When the window closes and takes focus with it, focus goes to what had it before the window opened in two
  // cases only: the opener is inside the window now in front, or no window is left in front and the opener is on
  // the page (a campus building, a link in the header). Otherwise it goes to the window now in front. This is not
  // about what the learner can see: a header link is never covered. An opener in a window behind would bring that
  // window forward (see onFocusCapture below), so closing would reorder the windows and move the address twice.
  // An opener outside the windows would hold focus for a moment only, because the window that comes to the front
  // takes focus into itself (the effect below). Focus is never dropped on the page while a window is in front.
  // Like the effect below, this can run a moment after the window left the page (a link to the campus closed it and
  // the drawing was slow), and a key can change the front window in between. So the window in front is the one the
  // provider says is in front now, not the one that was drawn in front: focus on that one could bring it forward again.
  const opener = useRef<Element | null | undefined>(undefined)
  if (opener.current === undefined) opener.current = document.activeElement
  useEffect(
    () => () => {
      if (document.activeElement !== document.body) return
      const o = opener.current as HTMLElement | null
      const id = w.frontNow() // rule: close-focus-follows-live-front
      const front = id ? document.querySelector<HTMLElement>(`.win[data-win="${id}"]:not([hidden])`) : null
      let to = front
      if (o && o !== document.body && o.isConnected && (front ? front.contains(o) : !o.closest('.win'))) to = o // rule: opener-only-in-front-window-or-bare-page
      to?.focus({ preventScroll: true })
      // An opener that cannot take focus any more (disabled since, say) leaves it to the front window.
      if (document.activeElement === document.body) front?.focus({ preventScroll: true })
    },
    [],
  )

  // Focus moves into the window when it opens or comes to the front (unless it is already inside). This runs a
  // moment after the render that put the window in front, and a key or a press can change the front window in
  // between (F6 just after a link opened this one). So it asks which window is in front now: focus taken by a
  // window that is behind by now would bring it forward again and rewrite the address (onFocusCapture below).
  const nonce = w.state.intent?.id === id ? w.state.intent.nonce : 0
  useEffect(() => {
    const node = el.current
    if (!isFront || hidden || !node || node.contains(document.activeElement)) return
    if (w.frontNow() !== id) return // rule: focus-only-if-still-front
    node.focus({ preventScroll: true })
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

  // Alt+arrows move the window, Alt+Shift+arrows resize it (a field keeps its own Alt+arrow; a choice or a button has none).
  const onKeyDown = (e: KeyboardEvent) => {
    const a = ARROWS[e.key]
    if (!e.altKey || !a || fixed || !win.rect) return
    if (isField(e.target as Element)) return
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
      data-win={id}
      onPointerDownCapture={() => w.focus(id)}
      // Focus that arrives by Tab or by a script brings the window forward: what holds focus is never covered (WCAG 2.4.11).
      onFocusCapture={() => w.raiseOnFocus(id)} // rule: raise-on-focus
      onKeyDown={onKeyDown}
    >
      <Paper tape className="win-paper">
        <div className="win-bar" data-testid="titlebar" {...handlers('move')}>
          <h2 id={`title-${id}`}>{name}</h2>
          <div className="win-buttons">
            {!w.sheet && (
              <>
                <Button className="win-btn" aria-label={`Minimise ${name}`} onClick={() => w.minimise(id)}>
                  <Icon d="M5 15h10" />
                </Button>
                <Button className="win-btn" aria-label={`${win.maximised ? 'Restore' : 'Maximise'} ${name}`} onClick={() => w.toggleMaximise(id)}>
                  {win.maximised ? <Icon d="M7 5h8v8M5 7h8v8H5z" /> : <Icon d="M5 5h10v10H5z" />}
                </Button>
              </>
            )}
            <Button className="win-btn" aria-label={`Close ${name}`} onClick={() => w.close(id)}>
              <Icon d="M5 5l10 10M15 5L5 15" />
            </Button>
          </div>
        </div>
        <p id={hint} className="sr-only">
          Alt with the arrow keys moves this window. Alt and Shift with the arrow keys resizes it. F6 switches between windows. Escape closes the window you are in. In a box or a list, the first Escape leaves it and keeps your text; the next one closes the window. While a desk folder tooltip shows, the first Escape only dismisses it.
        </p>
        <div className="win-body">{children}</div>
      </Paper>
      {!fixed && EDGES.map((edge) => <div key={edge} className={`win-grip win-grip-${edge}`} data-testid={`resize-${edge}`} aria-hidden="true" {...handlers(edge)} />)}
    </div>
  )
}
