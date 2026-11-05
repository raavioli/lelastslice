// Steps to put in order: drag one by its grip with a mouse or a finger, or
// move it with its Up and Down buttons from the keyboard. Every move is read
// out. Used by order questions and order cards.
import { useEffect, useRef, useState, type PointerEvent } from 'react'

/** The items with the one at `from` moved to `to`. */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  const out = [...items]
  const [x] = out.splice(from, 1)
  if (x === undefined) return out
  out.splice(Math.max(0, Math.min(out.length, to)), 0, x)
  return out
}

/** Where a pointer at height `y` would drop, given the middle height of each row. */
export function dropIndex(y: number, middles: number[]): number {
  const i = middles.findIndex((m) => y < m)
  return i === -1 ? middles.length - 1 : i
}

type Dir = 'up' | 'down'

export function OrderList({ steps, onChange, label }: { steps: string[]; onChange: (next: string[]) => void; label: string }) {
  const [said, setSaid] = useState('')
  const [dragging, setDragging] = useState<string | null>(null)
  const rows = useRef(new Map<string, HTMLLIElement>())
  const buttons = useRef(new Map<string, HTMLButtonElement>())
  const refocus = useRef<{ step: string; dir: Dir } | null>(null)

  const announce = (step: string, next: string[]) => setSaid(`${step} moved to place ${next.indexOf(step) + 1} of ${next.length}`)

  // After a keyboard move, keep focus on the moved step: on the same button,
  // or on the other one once the step reaches an end and that one is disabled.
  useEffect(() => {
    const r = refocus.current
    if (!r) return
    refocus.current = null
    const same = buttons.current.get(`${r.dir}:${r.step}`)
    const other = buttons.current.get(`${r.dir === 'up' ? 'down' : 'up'}:${r.step}`)
    ;(same && !same.disabled ? same : other)?.focus()
  }, [steps])

  const move = (step: string, dir: Dir) => {
    const from = steps.indexOf(step)
    const next = moveItem(steps, from, dir === 'up' ? from - 1 : from + 1)
    refocus.current = { step, dir }
    onChange(next)
    announce(step, next)
  }

  const grab = (step: string) => (e: PointerEvent<HTMLSpanElement>) => {
    if (e.button !== 0) return
    e.preventDefault()
    setDragging(step)
  }

  // While a step is held, the window follows the pointer: reordering the list
  // moves the held row in the page, which would drop a pointer capture on it.
  const live = useRef({ steps, onChange })
  live.current = { steps, onChange }
  useEffect(() => {
    if (dragging === null) return
    const onMove = (e: globalThis.PointerEvent) => {
      const { steps: now, onChange: change } = live.current
      const middles = now.map((s) => {
        const r = rows.current.get(s)?.getBoundingClientRect()
        return r ? r.top + r.height / 2 : 0
      })
      const from = now.indexOf(dragging)
      const to = dropIndex(e.clientY, middles)
      if (from >= 0 && to !== from) {
        const next = moveItem(now, from, to)
        live.current = { ...live.current, steps: next }
        change(next)
      }
    }
    const onUp = () => {
      announce(dragging, live.current.steps)
      setDragging(null)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
  }, [dragging])

  return (
    <div className="order">
      <ol className="order-list" aria-label={label}>
        {steps.map((step, i) => (
          <li
            key={step}
            data-step={step}
            className={dragging === step ? 'order-step dragging' : 'order-step'}
            ref={(el) => {
              if (el) rows.current.set(step, el)
              else rows.current.delete(step)
            }}
          >
            <span className="order-grip" aria-hidden="true" onPointerDown={grab(step)}>
              ::
            </span>
            <span className="order-text">{step}</span>
            <span className="order-moves">
              {(['up', 'down'] as const).map((dir) => (
                <button
                  key={dir}
                  type="button"
                  className="order-move"
                  aria-label={`Move ${dir}: ${step}`}
                  disabled={dir === 'up' ? i === 0 : i === steps.length - 1}
                  ref={(el) => {
                    if (el) buttons.current.set(`${dir}:${step}`, el)
                    else buttons.current.delete(`${dir}:${step}`)
                  }}
                  onClick={() => move(step, dir)}
                >
                  {dir === 'up' ? 'Up' : 'Down'}
                </button>
              ))}
            </span>
          </li>
        ))}
      </ol>
      <p className="sr-only" aria-live="polite">
        {said}
      </p>
    </div>
  )
}
